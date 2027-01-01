import assert from 'node:assert/strict';
import { wait, walkRooms } from './room-visitor.mjs';

const stop = (index) => 36 + index * 72;
const pull = (v, from, to) => v.carry([stop(from), 352], [stop(to), 352]);
const notYet = async (v, count, why) => assert.equal(await v.metCount(), count, why);

const WALKS = {
  'a page, taken apart': [2, async (v) => {
    await v.touch(150, 120); // the heading, in the third line of the text
    await pull(v, 0, 2);
    await notYet(v, 0, 'the heading is only a box so far');
    await pull(v, 2, 4);
    await v.done(1);

    await pull(v, 4, 1);
    await v.touch(180, 146);
    await notYet(v, 1, 'this paragraph is on the screen');
    await v.touch(248, 146);
    await v.done(2);

    await pull(v, 1, 3);
    await v.touch(180, 275);
    await notYet(v, 2, 'from the front, that was a guess');
    await v.carry([120, 170], [200, 170]);
    assert.ok(await v.says('see between them'));
    await v.touch(225, 276); // where the button floats, 40 degrees to the right
    await v.done(3);

    const menu = (from, to) => v.drag(Array.from({ length: 40 }, (_, i) => [from + ((to - from) * i) / 39, 110]));
    await menu(70, 260);
    assert.ok(await v.says('had to show the old picture again'));
    await v.slide(500);
    await menu(260, 70);
    await notYet(v, 3, 'smooth, but with too few elements');
    await v.slide(3000);
    await v.press('transform', '.room-choice button');
    await menu(70, 260);
    await v.done(4);

    const work = async () => {
      await v.press('Start');
      await wait(3600);
    };
    await v.press('Start');
    assert.ok(await v.says('Tap a lantern first'));
    await v.touch(84, 90);
    await work();
    await notYet(v, 4, 'the lantern moved with left stood still');
    await v.touch(276, 90);
    await work();
    await v.done(5);

    const order = async () => {
      await v.press('Start');
      await wait(300);
      await v.touch(180, 105);
      await wait(3300);
    };
    await order();
    assert.ok(await v.says('You waited'));
    await notYet(v, 5, 'the tap had to wait for all of the work');
    await v.slide(6);
    await order();
    await v.done(6);

    await v.press('The steps', '.room-choice button');
    assert.ok(await v.says('Turn the page'));
  }],
};

walkRooms('Chromium, room by room', 'short-courses/chromium', WALKS);
