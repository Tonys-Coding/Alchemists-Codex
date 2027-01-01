import assert from 'node:assert/strict';
import { wait, walkRooms } from './room-visitor.mjs';

const stop = (index) => 36 + index * 72;
const pull = (v, from, to) => v.carry([stop(from), 352], [stop(to), 352]);
const notYet = async (v, count, why) => assert.equal(await v.metCount(), count, why);

const row = (index) => [190, 28 + 33 * index];
// Where the files lie when the glass is seen from the side.
const TILES = { older: [170, 210], newer: [170, 156], note: [273, 107], secret: [273, 215] };

const WALKS = {
  'Chromium, a page taken apart': ['chromium/lesson/2', async (v) => {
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
  'Containers and Docker, an image and its layers': ['containers-and-docker/lesson/2', async (v) => {
    const rebuild = async () => {
      await v.press('Edit server.js');
      await v.press('Build');
      await wait(3600);
    };
    await rebuild();
    assert.ok(await v.says('40 s for one changed file'));
    await notYet(v, 0, 'every package was installed again');
    await v.carry(row(4), row(1));
    await v.carry(row(2), row(3));
    assert.ok(await v.says('npm ci only depends on package.json'));
    await v.press('Build');
    await wait(3600);
    await notYet(v, 0, 'the first build in a new order takes long');
    await rebuild();
    await v.done(1);

    await v.touch(108, 246);
    assert.ok(await v.says('the only menu.json'));
    await notYet(v, 1, 'from above, there was nothing to choose from');
    await v.carry([180, 100], [180, 260]);
    assert.ok(await v.says('see between them'));
    await v.touch(...TILES.older);
    await notYet(v, 1, 'the older file is covered');
    await v.touch(...TILES.newer);
    await v.done(2);

    await wait(900);
    await v.carry([180, 100], [180, 260]);
    await v.touch(...TILES.note);
    await notYet(v, 2, 'the note isn’t the file');
    await v.touch(...TILES.secret);
    await v.done(3);

    const crate = (top) => [90, top + 12];
    await v.press('Start it');
    assert.ok(await v.says('Cannot find module'));
    await v.carry(crate(181), [272, 120]); // dist
    await v.press('Start it');
    assert.ok(await v.says('Cannot find package'));
    await v.carry(crate(34), [272, 90]); // compilers
    await v.carry(crate(148), [272, 60]); // the packages it runs with
    await v.press('Start it');
    assert.ok(await v.says('It starts, but it weighs'));
    await notYet(v, 3, 'the compilers are in the way');
    await v.touch(272, 130);
    await wait(300);
    await v.press('Start it');
    await v.done(4);

    await v.carry([72, 353], [298, 120]);
    await wait(1600);
    await v.done(5);

    await v.press('Stop and start');
    await wait(900);
    assert.ok(await v.says('still says Soup $8'));
    await v.carry([298, 60], [292, 350]);
    await wait(900);
    await notYet(v, 5, 'there is no new container yet');
    await v.press('Start a new one');
    await wait(500);
    await v.done(6);
  }],
  'MCP, every message carried by hand': ['mcp/lesson/3', async (v) => {
    const PLACES = { model: [200, 80], guest: [62, 310], stock: [180, 310], calendar: [298, 310] };
    const carry = async (from, place) => {
      await v.carry([from, 184], PLACES[place]);
      await wait(1300);
    };
    await wait(400);
    await carry(64, 'stock');
    assert.ok(await v.says('doesn’t need to know what was said'));
    await carry(64, 'model');
    assert.ok(await v.says('can’t look anything up'));
    await carry(110, 'model');
    await notYet(v, 0, 'one of the tools is still in the tray');
    await carry(180, 'model');
    await v.done(1);

    await carry(180, 'calendar');
    assert.ok(await v.says('has no tool named find_stock'));
    await notYet(v, 1, 'that was the wrong server');
    await carry(180, 'stock');
    await v.done(2);

    await carry(180, 'guest');
    assert.ok(await v.says('wants an answer, and not this'));
    for (const place of ['model', 'stock', 'model']) await carry(180, place);
    await notYet(v, 2, 'the answer is still in the tray');
    await carry(180, 'guest');
    await v.done(3);

    await v.carry([160, 368], [204, 190]); // the lens, by its handle
    assert.ok(await v.says('what the model reads'));
    const burn = async (y) => {
      await v.carry([310, y], [296, 352]);
      await wait(800);
    };
    await burn(50);
    assert.ok(await v.says('Not this one'));
    await notYet(v, 3, 'that tool was honest');
    await burn(145);
    await v.done(4);

    await wait(400);
    await burn(240);
    await notYet(v, 4, 'this one says the same as yesterday');
    await burn(50);
    await v.done(5);

    const work = async () => {
      await v.press('Do the job');
      await v.page.waitFor(() => [...document.querySelectorAll('dialog.room[open] .room-button')].some((button) => button.textContent === 'Do the job' && !button.disabled));
    };
    await work();
    assert.ok(await v.says('Stolen'));
    await v.touch(302, 148);
    await work();
    assert.ok(await v.says('Answered and posted'));
    await v.press('The offer', '.room-choice button');
    await work();
    assert.ok(await v.says('without your contract'));
    await v.turn([302, 148], 25, 0, 90); // the lever, a quarter turn
    await v.touch(236, 292);
    await work();
    await notYet(v, 5, 'one job is left');
    await v.press('The lawyer', '.room-choice button');
    await v.touch(236, 292);
    await v.touch(58, 148);
    await work();
    await v.done(6);

    await v.press('The round', '.room-choice button');
    assert.ok(await v.says('carry the messages again'));
  }],
};

walkRooms('The labs of the short courses', 'short-courses', WALKS);
