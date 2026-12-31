/** Databases, lesson 9: cut the power with and without a write-ahead log, then do the recovery by hand. */
import { CheckoutMachine } from './database-engine.mjs?v=2';
import { redraw, showIf } from './lab-pieces.mjs?v=2';
import { backRoom, group, label, makeStage, pause, shape } from './lab-scene.mjs?v=2';

const PAGE = { stock: [236, 'products'], order: [312, 'orders'] };
const NEXT = {
  log: ['Change the stock in memory', 'Add the order in memory', 'COMMIT', 'Write the products page', 'Write the orders page'],
  bare: ['Change the stock in memory', 'Add the order in memory', 'Report “saved”', 'Write the products page', 'Write the orders page'],
};
const DID = {
  log: [
    'The stock is 0 in memory. A line about it is waiting to go into the log.',
    'The order is there too, in memory. On disk, nothing has changed yet.',
    'The log is on disk, with a commit record. Only now does the app hear “saved”. The pages can follow whenever it suits.',
    'The products page is on disk now. The orders page isn’t.',
    'Both pages are on disk. Nothing depends on the log anymore.',
  ],
  bare: [
    'The stock is 0 in memory. On disk it’s still 1.',
    'The order is there too, in memory. On disk, nothing has changed yet.',
    'The app hears “saved”, although nothing is on disk.',
    'The products page is on disk now. The orders page isn’t.',
    'Both pages are on disk. This time it went well.',
  ],
};

/* The log of the last task: transaction A committed, transaction B didn't. */
const LINES = [
  { tx: 'A', text: 'A   lamp: 5 → 4', apply: (page) => { page.lamp = 4; } },
  { tx: 'B', text: 'B   mug: 8 → 7', apply: (page) => { page.mug = 7; } },
  { tx: 'A', text: 'A   add order 1006', apply: (page) => { page.orders.push(1006); } },
  { tx: 'A', text: 'A   COMMIT', isCommit: true },
  { tx: 'B', text: 'B   add order 1007', apply: (page) => { page.orders.push(1007); } },
];

function build(room) {
  const stage = makeStage({ height: 326, name: 'Memory above, and the disk with its log and pages below' });
  const upper = group({});
  const lower = group({});
  const dark = shape('rect', { width: 360, height: 142, class: 'power-out', 'pointer-events': 'none' });
  const outage = label('No power', 106, 82, { class: 's-big' });
  stage.append(backRoom({ height: 326, counter: 142, light: [180, 50, 190] }), upper, lower, dark, outage);
  room.stage.append(stage);

  let machine;
  let hasLog = false;
  let result = '';
  const seen = new Set();
  const picks = []; // the last task: what to do with each line

  const page = (name, x, y, lines, look = '') =>
    group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -35, y: -42, width: 70, height: 84, class: `tag-paper ${look}` }), label(name, 0, -27, { class: 's-code', 'text-anchor': 'middle' }), ...lines.map((line, i) => label(line, 0, -4 + i * 17, { class: 's-ink is-strong' })));
  const scroll = (x, y, title, lines) =>
    group(
      { transform: `translate(${x} ${y})` },
      shape('rect', { x: -86, y: -62, width: 172, height: 124, class: 'tool-page' }),
      label(title, -78, -47, { class: 's-code', 'text-anchor': 'start' }),
      ...lines.map(({ text, look = '' }, i) => group({ class: `log-line ${look}` }, shape('rect', { x: -80, y: -38 + i * 19, width: 160, height: 17, class: 'log-strip' }), label(text, -74, -25.5 + i * 19, { class: 's-ink', 'text-anchor': 'start' })))
    );

  function showMachine() {
    const { memory, disk, logInMemory, logOnDisk, power } = machine;
    const write = (what) => ({ stock: what ? `stock ${what.stock}` : '', order: what ? (what.order ? '1006' : 'no new') : '' });
    const [now, saved] = [write(memory), write(disk)];
    const isWaiting = hasLog && memory && logInMemory.length > logOnDisk.length;
    dark.setAttribute('opacity', power ? 0 : 0.82);
    showIf(outage, !power);
    redraw(
      upper,
      label('Memory', 12, 24, { class: 's-label', 'text-anchor': 'start' }),
      ...Object.entries(PAGE).map(([id, [x, name]]) => page(name, x, 84, memory ? [now[id]] : [], memory && memory[id] !== disk[id] ? 'is-lit' : '')),
      ...(isWaiting ? [label('For the log, not on disk yet', 12, 52, { class: 's-tiny', 'text-anchor': 'start' }), ...logInMemory.map((line, i) => label(line, 12, 72 + i * 17, { class: 's-small', 'text-anchor': 'start' }))] : [])
    );
    const isTorn = disk.stock === 0 !== disk.order;
    redraw(
      lower,
      label('Disk', 12, 166, { class: 's-label', 'text-anchor': 'start' }),
      hasLog ? scroll(98, 242, 'log', logOnDisk.map((text) => ({ text }))) : label('no log', 98, 242, { class: 's-small' }),
      ...Object.entries(PAGE).map(([id, [x, name]]) => page(name, x, 232, [saved[id]], result ? (isTorn ? 'is-torn' : 'is-sound') : '')),
      label(result || (machine.confirmed ? 'The app was told: saved' : ''), 274, 294, { class: `s-small ${result ? 'is-lit' : ''}` })
    );
  }

  function buttons() {
    const task = room.task();
    const isPlay = task < 2;
    stepButton.parentElement.hidden = !isPlay;
    replayButton.parentElement.hidden = isPlay || picks.length === LINES.length;
    if (!isPlay) return;
    const names = NEXT[hasLog ? 'log' : 'bare'];
    stepButton.textContent = !machine.power ? 'Restart' : machine.position < names.length ? names[machine.position] : 'Start again';
    cutButton.disabled = !machine.power || result !== '';
  }

  function fresh() {
    machine = new CheckoutMachine({ log: hasLog });
    result = '';
    showMachine();
    buttons();
  }

  function step() {
    if (!machine.power) {
      restart();
      return;
    }
    if (result || machine.position >= NEXT.log.length) {
      fresh();
      room.say('Back to the beginning: one lamp in stock, and no new order.');
      return;
    }
    machine.step();
    room.sound(machine.position === 3 ? 'seal' : 'tick');
    showMachine();
    buttons();
    room.say(DID[hasLog ? 'log' : 'bare'][machine.position - 1]);
  }

  function cut() {
    machine.cutPower();
    room.sound('crack');
    showMachine();
    buttons();
    room.say('The power is out. Everything in memory is gone. Only the disk is left. Restart the database.', 'is-bad');
  }

  const [stepButton, cutButton] = room.bench.buttons([['', step], ['Cut the power', cut, 'is-main']]);

  function restart() {
    const wasCommitted = machine.logOnDisk.includes('COMMIT');
    const steps = machine.position;
    const { makesSense, promiseKept, replayed } = machine.restart();
    result = makesSense ? (machine.disk.order ? 'Both changes are there' : 'Neither change is there') : 'Half a change';
    showMachine();
    stepButton.textContent = 'Start again';
    cutButton.disabled = true;
    if (!hasLog) {
      if (!makesSense) {
        room.reach(0);
        room.say('The lamp is gone from the stock, but there is no order for it. Nothing on disk says that something is missing, so nobody can repair it.', 'is-good');
      } else if (!promiseKept) room.say('The app was told “saved”, and the order is gone. That’s bad as well. But now find a moment that leaves only half of the change.', 'is-bad');
      else room.say('This moment did no harm. Try another one. When is one page on disk and the other not?');
      return;
    }
    if (steps) seen.add(wasCommitted ? 'after' : 'before');
    const text = wasCommitted
      ? replayed
        ? 'The log has a commit record, so the database replayed the changes. What the app was told is still true.'
        : 'Everything was on disk already, so there was nothing to replay.'
      : 'There is no commit record, so none of it counts. It’s as if the order had never been started. The app got no “saved”, so it knows that it has to try again.';
    if (seen.size === 2) {
      room.reach(1);
      room.say(`${text} Wherever you cut the power, you get both changes or neither.`, 'is-good');
    } else room.say(`${text} Now try it ${wasCommitted ? 'before' : 'after'} the COMMIT.`);
  }

  /* ---------- Task 3: recovery by hand ---------- */

  const pagesNow = () => {
    const now = { lamp: 5, mug: 8, orders: [] };
    picks.forEach((isReplayed, i) => isReplayed && LINES[i].apply?.(now));
    return now;
  };

  function showRecovery() {
    dark.setAttribute('opacity', 0);
    showIf(outage, false);
    const now = pagesNow();
    const isDone = picks.length === LINES.length;
    redraw(upper, label('After the restart', 12, 24, { class: 's-label', 'text-anchor': 'start' }), page('products', 236, 84, [`lamp ${now.lamp}`, `mug ${now.mug}`], isDone ? 'is-sound' : ''), page('orders', 312, 84, now.orders.length ? now.orders.map(String) : ['no new'], isDone ? 'is-sound' : ''));
    redraw(
      lower,
      label('Disk', 12, 166, { class: 's-label', 'text-anchor': 'start' }),
      scroll(98, 242, 'log', LINES.map(({ text }, i) => ({ text, look: i === picks.length ? 'is-now' : picks[i] === undefined ? '' : picks[i] ? 'is-replayed' : 'is-skipped' }))),
      label(isDone ? 'A counts, B doesn’t' : `Line ${picks.length + 1} of ${LINES.length}`, 274, 240, { class: 's-small' })
    );
    buttons();
  }

  async function decide(isReplayed) {
    const line = LINES[picks.length];
    const isRight = isReplayed === (line.tx === 'A');
    if (!isRight) {
      room.sound('crack');
      room.say(line.tx === 'A' ? 'Look further down: A has a commit record. The app was told that it’s saved, so this has to count.' : 'Search the log for a commit record of B. There is none, so B never finished.', 'is-bad');
      return;
    }
    picks.push(isReplayed);
    room.sound(isReplayed ? 'seal' : 'tick');
    showRecovery();
    if (picks.length < LINES.length) {
      room.say(line.isCommit ? 'This record is why A counts. One line is left.' : isReplayed ? 'Done again on the page.' : 'Left out. The page stays as it was.');
      return;
    }
    await pause(200);
    room.reach(2);
    room.say('That’s all a database does after a crash. The commit record decides, not how many lines there are or how far the pages had got.', 'is-good');
  }
  const [replayButton] = room.bench.buttons([['Replay this line', () => decide(true), 'is-main'], ['Skip it', () => decide(false)]]);

  room.onTask = (task) => {
    if (task === 2) {
      picks.length = 0;
      showRecovery();
      room.say('The power failed while two transactions were running. The pages are old, but the log is complete. Go through it line by line.');
      return;
    }
    hasLog = task === 1;
    seen.clear();
    fresh();
    room.say(task ? 'The same order, now with a write-ahead log. Go forward step by step and cut the power once before the COMMIT, and once after it.' : 'One order needs two changes: the stock goes from 1 to 0, and the order is added. There is no log. Go forward, and cut the power at the worst moment.');
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    shape('rect', { x: -40, y: -32, width: 50, height: 66, class: 'tag-paper' }),
    shape('path', { d: 'M-32 -20h34M-32 -10h34M-32 0h34M-32 10h34', class: 'tool-lines' }),
    shape('path', { d: 'M22 -36L4 6h14L8 40L42 -8H26L38 -36z', class: 'tool-brass' })
  );

export const crashLab = {
  title: 'Cut the power',
  invite: 'Stop a database in the middle of a change. See what is left without a log, and how a log repairs it.',
  emblem,
  goals: ['Without a log, leave half of a change on disk', 'With a log, cut the power before and after the COMMIT', 'Recover two transactions from the log yourself'],
  build,
};
