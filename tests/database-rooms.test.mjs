import assert from 'node:assert/strict';
import { wait, walkRooms } from './room-visitor.mjs';

/** Touch something in the picture by its name for screen readers, or by its key. Leaves are counted from the left. */
async function touchNamed(v, selector, index = 0) {
  const at = await v.page.evaluate((target, n) => {
    const found = [...document.querySelectorAll(`dialog.room[open] .stage ${target}`)].map((el) => el.getBoundingClientRect()).filter((box) => box.width);
    const box = found.sort((a, b) => a.left - b.left)[n];
    return box && { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }, selector, index);
  assert.ok(at, `nothing called ${selector} (${index})`);
  await v.page.drag([at]);
  await wait(200);
}

const press = async (v, ...names) => {
  for (const name of names) await v.press(name, '.room-bench button');
};

const WALKS = {
  'one big table, or four': [3, async (v) => {
    // Ana's email stands in three rows, and only changing all of them keeps the table right.
    for (const y of [107, 167, 137, 197]) await v.touch(168, y);
    await press(v, 'Delete order');
    await v.done(1);
    const waiting = (i) => [64 + (i % 3) * 116, 22 + Math.floor(i / 3) * 31];
    const tables = { customers: [90, 170], products: [270, 170], orders: [90, 280], items: [270, 280] };
    await v.carry(waiting(1), tables.customers);
    assert.equal(await v.metCount(), 1);
    for (const [i, home] of ['customers', 'items', 'customers', 'products', 'orders', 'items', 'products'].entries()) await v.carry(waiting(i), tables[home]);
    await v.done(2);
    await v.touch(130, 59);
    await press(v, 'Delete order');
    await v.done(3);
  }],
  'a query, part by part': [4, async (v) => {
    const customer = (i) => [76, 62 + i * 66];
    const order = (i) => [290, 52 + i * 56];
    await v.carry(order(0), customer(1));
    assert.equal(await v.metCount(), 0, 'the key does not match');
    await v.carry(order(0), customer(0));
    await v.carry(order(1), customer(1));
    await press(v, 'Match the rest');
    await v.done(1);
    await press(v, 'WHERE', 'GROUP', 'ORDER');
    await v.done(2);
    await press(v, 'LEFT JOIN');
    await v.done(3);
  }],
  'pages and the cache': [5, async (v) => {
    const load = async (...pages) => {
      for (const page of pages) {
        await v.touch(48 + (page % 4) * 88, 172 + Math.floor(page / 4) * 102);
        await wait(250);
      }
    };
    await load(5, 2, 2);
    await v.done(1);
    await wait(300);
    await load(2);
    await press(v, 'average');
    await load(0, 1);
    await press(v, 'Load the rest');
    await wait(1700);
    await press(v, 'Columns');
    await load(6, 7);
    await press(v, 'order 1006');
    await load(0, 2, 4, 6);
    await v.done(2);
    const run = async () => {
      await press(v, 'Run');
      await wait(1900);
    };
    await run();
    await run();
    assert.equal(await v.metCount(), 2, 'a small cache pushes out what it needs next');
    await v.slide(8);
    await run();
    await run();
    await v.done(3);
  }],
  'a B-tree': [6, async (v) => {
    const open = async (...pages) => {
      for (const [kind, index] of pages) {
        await touchNamed(v, `[aria-label^="${kind}"]`, index);
        await wait(400);
      }
    };
    await open(['Root', 0], ['Branch', 2], ['Leaf', 7]);
    await wait(1400);
    await open(['Root', 0], ['Branch', 0], ['Leaf', 2]);
    await v.done(1);
    await wait(400);
    await open(['Root', 0], ['Branch', 1], ['Leaf', 4], ['Leaf', 5]);
    await v.done(2);
    await wait(500);
    for (let i = 0; i < 9 && (await v.metCount()) < 3; i += 1) {
      const leaf = await v.page.evaluate(() => {
        const stage = document.querySelector('dialog.room[open] .stage');
        const key = Number(stage.textContent.match(/order (\d+)/)[1]);
        const signs = [...stage.querySelectorAll('[aria-label^="Root"], [aria-label^="Branch"]')].flatMap((el) => el.getAttribute('aria-label').match(/\d+/g).map(Number));
        return signs.filter((sign) => key >= sign).length;
      });
      await open(['Leaf', leaf]);
    }
    await v.done(3);
  }],
  'an LSM-tree': [7, async (v) => {
    const write = async (name = 'Write') => {
      await press(v, name);
      await wait(1100);
    };
    for (let i = 0; i < 3; i += 1) await write();
    await v.done(1);
    await wait(1100);
    const [memtable, newest, oldest] = [[92, 62], [63, 222], [180, 222]];
    for (const place of [oldest, memtable, oldest, newest, memtable, newest, oldest]) await v.touch(...place);
    await v.done(2);
    await write('Delete');
    await write('Write 1006');
    await wait(1100);
    await write('Merge');
    await v.done(3);
  }],
  'the query planner': [8, async (v) => {
    const at = (percent) => [44 + (304 * (Math.log10(percent) + 3)) / 5, 282];
    const share = (from, to) => v.carry(at(from), at(to));
    await share(0.01, 5);
    await press(v, 'Check');
    await wait(1500);
    await share(5, 80);
    await v.done(1);
    await share(0.01, 0.2);
    await share(0.2, 30);
    await share(30, 2.4);
    await v.done(2);
    await share(0.1, 2);
    await share(2, 85);
    await press(v, 'Update');
    await v.done(3);
  }],
  'the write-ahead log': [9, async (v) => {
    const go = async (times) => {
      for (let i = 0; i < times; i += 1) await touchBench(v);
    };
    await go(1);
    // The button that is pressed goes away, and someone who works with keys lands on the one that takes its place.
    await v.page.evaluate(() => {
      const button = [...document.querySelectorAll('dialog.room[open] .room-bench button')].find((el) => el.textContent.includes('Cut'));
      button.focus();
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      button.click();
    });
    await v.page.waitFor(() => document.activeElement.closest('.room-bench') && document.activeElement.textContent.includes('Restart'));
    assert.equal(await v.metCount(), 0, 'nothing had reached the disk');
    await go(6);
    await press(v, 'Cut');
    await go(1);
    await v.done(1);
    await go(2);
    await press(v, 'Cut');
    await go(5);
    await press(v, 'Cut');
    await go(1);
    await v.done(2);
    await press(v, 'Replay', 'Replay', 'Skip', 'Replay', 'Replay', 'Skip');
    await v.done(3);
  }],
  'two shoppers, one lamp': [10, async (v) => {
    const step = async (...who) => {
      for (const name of who) await touchNamed(v, `[data-key="${name}"]`);
    };
    await step('ana', 'ben', 'ana', 'ana', 'ben', 'ben');
    await v.done(1);
    await step('ana', 'ben', 'ana');
    await press(v, 'FOR UPDATE');
    await step('ben', 'ana', 'ben', 'ben', 'ben', 'ana');
    await v.done(2);
    await step('ana', 'ben', 'ana', 'ben');
    assert.ok(await v.says('deadlock'));
    await step('ana', 'ana');
    await press(v, 'Lamp first');
    await step('ana', 'ben', 'ana', 'ana', 'ben', 'ben', 'ben');
    await v.done(3);
  }],
  'isolation levels': [11, async (v) => {
    const at = (time, y) => [24 + time * 3.12, y];
    await v.carry(at(88, 154), at(12, 154));
    assert.equal(await v.metCount(), 0, 'both reads come after the commit');
    await v.carry(at(12, 154), at(50, 154));
    await v.done(1);
    await press(v, 'Serializable');
    await v.done(2);
    await v.carry(at(77, 166), at(55, 166));
    await press(v, 'Read Committed', 'Serializable');
    await v.done(3);
  }],
  'copies and shards': [12, async (v) => {
    const machines = [[66, 150], [180, 150], [294, 150]];
    const pick = async (group, value) => {
      const at = await v.page.evaluate((name, text) => {
        const box = [...document.querySelectorAll('dialog.room[open] :is([role="radiogroup"], [role="group"], fieldset)')]
          .find((el) => el.getClientRects().length && (el.getAttribute('aria-label') || el.textContent).includes(name));
        const { left, top, width, height } = [...box.querySelectorAll('button')].find((el) => el.textContent.trim() === text).getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      }, group, value);
      await v.page.drag([at]);
      await wait(200);
    };
    await v.touch(80, 236);
    await press(v, 'Change the price');
    await v.touch(80, 236);
    await press(v, 'Let a moment');
    await v.touch(180, 66);
    await v.done(1);
    await v.touch(...machines[0]);
    await v.touch(...machines[1]);
    await pick('per write', '2');
    await pick('per read', '2');
    for (const i of [0, 1, 2, 0]) await v.touch(...machines[i]);
    await v.done(2);
    // Date, country, and order ID each fail at one of the two things. The customer does both.
    for (const key of [3, 0, 2, 1]) {
      if ((await v.metCount()) > 2) break;
      await v.carry([51 + 86 * key, 44], [180, 118]);
      await wait(1100);
    }
    await v.done(3);
  }],
  'the whole database': ['file/capstone%2Ffinal-challenge.md', async (v) => {
    const parts = { planner: [66, 124], index: [180, 124], locks: [294, 124], memory: [112, 206], log: [248, 206], disk: [112, 288], follower: [248, 288] };
    const visit = async (...names) => {
      for (const name of names) {
        await v.touch(...parts[name]);
        await wait(200);
      }
    };
    await visit('disk', 'planner', 'planner', 'index', 'memory', 'disk');
    await press(v, 'Next request');
    await visit('planner', 'index', 'memory');
    await press(v, 'Next request');
    await visit('planner', 'memory', 'disk');
    await v.done(1);
    await visit('planner', 'index', 'memory', 'locks', 'memory', 'log', 'follower');
    await v.done(2);
    await visit('log', 'disk');
    await press(v, 'Next request');
    await visit('follower');
    await press(v, 'Next request');
    await visit('planner', 'index', 'memory', 'disk');
    await v.done(3);
  }],
};

/** Press the main button of the bench, whatever it says at the moment. */
async function touchBench(v) {
  const at = await v.page.evaluate(() => {
    const button = [...document.querySelectorAll('dialog.room[open] .room-bench button')].find((el) => el.getClientRects().length);
    const { left, top, width, height } = button.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  });
  await v.page.drag([at]);
  await wait(150);
}

walkRooms('The rooms of the Databases course', 'databases/how-databases-work', WALKS);
