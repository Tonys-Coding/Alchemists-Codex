/** Shipping Code Safely, lesson 3: stretch a test over the pieces of an app, and see what it notices and what it costs. */
import { redraw } from './lab-pieces.mjs?v=4';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, onTap, pause, set, shape } from './lab-scene.mjs?v=2';
import { CHAIN, CHAIN_BUGS, runSpan } from './shipping-engine.mjs?v=1';

const HEIGHT = 318;
const PIECE = 66;
const STEP = 70;
const pieceX = (i) => 40 + i * STEP;
const ICONS = {
  button: 'M-14 -7h28v14h-28zM2 2l3 14l3 -5l6 1z',
  page: 'M-13 -14h26v28h-26zM-13 -7h26M-8 -1h16M-8 5h10',
  price: 'M-14 -3l12 -11h13v13l-12 12zM5 -8a2 2 0 1 0 .1 0',
  order: 'M-10 -14h20v28l-5 -4l-5 4l-5 -4l-5 4zM-5 -7h10M-5 -1h10',
  table: 'M-13 -9c0 -7 26 -7 26 0v18c0 7 -26 7 -26 0zM-13 -9c0 7 26 7 26 0M-13 0c0 7 26 7 26 0',
};
export const timeText = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/**
 * The five pieces of an app in a row, and a test that can be stretched over them. `changed` hears about every new length.
 * It is used again in the final challenge.
 */
export function spanOver(stage, { y, span, changed }) {
  const pieces = group({ transform: `translate(0 ${y})` });
  const hands = group({ transform: `translate(0 ${y})` });
  let lit = {};

  const cover = shape('rect', { y: -40, height: 104, class: 'span-cover' });
  const ends = ['from', 'to'].map((end, side) => {
    const el = group({}, shape('rect', { x: side ? -8 : -28, y: -44, width: 36, height: 112, fill: 'transparent' }), shape('path', { d: side ? 'M-10 -40H0V64H-10' : 'M10 -40H0V64H10', class: 'span-end' }), shape('circle', { cx: side ? -3 : 3, cy: 12, r: 9, class: 'tool-brass' }));
    const tell = asSlider(el, { name: side ? 'The test ends at' : 'The test begins at', min: 0, max: 4, big: 4, read: (at) => CHAIN[at].text, change: (at) => stretch(side, at) });
    onDrag(stage, el, { move: ({ x }) => stretch(side, clamp(Math.round((x - pieceX(0) + (side ? -PIECE / 2 : PIECE / 2)) / STEP), 0, 4)) });
    return { el, tell };
  });
  hands.append(cover, ...ends.map(({ el }) => el));

  function stretch(side, at) {
    const next = side ? [Math.min(span[0], at), at] : [at, Math.max(span[1], at)];
    if (next.join() === span.join()) return;
    span = next;
    lit = {};
    show();
    changed(span);
  }

  function show() {
    const [from, to] = span;
    pieces.replaceChildren(
      shape('path', { d: `M${pieceX(0)} 12H${pieceX(4)}`, class: 'span-shaft' }),
      ...CHAIN.slice(1).map((_, i) => shape('circle', { cx: pieceX(i) + STEP / 2, cy: 12, r: 5, class: `span-joint ${lit[`joint-${i}`] || ''}` })),
      ...CHAIN.map(({ id, text }, i) => {
        const isIn = i >= from && i <= to;
        const el = group(
          { transform: `translate(${pieceX(i)} 12)`, class: `span-piece ${isIn ? 'is-in' : ''} ${lit[id] || ''}` },
          shape('rect', { x: -30, y: -30, width: 60, height: 60, class: 'result-board' }),
          shape('path', { d: ICONS[id], class: 'part-icon' }),
          label(text, 0, 46, { class: 's-tiny' })
        );
        el.addEventListener('click', () => {
          const side = Math.abs(i - from) <= Math.abs(i - to) && i !== to ? 0 : 1;
          if (i < from || i > to) stretch(i < from ? 0 : 1, i);
          else stretch(side, i);
        });
        return el;
      })
    );
    set(cover, { x: pieceX(from) - PIECE / 2, width: (to - from) * STEP + PIECE });
    ends.forEach(({ el, tell }, side) => {
      set(el, { transform: `translate(${pieceX(span[side]) + (side ? PIECE / 2 : -PIECE / 2)} 0)` });
      tell(span[side]);
    });
  }

  show();
  return {
    parts: [pieces, hands],
    get span() {
      return span;
    },
    set(next) {
      span = next;
      lit = {};
      show();
    },
    /** Send the test through its pieces, one after another. If it fails, everything it ran is a suspect. */
    async run(fails) {
      const [from, to] = span;
      for (let i = from; i <= to; i += 1) {
        lit = { [CHAIN[i].id]: 'is-running' };
        show();
        await pause(170);
      }
      lit = {};
      for (let i = from; i <= to; i += 1) {
        lit[CHAIN[i].id] = fails ? 'is-suspect' : 'is-fine';
        if (i < to) lit[`joint-${i}`] = fails ? 'is-suspect' : 'is-fine';
      }
      show();
    },
  };
}

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'The five pieces an order passes through, and a test stretched over some of them' });
  const below = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 90, 210] }), label('An order goes from left to right', 180, 26, { class: 's-small' }));
  const test = spanOver(stage, { y: 84, span: [0, 4], changed: () => { last = null; room.sound('tick'); show(); } });
  stage.append(...test.parts, below);
  room.stage.append(stage);

  let last = null;
  let cases = 1;
  let kept = [];
  let isBusy = false;
  const LIMIT = 5000;
  const bugNow = () => ['rule', 'units', null][room.task()];

  /** How long the test takes, as a candle that burns down. */
  function show() {
    const isSet = room.task() === 2;
    const { ms, suspects } = runSpan(test.span, bugNow(), isSet ? cases : 1);
    const joints = test.span[1] - test.span[0];
    if (!isSet) {
      const width = Math.max(3, Math.log10(ms + 1) * 88);
      redraw(
        below,
        label('One run takes', 20, 186, { class: 's-small', 'text-anchor': 'start' }),
        shape('rect', { x: 20, y: 196, width: 310, height: 22, class: 'memory-slot' }),
        shape('rect', { x: 20, y: 196, width, height: 22, class: 'chance-bar' }),
        label(timeText(ms), Math.min(300, 28 + width), 212, { class: `s-label ${width > 270 ? 'is-inked' : ''}`, 'text-anchor': width > 270 ? 'end' : 'start' }),
        label('Places to search if it fails', 20, 246, { class: 's-small', 'text-anchor': 'start' }),
        ...Array.from({ length: suspects }, (_, i) => shape(i % 2 ? 'circle' : 'rect', i % 2 ? { cx: 31 + i * 34, cy: 270, r: 6, class: `span-joint ${last?.fails ? 'is-suspect' : ''}` } : { x: 20 + i * 34, y: 259, width: 22, height: 22, class: `search-place ${last?.fails ? 'is-suspect' : ''}` })),
        label(joints ? `${joints + 1} pieces, and ${joints === 1 ? 'the place' : `${joints} places`} where they meet` : 'only one piece', 20, 304, { class: 's-tiny', 'text-anchor': 'start' })
      );
      return;
    }
    const total = kept.reduce((sum, one) => sum + one.ms, 0);
    redraw(
      below,
      label('Your set of tests. Tap one to take it out', 20, 178, { class: 's-small', 'text-anchor': 'start' }),
      ...[0, 1, 2].map((i) => {
        const one = kept[i];
        const y = 188 + i * 30;
        if (!one) return shape('rect', { x: 20, y, width: 320, height: 25, class: 'memory-slot' });
        const name = one.span[0] === one.span[1] ? CHAIN[one.span[0]].text : `${CHAIN[one.span[0]].text} to ${CHAIN[one.span[1]].text}`;
        const el = group({}, shape('rect', { x: 20, y, width: 320, height: 25, class: 'tag-paper' }), label(`${name}, ${one.cases === 1 ? 'one price' : 'ten prices'}`, 30, y + 17, { class: 's-ink', 'text-anchor': 'start' }), label(timeText(one.ms), 330, y + 17, { class: 's-ink is-strong', 'text-anchor': 'end' }));
        el.dataset.key = `kept-${i}`;
        return onTap(el, `Take out: ${name}`, () => {
          kept = kept.filter((other) => other !== one);
          room.sound('tick');
          show();
          room.say(`Taken out. ${kept.length ? `Your set now takes ${timeText(kept.reduce((sum, { ms: each }) => sum + each, 0))}.` : 'Your set is empty.'}`);
        });
      }),
      shape('rect', { x: 20, y: 284, width: 320, height: 14, class: 'memory-slot' }),
      shape('rect', { x: 20, y: 284, width: clamp((total / LIMIT) * 200, total ? 2 : 0, 320), height: 14, class: `chance-bar ${total > LIMIT ? 'is-over' : ''}` }),
      shape('path', { d: 'M220 278v26', class: 'tuning-line' }),
      label('5 s', 220, 315, { class: 's-tiny is-lit' }),
      label(`altogether ${timeText(total)}`, 20, 313, { class: 's-tiny', 'text-anchor': 'start' })
    );
  }

  async function runIt() {
    if (isBusy) return;
    isBusy = true;
    const task = room.task();
    const result = runSpan(test.span, bugNow());
    await test.run(result.fails);
    last = result;
    isBusy = false;
    show();
    room.sound(result.fails ? 'crack' : 'tick');
    const { at, text } = CHAIN_BUGS[bugNow()];
    if (!result.fails) {
      const isPart = at.some((id) => result.pieces.includes(id));
      room.say(isPart ? 'It’s green. This piece keeps its promise when it runs alone. So the mistake can only show where it meets another one.' : 'It’s green. The mistake isn’t in anything that this test ran.', 'is-bad');
    } else if (result.pieces.length > at.length) {
      room.say(`It’s red: something is wrong in one of ${result.suspects} places. It took ${timeText(result.ms)}. A smaller test would tell you more, and faster.`);
    } else if (task === 0) {
      room.say(`It’s red, and there’s only one place to look. ${text} It took 1 millisecond instead of 3.1 seconds.`, 'is-good');
      room.reach(0);
    } else {
      room.say(`It’s red. ${text} Each piece is right by itself, so no smaller test can see this.`, 'is-good');
      room.reach(1);
    }
  }

  function keep() {
    if (kept.length === 3) {
      room.say('There’s only room for three. Tap one to take it out.', 'is-bad');
      return;
    }
    kept.push({ span: test.span, cases, ms: runSpan(test.span, null, cases).ms });
    show();
    const total = kept.reduce((sum, { ms }) => sum + ms, 0);
    const hasPrices = kept.some((one) => one.cases === 10 && one.span[0] <= 2 && one.span[1] >= 2);
    const hasWay = kept.some((one) => one.span[0] === 0 && one.span[1] === 4);
    if (total > LIMIT) room.say(`${timeText(total)}. That’s too long to run after every change. Does every price have to take the whole way?`, 'is-bad');
    else if (hasPrices && hasWay) {
      room.say(`Everything is checked in ${timeText(total)}. Ten prices where they’re calculated, and one order to show that all pieces are connected.`, 'is-good');
      room.reach(2);
    } else room.say(hasPrices ? 'The ten prices are checked. Now nobody knows whether the button is connected to anything.' : hasWay ? 'The whole way works for one order. The ten prices are still missing.' : 'This helps, but both parts of the task are still open: ten prices, and the whole way once.');
  }

  function furnish() {
    room.bench.clear();
    if (room.task() < 2) {
      room.bench.buttons([['Run the test', runIt, 'is-main']]);
      return;
    }
    room.bench.choice({ name: 'How many prices it tries', options: [['1', 'One price'], ['10', 'Ten prices']], value: String(cases), pick: (value) => { cases = Number(value); show(); } });
    room.bench.buttons([['Add this test to the set', keep, 'is-main']]);
  }

  room.onTask = (task) => {
    last = null;
    test.set([0, 4]);
    furnish();
    show();
    room.say(task === 1 ? 'An order of $57.60 was saved as $5,760.00. Every piece works when it’s tested alone. Find the smallest test that still turns red.' : 'Ten different prices have to be right, and the whole way has to work. Stretch a test, choose how many prices it tries, and add it.');
  };

  furnish();
  show();
  room.say('Somewhere, 10% became 1%. This test covers the whole app. Run it, and then pull its ends together until it points at the mistake.');
}

export const spanLab = {
  title: 'How Long Should a Test Be?',
  invite: 'Stretch a test over an app, piece by piece, and find the shortest one that still sees the mistake.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M-54 0H54', class: 'span-shaft' }),
      ...[-40, 0, 40].map((x) => shape('rect', { x: x - 14, y: -14, width: 28, height: 28, class: x ? 'tool-wood' : 'tool-brass' })),
      shape('path', { d: 'M-12 -32H-22V32H-12M12 -32H22V32H12', class: 'span-end' })
    ),
  goals: ['10% became 1%. Find the shortest test that turns red.', 'Now two pieces misunderstand each other. Find the shortest test that sees it.', 'Check ten prices and the whole way once, in less than 5 seconds.'],
  build,
};
