/** Shipping Code Safely, lesson 7: follow a value back to where it began, change it on the way, and guard the line. */
import { redraw, sprite } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, backRoom, clamp, group, label, makeStage, onDrag, onTap, pause, set, shape } from './lab-scene.mjs?v=2';
import { money, placeOrder } from './shipping-engine.mjs?v=1';

const HEIGHT = 322;
const CHAR = 7.5; // the width of one letter of code
const LEFT = 18;
const LINES = {
  send: { y: 70, code: "send('/order', { items, total });" },
  open: { y: 170, code: 'function placeOrder(request) {' },
  take: { y: 202, code: '  const { items, total } = request;' },
  charge: { y: 234, code: '  charge(total);' },
  save: { y: 266, code: '  save(items, total);' },
  close: { y: 294, code: '}' },
};
/* The places in the code that hold a value, and where each one got it from. */
const PLACES = {
  sentItems: { line: 'send', word: 'items' },
  sentTotal: { line: 'send', word: 'total' },
  request: { line: 'open', word: 'request', from: ['sentTotal'] },
  opened: { line: 'take', word: 'request', from: ['request', 'sentTotal'] },
  items: { line: 'take', word: 'items' },
  total: { line: 'take', word: 'total', from: ['opened', 'request'] },
  charged: { line: 'charge', word: 'total', from: ['total'] },
  savedItems: { line: 'save', word: 'items' },
  savedTotal: { line: 'save', word: 'total' },
};
for (const place of Object.values(PLACES)) {
  const { y, code } = LINES[place.line];
  Object.assign(place, { x: LEFT + code.indexOf(place.word) * CHAR, y, width: place.word.length * CHAR });
}
const HERE = { sentTotal: 'what the browser sends', request: 'the parameter', opened: 'the request on this line', total: 'this total', charged: 'the charge' };

const LAMP = 4000;
const MUG = 1200;

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Code in the browser, code on the server, and the line between them' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 200, 230] }), layer);
  room.stage.append(stage);

  /* ---------- Task 1: follow it back ---------- */
  let path = ['charged'];
  const loose = shape('path', { class: 'thread is-waiting' });
  const topOf = ({ x, y, width }) => [x + width / 2, y - 15];
  const bottomOf = ({ x, y, width }) => [x + width / 2, y + 8];

  /** A thread from one place to an earlier one. Within a line, it goes over the words. */
  function threadBetween(from, to) {
    const [a, b] = topOf(from);
    if (from.y === to.y) return `M${a} ${b}Q${(a + topOf(to)[0]) / 2} ${b - 20} ${topOf(to)[0]} ${b}`;
    const [c, d] = bottomOf(to);
    return `M${a} ${b}C${a} ${(b + d) / 2} ${c} ${(b + d) / 2} ${c} ${d}`;
  }

  function showCode() {
    const now = path.at(-1);
    const isDone = now === 'sentTotal';
    redraw(
      layer,
      shape('rect', { x: 8, y: 28, width: 344, height: 60, class: 'tool-page' }),
      label('in the browser', LEFT, 45, { class: 's-ink is-small', 'text-anchor': 'start' }),
      shape('path', { d: 'M8 110H352', class: `sight ${isDone ? 'is-crossed' : ''}` }),
      label('the trust boundary', 344, 104, { class: 's-tiny is-lit', 'text-anchor': 'end' }),
      shape('rect', { x: 8, y: 128, width: 344, height: 182, class: 'tool-page' }),
      label('on the server', LEFT, 146, { class: 's-ink is-small', 'text-anchor': 'start' }),
      ...Object.entries(PLACES).map(([name, place]) => {
        const look = name === now ? 'is-now' : path.includes(name) ? 'is-passed' : '';
        const el = group(
          { class: `code-place ${look}` },
          shape('rect', { x: place.x - 12, y: place.y - 20, width: place.width + 24, height: 32, fill: 'transparent' }),
          shape('rect', { x: place.x - 3, y: place.y - 14, width: place.width + 6, height: 21, class: 'code-mark' })
        );
        el.dataset.key = `place-${name}`;
        const text = `${place.word}, in the line ${LINES[place.line].code.trim()}${name === now ? ', you are here' : ''}`;
        if (name !== now) return onTap(el, text, () => follow(name));
        asButton(el, text, () => {});
        onDrag(stage, el, {
          start: () => !isDone && layer.append(loose),
          move: ({ x, y }) => set(loose, { d: `M${topOf(place).join(' ')}L${x} ${y}` }),
          end: ({ x, y }, { hasMoved }) => {
            loose.remove();
            set(loose, { d: 'M0 0' });
            if (!hasMoved) return;
            const over = Object.entries(PLACES).find(([other, at]) => other !== now && x > at.x - 14 && x < at.x + at.width + 14 && y > at.y - 24 && y < at.y + 16);
            if (over) follow(over[0]);
          },
        });
        return el;
      }),
      ...Object.values(LINES).map(({ y, code }) => label(code.trim(), LEFT + (code.length - code.trimStart().length) * CHAR, y, { class: 's-ink', 'text-anchor': 'start' })),
      ...path.slice(1).map((name, i) => shape('path', { d: threadBetween(PLACES[path[i]], PLACES[name]), class: `thread ${isDone ? 'is-waiting' : ''}` }))
    );
  }

  function follow(name) {
    const now = path.at(-1);
    if (now === 'sentTotal') return;
    if (!PLACES[now].from.includes(name)) {
      room.sound('crack');
      const isAhead = path.includes(name);
      if (isAhead) room.say('You were there already. Go further back.', 'is-bad');
      else if (name === 'savedTotal') room.say('That line only uses the value, too. Look for the place where it was put into “total”.', 'is-bad');
      else if (PLACES[name].word === 'items') room.say('That’s another value. Follow the total.', 'is-bad');
      else room.say(`One step too far. Where does ${HERE[now]} get its value from directly?`, 'is-bad');
      return;
    }
    path.push(name);
    room.sound('select');
    showCode();
    if (name === 'total') room.say('It was taken out of something. Out of what?');
    else if (name === 'opened') room.say('Out of the request. And where does the request come from?');
    else if (name === 'request') room.say('The request is handed in from outside. Who sent it, and what did they put into it?');
    else {
      room.say('It began in the browser, on the other side of the line. Everything up there can be changed by the person sitting in front of it. And nobody checked it on the way.', 'is-good');
      room.reach(0);
    }
  }

  /* ---------- Tasks 2 and 3: send an order that lies ---------- */
  const order = { lamps: 2, mugs: 0, total: 8000 };
  let isTampered = false;
  let hasGuard = false;
  let hasCheated = false;
  let answer = null;
  let isBusy = false;
  const hasOwnPrices = () => room.task() === 2;
  const worth = () => Math.max(0, order.lamps) * LAMP + Math.max(0, order.mugs) * MUG;

  const letter = sprite(group({}, shape('rect', { x: -18, y: -12, width: 36, height: 24, class: 'tag-paper' }), shape('path', { d: 'M-18 -12L0 3L18 -12', class: 'tool-lines' })), 128, 118);
  const board = group({});

  /** A number like on a lock: pull it up or down. */
  function wheel({ name, y, min, max, pixels, step, big, read, get, put }) {
    const text = label('', 121, y + 5, { class: 's-label' });
    const el = group(
      { class: 'number-wheel' },
      shape('rect', { x: 84, y: y - 22, width: 74, height: 44, fill: 'transparent' }),
      shape('rect', { x: 84, y: y - 17, width: 74, height: 34, class: 'machine' }),
      shape('path', { d: `M115 ${y - 11}l6 -4l6 4M115 ${y + 11}l6 4l6 -4`, class: 'wheel-arrows' }),
      text
    );
    const tell = asSlider(el, { name, min, max, step, big, read, change: put });
    let began = 0;
    onDrag(stage, el, {
      start: () => {
        began = get();
      },
      move: (at, { from }) => put(clamp(began + Math.round((from.y - at.y) / pixels) * step, min, max)),
      end: (at, { hasMoved }) => hasMoved || put(clamp(get() + (at.y < y ? step : -step), min, max)),
    });
    return { el, show: () => { text.textContent = read(get()); tell(get()); } };
  }

  const change = (key) => (value) => {
    if (order[key] === value || isBusy) return;
    order[key] = value;
    if (key === 'total') isTampered = true;
    else if (!isTampered) order.total = Math.max(0, order.lamps * LAMP + order.mugs * MUG);
    answer = null;
    room.sound('tick');
    showOrder();
  };
  const wheels = [
    wheel({ name: 'Lamps in the request', y: 72, min: -9, max: 20, pixels: 12, step: 1, big: 5, read: String, get: () => order.lamps, put: change('lamps') }),
    wheel({ name: 'Mugs in the request', y: 118, min: -9, max: 20, pixels: 12, step: 1, big: 5, read: String, get: () => order.mugs, put: change('mugs') }),
    wheel({ name: 'Total in the request', y: 164, min: 1, max: 20_000, pixels: 5, step: 500, big: 2000, read: money, get: () => order.total, put: change('total') }),
  ];

  const guard = group(
    { transform: 'translate(181 118)' },
    shape('path', { d: 'M-15 -20H15V2C15 14 6 20 0 24C-6 20 -15 14 -15 2z', class: 'tool-brass' }),
    shape('path', { d: 'M-7 0l5 6l9 -12', class: 'tool-lines is-thick' })
  );
  const table = group(
    {},
    shape('rect', { x: 8, y: 26, width: 160, height: 170, class: 'tool-page' }),
    label('the request', 18, 42, { class: 's-ink is-small', 'text-anchor': 'start' }),
    ...[['lamps', 77], ['mugs', 123], ['total', 169]].map(([text, y]) => label(text, 18, y, { class: 's-ink is-strong', 'text-anchor': 'start' })),
    shape('path', { d: 'M181 14V204', class: 'sight' }),
    ...wheels.map(({ el }) => el)
  );

  function showOrder() {
    wheels.forEach(({ show }) => show());
    const isOwn = hasOwnPrices();
    const isCheat = answer && !answer.refused && answer.charged < worth();
    const pays = answer && (answer.refused ? 'refused' : answer.charged < 0 ? `-${money(-answer.charged)}` : money(answer.charged));
    board.replaceChildren(
      shape('rect', { x: 194, y: 26, width: 158, height: 170, class: 'tool-page' }),
      label('the server', 204, 42, { class: 's-ink is-small', 'text-anchor': 'start' }),
      ...(isOwn ? ['PRICES = {', '  lamp: 4000,', '  mug: 1200 };', '', 'charge(', '  totalOf(items)', ');'] : ['{ items, total }', '  = request;', '', 'charge(total);']).map((code, i) =>
        label(code.trim(), 204 + (code.startsWith(' ') ? 15 : 0), 68 + i * 19, { class: 's-ink', 'text-anchor': 'start' })
      ),
      shape('rect', { x: 8, y: 214, width: 344, height: 94, class: `result-board ${isCheat ? 'is-hot' : answer ? 'is-sound' : ''}` }),
      label('the goods are worth', 98, 238, { class: 's-tiny' }),
      label(money(worth()), 98, 270, { class: 's-big' }),
      label(answer?.charged < 0 ? 'the shop pays you' : 'your card is charged', 262, 238, { class: 's-tiny' }),
      label(pays || '?', 262, 270, { class: 's-big' }),
      label(answer?.refused ? 'Not a valid order' : isCheat ? 'you cheated the shop' : answer ? 'a fair price' : '', 180, 296, { class: 's-tiny is-lit' })
    );
  }

  async function send() {
    if (isBusy) return;
    isBusy = true;
    const items = [{ id: 'lamp', count: order.lamps }, { id: 'mug', count: order.mugs }].filter(({ count }) => count !== 0);
    answer = null;
    showOrder();
    letter.jump(128, 118);
    set(letter.el, { display: null });
    const reply = placeOrder({ items, total: order.total }, { ownPrices: hasOwnPrices(), checksItems: hasGuard });
    await letter.to(reply.refused ? 158 : 272, 118, 520);
    if (reply.refused) {
      room.sound('crack');
      await letter.to(110, 130, 260);
    }
    await pause(80);
    set(letter.el, { display: 'none' });
    answer = reply;
    isBusy = false;
    showOrder();
    if (!reply.refused) room.sound('confirm');
    judge(reply);
  }

  function judge({ refused, charged }) {
    const isCheat = !refused && charged < worth();
    if (room.task() === 1) {
      if (order.lamps < 2) room.say('You wanted two lamps. Turn the first number back to 2.');
      else if (charged <= 1) {
        room.say('Two lamps for one cent. The server believed the number, because it looks just like an honest one. It has to add up its own prices.', 'is-good');
        room.reach(1);
      } else if (isCheat) room.say(`That worked: ${money(charged)} instead of ${money(worth())}. How low can you go?`);
      else room.say(`The honest price, ${money(charged)}. Now change the total on its way, before you send it.`);
      return;
    }
    if (!hasGuard) {
      if (isCheat) {
        room.say(`${charged < 0 ? `You get ${money(-charged)} back for nothing.` : `You pay ${money(charged)} for goods worth ${money(worth())}.`} The prices were right, but nobody checked whether the counts make sense. Put a guard at the line.`, 'is-bad');
        if (!hasCheated) {
          hasCheated = true;
          room.bench.buttons([['Check every count at the line', putGuard]]);
        }
      } else if (!charged) room.say('An empty order. Nothing gained.');
      else room.say(isTampered ? `The total in your request says ${money(order.total)}, and the server doesn’t care. It charged ${money(charged)}. What else is in the request?` : `${money(charged)}, added up by the server. What else is in the request that you could change?`);
    } else if (refused) {
      room.say('Refused. A count has to be a whole number from 1 to 99. The price can’t be changed, and the counts are checked. That’s everything in the request.', 'is-good');
      room.reach(2);
    } else room.say(`An honest order still goes through: ${money(charged)}. Now try your trick again.`);
  }

  function putGuard() {
    hasGuard = true;
    layer.insertBefore(guard, letter.el);
    room.sound('select');
    answer = null;
    showOrder();
    furnish();
    room.say('Every count that crosses the line has to be a whole number from 1 to 99 now. Send the same order again.');
  }

  function furnish() {
    room.bench.clear();
    room.bench.buttons([['Send the order', send, 'is-main']]);
  }

  room.onTask = (task) => {
    stage.setAttribute('aria-label', 'A request that you can change, the server that receives it, and what your card is charged');
    Object.assign(order, { lamps: 2, mugs: 0, total: 8000 });
    isTampered = false;
    answer = null;
    redraw(layer, table, board, letter.el);
    set(letter.el, { display: 'none' });
    furnish();
    showOrder();
    room.say(task === 1 ? 'You’re the customer now, and the request is on your computer. Every number in it is yours to change. Pull the numbers up or down.' : 'This server ignores your total and adds up its own prices. Is it safe now? Find an order that cheats it.');
  };

  showCode();
  room.say('The card is charged with “total”. Drag from the marked word to the place where it got its value, and go on from there until you reach the beginning.');
}

export const traceLab = {
  title: 'Where Does It Come From?',
  invite: 'Follow a value back to where it began. Then be the customer who changes it on the way.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M0 -46V46', class: 'sight' }),
      shape('rect', { x: -52, y: -15, width: 38, height: 27, class: 'tag-paper' }),
      shape('path', { d: 'M-52 -15L-33 2L-14 -15', class: 'tool-lines' }),
      shape('path', { d: 'M18 -24H54V2C54 18 44 26 36 31C28 26 18 18 18 2z', class: 'tool-brass' }),
      shape('path', { d: 'M27 0l7 8l12 -16', class: 'tool-lines is-thick' })
    ),
  goals: ['Follow the charged total back to where it began.', 'You’re the customer. Get two lamps for one cent.', 'The server uses its own prices now. Cheat it once more, and then close the gap.'],
  build,
};
