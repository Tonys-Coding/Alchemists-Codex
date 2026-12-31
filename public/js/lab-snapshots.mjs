/** Databases, lesson 11: move a commit along a timeline and see what each isolation level sees. */
import { leaveCall, LEVELS, ON_CALL, READS_AT, readTwice } from './database-engine.mjs?v=2';
import { redraw, showIf } from './lab-pieces.mjs?v=1';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, shape } from './lab-scene.mjs?v=1';

const xAt = (time) => 24 + time * 3.12;
const timeAt = (x) => (x - 24) / 3.12;
const HANDLE = () => [shape('rect', { x: -24, y: -26, width: 48, height: 52, fill: 'transparent' }), shape('path', { d: 'M-13 -13h26v26h-26z', class: 'tool-brass' }), shape('path', { d: 'M-4 -6v12M4 -6v12', class: 'tool-lines' })];

function build(room) {
  const stage = makeStage({ height: 318, name: 'Two transactions on a timeline' });
  const prices = group({});
  const calls = group({});
  const priceGrip = group({}, ...HANDLE());
  const benGrip = group({}, ...HANDLE());
  stage.append(backRoom({ height: 318, light: [180, 150, 220] }), prices, calls, priceGrip, benGrip);
  room.stage.append(stage);

  let level = LEVELS[0];
  let commitAt = 88;
  let later = 32;

  /* ---------- Tasks 1 and 2: one price, read twice ---------- */

  function drawPrices() {
    const reads = readTwice(level, commitAt);
    const [y, versions] = [70, 238];
    const c = xAt(commitAt);
    redraw(
      prices,
      label('Transaction A reads the price twice', 24, 30, { class: 's-small', 'text-anchor': 'start' }),
      shape('rect', { x: xAt(18), y: y - 17, width: xAt(84) - xAt(18), height: 34, class: 'span-bar' }),
      ...reads.map(({ at, price }, i) =>
        group({ transform: `translate(${xAt(at)} ${y})` }, shape('circle', { r: 17, class: 'read-dot' }), label(price, 0, 5, { class: 's-ink is-strong' }), label(i ? '2nd read' : '1st read', 0, 32, { class: 's-tiny' }))
      ),
      // From each read down to the version that it sees.
      ...reads.map(({ at, snapshot, price }) => shape('path', { d: `M${xAt(at)} ${y + 38}V172L${xAt(snapshot)} 190V${versions - 17}`, class: `sight ${price === 45 ? 'is-new' : ''}` })),
      level === LEVELS[0] ? null : label('one snapshot', xAt(READS_AT[0]) - 7, 206, { class: 's-tiny is-lit', 'text-anchor': 'end' }),
      ...['B changes', 'it to 45'].map((line, i) => label(line, 24, 140 + i * 16, { class: 's-small', 'text-anchor': 'start' })),
      label('COMMIT', c > 280 ? c - 7 : c + 7, 214, { class: 's-tiny is-lit', 'text-anchor': c > 280 ? 'end' : 'start' }),
      shape('path', { d: `M${c} 166V${versions + 17}`, class: 'commit-line' }),
      label('Versions of the row', 24, 288, { class: 's-small', 'text-anchor': 'start' }),
      shape('rect', { x: 24, y: versions - 17, width: Math.max(0, c - 24), height: 34, class: 't-cell' }),
      shape('rect', { x: c, y: versions - 17, width: Math.max(0, 336 - c), height: 34, class: 't-cell is-good' }),
      c > 60 ? label('40', (24 + c) / 2, versions + 5, { class: 's-ink is-strong' }) : null,
      c < 300 ? label('45', (c + 336) / 2, versions + 5, { class: 's-ink is-strong' }) : null
    );
    priceGrip.setAttribute('transform', `translate(${c} 154)`);
    sayPrice(Math.round(commitAt));
  }

  function judgePrices() {
    const [first, second] = readTwice(level, commitAt);
    const isBetween = commitAt > READS_AT[0] && commitAt <= READS_AT[1];
    if (first.price !== second.price) {
      if (room.task() === 0) room.reach(0);
      room.say(`One transaction, one question, two answers: ${first.price} and then ${second.price}. That’s a non-repeatable read. At Read Committed, each statement looks at the newest committed version.`, room.task() === 0 ? 'is-good' : 'is-bad');
    } else if (level !== LEVELS[0] && isBetween) {
      if (room.task() === 1) room.reach(1);
      room.say(`Both reads give ${first.price}, although the price is 45 by now. The snapshot was taken at the first statement, and the old version is still there.${level === LEVELS[2] ? ' Serializable does it too, but Repeatable Read is enough.' : ''}`, 'is-good');
    } else room.say(`Both reads give ${first.price}. ${commitAt <= READS_AT[0] ? 'B committed before the first one.' : 'B committed after the second one.'}`);
  }

  /* ---------- Task 3: write skew ---------- */

  function drawCalls() {
    const { outcomes, onCall } = leaveCall(level, later);
    const lane = (name, y, shift) => {
      const { counted, left, isStopped } = outcomes[name];
      const [from, to] = [xAt(ON_CALL.count + shift), xAt(ON_CALL.commit + shift)];
      return group(
        {},
        shape('rect', { x: from - 24, y: y - 17, width: to - from + 50, height: 34, class: `span-bar ${isStopped ? 'is-stopped' : ''}` }),
        group({ transform: `translate(${from} ${y})` }, shape('circle', { r: 16, class: 'read-dot' }), label(counted, 0, 5, { class: 's-ink is-strong' })),
        label('count', from, y + 31, { class: 's-tiny' }),
        label(isStopped ? 'error' : left ? 'leave' : 'stay', to, y + 4.5, { class: 's-small' }),
        label('commit', to, y + 31, { class: 's-tiny' })
      );
    };
    redraw(
      calls,
      label('Ana', 24, 40, { class: 's-label', 'text-anchor': 'start' }),
      lane('Ana', 66, 0),
      label('Ben', 24, 140, { class: 's-label', 'text-anchor': 'start' }),
      lane('Ben', 166, later),
      shape('rect', { x: 60, y: 240, width: 240, height: 54, class: `tag-paper ${onCall ? '' : 'is-torn'}` }),
      label(onCall ? 'One of them is still on call' : 'Nobody is on call', 180, 264, { class: 's-ink is-strong' }),
      label('Rule: at least one', 180, 282, { class: 's-code', 'text-anchor': 'middle' })
    );
    benGrip.setAttribute('transform', `translate(${xAt((ON_CALL.count + ON_CALL.commit) / 2 + later)} 166)`);
    sayBen(Math.round(later));
  }

  let wasBroken = false;
  function judgeCalls() {
    const { overlaps, outcomes, onCall } = leaveCall(level, later);
    if (!onCall) {
      wasBroken = true;
      room.say(`Both counted 2, and both left. They changed different rows, so nobody had to wait. ${level === LEVELS[0] ? 'This level doesn’t notice.' : 'Even one snapshot for the whole transaction doesn’t help.'} Which level does?`, 'is-bad');
    } else if (!overlaps) room.say('They aren’t running at the same time, so the second one counts 1 and stays. Drag Ben’s transaction until the two overlap.');
    else {
      const stopped = Object.keys(outcomes).find((name) => outcomes[name].isStopped);
      if (wasBroken) room.reach(2);
      room.say(`${stopped} gets “could not serialize access”. The database noticed that ${stopped}’s count was no longer true. When the app runs it again, it counts 1, and ${stopped} stays.${wasBroken ? '' : ' Now see what happens at the level below.'}`, wasBroken ? 'is-good' : '');
    }
  }

  const refresh = () => (room.task() === 2 ? (drawCalls(), judgeCalls()) : (drawPrices(), judgePrices()));

  const levelChoice = room.bench.choice({
    name: 'Isolation level',
    options: LEVELS.map((name) => [name, name]),
    value: level,
    pick: (value) => {
      level = value;
      refresh();
    },
  });

  levelChoice.el.querySelector('.room-choice').classList.add('is-wrapped');

  const sayPrice = asSlider(priceGrip, { name: 'When transaction B commits', min: 4, max: 96, step: 2, big: 10, read: (time) => (time <= READS_AT[0] ? 'before the first read' : time <= READS_AT[1] ? 'between the two reads' : 'after the second read'), change: (time) => { commitAt = time; refresh(); } });
  const sayBen = asSlider(benGrip, { name: 'When Ben’s transaction runs', min: -24, max: 34, step: 2, big: 10, read: () => (leaveCall(level, later).overlaps ? 'at the same time as Ana’s' : 'after Ana’s'), change: (time) => { later = time; refresh(); } });
  let grabbed = 0;
  onDrag(stage, priceGrip, { move: ({ x }) => { commitAt = clamp(timeAt(x), 4, 96); drawPrices(); }, end: () => judgePrices() });
  onDrag(stage, benGrip, { start: ({ x }) => { grabbed = timeAt(x) - later; }, move: ({ x }) => { later = clamp(timeAt(x) - grabbed, -24, 34); drawCalls(); }, end: () => judgeCalls() });

  room.onTask = (task) => {
    const isCalls = task === 2;
    showIf(prices, !isCalls);
    showIf(priceGrip, !isCalls);
    showIf(calls, isCalls);
    showIf(benGrip, isCalls);
    levelChoice.el.hidden = task === 0;
    if (task === 0) commitAt = 88;
    if (task === 1) commitAt = 50;
    level = isCalls ? LEVELS[1] : LEVELS[0];
    levelChoice.show(level);
    if (isCalls) {
      later = 32;
      wasBroken = false;
      drawCalls();
      room.say('Ana and Ben each count who is on call, and leave if it’s two. Ben begins after Ana has finished. Drag his transaction until the two overlap.');
    } else {
      drawPrices();
      room.say(task ? 'B commits between the two reads. Leave it there, and choose a level at which A gets the same answer twice.' : 'B commits after A has read twice, so A sees 40 both times. Drag the commit until A gets two different answers.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    shape('rect', { x: -44, y: -30, width: 88, height: 18, class: 'span-bar' }),
    ...[-20, 20].map((x) => shape('circle', { cx: x, cy: -21, r: 9, class: 'read-dot' })),
    shape('path', { d: 'M-20 -10V18M20 -10V18', class: 'sight' }),
    shape('rect', { x: -44, y: 18, width: 46, height: 20, class: 't-cell' }),
    shape('rect', { x: 2, y: 18, width: 42, height: 20, class: 't-cell is-good' })
  );

export const snapshotsLab = {
  title: 'Isolation levels',
  invite: 'Drag a commit along the timeline and watch the answers change. Then find the level that keeps a rule from being broken.',
  emblem,
  goals: ['Get two different answers to the same question', 'Get the same answer twice, without moving the commit', 'Leave nobody on call, then find the level that prevents it'],
  build,
};
