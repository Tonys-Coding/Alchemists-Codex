/**
 * Chromium, lesson 2, the second half of its lab: a menu that has to follow the finger on a page with thousands
 * of elements, and two lanterns that have to keep moving while JavaScript is busy.
 */
import { REFRESH, costOf, frameTime, movesWhileBusy, picturesPerSecond, picturesWhileBusy, refreshesFor, waitFor } from './chromium-engine.mjs?v=1';
import { showIf } from './lab-pieces.mjs?v=4';
import { asSlider, clamp, group, isCalm, label, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';

const number = (value) => Math.round(value).toLocaleString('en-US');
const code = (text, x, y) => label(text, x, y, { class: 'apart-code' });
const blocks = (from, to, each, width, top, height) => {
  let d = '';
  for (let x = from; x < to; x += each) d += `M${x.toFixed(1)} ${top}h${Math.min(width, to - x).toFixed(1)}v${height}H${x.toFixed(1)}z`;
  return d || 'M0 0';
};

/* ---------- Task 4: a menu, and up to 5,000 elements behind it ---------- */

const PAGE = { x: 14, y: 12, width: 332, height: 158 };
const MENU = { width: 104, height: 134, y: 24 };
const REACH = PAGE.width - MENU.width - 20;
const TIME = { x: 20, y: 218, slots: 12, slot: 320 / 12, height: 30 };
const WORK_STEPS = ['style', 'layout', 'paint', 'composite'];
const ENOUGH = 3000;

export function framesScene(room, stage) {
  let property = 'left';
  let count = ENOUGH;
  let finger = 0;
  let shown = 0;
  let isHeld = false;
  let pictures = [];
  let run = { distance: 0, refreshes: 0, dropped: 0 };

  const cells = shape('path', { class: 'apart-cells' });
  const card = () => shape('rect', { width: MENU.width, height: MENU.height });
  const ghost = group({ class: 'apart-ghost' }, card());
  const menu = group(
    { class: 'apart-menu' },
    card(),
    label('Menu', MENU.width / 2, 26, { class: 's-big' }),
    ...['Soups', 'Pies', 'Ales'].map((text, i) => label(text, 16, 54 + i * 24, { class: 's-label', 'text-anchor': 'start' })),
    shape('path', { d: 'M86 52v44M92 52v44', class: 'apart-grip' })
  );
  const strip = group({});
  const facts = group({});
  const ticks = Array.from({ length: TIME.slots + 1 }, (_, i) => `M${(TIME.x + i * TIME.slot).toFixed(1)} ${TIME.y - 8}v${TIME.height + 16}`).join('');
  const scene = group(
    {},
    shape('rect', { ...PAGE, class: 'apart-page' }),
    cells,
    ghost,
    menu,
    label('the work for each picture', TIME.x, 198, { class: 's-small', 'text-anchor': 'start' }),
    label('a line every 16.7 ms', TIME.x + 320, 198, { class: 's-tiny', 'text-anchor': 'end' }),
    shape('rect', { x: TIME.x, y: TIME.y, width: 320, height: TIME.height, class: 'apart-lane' }),
    strip,
    shape('path', { d: ticks, class: 'apart-tick' }),
    shape('circle', { cx: 26, cy: 302, r: 5, class: 'apart-lamp is-new' }),
    label('a new picture', 38, 306, { class: 's-tiny', 'text-anchor': 'start' }),
    shape('circle', { cx: 140, cy: 302, r: 5, class: 'apart-lamp is-old' }),
    label('the old one: a dropped frame', 152, 306, { class: 's-tiny', 'text-anchor': 'start' }),
    facts
  );
  stage.append(scene);
  const showPlace = asSlider(menu, { name: 'The menu', min: 0, max: REACH, step: 20, read: (value) => `${value} pixels from the left`, change: nudge });

  const put = (el, x) => set(el, { transform: `translate(${(PAGE.x + 10 + x).toFixed(1)} ${MENU.y})` });

  function place() {
    put(menu, shown);
    put(ghost, finger);
    showIf(ghost, Math.abs(finger - shown) > 3);
    showPlace(Math.round(shown));
  }

  /** One row of work, and a lamp at every refresh: was there a new picture in time? */
  function drawStrip() {
    const end = pictures.at(-1)?.end || 0;
    const from = Math.max(0, end - TIME.slots);
    const at = (tick) => TIME.x + (tick - from) * TIME.slot;
    const parts = [];
    for (const { start, end: ready, costs } of pictures) {
      if (start < from) continue;
      let x = at(start);
      for (const step of WORK_STEPS) {
        if (!costs[step]) continue;
        const width = (costs[step] / REFRESH) * TIME.slot;
        parts.push(shape('rect', { x: x.toFixed(1), y: TIME.y + 1, width: width.toFixed(1), height: TIME.height - 2, class: `apart-work is-${step}` }));
        x += width;
      }
      for (let tick = start + 1; tick <= ready; tick += 1) parts.push(shape('circle', { cx: at(tick).toFixed(1), cy: TIME.y + TIME.height + 20, r: 6, class: `apart-lamp ${tick === ready ? 'is-new' : 'is-old'}` }));
    }
    strip.replaceChildren(...parts);
  }

  function addPicture() {
    const start = pictures.at(-1)?.end || 0;
    const refreshes = refreshesFor(property, count);
    pictures.push({ start, end: start + refreshes, costs: costOf(property, count) });
    if (pictures.length > TIME.slots + 1) pictures.shift();
    run.refreshes += refreshes;
    run.dropped += refreshes - 1;
  }

  /** What one picture costs with these settings, as numbers and as the first block of the strip. */
  function showCosts() {
    pictures = [];
    addPicture();
    drawStrip();
    run = { distance: 0, refreshes: 0, dropped: 0 };
    const costs = costOf(property, count);
    const left = [18, 92, 180, 256];
    facts.replaceChildren(
      ...WORK_STEPS.flatMap((step, i) => [
        shape('rect', { x: left[i], y: 326, width: 11, height: 11, class: `apart-work is-${step} ${costs[step] ? '' : 'is-off'}` }),
        label(costs[step] ? `${step} ${costs[step] < 1 ? '<1' : Math.round(costs[step])}` : step, left[i] + 16, 336, { class: `s-small ${costs[step] ? '' : 'is-off'}`, 'text-anchor': 'start' }),
      ]),
      label(`${Math.round(frameTime(property, count))} ms, so ${picturesPerSecond(property, count)} pictures a second`, 180, 372, { class: `s-label ${refreshesFor(property, count) > 1 ? 'is-alarm' : ''}` })
    );
  }

  function showPage() {
    let d = '';
    for (let i = 0; i < count / 20; i += 1) d += `M${PAGE.x + 8 + (i % 25) * 12.8} ${PAGE.y + 12 + Math.floor(i / 25) * 14.6}h9`;
    set(cells, { d });
  }

  /* While the menu is held, a picture is begun at a refresh and turns up when its work is done. */
  function follow() {
    const began = performance.now();
    let pending = null;
    let ready = 0;
    const frame = (now) => {
      if (!isHeld) return;
      const tick = Math.floor((now - began) / REFRESH);
      if (pending !== null && tick >= ready) {
        shown = pending;
        pending = null;
        place();
      }
      if (pending === null && finger !== shown) {
        pending = finger;
        ready = tick + refreshesFor(property, count);
        addPicture();
        drawStrip();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function nudge(to) {
    run.distance += Math.abs(to - shown);
    finger = to;
    shown = to;
    for (let refreshes = 0; refreshes < 10; refreshes += refreshesFor(property, count)) addPicture();
    drawStrip();
    place();
    judge();
  }

  function judge() {
    const { distance, refreshes, dropped } = run;
    if (!refreshes) return;
    const time = Math.round(frameTime(property, count));
    if (dropped) {
      room.say(`${dropped} of ${refreshes} times the screen had to show the old picture again. Changing “left” repeats the layout of ${number(count)} elements, and one picture takes ${time} ms. Is there a property that enters later?`, 'is-bad');
    } else if (count < ENOUGH) room.say(`Smooth, because only ${number(count)} elements are in the tree. Lists that draw just the visible rows work like this. Now try it with 3,000.`);
    else if (distance < 100) room.say('Nothing dropped so far. Drag it all the way across.');
    else {
      room.say(`Not one dropped frame, with ${number(count)} elements. “transform” only moves the finished sheet. That takes 2 ms, however long the page is.`, 'is-good');
      if (room.task() === 3) room.reach(3);
    }
  }

  let grip = 0;
  onDrag(stage, menu, {
    start: ({ x }) => {
      grip = x - shown;
      isHeld = true;
      run = { distance: 0, refreshes: 0, dropped: 0 };
      follow();
    },
    move: ({ x }) => {
      const to = clamp(x - grip, 0, REACH);
      run.distance += Math.abs(to - finger);
      finger = to;
      showIf(ghost, Math.abs(finger - shown) > 3);
      put(ghost, finger);
    },
    end: () => {
      isHeld = false;
      shown = finger;
      place();
      judge();
    },
  });

  function furnish() {
    room.bench.choice({
      name: 'The menu moves by changing',
      options: [['left', 'left'], ['transform', 'transform']],
      value: property,
      pick: (value) => {
        property = value;
        showCosts();
        room.say(value === 'left' ? '“left” moves the box, so everything from layout on is repeated.' : '“transform” leaves the box where it is. Only composite is repeated. Drag the menu now.');
      },
    });
    room.bench.slide({
      name: 'Elements on the page',
      min: 100,
      max: 5000,
      step: 100,
      value: count,
      read: number,
      change: (value) => {
        count = value;
        showPage();
        showCosts();
      },
    });
  }

  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      furnish();
      showPage();
      showCosts();
      place();
      room.say('Drag the menu across the page. The dashed outline is where your finger wants it.');
    },
    hide() {
      isHeld = false;
      showIf(scene, false);
    },
  };
}

/* ---------- Tasks 5 and 6: JavaScript is busy ---------- */

const WORK = 3000;
const AFTER = 300; // the lanes run on a little, so that one sees what comes back
const PIECES = [3000, 1500, 750, 500, 300, 200, 100, 50];
const GOOD_WAIT = 200; // the limit that INP calls good
const LANES = { x: 20, scale: 0.097, main: 228, compositor: 286, height: 26 };
const SWAY = 28;

const lantern = () =>
  group(
    {},
    shape('path', { d: 'M0 0v16M-9 16h18', class: 'apart-hook' }),
    shape('rect', { x: -15, y: 16, width: 30, height: 44, class: 'apart-lantern' }),
    shape('path', { d: 'M0 26q11 12 0 24q-11 -12 0 -24z', class: 'flame' }),
    shape('path', { d: 'M-18 60h36M-18 16h36', class: 'apart-hook' })
  );

export function busyScene(room, stage, { addTools }) {
  let isOpen = false;
  let chosen = null;
  let piece = WORK;
  let nextPiece = WORK; // the slider can move while a run is still going on
  let now = null; // the milliseconds since JavaScript started, or null while it has nothing to do
  let tap = null;
  let clock = 0;
  let button = null;

  const lanterns = ['left', 'transform'].map((property, i) => {
    const middle = i ? 276 : 84;
    const sway = group({}, lantern());
    const plate = shape('rect', { x: middle - 54, y: 38, width: 108, height: 112, class: 'apart-pick' });
    const tally = label('', middle, 166, { class: 's-small is-inked' });
    const el = group({}, plate, sway, code(property, middle, 142));
    onTap(el, `The lantern moved with ${property}`, () => choose(property));
    return { property, middle, sway, el, tally, time: 0 };
  });
  const order = group({ class: 'apart-order' }, shape('rect', { x: 142, y: 84, width: 76, height: 44, class: 'apart-button' }));
  const orderText = label('Order', 180, 111, { class: 'apart-words', 'text-anchor': 'middle' });
  order.append(orderText);
  onTap(order, 'Order', press);

  const main = { work: shape('path', { class: 'apart-work is-script' }), draw: shape('path', { class: 'apart-work is-paint' }) };
  const other = shape('path', { class: 'apart-work is-composite' });
  const wait = shape('path', { class: 'apart-wait' });
  const finger = shape('circle', { r: 7, cy: LANES.main + LANES.height / 2, class: 'apart-finger' });
  const verdict = label('', 180, 374, { class: 's-label' });
  const lane = (name, y) => [
    label(name, LANES.x, y - 7, { class: 's-small', 'text-anchor': 'start' }),
    shape('rect', { x: LANES.x, y, width: 320, height: LANES.height, class: 'apart-lane' }),
  ];
  const scene = group(
    {},
    shape('rect', { x: 14, y: 12, width: 332, height: 166, class: 'apart-page' }),
    shape('path', { d: 'M26 30H142M218 30H334', class: 'apart-beam' }),
    ...lanterns.flatMap(({ el, tally }) => [el, tally]),
    order,
    ...lane('main thread: JavaScript, layout, paint, taps', LANES.main),
    ...lane('compositor', LANES.compositor),
    main.work,
    main.draw,
    other,
    wait,
    finger,
    ...[1, 2, 3].map((second) => label(`${second} s`, LANES.x + second * 1000 * LANES.scale, 330, { class: 's-tiny' })),
    verdict
  );
  stage.append(scene);

  const place = ({ sway, middle, time }) => set(sway, { transform: `translate(${(middle + Math.sin((time / 1.5) * Math.PI * 2) * SWAY).toFixed(1)} 30)` });
  const isRunning = () => now !== null && now < WORK + AFTER;
  const isBusy = () => now !== null && now < WORK;
  const done = () => Math.floor(Math.min(now, WORK) / piece);

  room.keepMoving((seconds) => {
    if (!isOpen) return;
    clock += seconds;
    for (const one of lanterns) {
      if (isBusy() && !movesWhileBusy(one.property)) continue;
      one.time = clock;
      place(one);
    }
  });

  const xOf = (ms) => LANES.x + ms * LANES.scale;

  function drawLanes() {
    const until = now ?? 0;
    const busyUntil = Math.min(until, WORK);
    const size = piece * LANES.scale;
    set(main.work, { d: blocks(LANES.x, xOf(busyUntil), size, size - 1, LANES.main + 1, LANES.height - 2) });
    set(main.draw, { d: blocks(xOf(WORK), xOf(until), 4, 2.5, LANES.main + 1, LANES.height - 2) });
    set(other, { d: blocks(LANES.x, xOf(until), 4, 2.5, LANES.compositor + 1, LANES.height - 2) });
    showIf(finger, tap !== null);
    showIf(wait, tap !== null);
    if (tap !== null) {
      const answered = Math.min(tap.at + tap.wait, until);
      set(finger, { cx: xOf(tap.at) });
      set(wait, { d: `M${xOf(tap.at)} ${LANES.main + LANES.height / 2}H${xOf(answered)}` });
    }
  }

  function showTally() {
    for (const { property, tally } of lanterns) {
      const pictures = now === null ? null : isBusy() ? (movesWhileBusy(property) ? Math.floor(now / REFRESH) : done()) : picturesWhileBusy(property, { work: WORK, piece });
      tally.textContent = pictures === null ? '' : `${pictures} ${pictures === 1 ? 'picture' : 'pictures'}`;
    }
  }

  function answer() {
    tap.isAnswered = true;
    orderText.textContent = 'Ordered';
    order.classList.add('is-on');
    verdict.textContent = `You waited ${number(tap.wait)} ms`;
    verdict.classList.toggle('is-alarm', tap.wait > GOOD_WAIT);
    room.sound('tick');
  }

  function wipe() {
    now = null;
    tap = null;
    orderText.textContent = 'Order';
    order.classList.remove('is-on');
    verdict.textContent = '';
    drawLanes();
    showTally();
  }

  function choose(property) {
    if (isRunning()) return;
    chosen = property;
    room.sound('select');
    for (const { property: name, el } of lanterns) {
      el.classList.toggle('is-picked', name === chosen);
      set(el, { 'aria-pressed': name === chosen });
    }
    if (room.task() === 4 && !room.isMet(4)) room.say(`You say the one with “${property}” keeps moving. Start the JavaScript, and watch.`);
  }

  /** A tap on Order. While JavaScript is busy nobody answers it, and the button doesn't even look pressed. */
  function press() {
    if (!isBusy()) {
      if (isRunning()) return;
      wipe();
      room.say('At once, since nothing else is going on. Tap it while JavaScript is busy.');
      orderText.textContent = 'Ordered';
      order.classList.add('is-on');
      return;
    }
    if (tap) return;
    tap = { at: now, wait: waitFor(now, { work: WORK, piece }), isAnswered: false };
    drawLanes();
  }

  function start() {
    if (isRunning()) {
      if (room.task() === 5) press();
      return;
    }
    if (room.task() === 4 && !room.isMet(4) && !chosen) {
      room.say('Tap a lantern first. Which one will keep moving?');
      return;
    }
    piece = nextPiece;
    wipe();
    button.textContent = room.task() === 5 ? 'Tap Order' : 'JavaScript is busy …';
    room.say(room.task() === 5 ? 'JavaScript is busy. Tap Order now!' : 'JavaScript is working through a large file.');
    const began = performance.now();
    now = 0;
    const frame = (time) => {
      if (!isOpen || !stage.closest('dialog')?.open) {
        finish(true);
        return;
      }
      const before = done();
      now = Math.max(0, time - began);
      if (isBusy() && done() > before && !isCalm()) {
        // Between two pieces there is time for one picture.
        lanterns[0].time = clock;
        place(lanterns[0]);
      }
      if (tap && !tap.isAnswered && now >= tap.at + tap.wait) answer();
      drawLanes();
      showTally();
      if (now < WORK + AFTER) requestAnimationFrame(frame);
      else finish(false);
    };
    requestAnimationFrame(frame);
  }

  function finish(isCutShort) {
    button.textContent = 'Start the JavaScript';
    if (isCutShort) {
      wipe();
      return;
    }
    now = WORK + AFTER;
    if (room.task() === 4 && !room.isMet(4)) judgeLantern();
    else judgeTap();
  }

  function judgeLantern() {
    if (chosen === 'transform') {
      room.say(`It got ${picturesWhileBusy('transform', { work: WORK, piece })} new pictures, and the other one none. Moving a finished sheet is the compositor’s job, and that has a thread of its own. “left” needs layout, and layout had to wait for JavaScript.`, 'is-good');
      room.reach(4);
    } else {
      room.say('That one stood still. “left” needs layout, and layout runs on the main thread, where JavaScript was busy. Tap the other one, and watch it this time.', 'is-bad');
    }
  }

  function judgeTap() {
    if (!tap) room.say(room.task() === 5 ? 'You didn’t tap. Start again, and tap Order before JavaScript is done.' : 'The lantern with “transform” never stopped.');
    else if (tap.wait > GOOD_WAIT) room.say(`You waited ${number(tap.wait)} ms. JavaScript finishes the piece it’s working on before a tap gets its turn. Make the pieces shorter.`, 'is-bad');
    else if (piece > GOOD_WAIT) room.say(`Only ${number(tap.wait)} ms, but you were lucky. A tap at the start of a piece has to wait for all ${piece} ms of it.`);
    else {
      room.say(`${number(tap.wait)} ms, and it can never be more than ${piece}. JavaScript still worked for 3 seconds, but between two pieces your tap got its turn. INP measures this wait, and up to 200 ms is good.`, 'is-good');
      if (room.task() === 5) {
        room.reach(5);
        addTools();
      }
    }
  }

  function furnish(task) {
    room.bench.clear();
    [button] = room.bench.buttons([['Start the JavaScript', start, 'is-main']]);
    if (task !== 5) return;
    room.bench.slide({
      name: 'Work done in pieces of',
      min: 0,
      max: PIECES.length - 1,
      value: PIECES.indexOf(nextPiece),
      read: (index) => (index ? `${number(PIECES[index])} ms` : 'all at once'),
      change: (index) => {
        nextPiece = PIECES[index];
        if (!isRunning()) wipe();
      },
    });
  }

  return {
    show(task) {
      isOpen = true;
      showIf(scene, true);
      furnish(task);
      wipe();
      lanterns.forEach(place);
      if (task === 5) {
        for (const { el } of lanterns) el.classList.remove('is-picked');
        room.say('The work takes 3 seconds. You decide whether it’s done all at once or in pieces. Start it, and tap Order in the middle of it.');
      } else room.say('One lantern moves by changing “left”, the other by changing “transform”. JavaScript will be busy for 3 seconds. Which one keeps moving?');
    },
    hide() {
      isOpen = false;
      showIf(scene, false);
    },
  };
}
