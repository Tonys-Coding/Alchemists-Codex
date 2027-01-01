/** Shipping Code Safely, lesson 1: turn up a discount until it costs more, move one wire, and mark how far a change reaches. */
import { redraw, sprite } from './lab-pieces.mjs?v=3';
import { asButton, asSlider, backRoom, clamp, group, label, makeStage, onDrag, onTap, pause, set, shape } from './lab-scene.mjs?v=2';
import { PARTS, checkoutTotal, money, reachOf } from './shipping-engine.mjs?v=1';

const HEIGHT = 330;
const CART = 5200;
const MOST = 30;
const PLOT = { left: 46, right: 342, top: 178, bottom: 294, low: 3600, high: 5900 };
const plotX = (percent) => PLOT.left + (percent / MOST) * (PLOT.right - PLOT.left);
const plotY = (cents) => PLOT.bottom - ((cents - PLOT.low) / (PLOT.high - PLOT.low)) * (PLOT.bottom - PLOT.top);
/** Where the shipping rule can get its price from. */
const SOCKETS = { before: [54, 88], after: [284, 88] };

const WHERE = {
  prices: [58, 46],
  search: [58, 132],
  cart: [180, 46],
  discount: [302, 46],
  shipping: [302, 132],
  total: [180, 200],
  charge: [84, 280],
  receipt: [276, 280],
};
const CHANGED = 'cart';

const box = (x, y, width, name, value, look = '') =>
  group(
    { transform: `translate(${x} ${y})` },
    shape('rect', { x: -width / 2, width, height: 44, class: `result-board ${look}` }),
    label(name, 0, 16, { class: 's-tiny' }),
    label(value, 0, 34)
  );

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A discount, a shipping rule, and what the customer pays' });
  const wires = group({});
  const boxes = group({});
  const chart = group({});
  const map = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 200, 220] }), wires, boxes, chart, map);
  room.stage.append(stage);

  let percent = 0;
  let seen = 0;
  let basis = 'after';
  const pay = (at) => checkoutTotal(CART, at, { basis });

  /* The pointer on the line, moved with a finger or with keys. */
  const pointer = group({}, shape('circle', { r: 24, fill: 'transparent' }), shape('circle', { r: 10, class: 'tool-brass' }), shape('circle', { r: 3.5, class: 'crank-knob' }));
  const tellPercent = asSlider(pointer, { name: 'Discount', min: 0, max: MOST, read: (at) => `${at}% off, the customer pays ${money(pay(at).total)}`, change: (at) => turnTo(at) });
  onDrag(stage, pointer, { move: ({ x }) => turnTo(clamp(Math.round(((x - PLOT.left) / (PLOT.right - PLOT.left)) * MOST), 0, MOST)) });
  const line = group({});
  chart.append(
    shape('path', { d: `M${PLOT.left} ${PLOT.top - 8}V${PLOT.bottom}H${PLOT.right + 4}`, class: 'chart-axis' }),
    ...[40, 45, 50, 55].map((dollars) => label(`$${dollars}`, PLOT.left - 6, plotY(dollars * 100) + 4, { class: 's-tiny', 'text-anchor': 'end' })),
    ...[0, 10, 20, 30].map((at) => label(`${at}%`, plotX(at), PLOT.bottom + 16, { class: 's-tiny' })),
    label('discount', (PLOT.left + PLOT.right) / 2, PLOT.bottom + 27, { class: 's-tiny' }),
    shape('path', { d: `M${PLOT.left} ${plotY(CART)}H${PLOT.right}`, class: 'sight' }),
    label('without a discount: $52.00', PLOT.right, plotY(CART) - 6, { class: 's-tiny', 'text-anchor': 'end' }),
    line,
    pointer
  );

  /* The plug that says which price the shipping rule looks at. */
  const plug = sprite(group({}, shape('circle', { r: 26, fill: 'transparent' }), shape('rect', { x: -9, y: -8, width: 18, height: 18, class: 'tool-brass' }), shape('path', { d: 'M-4 -8v-8M4 -8v-8', class: 'wire-shackle' })), ...SOCKETS.after);
  asButton(plug.el, '', () => plugInto(basis === 'after' ? 'before' : 'after'));
  onDrag(stage, plug.el, {
    start: () => room.task() > 0,
    move: ({ x, y }) => {
      plug.jump(clamp(x, 20, 340), clamp(y, 60, 160));
      drawWires();
    },
    end: ({ x }, { hasMoved }) => plugInto(hasMoved ? (x < 180 ? 'before' : 'after') : basis === 'after' ? 'before' : 'after'),
  });

  function drawWires() {
    wires.replaceChildren(
      shape('path', { d: 'M98 48H136M224 48H262M328 70V112M230 134H262', class: 'wire' }),
      ...Object.values(SOCKETS).map(([x, y]) => shape('circle', { cx: x, cy: y - 14, r: 11, class: 'memory-slot' })),
      shape('path', { d: `M180 112C180 92 ${plug.x} ${plug.y + 40} ${plug.x} ${plug.y + 8}`, class: 'wire' })
    );
  }

  function show() {
    const { after, shipping, total } = pay(percent);
    boxes.replaceChildren(
      box(54, 26, 88, 'lamp and mug', money(CART)),
      box(180, 26, 88, 'discount', `${percent}%`),
      box(306, 26, 88, 'price now', money(after)),
      box(180, 112, 100, 'free from $50', shipping ? money(shipping) : 'free'),
      box(306, 112, 88, 'to pay', money(total), total > CART ? 'is-hot' : '')
    );
    const steps = Array.from({ length: seen + 1 }, (_, at) => [plotX(at), plotY(pay(at).total)]);
    const isJump = (i) => i > 0 && steps[i][1] < steps[i - 1][1];
    line.replaceChildren(shape('path', { d: steps.map(([x, y], i) => `${i === 0 || isJump(i) ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''), class: 'tuning-curve is-own' }));
    pointer.setAttribute('transform', `translate(${plotX(percent)} ${plotY(total)})`);
    tellPercent(percent);
    set(plug.el, { 'aria-label': `The shipping rule looks at the price ${basis} the discount. Press to change it`, 'aria-disabled': room.task() ? null : 'true', tabindex: room.task() ? 0 : -1 });
  }

  function turnTo(at) {
    if (at === percent) return;
    percent = at;
    seen = Math.max(seen, at);
    room.sound('tick');
    show();
    judge();
  }

  function plugInto(where) {
    basis = where;
    room.sound('select');
    plug.to(...SOCKETS[where], 220);
    plug.jump(...SOCKETS[where]);
    drawWires();
    seen = MOST;
    show();
    judge();
  }

  function judge() {
    const { after, total } = pay(percent);
    const off = `${percent}% off`;
    if (basis === 'before') {
      if (room.task() > 0) room.reach(1);
      room.say('Shipping now looks at the price before the discount, and the line only goes down. Neither version is a programming mistake. Someone has to decide which one is meant.', 'is-good');
    } else if (total > CART) {
      if (room.task() === 0) room.reach(0);
      room.say(`${off}, and the customer pays ${money(total)} instead of ${money(CART)}. The discount brought the price down to ${money(after)}, so shipping isn’t free anymore. Both rules did their job.`, room.task() === 0 ? 'is-good' : 'is-bad');
    } else if (after < 5000) room.say(`${off} makes ${money(total)}. It’s cheaper than without a discount again, but still $7 more than it could be.`);
    else room.say(`${off} makes ${money(total)}. Shipping is still free. Go on.`);
  }

  /* Task 3: which parts can a change reach? */
  const marked = new Set();
  const nodes = {};
  const reached = reachOf(CHANGED);
  const isReached = (name) => reached.flat().includes(name);
  const NOT = {
    prices: 'The cart gets its prices from the list. The list doesn’t need anything from the cart.',
    search: 'Search uses the price list. It never looks at the cart.',
  };

  function showMap() {
    const link = (from, to) => {
      const [[a, b], [c, d]] = [WHERE[from], WHERE[to]];
      const isLit = (from === CHANGED || marked.has(from)) && marked.has(to);
      const isFlat = b === d;
      const [start, end] = isFlat ? [[a + 48 * Math.sign(c - a), b], [c - 48 * Math.sign(c - a), d]] : [[a, b + 17], [c, d - 17]];
      return shape('path', { d: `M${start.join(' ')}L${end.join(' ')}`, class: `wire ${isLit ? '' : 'is-dim'}` });
    };
    redraw(
      map,
      ...Object.entries(PARTS).flatMap(([name, { from }]) => from.map((source) => link(source, name))),
      ...Object.entries(PARTS).map(([name, { text }]) => {
        const isStart = name === CHANGED;
        const look = isStart ? 'is-start' : marked.has(name) ? 'is-reached' : '';
        const el = group({ transform: `translate(${WHERE[name].join(' ')})`, class: `ripple-part ${look}` }, shape('circle', { r: 20, class: 'ripple-ring' }), shape('rect', { x: -48, y: -17, width: 96, height: 34 }), label(text, 0, 4.5));
        nodes[name] = el;
        if (isStart) return el;
        onTap(el, `${text}${marked.has(name) ? ', marked' : ''}`, () => mark(name));
        el.dataset.key = `part-${name}`;
        return el;
      }),
      label('you change this', WHERE[CHANGED][0], WHERE[CHANGED][1] - 24, { class: 's-tiny is-lit' })
    );
  }

  async function mark(name) {
    if (room.isMet(2) || marked.has(name)) return;
    if (!isReached(name)) {
      room.sound('crack');
      room.say(NOT[name], 'is-bad');
      return;
    }
    marked.add(name);
    room.sound('select');
    showMap();
    const left = reached.flat().length - marked.size;
    const sources = PARTS[name].from.map((source) => PARTS[source].text).join(' and from ');
    if (left) {
      room.say(`Right: ${PARTS[name].text} gets its value from ${sources}. ${left} more.`);
      return;
    }
    room.say('Five parts, and you only touched one. Everything behind it uses its result, or the result of something that does. That’s the blast radius.', 'is-good');
    room.reach(2);
    for (const wave of reached) {
      for (const part of wave) nodes[part].classList.add('is-hit');
      await pause(260);
    }
  }

  room.onTask = (task) => {
    const isMap = task === 2;
    for (const [layer, isShown] of [[wires, !isMap], [boxes, !isMap], [chart, !isMap], [plug.el, !isMap], [map, isMap]]) set(layer, { display: isShown ? null : 'none' });
    if (isMap) {
      stage.setAttribute('aria-label', 'The parts of a shop, and which one uses which');
      showMap();
      room.say('A wire leads from each part to the parts that use its value. You change how the cart total is calculated. Tap everything that this can change.');
    } else {
      show();
      room.say('The brass plug says which price the shipping rule looks at. Drag it to the other socket and watch the line.');
    }
  };

  stage.append(plug.el);
  set(map, { display: 'none' });
  drawWires();
  show();
  room.say('An order costs $52.00, and from $50 on, shipping is free. Drag the brass point to the right to turn up the discount.');
}

export const rippleLab = {
  title: 'The Discount That Costs More',
  invite: 'Turn up a discount, watch the price jump, and find out how far one small change reaches.',
  emblem: () =>
    group(
      {},
      shape('circle', { r: 46, class: 'ripple-ring is-far' }),
      shape('circle', { r: 30, class: 'ripple-ring' }),
      shape('circle', { r: 14, class: 'tool-brass' }),
      shape('path', { d: 'M-3 -5h6v10h-6z', class: 'crank-knob' })
    ),
  goals: ['Turn up the discount until the customer pays more than without it.', 'Move the plug so that a discount never costs more.', 'Mark every part that a change to the cart total can reach.'],
  build,
};
