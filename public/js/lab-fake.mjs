/** Shipping Code Safely, lesson 4: turn a clock past midnight, find out what a real service refuses, and teach it to the fake. */
import { redraw } from './lab-pieces.mjs?v=2';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, pause, set, shape } from './lab-scene.mjs?v=2';
import { CONTRACT, DAY, REAL_LIMITS, accepts, codeWorksAt, compareServices, money } from './shipping-engine.mjs?v=1';

const HEIGHT = 316;
const FACE = { x: 116, y: 162, r: 96 };
const EARLIEST = DAY - 3 * 3600;
const LATEST = DAY + 3 * 3600;
const two = (n) => String(n).padStart(2, '0');
const timeOf = (seconds) => [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map(two).join(':');

const TRACK = { left: 30, right: 330, y: 214 };
const centX = (cents) => TRACK.left + ((cents - 1) / 99) * (TRACK.right - TRACK.left);

const COLUMN = 46;
const columnX = (i) => 42 + i * COLUMN;
const SHORT = [['$0.10'], ['$0.49'], ['$0.50'], ['$57.60'], ['$2,500'], ['$999,', '999.99'], ['$1.5', 'million']];

const TICK = 'M-6 0l4 5l8 -10';
const CROSS = 'M-5 -5l10 10M5 -5l-10 10';

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A clock that only exists in the test' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [120, 150, 220] }), layer);
  room.stage.append(stage);

  /* ---------- Task 1: the clock ---------- */
  let seconds = DAY - 80 * 60;
  const hands = { hour: shape('path', { d: 'M0 12V-46', class: 'clock-hand is-hour' }), minute: shape('path', { d: 'M0 16V-76', class: 'clock-hand' }) };
  const minuteHand = group({}, shape('circle', { r: FACE.r, fill: 'transparent' }), hands.hour, hands.minute, shape('circle', { cy: -52, r: 11, class: 'tool-brass' }), shape('circle', { r: 6, class: 'crank-knob' }));
  const knob = minuteHand.children[3];
  const beside = group({});
  const clock = group(
    {},
    shape('circle', { cx: FACE.x, cy: FACE.y, r: FACE.r + 8, class: 'machine-dial' }),
    shape('circle', { cx: FACE.x, cy: FACE.y, r: FACE.r, class: 'tool-page' }),
    ...Array.from({ length: 12 }, (_, i) => {
      const angle = ((i + 1) / 12) * Math.PI * 2;
      return label(i + 1, FACE.x + Math.sin(angle) * 82, FACE.y - Math.cos(angle) * 82 + 5, { class: 's-ink is-strong' });
    }),
    group({ transform: `translate(${FACE.x} ${FACE.y})` }, minuteHand),
    beside
  );
  const tellTime = asSlider(minuteHand, { name: 'The clock in the test', min: EARLIEST, max: LATEST, step: 60, big: 3600, read: (at) => `${at < DAY ? 'December 31' : 'January 1'}, ${timeOf(at)}`, change: (at) => turnTo(at) });
  let turned = 0;
  let angleBefore = 0;
  const angleOf = ({ x, y }) => (Math.atan2(x - FACE.x, FACE.y - y) / (Math.PI * 2)) * 3600;
  onDrag(stage, minuteHand, {
    start: (at) => {
      turned = seconds;
      angleBefore = angleOf(at);
    },
    move: (at) => {
      const now = angleOf(at);
      let by = now - angleBefore;
      if (by > 1800) by -= 3600;
      if (by < -1800) by += 3600;
      angleBefore = now;
      turned = clamp(turned + by, EARLIEST, LATEST);
      turnTo(Math.round(turned / 60) * 60);
    },
  });

  function turnTo(at) {
    const next = clamp(at, EARLIEST, LATEST);
    if (next === seconds) return;
    seconds = next;
    room.sound('tick');
    showClock();
    judgeClock();
  }

  function showClock() {
    const isLate = seconds >= DAY;
    const works = codeWorksAt(seconds);
    hands.hour.setAttribute('transform', `rotate(${((seconds / 43200) * 360) % 360})`);
    const turn = `rotate(${((seconds / 3600) * 360) % 360})`;
    hands.minute.setAttribute('transform', turn);
    knob.setAttribute('transform', turn);
    tellTime(seconds);
    beside.replaceChildren(
      shape('rect', { x: 240, y: 40, width: 98, height: 26, class: 'calendar-top' }),
      label(isLate ? 'January' : 'December', 289, 58),
      shape('rect', { x: 240, y: 66, width: 98, height: 58, class: 'tool-page' }),
      label(isLate ? 1 : 31, 289, 108, { class: 'number-big' }),
      shape('rect', { x: 240, y: 138, width: 98, height: 30, class: 'machine' }),
      label(timeOf(seconds), 289, 158, { class: 'crank-time' }),
      shape('rect', { x: 240, y: 184, width: 98, height: 74, class: `result-board ${works ? 'is-sound' : 'is-hot'}` }),
      label('the code', 289, 204, { class: 's-tiny' }),
      label(works ? 'works' : 'has ended', 289, 226),
      label(works ? 'true' : 'false', 289, 246, { class: 's-tiny is-lit' })
    );
  }

  function judgeClock() {
    if (seconds === DAY - 1) {
      room.say('23:59:59 on December 31 still works, and one second later it’s over. Two tests, at these two moments, are enough. And nobody has to wait for New Year’s Eve.', 'is-good');
      room.reach(0);
    } else if (seconds === DAY) room.say('Midnight, and the code has ended. So the last good moment is just before. Go back by one second.');
    else if (seconds > DAY) room.say('January 1. The code has ended. Turn back to where it changes.');
    else room.say(`December 31, ${timeOf(seconds)}. It still works. Keep turning.`);
  }

  /* ---------- Task 2: what does the real service refuse? ---------- */
  let cents = 20;
  const asked = [];
  const coin = group({}, shape('circle', { r: 26, fill: 'transparent' }), shape('circle', { r: 15, class: 'tool-brass' }), shape('circle', { r: 10.5, class: 'coin-rim' }));
  const tellCents = asSlider(coin, { name: 'Amount to send', min: 1, max: 100, step: 1, big: 10, read: (at) => money(at), change: (at) => chargeTo(at) });
  onDrag(stage, coin, { move: ({ x }) => chargeTo(Math.round(((x - TRACK.left) / (TRACK.right - TRACK.left)) * 99) + 1) });

  function chargeTo(at) {
    const next = clamp(at, 1, 100);
    if (next === cents) return;
    cents = next;
    room.sound('tick');
    showService();
  }

  const refused = () => Math.max(0, ...asked.filter((at) => !accepts(at, REAL_LIMITS)));
  const taken = () => Math.min(101, ...asked.filter((at) => accepts(at, REAL_LIMITS)));

  function showService(lamp = '') {
    const [low, high] = [refused(), taken()];
    const isOpen = high - low > 1;
    redraw(
      layer,
      shape('path', { d: 'M116 142V62l64 -34l64 34v80z', class: 'inn-stone' }),
      shape('path', { d: 'M104 66l76 -42l76 42', class: 'service-roof' }),
      label('the real service', 180, 72, { class: 's-small is-inked' }),
      label('in test mode', 180, 88, { class: 's-tiny is-inked' }),
      shape('rect', { x: 150, y: 100, width: 60, height: 10, class: 'machine' }),
      shape('circle', { cx: 180, cy: 127, r: 8, class: `answer-lamp ${lamp}` }),
      isOpen && asked.length ? shape('rect', { x: centX(Math.max(1, low)), y: TRACK.y - 15, width: centX(Math.min(100, high)) - centX(Math.max(1, low)), height: 30, class: 'still-open' }) : null,
      shape('path', { d: `M${TRACK.left} ${TRACK.y}H${TRACK.right}`, class: 'chart-axis' }),
      ...[1, 25, 50, 75, 100].map((at) => label(money(at), centX(at), TRACK.y + 74, { class: 's-tiny' })),
      ...[1, 25, 50, 75, 100].map((at) => shape('path', { d: `M${centX(at)} ${TRACK.y - 5}v10`, class: 'chart-axis' })),
      ...asked.map((at) => shape('path', { transform: `translate(${centX(at)} ${TRACK.y + 48})`, d: accepts(at, REAL_LIMITS) ? TICK : CROSS, class: `answer-mark ${accepts(at, REAL_LIMITS) ? 'is-yes' : 'is-no'}` })),
      label(money(cents), centX(cents), TRACK.y - 24, { class: 's-label is-lit' })
    );
    set(coin, { transform: `translate(${centX(cents)} ${TRACK.y})` });
    tellCents(cents);
  }

  function send() {
    const isYes = accepts(cents, REAL_LIMITS);
    if (!asked.includes(cents)) asked.push(cents);
    room.sound(isYes ? 'select' : 'crack');
    showService(isYes ? 'is-yes' : 'is-no');
    const [low, high] = [refused(), taken()];
    if (high - low === 1) {
      room.say(`$0.49 is refused, and $0.50 goes through. No test with a kind fake could have told you that. It took ${asked.length} questions.`, 'is-good');
      room.reach(1);
    } else if (!low) room.say(`${money(cents)} goes through. Is there an amount that’s too small?`);
    else if (high > 100) room.say(`${money(cents)} is refused. It says: “Amount too small.” Try more.`);
    else room.say(`${money(cents)} ${isYes ? 'goes through' : 'is refused'}. The limit is somewhere between ${money(low)} and ${money(high)}. The middle is always a good guess.`);
  }

  /* ---------- Task 3: teach it to the fake ---------- */
  let stops = [0, CONTRACT.length]; // the fake accepts the amounts between its two stops
  let isAnswered = false;
  const limits = () => ({ least: CONTRACT[stops[0]] ?? Infinity, most: CONTRACT[stops[1] - 1] ?? 0 });
  const stopX = (at) => columnX(at) - COLUMN / 2;
  const table = group({});
  const stopEls = [0, 1].map((side) => {
    const el = group({}, shape('rect', { x: -19, y: 148, width: 38, height: 100, fill: 'transparent' }), shape('path', { d: 'M0 150V226', class: 'fake-stop' }), shape('path', { d: side ? 'M0 226h-12v14h12z' : 'M0 226h12v14h-12z', class: 'tool-brass' }));
    const tell = asSlider(el, { name: side ? 'The fake accepts nothing above' : 'The fake accepts nothing below', min: 0, max: CONTRACT.length, big: 2, read: (at) => money(CONTRACT[side ? Math.max(0, at - 1) : Math.min(at, CONTRACT.length - 1)]), change: (at) => stopAt(side, at) });
    onDrag(stage, el, { move: ({ x }) => stopAt(side, clamp(Math.round((x - stopX(0)) / COLUMN), 0, CONTRACT.length)) });
    return { el, tell };
  });

  function stopAt(side, at) {
    const next = side ? [stops[0], Math.max(at, stops[0] + 1)] : [Math.min(at, stops[1] - 1), stops[1]];
    if (next.join() === stops.join()) return;
    stops = next;
    room.sound('tick');
    showFake();
    const wrong = compareServices(limits()).filter(({ fake, real }) => fake !== real).length;
    if (isAnswered) room.say(wrong ? `${wrong} ${wrong === 1 ? 'answer still differs' : 'answers still differ'}.` : 'That looks the same everywhere. Ask both once more to be sure.');
  }

  function showFake(shown = isAnswered ? CONTRACT.length : 0) {
    table.replaceChildren(
      label('the real service, in test mode', 19, 88, { class: 's-small', 'text-anchor': 'start' }),
      label('your fake', 19, 142, { class: 's-small', 'text-anchor': 'start' }),
      shape('rect', { x: stopX(stops[0]), y: 150, width: stopX(stops[1]) - stopX(stops[0]), height: 34, class: 'fake-range' }),
      ...compareServices(limits()).flatMap(({ fake, real }, i) => {
        const isKnown = i < shown;
        const isSame = fake === real;
        const mark = (isYes, y) => shape('path', { transform: `translate(${columnX(i)} ${y})`, d: isYes ? TICK : CROSS, class: `answer-mark ${isYes ? 'is-yes' : 'is-no'}` });
        return [
          ...SHORT[i].map((text, row) => label(text, columnX(i), (SHORT[i].length > 1 ? 40 : 47) + row * 13, { class: 's-tiny is-lit' })),
          shape('rect', { x: columnX(i) - 19, y: 94, width: 38, height: 30, class: `result-board ${isKnown && !isSame ? 'is-hot' : ''}` }),
          isKnown ? mark(real, 109) : label('?', columnX(i), 114, { class: 's-label' }),
          mark(fake, 167),
        ];
      }),
      label(`The fake accepts ${money(limits().least)} to ${money(limits().most)}`, 180, 270, { class: 's-small' }),
      label('Drag its two stops', 180, 290, { class: 's-tiny' })
    );
    stopEls.forEach(({ el, tell }, side) => {
      set(el, { transform: `translate(${stopX(stops[side])} 0)` });
      tell(stops[side]);
    });
  }

  async function askBoth() {
    isAnswered = false;
    for (let i = 1; i <= CONTRACT.length; i += 1) {
      showFake(i);
      await pause(110);
    }
    isAnswered = true;
    const wrong = compareServices(limits()).filter(({ fake, real }) => fake !== real);
    room.sound(wrong.length ? 'crack' : 'select');
    if (!wrong.length) {
      room.say('Seven questions, and the same answer to each. Now a green test with this fake means something. Ask both once a day, and you’ll notice when the real one changes.', 'is-good');
      room.reach(2);
    } else room.say(`${wrong.length} answers differ. The fake ${wrong.every(({ fake }) => fake) ? 'accepts what the real one refuses' : 'and the real one disagree'}. Move its stops until they match.`, 'is-bad');
  }

  /* ---------- One task after another ---------- */
  room.onTask = (task) => {
    room.bench.clear();
    set(coin, { display: task === 1 ? null : 'none' });
    if (task === 0) {
      redraw(layer, clock);
      room.bench.buttons([['1 second back', () => turnTo(seconds - 1)], ['1 second on', () => turnTo(seconds + 1)]]);
    } else if (task === 1) {
      stage.setAttribute('aria-label', 'A payment service, and amounts to send it');
      showService();
      room.bench.buttons([['1 cent less', () => chargeTo(cents - 1)], ['Send it', send, 'is-main'], ['1 cent more', () => chargeTo(cents + 1)]]);
      room.say('No money moves in test mode, so you can try anything. Slide the coin to an amount and send it.');
    } else {
      stage.setAttribute('aria-label', 'Seven amounts, and what the real service and the fake answer');
      redraw(layer, table, ...stopEls.map(({ el }) => el));
      showFake();
      room.bench.buttons([['Ask both the same questions', askBoth, 'is-main']]);
      room.say('This fake says yes to everything. Ask both services about seven amounts, and compare.');
    }
  };

  stage.append(coin);
  room.onTask(0);
  showClock();
  room.say('This code works through December 31. The test brings its own clock. Turn the hand past midnight and watch when the answer changes.');
}

export const fakeLab = {
  title: 'The Honest Fake',
  invite: 'Turn time past midnight, question a payment service, and build a stand-in that gives the same answers.',
  emblem: () =>
    group(
      {},
      shape('circle', { r: 44, class: 'machine-dial' }),
      shape('circle', { r: 37, class: 'tool-page' }),
      shape('path', { d: 'M0 -32v6M32 0h-6M0 32v-6M-32 0h6', class: 'tool-lines' }),
      shape('path', { d: 'M0 4V-20', class: 'clock-hand is-hour' }),
      shape('path', { d: 'M-4 3L22 -15', class: 'clock-hand' }),
      shape('circle', { r: 5, class: 'crank-knob' })
    ),
  goals: ['Find the last second in which the code still works.', 'Find the smallest amount that the real service accepts.', 'Set the fake so that it answers like the real service.'],
  build,
};
