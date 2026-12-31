import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ATTACKS, SETTINGS } from '../public/js/cipher-core.mjs';
import { createAppServer } from '../server.mjs';
import { chromePath, launchChrome } from './chrome.mjs';

const TOPICS = fileURLToPath(new URL('../topics/', import.meta.url));
const PHONE = { width: 390, height: 844 };
const COURSE = '#/security/encryption';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const inRoom = (selector) => `dialog.room[open] ${selector}`;

/** A visitor with one finger. Places are in the picture's own units, whatever size it is on the screen. */
function visitor(page) {
  const place = (x, y) =>
    page.evaluate((left, top) => {
      const point = new DOMPoint(left, top).matrixTransform(document.querySelector('dialog.room[open] .stage').getScreenCTM());
      return { x: point.x, y: point.y };
    }, x, y);
  const drag = async (points, options) => {
    const at = [];
    for (const [x, y] of points) at.push(await place(x, y));
    await page.drag(at, options);
    await wait(250);
  };
  const press = async (text, selector = '.room-button') => {
    await page.tap(inRoom(selector), text);
    await wait(120);
  };
  const metCount = () => page.evaluate(() => document.querySelectorAll('dialog.room[open] .room-seals .is-met').length);
  return {
    page,
    drag,
    press,
    metCount,
    touch: (x, y) => drag([[x, y]]),
    /** Take something from one place to another. */
    carry: (from, to) => drag(Array.from({ length: 9 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8])),
    /** Go round a wheel, in degrees. */
    turn: ([x, y], radius, from, to) => {
      const steps = Math.ceil(Math.abs(to - from) / 8);
      return drag(Array.from({ length: steps + 1 }, (_, i) => {
        const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
      }));
    },
    slide: async (value) => {
      await page.evaluate((next) => {
        const input = document.querySelector('dialog.room[open] .room-slide');
        input.value = next;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
      await wait(250);
    },
    says: (words) => page.evaluate((text) => document.querySelector('dialog.room[open] .room-floor').textContent.includes(text), words),
    /** Task number `count` is done. Go on to the next one. */
    done: async (count) => {
      await page.waitFor((least) => document.querySelectorAll('dialog.room[open] .room-seals .is-met').length >= least, count);
      const total = await page.evaluate(() => document.querySelectorAll('dialog.room[open] .room-seals li').length);
      if (count < total) await press('Next task', '.room-next');
    },
  };
}

/** How a learner gets through each lab, with the same moves a finger would make. */
const WALKS = {
  'encode, hash, encrypt': [1, async (v) => {
    await v.touch(146, 58);
    await v.press('16', '.room-choice button');
    await v.done(1);
    for (const y of [140, 230, 310]) await v.touch(200, y);
    // One of the two keys opens the ciphertext, and nothing opens the hash.
    for (const x of [100, 260]) if ((await v.metCount()) < 2) await v.carry([x, 54], [200, 310]);
    await v.done(2);
    await v.slide(77);
    await v.press('Try all');
    await v.done(3);
  }],
  'encrypt and break ciphers': [2, async (v) => {
    const isMatch = () => v.page.evaluate(() => document.querySelector('dialog.room[open] .skyline').classList.contains('is-match'));
    const solve = async () => {
      for (let i = 0; i < 26 && !(await isMatch()); i += 1) await v.press('Key + 1');
    };
    for (let i = 0; i < 3; i += 1) await v.press('Key + 1');
    await v.done(1);
    await solve();
    await v.done(2);
    await solve();
    await v.press('Decrypt');
    await v.done(3);
    await solve();
    for (const letter of ['Letter 2', 'Letter 3']) {
      await v.press(letter, '.room-dials button');
      await solve();
    }
    await v.done(4);
  }],
  'inside AES': [3, async (v) => {
    await v.touch(130, 58);
    for (const step of [1, 2, 3, 4, 6, 7, 8]) if ((await v.metCount()) < 1) await v.slide(step);
    await v.done(1);
    const mixColumns = [248, 234];
    await v.touch(...mixColumns);
    await v.slide(14);
    await v.done(2);
    await v.touch(...mixColumns);
    for (const step of [20, 24, 28, 40]) if ((await v.metCount()) < 3) await v.slide(step);
    await v.done(3);
  }],
  'encrypt a picture': [4, async (v) => {
    const draw = async (canvas, points) => {
      const box = await v.page.evaluate((n) => {
        const { left, top, width, height } = document.querySelectorAll('dialog.room[open] canvas')[n].getBoundingClientRect();
        return { left, top, width, height };
      }, canvas);
      const along = points.slice(1).flatMap(([x, y], i) => Array.from({ length: 7 }, (_, k) => [points[i][0] + ((x - points[i][0]) * k) / 6, points[i][1] + ((y - points[i][1]) * k) / 6]));
      await v.page.drag(along.map(([x, y]) => ({ x: box.left + box.width * x, y: box.top + box.height * y })));
      await wait(150);
    };
    await draw(0, [[0.2, 0.3], [0.2, 0.7], [0.5, 0.8], [0.8, 0.7], [0.8, 0.3]]);
    await draw(0, [[0.35, 0.35], [0.38, 0.42]]);
    await v.done(1);
    await v.press('CBC', '.room-choice button');
    await v.press('CTR', '.room-choice button');
    await v.done(2);
    await v.press('A new', '.room-choice button');
    await v.press('The same', '.room-choice button');
    await v.done(3);
    await draw(1, [[0.3, 0.5], [0.6, 0.6]]);
    await v.press('Decrypt');
    await v.press('Check', '.room-choice button');
    await v.press('Decrypt');
    await v.done(4);
  }],
  'crack and protect hashes': [5, async (v) => {
    const guess = async (count) => {
      for (let i = 0; i < 5 && (await v.metCount()) < count; i += 1) {
        await v.press('Try the next');
        await wait(500);
      }
    };
    await guess(1);
    await v.done(1);
    await v.press('One for', '.room-choice button');
    await guess(2);
    await v.done(2);
    for (const cost of [3, 13, 9]) if ((await v.metCount()) < 3) await v.slide(cost);
    await v.done(3);
    const forge = async () => {
      for (const step of ['Change', 'Make', 'Send']) await v.press(step);
    };
    await forge();
    assert.equal(await v.metCount(), 3);
    await v.press('HMAC', '.room-choice button');
    await forge();
    await v.done(4);
  }],
  'public and private keys': [6, async (v) => {
    const lock = [180, 110];
    const [publicKey, privateKey] = [[92, 256], [268, 256]];
    // The public key encrypts, and can't undo it.
    for (const key of [publicKey, publicKey, privateKey]) await v.carry(key, lock);
    await v.done(1);
    const exchange = async () => {
      for (const [from, to] of [[[40, 205], [98, 190]], [[98, 205], [262, 190]], [[40, 205], [98, 190]]]) {
        await v.carry(from, to);
        await wait(250);
      }
    };
    await exchange();
    await v.done(2);
    // The attacker has the common color and both public ones. No mix of them is the shared secret.
    for (const x of [180, 290, 70, 290, 180]) if ((await v.metCount()) < 3) await v.touch(x, 275);
    await v.done(3);
    await exchange();
    await v.done(4);
  }],
  'sign and verify': [7, async (v) => {
    const seal = await v.page.evaluate(() => {
      const { left, top, width, height } = document.querySelector('dialog.room[open] .letter-seal').getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    });
    await v.page.drag([seal], { hold: 1100 });
    await v.done(1);
    // One changed word breaks the signature, and going round to the first word again makes it valid.
    await v.press('version', '.letter-word');
    assert.ok(await v.says('not valid'));
    for (let i = 0; i < 4 && (await v.metCount()) < 2; i += 1) await v.press('', '.letter-word.is-changed');
    await v.done(2);
    let from = [180, 304];
    for (const message of [[92, 112], [268, 112], [92, 254], [268, 254]]) {
      await v.carry(from, message);
      from = message;
      const said = await v.page.evaluate(() => document.querySelector('dialog.room[open] .room-say').textContent);
      if (/Signature: valid.*belongs to the publisher/.test(said)) break;
    }
    await v.press('I trust');
    await v.done(3);
  }],
  'TLS 1.3 handshake': [8, async (v) => {
    const send = async (name) => {
      const card = await v.page.evaluate((label) => {
        const { left, top, width, height } = document.querySelector(`dialog.room[open] .message-card[aria-label="${label}"]`).getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      }, name);
      await v.page.drag([card]);
      await wait(400);
    };
    await send('Finished');
    assert.ok(await v.says('Not yet.'));
    for (const name of ['ClientHello', 'ServerHello', 'Certificate', 'CertificateVerify', 'Finished', 'GET /account']) await send(name);
    await v.done(1);
    const tray = { rsa: 49, shares: 136, certificate: 223, signature: 310 };
    const connect = async () => {
      await v.press('Connect');
      await wait(300);
    };
    await connect();
    await v.carry([tray.shares, 270], [80, 196]);
    await connect();
    assert.equal(await v.metCount(), 1);
    await v.touch(80, 190);
    await v.touch(tray.rsa, 270);
    await v.touch(tray.certificate, 270);
    await connect();
    await v.done(2);
    await v.touch(80, 190);
    await v.touch(tray.shares, 270);
    await v.touch(tray.signature, 270);
    await connect();
    await v.done(3);
  }],
  'the ratchet': [9, async (v) => {
    const wheel = [104, 112];
    const attacker = [244, 84];
    const send = async () => {
      await v.touch(104, 60);
      await wait(250);
    };
    await v.turn(wheel, 55, -90, -55);
    await v.turn(wheel, 55, 0, -60);
    await v.turn(wheel, 55, -90, 20);
    await v.carry(attacker, [110, 112]);
    await v.done(1);
    await send();
    await v.carry([316, 166], [110, 112]);
    await send();
    await v.done(2);
    await v.turn(wheel, 55, -90, 5);
    await v.touch(...attacker);
    await v.done(3);
  }],
  'envelope encryption': [10, async (v) => {
    const [record, plainKey, wrappedKey, bin, database, service] = [[58, 268], [150, 268], [238, 268], [320, 268], [60, 100], [298, 90]];
    const recordAt = (number) => [48 + ((number - 1) % 3) * 74, 62 + Math.floor((number - 1) / 3) * 62];
    await v.touch(...service);
    await wait(300);
    await v.carry(plainKey, database);
    assert.ok(await v.says('Never store the plain data key.'));
    await v.carry(plainKey, record);
    await v.carry(plainKey, bin);
    await v.carry(wrappedKey, database);
    await v.done(1);
    await v.touch(...recordAt(5));
    await v.press('One per', '.room-choice button');
    await v.touch(...recordAt(5));
    await v.done(2);
    await v.press('Rotate');
    await wait(700);
    assert.equal(await v.metCount(), 2);
    await v.press('New key');
    await v.done(3);
  }],
  'ten attacks': ['file/capstone%2Ffinal-challenge.md', async (v) => {
    const part = { files: [70, 82], passwords: [180, 82], connections: [290, 82], messages: [70, 178], updates: [180, 178], keys: [290, 178] };
    for (let turn = 1; turn <= 10; turn += 1) {
      const said = await v.page.evaluate(() => document.querySelector('dialog.room[open] .room-say').textContent.toLowerCase());
      const attack = ATTACKS.find(({ name }) => said.includes(`, ${name.toLowerCase()}.`));
      const strongest = Object.values(SETTINGS[attack.part].options).at(-1);
      await v.touch(...part[attack.part]);
      await v.press(strongest, '.house-options button');
      await v.press('Start the', '.room-button.is-main');
      await wait(300);
      await v.press(turn === 10 ? 'See the' : 'Next attack', '.room-button.is-main');
    }
    await v.page.waitFor(() => [...document.querySelectorAll('dialog.room[open] .room-seals li')].every((seal) => seal.classList.contains('is-met')));
  }],
};

describe('The rooms of the Encryption course', { concurrency: 4, skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
  let chrome;
  let server;
  let topicsDir;
  let baseUrl;

  before(async () => {
    topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-rooms-'));
    await fs.cp(TOPICS, topicsDir, { recursive: true, filter: (source) => path.basename(source) !== 'notes.json' });
    server = createAppServer({ topicsDir });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/`;
    chrome = await launchChrome();
  });
  after(async () => {
    await chrome?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(topicsDir, { recursive: true, force: true });
  });

  for (const [name, [where, walk]] of Object.entries(WALKS)) {
    test(`${name}: through the door, every task by finger, and back to the same line`, { timeout: 90_000 }, async (t) => {
      const lesson = typeof where === 'number' ? `lesson/${where}` : where;
      const page = await chrome.openPage(`${baseUrl}${COURSE}/${lesson}`, { phone: PHONE });
      t.after(() => page.close());
      await page.waitFor(() => document.querySelector('.door-go')?.textContent === 'Step inside');
      await page.tap('.door-go');
      await page.waitFor(() => Boolean(document.querySelector('dialog.room[open] .stage')));
      const top = await page.evaluate(() => window.scrollY);
      const { early, wide } = await page.evaluate(() => ({
        early: document.querySelectorAll('dialog.room[open] .is-met').length,
        wide: document.querySelector('dialog.room[open] .room-floor').scrollWidth > window.innerWidth,
      }));
      assert.deepEqual({ early, wide }, { early: 0, wide: false });

      await walk(visitor(page));

      await page.tap(inRoom('.room-exit'));
      await page.waitFor(() => !document.querySelector('dialog[open]'));
      const back = await page.evaluate(() => ({ top: window.scrollY, door: document.querySelector('.door-go').textContent, focus: document.activeElement.className }));
      assert.equal(back.door, 'Go in again');
      assert.ok(Math.abs(back.top - top) < 2, `left at ${top}, came back to ${back.top}`);
      assert.match(back.focus, /\bdoor\b/);
    });
  }
});
