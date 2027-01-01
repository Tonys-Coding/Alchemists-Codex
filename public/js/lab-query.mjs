/** Databases, lesson 4: join two tables by hand, then add the parts of a query and watch the rows. */
import { CUSTOMERS, ORDERS, runQuery, writeQuery } from './database-engine.mjs?v=2';
import { redraw, showIf, sprite, thread } from './lab-pieces.mjs?v=3';
import { asButton, backRoom, group, label, makeStage, onDrag, onTap, pause, shape } from './lab-scene.mjs?v=2';

const customerAt = (i) => [76, 62 + i * 66];
const orderAt = (i) => [284, 58 + i * 55];
const rowAt = (i) => [182, 30 + i * 39];

/** A row of a table as a card. The cell that the join compares has a color of its own. */
function keyCard(width, cells) {
  let x = -width / 2;
  const el = group({ class: 's-card' }, shape('rect', { x, y: -17, width, height: 34, class: 'tag-paper' }));
  for (const [text, size, isKey] of cells) {
    if (isKey) el.append(shape('rect', { x: x + 2, y: -14, width: size - 4, height: 28, class: 'key-cell' }));
    el.append(label(text, x + size / 2, 4.5, { class: `s-ink ${isKey ? 'is-strong' : ''}` }));
    x += size;
  }
  return el;
}

function build(room) {
  const stage = makeStage({ height: 320, name: 'Customers on the left, orders on the right, and the rows a query makes from them' });
  const [tables, threads, result] = [group({}), group({}), group({})];
  stage.append(backRoom({ height: 320, light: [180, 120, 220] }), tables, result);
  room.stage.append(stage);

  /* ---------- Task 1: the join, by hand ---------- */

  const matched = new Set();
  let held = null;
  let isBusy = false;
  tables.append(threads, label('customers', 76, 18, { class: 's-label' }), label('orders', 284, 18, { class: 's-label' }), label('c.id', 26, 36, { class: 's-tiny' }), label('o.customer_id', 283, 32, { class: 's-tiny' }));
  const people = CUSTOMERS.map(({ id, name, city }, i) => {
    const el = keyCard(128, [[id, 28, true], [`${name}, ${city}`, 100]]);
    sprite(el, ...customerAt(i));
    onTap(el, `Customer ${id}, ${name}, ${city}`, () => held && match(held, id));
    tables.append(el);
    return { el };
  });
  const slips = ORDERS.map((order, i) => {
    const el = keyCard(136, [[order.id, 50], [order.customer, 34, true], [`$${order.total}`, 52]]);
    const slip = { ...order, home: orderAt(i), ...sprite(el) };
    slip.jump(...slip.home);
    asButton(el, `Order ${order.id} of customer ${order.customer}, $${order.total}`, () => hold(slip));
    onDrag(stage, el, {
      start: () => !matched.has(slip.id) && !isBusy,
      move: ({ x, y }) => slip.jump(x, y),
      end: ({ x, y }, { hasMoved }) => {
        slip.to(...slip.home, 200);
        if (!hasMoved) {
          hold(slip);
          return;
        }
        const target = CUSTOMERS.find((_, n) => Math.abs(x - customerAt(n)[0]) < 90 && Math.abs(y - customerAt(n)[1]) < 32);
        if (target) match(slip, target.id);
      },
    });
    tables.append(el);
    return slip;
  });
  const [matchRest] = room.bench.buttons([['Match the rest', finishJoin]]);

  function hold(slip) {
    if (matched.has(slip.id)) return;
    held = held === slip ? null : slip;
    for (const item of slips) item.el.classList.toggle('is-picked', item === held);
    room.say(held ? `Order ${slip.id} has customer_id ${slip.customer}. Tap that customer.` : 'Drag each order to the customer it belongs to.');
  }

  function match(slip, customer) {
    held = null;
    slip.el.classList.remove('is-picked');
    if (slip.customer !== customer) {
      room.sound('crack');
      room.say(`Order ${slip.id} has customer_id ${slip.customer}, and ${CUSTOMERS[customer - 1].name} is customer ${customer}. The condition c.id = o.customer_id isn’t true for this pair.`, 'is-bad');
      return;
    }
    join(slip);
    room.sound('seal');
    matchRest.parentElement.hidden = matched.size < 2 || matched.size === ORDERS.length;
    if (matched.size === ORDERS.length) showJoined();
    else room.say(`A match: ${slip.customer} equals ${slip.customer}. ${ORDERS.length - matched.size} to go.`);
  }

  function join(slip) {
    matched.add(slip.id);
    slip.el.classList.add('is-matched');
    const [from, to] = [customerAt(slip.customer - 1), slip.home];
    threads.append(thread([from[0] + 64, from[1]], [to[0] - 68, to[1]]));
  }

  async function finishJoin() {
    matchRest.parentElement.hidden = true;
    isBusy = true;
    for (const slip of slips.filter(({ id }) => !matched.has(id))) {
      join(slip);
      room.sound('tick');
      await pause(180);
    }
    isBusy = false;
    showJoined();
  }

  function showJoined() {
    people[2].el.classList.add('is-left-out');
    room.reach(0);
    room.say('Five pairs, so the join has five rows. Ana and Ben appear twice. Chloe has no order, so an inner join leaves her out.', 'is-good');
  }

  /* ---------- Tasks 2 and 3: the other parts ---------- */

  const query = { left: false, where: false, group: false, sort: false };
  const empty = label('', 180, 120, { class: 's-label' });
  // One card for each pair, however the query arranges them.
  const pairs = runQuery({ left: true }).map((row) => {
    const sheet = shape('rect', { x: -160, y: -17, width: 320, height: 34, class: 'tag-paper' });
    const words = group({});
    const el = group({ class: 's-card' }, sheet, words);
    result.append(el);
    return { key: row.from[0], words, sheet, isOut: true, ...sprite(el, 182, 340) };
  });
  result.append(empty);

  const write = (words, cells) => redraw(words, ...cells.map(([text, x, look = 's-ink']) => label(text, x, 4.5, { class: look, 'text-anchor': 'start' })));

  function showRows() {
    const rows = runQuery(query);
    pairs.forEach((pair) => {
      const place = rows.findIndex((row) => row.from.includes(pair.key));
      if (place < 0) {
        if (!pair.isOut) pair.to(182, 350, 380);
        pair.isOut = true;
        return;
      }
      const row = rows[place];
      const depth = row.from.indexOf(pair.key);
      if (query.group) write(pair.words, depth ? [] : [[row.name, -144], [`${row.orders} ${row.orders === 1 ? 'order' : 'orders'}`, -20], [`$${row.total}`, 90, 's-ink is-strong']]);
      else write(pair.words, [[row.name, -144], [row.city, -84], [row.order ?? 'NULL', 10, row.order ? 's-ink' : 's-ink is-null'], [row.total === null ? 'NULL' : `$${row.total}`, 90, row.total === null ? 's-ink is-null' : 's-ink']]);
      const [x, y] = rowAt(place);
      pair.isOut = false;
      pair.to(x - depth * 5, y - depth * 5, 380);
      if (!depth) result.append(pair.el);
    });
    empty.textContent = rows.length ? '' : 'No rows';
    sql.innerHTML = writeQuery(query).map((line) => `<span>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('');
    return rows;
  }

  const joinChoice = room.bench.choice({ name: 'Join', options: [['inner', 'JOIN'], ['left', 'LEFT JOIN']], value: 'inner', pick: (value) => change('left', value === 'left') });
  const parts = [['where', 'WHERE'], ['group', 'GROUP BY'], ['sort', 'ORDER BY']];
  const switches = room.bench.buttons(parts.map(([part, text]) => [text, () => change(part, !query[part])]));
  const sql = room.bench.part('room-sql');

  const SAYS = {
    left: [
      () => 'Without LEFT, only pairs count. Chloe is out again.',
      () => (query.group ? 'Chloe is back. She has no orders, and COALESCE turns the missing sum into 0.' : 'Chloe is back, with NULL where the order would be.'),
    ],
    where: [() => 'Without WHERE, every city counts.', () => 'Each row was checked by itself. Ben lives in Austin, so his rows dropped out.'],
    group: [() => 'One row for each pair again.', () => 'Rows with the same customer became one row, and SUM added up their totals.'],
    sort: [() => 'Without ORDER BY, the order is up to the database.', () => 'The largest amount comes first.'],
  };

  function change(part, isOn) {
    query[part] = isOn;
    switches.forEach((button, i) => button.setAttribute('aria-pressed', String(query[parts[i][0]])));
    const rows = showRows();
    const said = SAYS[part][Number(isOn)]();
    if (!query.where || !query.group || !query.sort) room.say(said);
    else if (query.left) {
      room.reach(1);
      room.reach(2);
      room.say(`${said} That is the complete list: every customer in Lisbon, with what they spent.`, 'is-good');
    } else {
      room.reach(1);
      room.say(`${said} ${rows.map(({ name, total }) => `${name} spent $${total}`).join(' and ')}. That answers the question, except that Chloe is missing.`, 'is-good');
    }
  }

  room.onTask = (task) => {
    showIf(tables, task === 0);
    // Six rows need less room than the two tables, and that leaves space for the SQL.
    stage.setAttribute('viewBox', `0 0 360 ${task ? 250 : 320}`);
    showIf(result, task > 0);
    matchRest.parentElement.hidden = true;
    joinChoice.el.hidden = task < 2;
    switches[0].parentElement.hidden = task < 1;
    sql.hidden = task < 1;
    if (task === 0) room.say('The condition is c.id = o.customer_id. Drag each order to the customer it belongs to, or tap one and then the other.');
    else {
      switches.forEach((button, i) => button.setAttribute('aria-pressed', String(query[parts[i][0]])));
      showRows();
      room.say(task === 1 ? 'These are the five rows of the join. Add the parts that turn them into the answer.' : 'Chloe lives in Lisbon too, but she isn’t in the result. Change the join.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    ...[-26, 0, 26].map((y) => thread([-22, y], [22, y === 26 ? 0 : y])),
    ...[-26, 0, 26].flatMap((y) => [-40, 40].map((x) => shape('rect', { x: x - 20, y: y - 9, width: 40, height: 18, class: 'tag-paper' })))
  );

export const queryLab = {
  title: 'Run a query by hand',
  invite: 'Join customers to their orders yourself. Then add WHERE, GROUP BY, and ORDER BY, and see what each one does to the rows.',
  emblem,
  goals: ['Match each order to its customer', 'Find out how much each customer in Lisbon has spent', 'Get Chloe into the list, with 0'],
  build,
};
