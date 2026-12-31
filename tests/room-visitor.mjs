/** Walks through labs that have a room of their own, with the moves a finger would make. */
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
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
        const input = [...document.querySelectorAll('dialog.room[open] .room-slide')].find((slide) => slide.getClientRects().length);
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

/** One test for each walk. `walks` holds, by name, where the lab is (a lesson's number or a page) and how to get through it. */
export function walkRooms(title, course, walks) {
  describe(title, { concurrency: 4, skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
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

    for (const [name, [where, walk]] of Object.entries(walks)) {
      test(`${name}: through the door, every task by finger, and back to the same line`, { timeout: 90_000 }, async (t) => {
        const lesson = typeof where === 'number' ? `lesson/${where}` : where;
        const page = await chrome.openPage(`${baseUrl}#/${course}/${lesson}`, { phone: PHONE });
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
}
