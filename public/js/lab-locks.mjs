/** Databases, lesson 10: decide who goes next, and find out what locks prevent and what they cause. */
import { StoreRace } from './database-engine.mjs?v=2';
import { redraw, thread } from './lab-pieces.mjs?v=3';
import { backRoom, group, label, makeStage, onTap, shape } from './lab-scene.mjs?v=2';

const SIDES = { ana: { x: 88, name: 'Ana' }, ben: { x: 272, name: 'Ben' } };
const STEPS = {
  read: 'read the stock',
  write: 'write stock − 1',
  order: 'save the order',
  'lock-read': 'read, FOR UPDATE',
  take: 'UPDATE … if stock > 0',
  commit: 'COMMIT',
  'lock-lamp': 'lock the lamp',
  'lock-mug': 'lock the mug',
};
const ROWS = { lamp: [112, 'Lamp'], mug: [248, 'Mug'] };

function build(room) {
  const stage = makeStage({ height: 322, name: 'Two transactions side by side, and the rows they both want' });
  const layer = group({});
  stage.append(backRoom({ height: 322, light: [180, 60, 200] }), layer);
  room.stage.append(stage);

  let strategy = 'read-write';
  let race;
  const safe = new Set();
  let hadDeadlock = false;

  function show() {
    const isPair = race.hasTwoRows;
    const rows = isPair ? ROWS : { lamp: [180, 'Lamp'] };
    const threads = Object.entries(race.shoppers).flatMap(([who, me]) =>
      Object.entries(rows).map(([row, [x]]) => {
        const from = [SIDES[who].x, 122];
        if (race.locks[row] === who) return thread(from, [x, 80], 'is-held');
        if (me.waitingFor === row) return thread(from, [x, 80], 'is-waiting');
        return null;
      })
    );
    redraw(
      layer,
      ...threads.filter(Boolean),
      ...Object.entries(rows).map(([row, [x, name]]) => {
        const holder = race.locks[row];
        return group(
          { transform: `translate(${x} 50)` },
          shape('rect', { x: -56, y: -32, width: 112, height: 62, class: `tag-paper ${holder ? 'is-lit' : ''}` }),
          label(name, 0, -15, { class: 's-code', 'text-anchor': 'middle' }),
          isPair ? null : label(`stock ${race.stock}`, 0, 3, { class: 's-ink is-strong' }),
          label(holder ? `locked by ${SIDES[holder].name}` : 'not locked', 0, isPair ? 8 : 21, { class: `s-ink ${holder ? '' : 'is-small'}` })
        );
      }),
      ...Object.entries(race.shoppers).flatMap(([who, me]) => side(who, me)),
      label(race.finished ? (isPair ? '' : `Orders saved: ${race.orders.length}, lamps there were: 1`) : '', 180, 312, { class: `s-label ${race.oversold ? 'is-alarm' : ''}` })
    );
    again.disabled = !race.moves;
  }

  function side(who, me) {
    const { x, name } = SIDES[who];
    const state = me.state === 'cancelled' ? 'cancelled' : me.state === 'waiting' ? 'waiting' : me.state === 'done' ? 'finished' : '';
    return [
      label(state ? `${name}, ${state}` : name, x, 138, { class: `s-label ${me.state === 'cancelled' || me.state === 'waiting' ? 'is-alarm' : ''}` }),
      ...me.steps.map((step, i) => {
        const isDone = i < me.at;
        const isNext = i === me.at && me.state !== 'done' && me.state !== 'cancelled';
        const text = isDone && me.notes[i] ? me.notes[i] : STEPS[step];
        const el = group(
          { transform: `translate(${x} ${164 + i * 35})`, class: `s-step ${isDone ? 'is-done' : isNext ? 'is-next' : 'is-later'}` },
          shape('rect', { x: -80, y: -15, width: 160, height: 30, class: 'tag-paper' }),
          label(text, 0, 4.5, { class: 's-ink' })
        );
        if (isNext) {
          onTap(el, `${name}: ${STEPS[step]}`, () => go(who));
          el.dataset.key = who;
        }
        return el;
      }),
    ];
  }

  function go(who) {
    const said = race.step(who);
    if (!said) return;
    room.sound(race.deadlocked && !hadDeadlock ? 'crack' : 'tick');
    show();
    if (race.hasTwoRows) {
      afterLock(said);
      return;
    }
    if (!race.finished) {
      room.say(said);
      return;
    }
    if (race.oversold) {
      if (room.task() === 0) room.reach(0);
      room.say(`${said} Two orders, one lamp. Both decided with the number 1, and for one of them it was no longer true. Each transaction did everything right.`, room.task() === 0 ? 'is-good' : 'is-bad');
      return;
    }
    if (room.task() === 0) {
      room.say(`${said} Only one order this time, because one of them read after the other had written. Start again, and let both read before anyone writes.`);
      return;
    }
    safe.add(strategy);
    if (safe.size < 2) {
      room.say(`${said} One lamp, one order. Did you try to get in between? Now test the other fix.`, 'is-good');
      return;
    }
    room.reach(1);
    room.say(`${said} Neither fix can be beaten, whatever the order of the steps. The first checks and changes at once, and the second makes the other one wait.`, 'is-good');
  }

  function afterLock(said) {
    if (race.deadlocked && !hadDeadlock) {
      hadDeadlock = true;
      orderChoice.el.hidden = false;
      room.say(`${said} Now have both lock the lamp first, and try to get stuck again.`, 'is-bad');
      return;
    }
    if (!race.finished) {
      room.say(said);
      return;
    }
    if (strategy === 'ordered') {
      if (hadDeadlock) {
        room.reach(2);
        room.say('Both are finished. Whoever gets the lamp first will also get the mug, because nobody can be holding it and waiting. With one fixed order, there is no circle.', 'is-good');
      } else room.say(`${said} No deadlock is possible like this.`);
    } else if (!hadDeadlock) room.say(`${said} No deadlock this time. Start again, and let each of them take one lock before either takes a second.`);
    else room.say(`${said} The cancelled one would now run again, and this time nothing is in its way.`);
  }

  const fixChoice = room.bench.choice({ name: 'The fix', options: [['atomic', 'One statement'], ['lock', 'FOR UPDATE']], value: 'atomic', pick: (value) => begin(value) });
  const orderChoice = room.bench.choice({ name: 'Order of the locks', options: [['deadlock', 'Each their own'], ['ordered', 'Lamp first, always']], value: 'deadlock', pick: (value) => begin(value) });
  const [again] = room.bench.buttons([['Start again', () => begin(strategy)]]);

  const INTRO = {
    'read-write': 'One lamp is left, and Ana and Ben both want it. Tap the step that should happen next, on either side.',
    atomic: 'The check and the change are one statement now. Try to sell the lamp twice.',
    lock: 'Reading with FOR UPDATE locks the row until the COMMIT. Try to sell the lamp twice.',
    deadlock: 'Each needs both rows, but they take the locks in a different order. Get them stuck.',
    ordered: 'Now both lock the lamp first and then the mug. Try to get them stuck.',
  };
  function begin(next) {
    strategy = next;
    race = new StoreRace(strategy);
    show();
    room.say(INTRO[strategy]);
  }

  room.onTask = (task) => {
    fixChoice.el.hidden = task !== 1;
    orderChoice.el.hidden = task !== 2;
    if (task === 2) {
      orderChoice.el.hidden = !hadDeadlock;
      orderChoice.show('deadlock');
    }
    begin(['read-write', 'atomic', 'deadlock'][task]);
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    thread([-34, 26], [0, -14], 'is-held'),
    thread([34, 26], [0, -14], 'is-waiting'),
    shape('path', { d: 'M-10 -22v-9a10 10 0 0 1 20 0v9', class: 'wire-shackle' }),
    shape('path', { d: 'M-16 -22h32v26h-32z', class: 'tool-brass' }),
    ...[-34, 34].map((x) => shape('rect', { x: x - 18, y: 18, width: 36, height: 24, class: 'tag-paper' }))
  );

export const locksLab = {
  title: 'Two at the same time',
  invite: 'Two transactions want the last lamp, and you decide who takes the next step. Break it, fix it, and then get them stuck.',
  emblem,
  goals: ['Sell the last lamp twice', 'Try to do it again with both fixes', 'Cause a deadlock, then make it impossible'],
  build,
};
