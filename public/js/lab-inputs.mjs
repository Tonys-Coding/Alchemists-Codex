/** Shipping Code Safely, lesson 2: put pins into a price line, down to a single cent, and see which broken versions they catch. */
import { redraw } from './lab-pieces.mjs?v=4';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';
import { BROKEN_PRICES, caughtBy, money, priceAfterCode } from './shipping-engine.mjs?v=1';

const HEIGHT = 356;
const MOST = 14000;
const LINE = { left: 20, right: 340, top: 18, bottom: 100 };
const lineX = (cents) => LINE.left + (cents / MOST) * (LINE.right - LINE.left);
const lineY = (paid) => LINE.bottom - (paid / 13000) * (LINE.bottom - LINE.top);
/* The magnifier shows a few cents to either side of the pin that was moved last. */
const LENS = { y: 128, height: 46, reach: 12, width: 13 };
const ROWS = { top: 206, height: 28 };
const NAMES = ['A', 'B', 'C'];
/** Dragging a pin is too coarse for single cents, so it lands beside every round amount. The strip does the rest. */
const roughly = (x) => Math.round(((x - LINE.left) / (LINE.right - LINE.left)) * (MOST / 50)) * 50 + 37;

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'What customers pay with a code, and pins to test it with' });
  const lens = group({});
  const rows = group({});
  const pinLayer = group({});
  let pins = [6400];
  let now = 0;
  const pinTells = [];

  const ruler = shape('rect', { x: 8, y: LENS.y, width: 344, height: LENS.height, fill: 'transparent' });
  stage.append(
    backRoom({ height: HEIGHT, light: [180, 70, 200] }),
    shape('path', { d: `M${lineX(0)} ${lineY(0)}L${lineX(2000)} ${lineY(2000)}M${lineX(2000)} ${lineY(1800)}L${lineX(MOST)} ${lineY(priceAfterCode(MOST))}`, class: 'tuning-curve is-own' }),
    shape('path', { d: `M${LINE.left} ${LINE.bottom}H${LINE.right}`, class: 'chart-axis' }),
    ...[0, 20, 60, 100, 140].map((dollars) => label(`$${dollars}`, lineX(dollars * 100), LINE.bottom + 16, { class: 's-tiny' })),
    label('10% off from $20: what the customer pays', 128, 16, { class: 's-tiny' }),
    lens,
    ruler,
    rows,
    pinLayer
  );
  room.stage.append(stage);

  function showLens() {
    const at = pins[now];
    const middle = 180;
    const cents = Array.from({ length: LENS.reach * 2 + 1 }, (_, i) => at - LENS.reach + i).filter((cent) => cent >= 0 && cent <= MOST);
    lens.replaceChildren(
      shape('path', { d: `M${lineX(at)} ${LINE.bottom + 20}L8 ${LENS.y}M${lineX(at)} ${LINE.bottom + 20}L352 ${LENS.y}`, class: 'sight' }),
      shape('rect', { x: 8, y: LENS.y, width: 344, height: LENS.height, class: 'tool-page' }),
      ...cents.map((cent) => {
        const x = middle + (cent - at) * LENS.width;
        const isLong = cent % 5 === 0;
        return shape('path', { d: `M${x} ${LENS.y}v${isLong ? 14 : 8}`, class: 'tool-lines' });
      }),
      ...cents.filter((cent) => cent % 5 === 0 && Math.abs(cent - at) > 3 && Math.abs(cent - at) < 12).map((cent) => label((cent / 100).toFixed(2), middle + (cent - at) * LENS.width, LENS.y + 28, { class: 's-ink is-small' })),
      shape('path', { d: `M${middle} ${LENS.y - 4}v${LENS.height - 16}`, class: 'pin-needle' }),
      label(money(at), middle, LENS.y + LENS.height - 5, { class: 's-ink is-strong' })
    );
  }

  function showRows() {
    const at = pins[now];
    rows.replaceChildren(
      label(`The right answer for ${money(at)}: ${money(priceAfterCode(at))}`, 14, ROWS.top - 10, { class: 's-small', 'text-anchor': 'start' }),
      ...BROKEN_PRICES.map(({ id, text, price }, i) => {
        const by = pins.map((cents) => caughtBy(cents).includes(id));
        const isCaught = by.some(Boolean);
        const y = ROWS.top + i * ROWS.height;
        return group(
          {},
          shape('rect', { x: 8, y, width: 344, height: ROWS.height - 4, class: `tag-paper ${isCaught ? 'is-torn' : ''}` }),
          label(text, 16, y + 16.5, { class: 's-ink', 'text-anchor': 'start' }),
          label(money(price(at)), 268, y + 16.5, { class: `s-ink ${by[now] ? 'is-strong' : ''}`, 'text-anchor': 'end' }),
          ...pins.map((_, pin) => group({ transform: `translate(${290 + pin * 24} ${y + 12})` }, shape('circle', { r: 9, class: by[pin] ? 'pin-head' : 'pin-hole' }), label(NAMES[pin], 0, 4, { class: `s-ink is-small ${by[pin] ? 'is-light' : ''}` })))
        );
      })
    );
  }

  function showPins() {
    [...pinLayer.children].forEach((el, i) => {
      set(el, { transform: `translate(${lineX(pins[i])} 0)` });
      el.classList.toggle('is-now', i === now);
      pinTells[i](pins[i]);
    });
  }

  function hangPins() {
    pinTells.length = 0;
    redraw(
      pinLayer,
      ...pins.map((_, i) => {
        const el = group(
          { class: 'pin' },
          shape('rect', { x: -19, y: 22, width: 38, height: 84, fill: 'transparent' }),
          shape('path', { d: `M0 50V${LINE.bottom}`, class: 'pin-needle' }),
          shape('circle', { cy: 42, r: 12, class: 'pin-head' }),
          label(NAMES[i], 0, 46.5, { class: 's-label' })
        );
        pinTells.push(asSlider(el, { name: `Test ${NAMES[i]}`, min: 0, max: MOST, step: 1, big: 100, read: (cents) => `${money(cents)}, catches ${caughtBy(cents).length} of 5`, change: (cents) => move(i, cents) }));
        el.addEventListener('focus', () => choose(i));
        onDrag(stage, el, { start: () => choose(i), move: ({ x }) => move(i, roughly(x)), end: judge });
        return el;
      })
    );
  }

  function choose(pin) {
    if (now === pin) return;
    now = pin;
    show();
  }

  function show() {
    showPins();
    showLens();
    showRows();
  }

  function move(pin, cents) {
    const to = clamp(cents, 0, MOST);
    if (pins[pin] === to && now === pin) return;
    now = pin;
    pins[pin] = to;
    room.sound('tick');
    show();
    if (!stage.querySelector('.is-held')) judge(); // where a pin is let go counts, and not what it passes on the way
  }

  function judge() {
    const at = pins[now];
    const mine = caughtBy(at);
    const all = new Set(pins.flatMap(caughtBy));
    if (room.task() === 0) {
      if (mine.includes('edge')) {
        room.say('Exactly $20.00. One cent more or less, and “more than $20” gives the same answers as the right version. That’s why tests belong right on the limit.', 'is-good');
        room.reach(0);
      } else room.say(at < 2000 ? `${money(at)} is below the limit. Both versions charge the full price.` : `At ${money(at)}, “more than $20” gives the right answer too. Where would it differ? Slide the strip below for single cents.`);
    } else if (room.task() === 1) {
      if (mine.length >= 3) {
        room.say(`${money(at)} catches three. It’s large enough for a hidden maximum, and 10% of it ends in half a cent, so the rounding shows as well.`, 'is-good');
        room.reach(1);
      } else if (!mine.length) room.say(`${money(at)} catches nothing. Every broken version happens to give the right answer here. This test would always be green.`, 'is-bad');
      else room.say(`${money(at)} catches ${mine.length}. ${mine.includes('cap') ? 'The maximum shows. For the rounding, 10% must end in half a cent.' : mine.includes('cents') ? 'The rounding shows. For the hidden maximum, the order has to be larger.' : 'Look at the answers: which versions still agree with the right one?'}`);
    } else if (all.size === 5) {
      room.say(`All five, with ${pins.map(money).join(', ')}. One test below the limit, one right on it, and an awkward large amount. Thousands of other orders would add nothing.`, 'is-good');
      room.reach(2);
    } else {
      const missing = BROKEN_PRICES.filter(({ id }) => !all.has(id)).map(({ text }) => text);
      room.say(`Caught so far: ${all.size} of 5. Still undetected: ${missing.join('; ')}.`);
    }
  }

  // The strip under the magnifier moves by single cents: pull it to the left, and the amount grows.
  let held = 0;
  let from = 0;
  onDrag(stage, ruler, {
    start: ({ x }) => {
      held = pins[now];
      from = x;
    },
    move: ({ x }) => move(now, held + Math.round((from - x) / LENS.width)),
    end: ({ x }, { hasMoved }) => (hasMoved ? judge() : move(now, pins[now] + Math.round((x - 180) / LENS.width))),
  });

  room.onTask = (task) => {
    if (task === 2 && pins.length === 1) {
      pins = [1000, 6400, 12000];
      now = 0;
      hangPins();
    }
    show();
    room.say(task === 1 ? 'A single test can catch several mistakes. Look for an amount at which three versions give a wrong answer.' : 'Now you have three tests. Drag a pin roughly into place, and then slide the strip for single cents.');
  };

  hangPins();
  show();
  room.say('Five broken versions, and a test at $64.00. So far it catches one of them. Drag the pin, or slide the strip under it for single cents.');
}

export const inputsLab = {
  title: 'Five Broken Versions',
  invite: 'Put your tests exactly where the mistakes are, down to a single cent.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M-54 26L-12 -4M-12 8L54 -34', class: 'tuning-curve is-own' }),
      shape('path', { d: 'M-12 -6V34', class: 'pin-needle' }),
      shape('circle', { cx: -12, cy: -16, r: 13, class: 'pin-head' }),
      shape('path', { d: 'M-56 34H56', class: 'chart-axis' })
    ),
  goals: ['Find the one amount that catches the version “more than $20”.', 'Find an amount that catches three broken versions at once.', 'Catch all five with three tests.'],
  build,
};
