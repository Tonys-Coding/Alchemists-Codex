/** Shipping Code Safely, Final Challenge: stop the harm, find the one change of 32 that did it, and place the test that keeps it out. */
import { spanOver } from './lab-span.mjs?v=3';
import { redraw } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, backRoom, clamp, group, label, makeStage, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';
import { Bisect, runSpan } from './shipping-engine.mjs?v=1';

const HEIGHT = 330;
const BEFORE = 60; // of 100 people finish their order
const AFTER = 48;
const LOST_PER_MINUTE = 4;
const NOTICED = 60; // minutes after the release
const AXIS = { left: 34, right: 344, top: 30, bottom: 136, end: 130 };
const timeX = (minute) => AXIS.left + ((minute + 20) / (AXIS.end + 20)) * (AXIS.right - AXIS.left);
const shareY = (share) => AXIS.bottom - ((share - 40) / 30) * (AXIS.bottom - AXIS.top);

const COUNT = 32;
const MOST_TESTS = 5;
const CULPRITS = [19, 11, 26, 14];
const beadAt = (n) => {
  const row = Math.floor((n - 1) / 8);
  const column = (n - 1) % 8;
  return [34 + (row % 2 ? 7 - column : column) * 42, 66 + row * 52];
};

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'How many people finish their order, before and after the release' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 120, 230] }), layer);
  room.stage.append(stage);

  /* ---------- Task 1: stop the harm ---------- */
  let minute = NOTICED;
  let events = [];
  let isStopped = false;
  const CORDS = [
    { id: 'flag', text: 'the flag off', takes: 'seconds', minutes: 1, x: 62 },
    { id: 'back', text: 'old version back', takes: '4 minutes', minutes: 4, x: 180 },
    { id: 'search', text: 'find the cause', takes: 'who knows?', minutes: 50, x: 298 },
  ];

  function cord({ id, text, takes, x }) {
    const el = group({}, shape('rect', { x: -44, y: -20, width: 88, height: 60, fill: 'transparent' }), shape('path', { d: 'M0 -8V14', class: 'thread' }), shape('circle', { cy: 20, r: 10, class: 'tool-brass' }));
    const put = (down) => set(el, { transform: `translate(${x} ${258 + down})` });
    put(0);
    const isUsed = events.some((event) => event.id === id);
    asButton(el, `Pull: ${text}, takes ${takes}`, () => pullCord(id));
    if (isUsed || isStopped) set(el, { 'aria-disabled': 'true', opacity: 0.45 });
    el.dataset.key = `cord-${id}`;
    let isDown = false;
    onDrag(stage, el, {
      move: ({ y }, { from }) => {
        put(clamp(y - from.y, 0, 34));
        isDown = y - from.y > 22;
      },
      end: (at, { hasMoved }) => {
        put(0);
        if (!hasMoved || isDown) pullCord(id);
      },
    });
    return group({}, shape('rect', { x: x - 54, y: 214, width: 108, height: 36, class: 'result-board' }), label(text, x, 229, { class: 's-tiny is-lit' }), label(takes, x, 243, { class: 's-tiny' }), el);
  }

  function showHarm() {
    const lost = (minute - 0) * LOST_PER_MINUTE;
    const end = isStopped ? minute + 24 : minute;
    redraw(
      layer,
      label('of 100 people, so many finish', AXIS.left, 18, { class: 's-tiny', 'text-anchor': 'start' }),
      shape('path', { d: `M${AXIS.left} ${AXIS.top - 4}V${AXIS.bottom}H${AXIS.right}`, class: 'chart-axis' }),
      ...[40, 50, 60, 70].map((share) => label(share, AXIS.left - 6, shareY(share) + 4, { class: 's-tiny', 'text-anchor': 'end' })),
      shape('rect', { x: timeX(0), y: shareY(BEFORE), width: timeX(minute) - timeX(0), height: shareY(AFTER) - shareY(BEFORE), class: 'harm-area' }),
      shape('path', { d: `M${timeX(-20)} ${shareY(BEFORE)}H${timeX(0)}V${shareY(AFTER)}H${timeX(minute)}${isStopped ? `V${shareY(BEFORE)}H${timeX(end)}` : ''}`, class: 'tuning-curve is-own' }),
      shape('path', { d: `M${timeX(0)} ${AXIS.top}V${AXIS.bottom}`, class: 'sight' }),
      label('release', timeX(0), AXIS.bottom + 15, { class: 's-tiny is-lit' }),
      label(`now, ${minute} min`, Math.min(312, timeX(minute)), AXIS.bottom + 15, { class: 's-tiny is-lit' }),
      label(`lost orders: ${lost}`, 344, 18, { class: 's-small is-alarm', 'text-anchor': 'end' }),
      shape('rect', { x: 16, y: 160, width: 328, height: 44, class: 'tool-page' }),
      label('Release notes: 32 changes', 26, 178, { class: 's-ink is-strong', 'text-anchor': 'start' }),
      label('Behind a flag: the banner. Tables: unchanged', 26, 195, { class: 's-ink is-small', 'text-anchor': 'start' }),
      ...CORDS.map(cord)
    );
  }

  function pullCord(id) {
    if (isStopped || events.some((event) => event.id === id)) return;
    const { minutes } = CORDS.find((one) => one.id === id);
    minute += minutes;
    events.push({ id });
    if (id === 'search') {
      room.sound('crack');
      showHarm();
      room.say(`You’ve been searching for 50 minutes, and ${minutes * LOST_PER_MINUTE} more orders are gone. The cause can wait, and your customers can’t. We’ll turn back the clock. What stops it at once?`, 'is-bad');
      minute = NOTICED;
      events = [];
      showCords();
      return;
    }
    if (id === 'flag') {
      room.sound('tick');
      showHarm();
      room.say('Off within a minute, but the number stays low. The flag only covers the banner. It was worth a try, since it costs almost nothing. What’s next?');
      return;
    }
    isStopped = true;
    room.sound('confirm');
    showHarm();
    room.say(`After ${minute - NOTICED} minutes, people finish their orders again. You can go back safely here, because no table was changed. You don’t know the cause yet, and now there’s time to look for it.`, 'is-good');
    room.reach(0);
  }
  /* The chart keeps showing how it ended until a cord is touched again. */
  function showCords() {
    for (const el of layer.querySelectorAll('[data-key^="cord-"]')) set(el, { 'aria-disabled': null, opacity: null });
  }

  /* ---------- Task 2: find the change ---------- */
  let round = 0;
  let search = new Bisect(COUNT, CULPRITS[0]);
  let probe = 4;
  const results = new Map();
  const lens = group({}, shape('circle', { r: 22, fill: 'transparent' }), shape('circle', { r: 19, class: 'lens-ring' }), shape('path', { d: 'M13 14L24 26', class: 'lens-handle' }));
  const tellProbe = asSlider(lens, { name: 'Change to test', min: 1, max: COUNT - 1, big: 8, read: (n) => `${n}, ${sides(n)}`, change: (n) => aim(n) });
  const sides = (n) => (n > search.good && n < search.bad ? `leaves ${n - search.good} or ${search.bad - n}` : 'already known');
  onDrag(stage, lens, {
    move: ({ x, y }) => {
      const near = Array.from({ length: COUNT - 1 }, (_, i) => i + 1).reduce((best, n) => (Math.hypot(beadAt(n)[0] - x, beadAt(n)[1] - y) < Math.hypot(beadAt(best)[0] - x, beadAt(best)[1] - y) ? n : best), 1);
      aim(near);
    },
  });

  function aim(n) {
    if (n === probe || n >= COUNT || search.found) return;
    probe = n;
    room.sound('tick');
    showBeads();
  }

  function showBeads() {
    const { good, bad, found, left, tests } = search;
    const path = Array.from({ length: COUNT }, (_, i) => beadAt(i + 1).join(' ')).join('L');
    redraw(
      layer,
      label('32 changes, from the oldest to the newest', 180, 26, { class: 's-small' }),
      shape('path', { d: `M${path}`, class: 'thread' }),
      ...Array.from({ length: COUNT }, (_, i) => {
        const n = i + 1;
        const [x, y] = beadAt(n);
        const look = n <= good ? 'is-good' : n >= bad ? 'is-bad' : '';
        const el = group({ transform: `translate(${x} ${y})`, class: `bead ${look} ${results.has(n) ? 'is-tested' : ''} ${found === n ? 'is-found' : ''}` }, shape('rect', { x: -20, y: -24, width: 40, height: 48, fill: 'transparent' }), shape('circle', { r: 13 }), label(n, 0, 4.5, { class: 's-label' }));
        el.addEventListener('click', () => aim(n));
        return el;
      }),
      shape('rect', { x: 16, y: 262, width: 328, height: 52, class: 'tool-page' }),
      label(found ? `Change ${found}: “Tidy up the code field”` : left > 1 ? `${left} changes could still be the one` : '', 26, 283, { class: 's-ink is-strong', 'text-anchor': 'start' }),
      label(found ? 'found' : probe > good && probe < bad ? `Test ${probe}: ${probe - good} left if it’s bad, ${bad - probe} if it’s good` : 'You know this one already', 26, 302, { class: 's-ink is-small', 'text-anchor': 'start' }),
      ...Array.from({ length: MOST_TESTS }, (_, i) => shape('circle', { cx: 180 + (i - 2) * 16, cy: 249, r: 5, class: `test-pip ${i < tests ? 'is-used' : ''}` })),
    );
    const [x, y] = beadAt(probe);
    set(lens, { transform: `translate(${x} ${y})`, display: found ? 'none' : null });
    tellProbe(probe);
  }

  function testIt() {
    if (search.found) return;
    const before = search.left;
    const isBad = search.test(probe);
    if (isBad === null) {
      room.say(probe <= search.good ? 'This one is good. The mistake came later.' : 'You know that it’s broken here. Test one further back.', 'is-bad');
      return;
    }
    results.set(probe, isBad);
    room.sound(isBad ? 'crack' : 'tick');
    const at = probe;
    const { left, found, tests } = search;
    if (found) {
      showBeads();
      room.say(`Found with ${tests} ${tests === 1 ? 'test' : 'tests'}: change ${found}. It’s small, so you see at once what happened. The page now sends the code in small letters.`, 'is-good');
      furnish();
      room.reach(1);
      return;
    }
    if (tests === MOST_TESTS) {
      room.say(`That was the fifth test, and ${left} changes are still possible. Here’s a new string. Which place always cuts what’s left into two halves?`, 'is-bad');
      round += 1;
      search = new Bisect(COUNT, CULPRITS[round % CULPRITS.length]);
      results.clear();
      probe = 4;
      showBeads();
      return;
    }
    showBeads();
    room.say(`After change ${at}, it’s ${isBad ? 'broken. So it’s this one or an earlier one' : 'still fine. So it came later'}. That leaves ${left} of ${before}.${left > before * 0.6 ? ' You hardly learned anything from that.' : ''}`);
  }

  /* ---------- Task 3: keep it out ---------- */
  let test = null;
  let isBusy = false;

  function showTest() {
    stage.setAttribute('aria-label', 'The five pieces an order passes through, and a test stretched over some of them');
    test = spanOver(stage, { y: 116, span: [0, 4], changed: () => room.sound('tick') });
    redraw(
      layer,
      shape('rect', { x: 16, y: 18, width: 328, height: 44, class: 'tool-page' }),
      label('Change 19: “Tidy up the code field”'.replace('19', CULPRITS[round % CULPRITS.length]), 26, 36, { class: 's-ink is-strong', 'text-anchor': 'start' }),
      label('The page sends spring10, not SPRING10', 26, 53, { class: 's-ink is-small', 'text-anchor': 'start' }),
      ...test.parts,
      label('Which pieces does the test have to run?', 180, 224, { class: 's-small' }),
      label('The price rule only knows SPRING10', 180, 246, { class: 's-tiny' })
    );
  }

  async function runTest() {
    if (isBusy) return;
    isBusy = true;
    const { fails, pieces, ms, suspects } = runSpan(test.span, 'code');
    await test.run(fails);
    isBusy = false;
    room.sound(fails ? 'crack' : 'tick');
    if (!fails) room.say('It’s green, with the mistake still in there. Each piece does what it should by itself. Where do two of them have to agree?', 'is-bad');
    else if (pieces.length > 2) room.say(`It’s red, so it would have caught this. But it takes ${(ms / 1000).toFixed(1)} s and points at ${suspects} places. Can you make it shorter?`);
    else {
      room.say('It’s red with this change, and green without it. It runs in under a second, for every change from now on. The same mistake won’t get out twice.', 'is-good');
      room.reach(2);
    }
  }

  function furnish() {
    room.bench.clear();
    if (room.task() === 1 && !search.found) room.bench.buttons([['Test this one', testIt, 'is-main']]);
    if (room.task() === 2) room.bench.buttons([['Run the test', runTest, 'is-main']]);
  }

  room.onTask = (task) => {
    if (task === 1) {
      stage.setAttribute('aria-label', 'A string of 32 changes');
      stage.append(lens);
      showBeads();
      room.say('The first change was fine, and the last one is broken. Move the lens to a change and test whether the app still worked right after it. You have five tests.');
    } else {
      lens.remove();
      showTest();
      room.say('Now write the test that was missing. Stretch it over as few pieces as you can, so that it still turns red.');
    }
    furnish();
  };

  showHarm();
  room.say('An hour ago, 32 changes went out together. Since then, 48 of 100 people finish instead of 60, and 4 orders are lost every minute. Pull a cord.');
}

export const alarmLab = {
  title: 'The Alarm',
  invite: 'Orders are being lost right now. Stop it, find the one change that did it, and keep it from happening again.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M-34 22C-26 10 -30 -34 0 -34C30 -34 26 10 34 22Z', class: 'tool-brass' }),
      shape('path', { d: 'M-40 22H40', class: 'span-end' }),
      shape('circle', { cy: 32, r: 9, class: 's-wax-edge' }),
      shape('circle', { cy: -40, r: 6, class: 'tool-brass' }),
      shape('path', { d: 'M-48 -28C-56 -12 -56 0 -50 12M48 -28C56 -12 56 0 50 12', class: 'way-back' })
    ),
  goals: ['Stop the harm within 10 minutes.', 'Find the change that did it, with no more than 5 tests.', 'Place the shortest test that would have caught it.'],
  build,
};
