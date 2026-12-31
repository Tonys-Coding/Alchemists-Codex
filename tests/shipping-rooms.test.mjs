import assert from 'node:assert/strict';
import { wait, walkRooms } from './room-visitor.mjs';

const choose = (v, text) => v.press(text, '.room-choice button');
const run = async (v, text, pauseFor) => {
  await v.press(text);
  await wait(pauseFor);
};
const notYet = async (v, count, why) => assert.equal(await v.metCount(), count, why);

/** What a handle in the picture stands at, for screen readers. */
const valueOf = (v, selector, index = 0) =>
  v.page.evaluate((target, i) => Number(document.querySelectorAll(`dialog.room[open] ${target}`)[i].getAttribute('aria-valuenow')), selector, index);

/** Bring a pin near its place on the ruler, and then to the exact cent on the large scale below. */
async function placePin(v, index, from, cents) {
  const x = (value) => 20 + (value / 14_000) * 320;
  await v.carry([x(from), 42], [x(cents), 42]);
  for (let i = 0; i < 30; i += 1) {
    const off = (await valueOf(v, '.pin', index)) - cents;
    if (!off) return;
    await v.carry([180, 150], [180 + Math.max(-10, Math.min(10, off)) * 13, 150]);
  }
  assert.fail(`the pin never got to ${cents}`);
}

const WALKS = {
  'a discount that costs more': [1, async (v) => {
    const x = (off) => 46 + (296 * off) / 30;
    await v.carry([x(0), 206], [x(2), 210]);
    await notYet(v, 0, '2% off is still a saving');
    await v.carry([x(2), 206], [x(4), 210]);
    await v.done(1);
    await v.carry([306, 88], [60, 92]);
    await v.done(2);
    for (const [left, top] of [[302, 46], [302, 132], [180, 200], [276, 280], [84, 280]]) await v.touch(left, top);
    await v.done(3);
  }],
  'five broken versions': [2, async (v) => {
    await placePin(v, 0, 6400, 2000);
    await v.done(1);
    await v.carry([20 + (2000 / 14_000) * 320, 42], [20 + (12_000 / 14_000) * 320, 42]);
    await v.carry([180, 150], [115, 150]);
    await v.done(2);
    await placePin(v, 1, 6400, 2000);
    await v.touch(20 + (12_000 / 14_000) * 320, 42);
    await v.carry([180, 150], [115, 150]);
    await v.done(3);
  }],
  'how long a test should be': [3, async (v) => {
    await run(v, 'Run', 1500);
    await notYet(v, 0, 'the whole app shows the mistake, and not where it is');
    await v.carry([8, 96], [148, 96]);
    await v.carry([352, 96], [212, 96]);
    await run(v, 'Run', 700);
    await v.done(1);
    await v.carry([8, 96], [218, 96]);
    await run(v, 'Run', 900);
    await v.done(2);
    await choose(v, 'Ten');
    await v.carry([8, 96], [148, 96]);
    await v.carry([352, 96], [212, 96]);
    await v.press('Add');
    await v.carry([148, 96], [8, 96]);
    await v.carry([212, 96], [352, 96]);
    await choose(v, 'One');
    await v.press('Add');
    await v.done(3);
  }],
  'an honest fake': [4, async (v) => {
    await v.turn([116, 162], 62, 150, 630);
    await v.press('back');
    await v.done(1);
    const x = (cents) => 30 + ((cents - 1) / 99) * 300;
    let at = 20;
    for (const cents of [60, 30, 45, 52, 48, 50, 49]) {
      await v.carry([x(at), 214], [x(cents), 214]);
      at = cents;
      await v.press('Send');
    }
    await v.done(2);
    await run(v, 'Ask', 1000);
    await notYet(v, 2, 'the fake says yes to everything');
    const gap = (i) => 19 + i * 46;
    await v.carry([gap(0), 230], [gap(2), 230]);
    await v.carry([gap(7) - 6, 230], [gap(6) - 6, 230]);
    await run(v, 'Ask', 1000);
    await v.done(3);
  }],
  'fifty runs of one test': [5, async (v) => {
    const x = (ms, scale = 900) => 22 + (ms / scale) * 318;
    await v.carry([x(200), 32], [x(830), 32]);
    await v.done(1);
    await choose(v, 'Until');
    await wait(300);
    await v.done(2);
    await v.carry([x(2800, 3000), 32], [x(500, 3000), 32]);
    await notYet(v, 2, 'half a second is too short for slow answers');
    await v.carry([x(500, 3000), 32], [x(1500, 3000), 32]);
    await v.done(3);
  }],
  'two branches, one file': [6, async (v) => {
    const y = (line) => 65 + line * 52;
    const [mine, theirs] = [60, 300];
    const take = (side, line) => v.carry([side, y(line)], [180, y(line)]);
    await take(mine, 0);
    await take(theirs, 1);
    await v.touch(theirs, y(3));
    await take(mine, 4);
    await v.done(1);
    await take(mine, 0);
    await take(theirs, 2);
    await v.done(2);
    await run(v, 'Run', 1800);
    await notYet(v, 2, 'merged without a conflict, and broken');
    await v.touch(150, 212);
    await run(v, 'Run', 2200);
    await v.done(3);
  }],
  'where a value comes from': [7, async (v) => {
    const LINES = {
      send: ["send('/order', { items, total });", 66],
      open: ['function placeOrder(request) {', 166],
      take: ['  const { items, total } = request;', 198],
      charge: ['  charge(total);', 230],
    };
    const word = (line, name) => [18 + (LINES[line][0].indexOf(name) + name.length / 2) * 7.5, LINES[line][1]];
    await v.carry(word('charge', 'total'), word('take', 'total'));
    await v.touch(...word('take', 'request'));
    await v.carry(word('take', 'request'), word('open', 'request'));
    await v.carry(word('open', 'request'), word('send', 'total'));
    await v.done(1);
    await v.carry([121, 164], [121, 264]);
    await run(v, 'Send', 1000);
    await v.done(2);
    await v.carry([121, 72], [121, 130]);
    await run(v, 'Send', 1000);
    await notYet(v, 2, 'the shop owes the customer money');
    await v.press('Check');
    await run(v, 'Send', 1300);
    if ((await v.metCount()) < 3) {
      await v.carry([121, 72], [121, 24]);
      await run(v, 'Send', 1000);
    }
    await v.done(3);
  }],
  'the road to the release': [8, async (v) => {
    const x = (seconds) => 16 + (seconds * 328) / 300;
    await run(v, 'Send', 2900);
    await notYet(v, 0, 'one after another takes too long');
    await v.carry([x(150), 64], [x(120), 120]);
    await v.carry([x(90), 64], [x(60), 176]);
    await run(v, 'Send', 2500);
    await v.done(1);
    await run(v, 'Send', 2500);
    await notYet(v, 1, 'the release didn’t wait for the browser tests');
    await v.carry([x(75), 236], [x(120), 120]);
    await run(v, 'Send', 2500);
    await v.done(2);
    await choose(v, 'Keep');
    await v.carry([x(66), 64], [x(6), 64]);
    await run(v, 'Send', 2500);
    await v.done(3);
  }],
  'how many people are enough': [9, async (v) => {
    const y = (stop) => 160 - stop * 24;
    const lever = (from, to) => v.carry([34, y(from)], [34, y(to)]);
    const hour = () => run(v, 'hour', 1300);
    await lever(0, 1);
    await hour();
    await v.press('Take');
    await v.done(1);
    await lever(0, 1);
    await hour();
    await v.press('Take');
    await notYet(v, 1, '20 people can’t show a small drop');
    await lever(1, 3);
    await hour();
    await v.press('Take');
    await v.done(2);
    await lever(0, 3);
    await hour();
    await hour();
    await v.press('Give');
    await v.done(3);
  }],
  'the way back stays open': [11, async (v) => {
    const y = (step) => 48 + step * 34;
    await v.press('Rename');
    await v.press('back');
    await v.done(1);
    const order = ['add', 'both', 'copy', 'read', 'stop', 'drop'];
    for (const [to, name] of order.entries()) {
      const label = await v.page.evaluate((key) => document.querySelector(`dialog.room[open] [data-key="step-${key}"]`).getAttribute('aria-label'), name);
      const from = Number(label.match(/Step (\d)/)[1]) - 1;
      if (from !== to) await v.carry([120, y(from)], [120, y(to) - 4]);
    }
    await run(v, 'Carry', 3300);
    await v.done(2);
    const x = (step) => 30 + (step / 6) * 158;
    await v.carry([x(0), 292], [x(6), 292]);
    await v.press('back');
    await notYet(v, 2, 'too late: the old column is gone');
    await v.carry([x(6), 292], [x(4), 292]);
    await v.press('back');
    await notYet(v, 2, 'it works from here, but is there a later step?');
    await v.carry([x(4), 292], [x(5), 292]);
    await v.press('back');
    await v.done(3);
  }],
  'layers with holes': [12, async (v) => {
    const y = (layer) => 57 + layer * 40;
    const push = (layer) => v.carry([33, y(layer)], [351, y(layer)]);
    const fall = () => run(v, 'fall', 1900);
    await push(0);
    await fall();
    await notYet(v, 0, 'one layer has too many holes');
    await push(3);
    await fall();
    await v.done(1);
    await push(1);
    await fall();
    await v.done(2);
    await v.carry([351, y(3)], [33, y(3)]);
    await v.touch(280, 249);
    await notYet(v, 2, 'noticing quickly isn’t enough');
    await v.touch(280, 285);
    await v.done(3);
  }],
  'the alarm': ['file/capstone%2Ffinal-challenge.md', async (v) => {
    await v.carry([298, 278], [298, 310]);
    await notYet(v, 0, 'this one doesn’t bring the old version back');
    await v.carry([180, 278], [180, 310]);
    await v.done(1);
    const change = (n) => {
      const [row, column] = [Math.floor((n - 1) / 8), (n - 1) % 8];
      return [34 + (row % 2 ? 7 - column : column) * 42, 66 + row * 52];
    };
    let [good, bad, at] = [1, 32, 4];
    while (bad - good > 1) {
      const middle = Math.floor((good + bad) / 2);
      await v.carry(change(at), change(middle));
      at = middle;
      await v.press('Test');
      if (await v.says('still fine')) good = middle;
      else bad = middle;
    }
    await v.done(2);
    await v.carry([8, 128], [78, 128]);
    await v.carry([352, 128], [212, 128]);
    await run(v, 'Run', 1300);
    await v.done(3);
  }],
};

walkRooms('Shipping Code Safely, room by room', 'software-engineering/shipping-code-safely', WALKS);
