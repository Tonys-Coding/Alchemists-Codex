/** Databases, lesson 12: read from copies that lag behind, outsmart a quorum, and pick a shard key. */
import { alwaysMeets, COPIES, meetsNewest, REGULAR, regularOrder, SHARDS, splitOrders } from './database-engine.mjs?v=2';
import { redraw, showIf, sprite, thread } from './lab-pieces.mjs?v=4';
import { asButton, backRoom, group, label, makeStage, onDrag, onTap, shape } from './lab-scene.mjs?v=2';

/** A machine: an iron cabinet with a paper in its window. */
const machine = (x, y, name, value, look = '') =>
  group(
    { transform: `translate(${x} ${y})`, class: 'rack' },
    shape('rect', { x: -44, y: -38, width: 88, height: 76, class: 'safe-body' }),
    shape('rect', { x: -34, y: -28, width: 68, height: 36, class: `tag-paper ${look}` }),
    label(value, 0, -4, { class: 's-ink is-strong' }),
    shape('path', { d: 'M-34 18h68M-34 26h68', class: 'rack-slits' }),
    label(name, 0, 54, { class: 's-small' })
  );

function build(room) {
  const stage = makeStage({ height: 326, name: 'Several machines that hold the same data, or parts of it' });
  const layer = group({});
  const moving = group({});
  stage.append(backRoom({ height: 326, light: [180, 90, 200] }), layer, moving);
  room.stage.append(stage);

  /* ---------- Task 1: a follower that is behind ---------- */

  const SPOTS = { leader: [180, 66], one: [80, 236], two: [280, 236] };
  const NAMES = { leader: 'Leader', one: 'Follower 1', two: 'Follower 2' };
  let price;
  let onTheWay; // followers that haven't got the change yet
  let sawOld;
  let asked = null;

  function showGroup() {
    redraw(
      layer,
      ...['one', 'two'].map((id) => thread([180, 128], [SPOTS[id][0], 196], onTheWay.includes(id) ? 'is-waiting' : 'is-held')),
      ...Object.entries(SPOTS).map(([id, [x, y]]) => {
        const el = machine(x, y, NAMES[id], `$${price[id]}`, asked === id ? (price[id] === price.leader ? 'is-sound' : 'is-torn') : '');
        onTap(el, `Read the price from ${NAMES[id]}`, () => readFrom(id));
        el.dataset.key = id;
        return el;
      })
    );
    moving.replaceChildren(
      ...onTheWay.map((id) => {
        const [x, y] = [(180 + SPOTS[id][0]) / 2, 163];
        return group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -30, y: -12, width: 60, height: 24, class: 'tag-paper is-lit' }), label('→ $45', 0, 4.5, { class: 's-ink' }));
      })
    );
    changeButton.hidden = price.leader === 45;
    waitButton.hidden = !onTheWay.length;
  }

  function change() {
    price.leader = 45;
    onTheWay = ['one', 'two'];
    asked = null;
    room.sound('seal');
    showGroup();
    room.say('The leader has saved it and said so. The change is still on its way to the followers. Read the price from one of them.');
  }

  function wait() {
    const id = onTheWay.shift();
    price[id] = 45;
    asked = null;
    room.sound('tick');
    showGroup();
    if (onTheWay.length) room.say(`${NAMES[id]} has it now. ${NAMES[onTheWay[0]]} doesn’t yet.`);
    else if (sawOld) room.say('All three agree again. They usually do within a fraction of a second.');
    else {
      room.say('Too late. All of them have it now. Start again, and read from a follower before the change arrives.');
      changeButton.hidden = false;
      changeButton.textContent = 'Start again';
    }
  }

  function readFrom(id) {
    asked = id;
    room.sound(price[id] === price.leader ? 'tick' : 'crack');
    showGroup();
    if (price.leader === 40) {
      room.say(`${NAMES[id]} says $40. All three agree, so it doesn’t matter which one you ask. Now change the price.`);
      return;
    }
    if (price[id] === 40) {
      sawOld = true;
      room.say('$40, although you’ve just changed it to $45. That’s a stale read. Nothing is lost, it just looks like it. Where could you read to be sure of seeing your own change?', 'is-bad');
      return;
    }
    if (id === 'leader' && sawOld) {
      room.reach(0);
      room.say('$45. The leader always has your latest write. That’s “read your own writes”: after a change, send that person’s reads to the leader for a few seconds.', 'is-good');
      return;
    }
    room.say(`${NAMES[id]} says $45. ${sawOld ? 'It has caught up, but you can’t count on that. Who always has it?' : id === 'leader' ? 'Of course: the change was made here. Now ask a follower.' : 'This one has it already.'}`);
  }

  const [changeButton, waitButton] = room.bench.buttons([
    ['Change the price to $45', () => (price.leader === 40 ? change() : startGroup()), 'is-main'],
    ['Let a moment pass', wait],
  ]);

  function startGroup() {
    price = { leader: 40, one: 40, two: 40 };
    onTheWay = [];
    sawOld = false;
    asked = null;
    changeButton.textContent = 'Change the price to $45';
    showGroup();
  }

  /* ---------- Task 2: how many copies to ask ---------- */

  const copyAt = (i) => [66 + i * 114, 150];
  let [w, r] = [1, 1];
  let written;
  let read;
  let hadMiss = false;

  const writeChoice = room.bench.choice({ name: 'Copies per write (W)', options: ['1', '2', '3'].map((n) => [n, n]), value: '1', pick: (value) => { w = Number(value); startCopies(); } });
  const readChoice = room.bench.choice({ name: 'Copies per read (R)', options: ['1', '2', '3'].map((n) => [n, n]), value: '1', pick: (value) => { r = Number(value); startCopies(); } });
  const [againButton] = room.bench.buttons([['Write and read again', () => startCopies()]]);

  function showCopies() {
    const isWriting = written.length < w;
    redraw(
      layer,
      label(isWriting ? `Write $45 to ${w} of 3` : read.length < r ? `Read from ${r} of 3` : meetsNewest(written, read) ? 'The read found $45' : 'The read found only $40', 180, 40, { class: 's-big' }),
      ...Array.from({ length: COPIES }, (_, i) => {
        const isNew = written.includes(i);
        const isRead = read.includes(i);
        const el = machine(...copyAt(i), `Copy ${i + 1}`, isNew ? '$45' : '$40', isRead ? (isNew ? 'is-sound' : 'is-torn') : isNew ? 'is-lit' : '');
        onTap(el, `Copy ${i + 1}, ${isNew ? '$45' : '$40'}${isRead ? ', read' : ''}`, () => tapCopy(i));
        el.dataset.key = `copy-${i}`;
        return group({}, el, label(isRead ? 'asked' : '', copyAt(i)[0], 226, { class: 's-tiny is-lit' }));
      }),
      label(`W + R = ${w + r}, N = ${COPIES}`, 180, 276, { class: 's-label' })
    );
    againButton.disabled = !written.length;
  }

  function tapCopy(i) {
    if (written.length < w) {
      if (written.includes(i)) return;
      written.push(i);
      room.sound('seal');
      showCopies();
      room.say(written.length < w ? `One more. This write needs ${w} copies.` : `Saved on ${w} of 3. Now choose ${r === 1 ? 'a copy' : `${r} copies`} to read from. Try to miss the new price.`);
      return;
    }
    if (read.length >= r || read.includes(i)) return;
    read.push(i);
    const isFound = meetsNewest(written, read);
    room.sound(isFound || read.length < r ? 'tick' : 'crack');
    showCopies();
    if (read.length < r) {
      room.say(`${isFound ? 'That one has the new price.' : 'An old price. So far, so good.'} ${r - read.length} more to ask.`);
      return;
    }
    if (!isFound) {
      hadMiss = true;
      room.say(`Missed. The write went to ${written.map((n) => n + 1).join(' and ')}, and you asked ${read.map((n) => n + 1).join(' and ')}. Now change W or R so that this can’t happen, and try again.`, 'is-bad');
      return;
    }
    if (!alwaysMeets(w, r)) {
      room.say(`This time you met the new price, but with W + R = ${w + r} that was luck. Try other copies.`);
      return;
    }
    if (hadMiss) {
      room.reach(1);
      room.say(`You can’t miss it: ${w} and ${r} are more than 3 together, so at least one copy is in both groups. ${w === 2 && r === 2 ? 'With 2 and 2, one machine may even fail.' : 'But if one machine fails here, either writing or reading stops. With 2 and 2, both go on.'}`, 'is-good');
    } else room.say(`You can’t miss it with ${w} and ${r}. Now find a combination where you can.`);
  }

  function startCopies() {
    [written, read] = [[], []];
    showCopies();
    room.say(`Write to ${w === 1 ? 'one copy' : `${w} copies`}: tap ${w === 1 ? 'it' : 'them'}. Then read from ${r === 1 ? 'one' : r}.`);
  }

  /* ---------- Task 3: the shard key ---------- */

  const FIELDS = [
    ['order', `order ${regularOrder.id}`],
    ['customer', `customer ${REGULAR}`],
    ['country', regularOrder.country],
    ['date', `day ${regularOrder.day}`],
  ];
  const KEY_NAMES = { order: 'order ID', customer: 'customer ID', country: 'country', date: 'date' };
  const FUNNEL = [180, 118];
  const binAt = (i) => 49 + i * 87.3;
  const FLOOR = 292;
  const pour = group({});
  const slip = group({});
  const fields = FIELDS.map(([id, text], i) => {
    const el = group({}, shape('rect', { x: -42.5, y: -15, width: 85, height: 30, class: 'tag-paper' }), label(text, 0, 4.5, { class: 's-ink is-small' }));
    const home = [48 + i * 88, 44];
    const field = { id, el, home, ...sprite(el, ...home) };
    asButton(el, `Use the ${KEY_NAMES[id]} as the shard key`, () => useKey(id));
    onDrag(stage, el, {
      move: ({ x, y }) => field.jump(x, y),
      end: ({ x, y }, { hasMoved }) => {
        if (!hasMoved || (Math.abs(x - FUNNEL[0]) < 100 && Math.abs(y - FUNNEL[1]) < 44)) useKey(id);
        else field.to(...home, 180);
      },
    });
    slip.append(el);
    return field;
  });
  let key = null;

  function showShards() {
    const split = key && splitOrders(key);
    const top = split ? Math.max(...split.today) : 0;
    redraw(
      layer,
      label('One order. Which part of it picks the machine?', 180, 20, { class: 's-small' }),
      shape('path', { d: 'M96 92h168l-54 44v14h-60v-14z', class: 'tool-brass' }),
      shape('rect', { x: 136, y: 97, width: 88, height: 30, class: 'funnel-slot' }),
      ...Array.from({ length: SHARDS }, (_, i) =>
        group(
          { transform: `translate(${binAt(i)} 0)` },
          shape('path', { d: `M-38 176V${FLOOR}H38V176`, class: `shard-bin ${split && !split.isEven && split.today[i] === top ? 'is-hot' : ''}` }),
          label(split ? `${split.today[i]}` : '', 0, FLOOR + 14, { class: 's-small' })
        )
      ),
      label(split ? `customer ${REGULAR}’s nine orders` : '', 180, 169, { class: 's-tiny is-lit' }),
      label(split ? 'today’s orders on each machine' : '', 180, FLOOR + 29, { class: 's-tiny' })
    );
    pour.replaceChildren();
    if (!split) return;
    for (let i = 0; i < SHARDS; i += 1) {
      const dots = split.today[i];
      for (let n = 0; n < dots; n += 1) {
        const dot = shape('circle', { r: 2.7, class: 'order-dot' });
        const [x, y] = [binAt(i) - 32 + (n % 11) * 6.4, FLOOR - 5 - Math.floor(n / 11) * 6.4];
        pour.append(dot);
        sprite(dot, FUNNEL[0], 156).to(x, y, 420 + (n % 9) * 45);
      }
      if (split.history[i]) {
        const tag = group({}, shape('rect', { x: -26, y: -11, width: 52, height: 22, class: 'tag-paper is-lit' }), label(`${split.history[i]} of 9`, 0, 4.5, { class: 's-ink is-small' }));
        pour.append(tag);
        sprite(tag, FUNNEL[0], 156).to(binAt(i), 190, 620);
      }
    }
  }

  function useKey(id) {
    const last = fields.find((field) => field.id === key);
    if (last && last.id !== id) last.to(...last.home, 220);
    key = id;
    fields.find((field) => field.id === id).to(FUNNEL[0], 112, 200);
    room.sound('scroll');
    showShards();
    const { busiestPct, isEven, history, today } = splitOrders(id);
    const homes = history.filter(Boolean).length;
    const spread = isEven ? 'Today’s orders are spread evenly.' : `One machine gets ${busiestPct}% of today’s orders${today.filter(Boolean).length === 1 ? ', and the others have nothing to do' : ''}. That’s a hot shard.`;
    const together = homes === 1 ? `All nine orders of customer ${REGULAR} are on one machine.` : `${isEven ? 'But' : 'And'} customer ${REGULAR}’s nine orders are on ${homes} machines, and showing them means asking all of those.`;
    if (isEven && homes === 1) {
      room.reach(2);
      room.say(`${spread} ${together} The customer ID does both jobs, because people almost always ask for the orders of one customer.`, 'is-good');
    } else room.say(`${spread} ${isEven || homes > 1 ? together : `${together} That’s good, but it isn’t enough.`} Try another part.`, 'is-bad');
  }

  room.onTask = (task) => {
    changeButton.parentElement.hidden = task !== 0;
    writeChoice.el.hidden = readChoice.el.hidden = againButton.parentElement.hidden = task !== 1;
    moving.replaceChildren();
    if (task === 2) moving.append(pour, slip);
    showIf(moving, true);
    if (task === 0) {
      startGroup();
      room.say('One leader and two followers, all with the same price. Tap a machine to read from it, and then change the price.');
    }
    if (task === 1) {
      [w, r, hadMiss] = [1, 1, false];
      writeChoice.show('1');
      readChoice.show('1');
      startCopies();
      room.say('Three copies and no leader. A write goes to W of them, and a read asks R of them. Tap one copy to write $45 to it.');
    }
    if (task === 2) {
      key = null;
      fields.forEach((field) => field.jump(...field.home));
      showShards();
      room.say('Orders have to be divided between four machines. Drag one part of the order into the funnel. Each machine shows today’s orders, and how many of customer 704’s it has.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    thread([0, -14], [-30, 14], 'is-held'),
    thread([0, -14], [30, 14], 'is-waiting'),
    ...[[0, -26], [-30, 26], [30, 26]].map(([x, y]) =>
      group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -19, y: -15, width: 38, height: 30, class: 'safe-body' }), shape('rect', { x: -13, y: -10, width: 26, height: 12, class: 'tag-paper' }))
    )
  );

export const copiesLab = {
  title: 'Copies and pieces',
  invite: 'Catch a follower with an old value, find out how many copies to ask, and divide the orders between four machines.',
  emblem,
  goals: ['Read an old price, then find the machine that has the new one', 'Miss a new value, then make that impossible', 'Find a shard key that spreads the work and keeps customers together'],
  build,
};
