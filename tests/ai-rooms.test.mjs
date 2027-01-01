import assert from 'node:assert/strict';
import { wait, walkRooms } from './room-visitor.mjs';

/** Touch something in the picture by its name for screen readers. */
async function touchNamed(v, name) {
  const at = await v.page.evaluate((label) => {
    const box = [...document.querySelectorAll('dialog.room[open] .stage [aria-label]')].find((el) => el.getAttribute('aria-label') === label)?.getBoundingClientRect();
    return box && { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }, name);
  assert.ok(at, `nothing called “${name}”`);
  await v.page.drag([at]);
  await wait(120);
}

/** Press a button again and again until this many tasks are done. */
async function pressUntil(v, text, count, most, pauseFor = 300) {
  for (let i = 0; i < most && (await v.metCount()) < count; i += 1) {
    await v.press(text);
    await wait(pauseFor);
  }
}

const choose = (v, text) => v.press(text, '.room-choice button');

const WALKS = {
  'a small network': [1, async (v) => {
    await v.press('Write some names');
    await v.done(1);
    await v.turn([282, 86], 44, -90, 270);
    assert.equal(await v.metCount(), 1, 'one turn of the wheel is not enough');
    await v.turn([282, 86], 44, -90, 1710);
    await wait(700);
    await v.done(2);
    await v.press('', '.letter-pick');
    await pressUntil(v, 'Let chance decide', 3, 16, 60);
    await v.done(3);
  }],
  'letters, joins, and a full window': [2, async (v) => {
    for (const pair of ['i, in sing', 'in, in sing', 'r, in string', 's, in string']) {
      await touchNamed(v, pair);
      await v.press('Join');
    }
    await v.done(1);
    await v.press('stringing');
    await v.press('zither');
    await v.done(2);
    const pack = async (...places) => {
      for (const i of places) await v.carry([98, 54 + i * 45], [276, 150]);
    };
    await pack(0, 0, 0, 0, 1);
    await v.press('Ask');
    await wait(900);
    if ((await v.metCount()) < 3) {
      await v.press('Summarize');
      await pack(0, 0, 0);
      await v.press('Ask');
      await wait(900);
    }
    await v.done(3);
  }],
  'the arrow of attention': [3, async (v) => {
    const tip = ([x, y]) => [124 + x * 17, 168 - y * 17];
    let arrow = [-0.9, 1.6];
    const aim = async (to) => {
      await v.carry(tip(arrow), tip(to));
      arrow = to;
    };
    await aim([3.2, 0.3]);
    await v.done(1);
    await aim([0.1, 0.1]);
    await aim([5.9, 0.3]);
    await v.done(2);
    const swap = async () => {
      await v.carry([66, 62], [294, 62]);
      await wait(700);
    };
    await swap();
    assert.equal(await v.metCount(), 2, 'without places, the order makes no difference');
    await choose(v, 'Added');
    await swap();
    await v.done(3);
  }],
  'temperature and the draw': [4, async (v) => {
    await v.slide(0.3);
    await v.slide(2);
    await v.done(1);
    await pressUntil(v, 'Draw 50', 2, 20);
    await v.done(2);
    await v.carry([348, 100], [240, 100]);
    await v.slide(1.6);
    await v.press('Draw 50');
    await wait(700);
    await v.done(3);
  }],
  'the map of words': [6, async (v) => {
    const place = (i, x, y) => v.carry([66 + i * 114, 310], [x, 4 + y * 0.92]);
    await place(0, 300, 200);
    assert.equal(await v.metCount(), 0, 'that is far from its neighbors');
    await place(0, 48, 126);
    await place(1, 314, 104);
    await place(2, 58, 272);
    await v.done(1);
    await v.press('letters');
    await v.slide(0.1);
    await v.slide(0.5);
    await v.done(2);
    await v.touch(170, 4 + 181 * 0.92);
    await v.touch(135, 4 + 185 * 0.92);
    await v.done(3);
  }],
  'cutting the handbook': [7, async (v) => {
    const cut = (line) => v.touch(150, 30 + line * 24);
    await cut(5);
    await v.done(1);
    for (const line of [1, 3, 7, 8]) await cut(line);
    await v.done(2);
    await v.carry([20 + (0.05 / 0.5) * 320, 120], [20 + (0.27 / 0.5) * 320, 120]);
    await v.done(3);
  }],
  'gates over the belt': [8, async (v) => {
    const spots = [112, 180, 248];
    const run = async () => {
      await v.press('Let the belt run');
      await wait(1500);
    };
    await run();
    await v.done(1);
    for (const [gate, spot] of [[180, 0], [62, 1], [298, 2]]) await v.carry([gate, 292], [spots[spot], 106]);
    await run();
    assert.equal(await v.metCount(), 1, 'the gates stand in the wrong order');
    await v.carry([spots[0], 106], [spots[1], 106]);
    await run();
    await v.done(2);
    await v.press('Ask');
    await wait(900);
    await choose(v, 'Four');
    await v.press('Ask');
    await wait(900);
    await v.done(3);
  }],
  'a receipt, shrunk': [10, async (v) => {
    await v.slide(20);
    await v.done(1);
    await v.slide(100);
    await v.carry([152, 222], [122, 60]);
    await v.carry([60, 46], [90, 158]);
    await v.slide(40);
    await v.done(2);
    const corner = await v.page.evaluate(() => {
      const box = document.querySelector('dialog.room[open] .stage [aria-label^=Corner]').getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    await v.page.drag(Array.from({ length: 9 }, (_, i) => ({ x: corner.x - i * 2.5, y: corner.y + i * 4.75 })));
    await v.slide(60);
    await v.done(3);
  }],
  'training past the best moment': [11, async (v) => {
    const pull = (from, to) => v.carry([34 + (310 * from) / 80, 190], [34 + (310 * to) / 80, 190]);
    await pull(0, 19);
    await v.done(1);
    await pull(19, 80);
    await v.done(2);
    await v.press('from here');
    assert.equal(await v.metCount(), 2, '400 passes are far too many');
    await pull(80, 21);
    await v.press('from here');
    await v.done(3);
  }],
  'strings to the sources': [12, async (v) => {
    const tie = (claim, source) => v.carry([100, 62 + claim * 62], [280, 56 + source * 54]);
    for (const [claim, source] of [[0, 0], [1, 2], [2, 4], [3, 1]]) await tie(claim, source);
    await v.done(1);
    await pressUntil(v, 'Run the test', 2, 40, 60);
    await v.done(2);
    await v.slide(6);
    await pressUntil(v, 'ten', 3, 12, 400); // chance decides, and now and then one of the ten lands outside
    await v.done(3);
  }],
  'three pipes': [13, async (v) => {
    await v.press('Send in the letter');
    await wait(500);
    await v.done(1);
    await pressUntil(v, '20', 2, 12);
    await v.done(2);
    await v.touch(238, 97);
    await v.press('200');
    await wait(300);
    await v.done(3);
  }],
  'blocks, steps, and a line for the router': [14, async (v) => {
    await v.carry([100, 50], [100, 300]);
    await v.page.evaluate(() => document.querySelector('dialog.room[open] [data-key=block-question]').scrollIntoView({ block: 'nearest' }));
    const from = await v.page.evaluate(() => {
      const box = document.querySelector('dialog.room[open] [data-key=block-question]').getBoundingClientRect();
      return { x: box.left + 60, y: box.top + box.height / 2 };
    });
    await v.page.drag(Array.from({ length: 12 }, (_, i) => ({ x: from.x, y: from.y + i * 14 })));
    await wait(200);
    await v.done(1);
    const x = (ms) => 14 + (ms * 332) / 1650 + 30;
    const move = (row, start, end) => v.carry([x(start), 85 + row * 53], [x(end), 85 + row * 53]);
    await move(1, 100, 0);
    await move(2, 500, 100);
    await move(3, 800, 400);
    await choose(v, 'Word');
    await v.done(2);
    await v.carry([20, 54], [180, 54]);
    await v.done(3);
  }],
  'the broken part': ['file/capstone%2Ffinal-challenge.md', async (v) => {
    const look = (from, to) => v.carry([88, 34 + from * 52], [88, 34 + to * 52]);
    await v.press('Repair');
    assert.equal(await v.metCount(), 0, 'the last part only shows the mistake');
    await look(5, 1);
    await v.press('Repair');
    await v.done(1);
    await look(5, 4);
    await v.press('Repair');
    await v.done(2);
    await look(5, 1);
    await v.press('Repair');
    await v.done(3);
  }],
};

walkRooms('The rooms of the Modern AI course', 'artificial-intelligence/modern-ai-concepts', WALKS);
