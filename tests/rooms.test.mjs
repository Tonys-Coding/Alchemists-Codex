import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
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
  'three sealed boxes': [1, async (v) => {
    const tool = { book: [66, 292], key: [180, 292], stamp: [294, 292] };
    const boxes = [66, 180, 294];
    for (const x of boxes) if ((await v.metCount()) < 1) await v.carry(tool.book, [x, 150]);
    await v.done(1);
    // Touching the tool and then the box does the same as carrying it.
    for (const x of boxes) {
      if ((await v.metCount()) > 1) break;
      await v.touch(...tool.key);
      await v.touch(x, 190);
    }
    await v.done(2);
    const canGuess = () => v.page.evaluate(() => Boolean(document.querySelector('dialog.room[open] .room-guesses button:enabled')));
    for (const x of boxes) if (!(await canGuess())) await v.carry(tool.stamp, [x, 150]);
    while ((await v.metCount()) < 3 && (await canGuess())) await v.press('', '.room-guesses button:enabled');
    await v.done(3);
  }],
  'the brass wheel': [2, async (v) => {
    const solve = async () => {
      for (let i = 0; i < 26; i += 1) {
        if (await v.page.evaluate(() => document.querySelector('dialog.room[open] .skyline').classList.contains('is-match'))) return;
        await v.press('One on');
      }
    };
    await v.turn([180, 126], 68, -90, -20);
    await solve();
    await v.done(1);
    await solve();
    await v.press('Lift');
    await v.done(2);
    await solve();
    for (const dial of ['Second', 'Third']) {
      await v.press(dial, '.room-dials button');
      await solve();
    }
    await v.done(3);
  }],
  'the ink machine': [3, async (v) => {
    await v.touch(290, 58);
    for (const round of [1, 2, 3, 4, 6, 8]) if ((await v.metCount()) < 1) await v.slide(round);
    await v.done(1);
    await v.touch(262, 182);
    await v.slide(30);
    await v.done(2);
    await v.touch(262, 182);
    await v.slide(20);
    if ((await v.metCount()) < 3) {
      await v.slide(0);
      await v.press('Run all');
    }
    await v.done(3);
  }],
  'the locked picture': [4, async (v) => {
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
    await v.press('Numbered', '.room-choice button');
    await v.done(2);
    await v.press('A new', '.room-choice button');
    await v.press('The same', '.room-choice button');
    await v.done(3);
    await draw(1, [[0.3, 0.5], [0.6, 0.6]]);
    await v.press('Open it');
    await v.press('Check', '.room-choice button');
    await v.press('Open it');
    await v.done(4);
  }],
  'the stamping machine': [5, async (v) => {
    const turnOut = async (count) => {
      for (let i = 0; i < 5 && (await v.metCount()) < count; i += 1) {
        await v.press('Turn it');
        await wait(500);
      }
    };
    await v.turn([292, 126], 48, -70, 180);
    await turnOut(1);
    await v.done(1);
    await v.press('One for each', '.room-choice button');
    await turnOut(2);
    await v.done(2);
    for (const cost of [3, 8, 13, 9]) if ((await v.metCount()) < 3) await v.slide(cost);
    await v.done(3);
  }],
  'paint across the table': [6, async (v) => {
    const mix = async () => {
      await v.carry([40, 205], [98, 190]);
      await wait(250);
      await v.carry([98, 205], [262, 190]);
      await wait(250);
      await v.carry([40, 205], [98, 190]);
      await wait(250);
    };
    await mix();
    await v.done(1);
    // Eve has the open colors and both glasses. No mix of them is the shared one.
    await v.touch(180, 275);
    await v.touch(290, 275);
    await v.carry([70, 275], [150, 150]);
    await v.press('Empty');
    await v.carry([180, 275], [150, 150]);
    for (let i = 0; i < 3 && (await v.metCount()) < 2; i += 1) await v.touch(290, 275);
    await v.done(2);
    await mix();
    await v.done(3);
  }],
  'the wax seal': [7, async (v) => {
    const seal = await v.page.evaluate(() => {
      const { left, top, width, height } = document.querySelector('dialog.room[open] .letter-seal').getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    });
    await v.page.drag([seal], { hold: 1100 });
    await v.done(1);
    // One changed word cracks it, and going round to the first word again makes it whole.
    await v.press('ten', '.letter-word');
    assert.ok(await v.says('Cracked.'));
    for (let i = 0; i < 4 && (await v.metCount()) < 2; i += 1) await v.press('', '.letter-word.is-changed');
    await v.done(2);
    let from = [180, 172];
    for (const letter of [[92, 112], [268, 112], [92, 254], [268, 254]]) {
      await v.carry(from, letter);
      from = letter;
      const said = await v.page.evaluate(() => document.querySelector('dialog.room[open] .room-say').textContent);
      if (/fits every word.*vouches/.test(said)) break;
    }
    await v.press('This one');
    await v.done(3);
  }],
  'the front door': [8, async (v) => {
    const tray = { oldkey: 38, letter: 109, homemade: 180, share: 251, seal: 322 };
    const say = async () => {
      await v.press('Say the');
      await wait(250);
    };
    await say();
    await v.done(1);
    await v.carry([tray.homemade, 270], [80, 196]);
    await say();
    await v.touch(80, 190);
    await v.carry([tray.share, 270], [180, 196]);
    await say();
    await v.done(2);
    // A copied letter gets in, an old key is recorded, and only a fresh share with a seal over it holds.
    await v.touch(tray.letter, 270);
    await say();
    await v.touch(180, 190);
    await v.touch(tray.oldkey, 270);
    await say();
    assert.equal(await v.metCount(), 2);
    await v.touch(180, 190);
    await v.touch(tray.share, 270);
    await v.touch(tray.seal, 270);
    await say();
    await v.done(3);
  }],
  'the wheel that won’t turn back': [9, async (v) => {
    const wheel = [104, 112];
    const send = async () => {
      await v.touch(104, 60);
      await wait(250);
    };
    await v.turn(wheel, 55, -90, -55);
    await v.turn(wheel, 55, 0, -60);
    await v.turn(wheel, 55, -90, 20);
    await v.carry([262, 84], [110, 112]);
    await v.done(1);
    await send();
    await v.carry([318, 168], [110, 112]);
    await send();
    await v.done(2);
    await v.turn(wheel, 55, -90, 5);
    await v.touch(262, 84);
    await v.done(3);
  }],
  'the vault': [10, async (v) => {
    const chest = (number) => [48 + ((number - 1) % 3) * 74, 62 + Math.floor((number - 1) / 3) * 66];
    const lockAgain = async (...numbers) => {
      for (const number of numbers) await v.touch(...chest(number));
    };
    const main = async (text) => {
      await v.press(text, '.room-button.is-main');
      await wait(900);
    };
    await main('Open');
    await main('Let night');
    await v.done(1);
    await v.carry([64, 266], [300, 196]);
    await v.press('One for each', '.room-choice button');
    await main('Open');
    await main('Let night');
    await v.carry([180, 266], chest(4));
    await lockAgain(1, 3, 5);
    await main('Let night');
    await v.done(2);
    await v.touch(300, 140);
    await lockAgain(6, 8, 9);
    await main('Let night');
    for (let i = 0; i < 2; i += 1) {
      await lockAgain(2, 7);
      await main('Let night');
    }
    await v.touch(300, 192);
    await main('Let night');
    await v.done(3);
  }],
  'ten thieves': ['file/capstone%2Ften-thieves.md', async (v) => {
    const part = { line: [70, 82], passwords: [180, 82], messages: [290, 82], files: [70, 178], updates: [180, 178], keys: [290, 178] };
    const answers = {
      Reader: ['files', 'AES-GCM'], Counter: ['files', 'AES-GCM'], Guesser: ['files', 'AES-GCM'], Meddler: ['files', 'AES-GCM'], Table: ['passwords', 'Salted'],
      Listener: ['line', 'TLS 1.3'], 'Go-between': ['line', 'TLS 1.3'], Forger: ['updates', 'signature'], Patient: ['messages', 'ratchet'], Code: ['keys', 'In a vault'],
    };
    for (let night = 1; night <= 10; night += 1) {
      const name = await v.page.evaluate((names) => names.find((word) => document.querySelector('dialog.room[open]').innerText.includes(`The ${word}`)), Object.keys(answers));
      const [where, what] = answers[name];
      await v.touch(...part[where]);
      await v.press(what, '.house-options button');
      await v.press('Let them', '.room-button.is-main');
      await wait(300);
      await v.press(night === 10 ? 'See how' : 'Next thief', '.room-button.is-main');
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
