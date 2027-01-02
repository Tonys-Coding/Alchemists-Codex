import assert from 'node:assert/strict';
import { projection } from '../public/js/lab-world.mjs';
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
  'What a CDN Does, copies on a map, a timeline, and a key': ['cdn/lesson/2', async (v) => {
    const { toPoint } = projection({ left: 6, top: 6, width: 348 });
    const head = (place) => {
      const [x, y] = toPoint(place);
      return [x, y - 17]; // a server is held by its head, above the place it stands on
    };
    const home = (i) => [22 + i * 30, 143];
    const sendFrom = async (index) => {
      await v.touch(200, 214 + index * 29);
      await wait(2600);
    };
    await v.touch(200, 214);
    await wait(2600);
    assert.ok(await v.says('three times over: 617 ms'));
    await v.carry(home(0), head([120, -25]));
    assert.ok(await v.says('so go closer'));
    await v.carry(head([120, -25]), head([147, -32]));
    assert.ok(await v.says('no copy yet'));
    await sendFrom(0);
    assert.ok(await v.says('A miss'));
    await notYet(v, 0, 'the first page still came from Virginia');
    await sendFrom(0);
    await v.done(1);

    await v.carry(home(1), head([100, 28]));
    assert.ok(await v.says('places are still over the line'));
    await v.carry(home(2), head([-38, -8]));
    assert.ok(await v.says('need copies'));
    await notYet(v, 1, 'the new servers have no copies');
    await v.press('Send everyone');
    await v.done(2);

    const x = (time) => 24 + time * 1.04;
    const age = (seconds) => [x(3 + seconds), 137];
    const stale = (seconds) => [x(3 + seconds), 189];
    await v.carry(age(20), age(150));
    assert.ok(await v.says('can be 150 seconds old'));
    await notYet(v, 2, 'few requests, but old prices');
    await v.carry(age(150), age(55));
    await v.done(3);

    await v.carry(stale(55), stale(150));
    assert.ok(await v.says('After a quiet time'));
    await v.carry(stale(150), stale(88));
    await v.done(4);

    const spot = (time) => [x(time), 163];
    await v.carry([134, 356], spot(78));
    assert.ok(await v.says('Too early'));
    await v.carry(spot(78), spot(96));
    await v.carry([226, 356], spot(213));
    assert.ok(await v.says('that took 6 requests'));
    await notYet(v, 4, 'the copies still run out by themselves');
    await v.carry(age(55), age(150));
    await v.done(5);

    const tear = (at) => v.carry([at, 39], [at, 95]);
    await tear(300); // the cookie
    assert.ok(await v.says('Gwen opened the account page, and saw Finn’s'));
    await tear(130); // the campaign
    await tear(44); // the path
    assert.ok(await v.says('wanted the opening hours, and got the menu'));
    await v.carry([44, 95], [44, 39]);
    await notYet(v, 5, 'Gwen still sees another account');
    await v.carry([306, 369], [60, 230]);
    await v.done(6);

    await v.press('Map', '.room-choice button');
    assert.ok(await v.says('Move the servers'));
  }],
  'What Git Stores, names, folders, and lanterns': ['git/lesson/3', async (v) => {
    const settle = async (from, to, ms = 900) => {
      await v.carry(from, to);
      await wait(ms);
    };
    await settle([114, 83], [114, 53], 400);
    assert.ok(await v.says('“Stew $6” is named 4c1ff39'));
    await notYet(v, 0, 'another price, another name');
    await settle([238, 83], [238, 173], 400);
    await v.done(1);

    await settle([286, 292], [100, 216], 400);
    assert.ok(await v.says('print.css hasn’t changed'));
    await settle([286, 292], [100, 238], 400);
    await settle([286, 206], [100, 117], 400);
    await notYet(v, 1, 'the commit still leads to the old folder');
    await settle([286, 104], [100, 39], 400);
    await v.done(2);

    const [low, high] = [[210, 224], [210, 44]];
    await settle(low, [150, 44]);
    assert.ok(await v.says('no lantern hangs there'));
    await settle(high, [90, 134]);
    assert.ok(await v.says('That’s a fast-forward'));
    await notYet(v, 2, 'the soup isn’t in main');
    await settle(low, high);
    await v.done(3);

    await settle(low, high);
    assert.ok(await v.says('was left behind'));
    await v.press('Undo');
    await wait(600);
    await settle([150, 224], high);
    assert.ok(await v.says('Two copies with new names'));
    await notYet(v, 3, 'main hasn’t moved');
    await v.press('is merged', '.room-choice button');
    await settle([330, 44], [90, 134]);
    await v.done(4);

    await settle([122, 164], [306, 74]);
    assert.ok(await v.says('before the last amend'));
    await notYet(v, 4, 'that is the older copy');
    await settle([306, 74], [306, 254]);
    await v.done(5);

    await settle([122, 44], [122, 104]);
    assert.ok(await v.says('v1 still lights the old line'));
    await v.press('git gc');
    await wait(600);
    await notYet(v, 5, 'the tag still leads to the key');
    await settle([214, 74], [122, 164]);
    assert.ok(await v.says('still there in the dark'));
    await v.press('git gc');
    await v.done(6);

    await v.press('Lost', '.room-choice button');
    assert.ok(await v.says('Hang main wherever you like'));
  }],
  'How AI Generates Pictures and Videos, mirrors full of noise': ['pictures-and-videos/lesson/3', async (v) => {
    const shows = async (words) => {
      for (let i = 0; i < 60; i += 1) {
        if (await v.says(words)) return;
        await wait(100);
      }
      assert.fail(`never said “${words}”`);
    };
    const crank = (steps) => v.turn([302, 196], 34, -90, -90 + steps * 45);
    const paint = (...points) => v.drag(points.slice(1).flatMap((to, i) => Array.from({ length: 7 }, (_, k) => points[i].map((value, axis) => value + ((to[axis] - value) * k) / 6))));
    await crank(8.3);
    assert.ok(await v.says('Settled so far'));
    await notYet(v, 0, 'there’s still noise');
    await crank(16.5);
    await v.done(1);

    await crank(14.3);
    await v.carry([222, 262], [50, 54]);
    await crank(10);
    await shows('At step 14, the place of the moon was already settled');
    await crank(-25);
    await v.carry([222, 262], [70, 180]);
    await crank(24.5);
    await shows('hold the lamp up there');
    await notYet(v, 1, 'no moon hangs that low');
    await crank(-25);
    await v.carry([222, 262], [50, 54]);
    await crank(24.5);
    await v.done(2);

    await v.touch(304, 40);
    await v.touch(304, 215);
    await shows('no mirror shows it');
    await v.carry([70.5, 304], [326, 304]);
    await shows('it’s the same one each time');
    await notYet(v, 2, 'four times the same cat');
    await v.carry([326, 304], [143.5, 304]);
    await v.done(3);

    await paint([150, 182], [150, 222], [165, 212], [160, 172]);
    await v.press('Clear it up');
    await shows('a part of the cat wasn’t under the noise');
    await notYet(v, 3, 'its ears are still there');
    await paint([120, 142], [190, 142], [190, 162], [120, 162], [120, 182], [200, 182], [200, 207], [120, 207], [120, 227], [200, 227]);
    await v.press('Clear it up');
    await v.done(4);

    await v.carry([27, 270], [201, 270]);
    await shows('Frames 1 to 5 show the same boat now');
    await notYet(v, 4, 'three frames still go their own way');
    await v.carry([201, 270], [340, 270]);
    await v.done(5);

    await shows('Both frames have the boat in the same place');
    await v.carry([54, 104], [92, 104]);
    await shows('The boat goes from right to left now');
    await notYet(v, 5, 'it only starts at the edge');
    await v.carry([306, 104], [268, 104]);
    await v.done(6);
  }],
  'How AI Generates Code, a barkeeper made of brass': ['generating-code/lesson/3', async (v) => {
    const shows = async (words) => {
      for (let i = 0; i < 60; i += 1) {
        if (await v.says(words)) return;
        await wait(100);
      }
      assert.fail(`never said “${words}”`);
    };
    const edge = (line) => 8 + line * 17;
    await v.carry([20, 22], [20, 73]);
    await shows('It has the number now');
    await notYet(v, 0, 'a count, or a yes or no');
    await v.carry([340, 192], [340, 124]);
    await v.done(1);

    await v.carry([20, 118], [20, 26]);
    await shows('nothing to do with splitting');
    await notYet(v, 1, 'the candle only passed the right line');
    await v.carry([20, 31], [20, 54]);
    await v.done(2);

    const stamp = () => v.carry([312, 284], [150, 110]);
    await stamp();
    await shows('Error: found 3 matches');
    await v.carry([20, edge(5)], [20, edge(3)]);
    await stamp();
    await shows('had to write 3 lines');
    await notYet(v, 2, 'two lines are enough');
    await v.carry([20, edge(3)], [20, edge(4)]);
    await stamp();
    await v.done(3);

    let mugs = 3;
    const paddle = (count) => 14 + count * 21;
    const ask = async (count, words) => {
      await v.carry([paddle(mugs), 205], [paddle(count), 205]);
      mugs = count;
      await v.touch(326, 218);
      if (words) await shows(words);
    };
    await ask(9, 'one of them free: 24 coins');
    await notYet(v, 3, 'nine is still right');
    await ask(10);
    await v.done(4);

    await ask(1, '62 of 420');
    await ask(4, '45 of 420');
    await ask(5, 'an exception for just 5 mugs');
    await ask(6, '2 of 420');
    await ask(7, 'no wiser');
    await notYet(v, 4, 'two programs are left');
    await ask(10);
    await v.done(5);

    await ask(1, '62 of 420');
    await ask(2, '51 of 420');
    await ask(3, 'Three tests, and 46 of 420');
    await ask(8, 'used your three tests');
    await v.press('Throw the tests away');
    await ask(4, '59 of 420');
    await ask(5, '4 of 420');
    await notYet(v, 5, 'four programs are left');
    await ask(10);
    await v.done(6);
  }],
  'How AI Listens and Speaks, a mask that talks': ['listening-and-speaking/lesson/3', async (v) => {
    const shows = async (words) => {
      for (let i = 0; i < 60; i += 1) {
        if (await v.says(words)) return;
        await wait(100);
      }
      assert.fail(`never said “${words}”`);
    };
    const holdMouth = () => v.drag([[90, 160]], { hold: 650 });
    await v.press('Turn the voice off');
    assert.ok(await v.says('Turn the voice on'));
    await v.carry([90, 162], [59, 187]);
    await holdMouth();
    await shows('That’s an “ah”');
    await v.carry([90, 150], [138, 111]);
    await holdMouth();
    await shows('it’s an “ee”');
    await notYet(v, 0, 'the “oo” is missing');
    await v.carry([130, 150], [74, 150]);
    await holdMouth();
    await shows('Three mouths, three pictures');
    await v.done(1);

    await v.carry([116, 308], [36, 308]);
    await shows('your throat is too short');
    await v.carry([90, 150], [138, 111]);
    await notYet(v, 1, 'an “ee”, but not in the voice of the guest');
    await v.carry([226, 308], [307, 308]);
    await v.done(2);

    await v.carry([150, 80], [156, 80]);
    await shows('too short to notice');
    await v.carry([150, 80], [265, 80]);
    await shows('the word falls apart');
    await notYet(v, 2, 'that gap is too long for a “t”');
    await v.carry([265, 80], [180, 80]);
    await v.done(3);

    await v.touch(259, 281);
    await shows('the ear believes it');
    await v.touch(259, 320);
    await v.carry([24, 303], [138, 303]);
    await shows('it fits this sentence, too');
    await notYet(v, 3, 'that sentence expects “say”');
    await v.touch(259, 281);
    await v.done(4);

    await v.carry([42, 120], [300, 120]);
    await shows('on the same pitch');
    await notYet(v, 4, 'a flat line asks nothing');
    await v.carry([296, 120], [296, 50]);
    await v.done(5);

    /** Speak until so many words are out, by the Enter key. */
    const speakTo = (count) =>
      v.page.evaluate(async (wanted) => {
        const horn = document.querySelector('dialog.room[open] .mask-tube');
        const enter = () => horn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        enter();
        const said = () => horn.parentNode.querySelector('.mask-script').parentNode.querySelectorAll('.mask-said-word').length;
        while (said() < wanted) await new Promise((resolve) => setTimeout(resolve, 10));
        if (wanted < 10) enter();
      }, count);
    await v.drag([[240, 297]], { hold: 1400 });
    await shows('all it goes by. So it cut in');
    await v.slide(1.6);
    await speakTo(5);
    await wait(1100);
    await speakTo(10);
    await shows('With silence alone, you get one or the other');
    await notYet(v, 5, 'that answer took too long');
    await v.press('The words, too', '.room-choice button');
    await speakTo(4);
    await shows('sounds like a whole sentence');
    await v.press('Start over');
    await speakTo(5);
    await wait(1100);
    await speakTo(10);
    await v.done(6);

    await v.drag([[240, 297]], { hold: 3700 });
    await shows('It’s talking now');
    await v.touch(240, 297);
    await shows('hasn’t told you the price yet');
    await v.done(7);
  }],
};

walkRooms('The labs of the short courses', 'short-courses', WALKS);
