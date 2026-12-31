/** Databases, lesson 3: repeat a fact in one big table, then give each fact the table it belongs to. */
import { FACTS } from './database-engine.mjs?v=2';
import { drawTable, redraw, showIf, sprite } from './lab-pieces.mjs?v=2';
import { asButton, backRoom, group, keyShape, label, makeStage, onDrag, onTap, shape } from './lab-scene.mjs?v=2';

const OLD = 'ana@old.test';
const NEW = 'ana@new.test';
const BIG = [['order', 44], ['customer', 62], ['email', 104], ['product', 58], ['price', 42], ['qty', 30]];
const lines = () => [
  [1001, 'Ana', OLD, 'Lamp', 40, 1],
  [1001, 'Ana', OLD, 'Mug', 12, 2],
  [1002, 'Ben', 'ben@shop.test', 'Desk', 180, 1],
  [1003, 'Ana', OLD, 'Mug', 12, 1],
];

const BOXES = {
  customers: { at: [10, 112], one: 'a customer', keys: ['id'] },
  products: { at: [184, 112], one: 'a product', keys: ['id'] },
  orders: { at: [10, 222], one: 'an order', keys: ['id', 'customer_id'] },
  order_items: { at: [184, 222], one: 'one product in one order', keys: ['order_id', 'product_id'] },
};
const BOX = [166, 102];
const TAG = [112, 26];
const tagHome = (i) => [64 + (i % 3) * 116, 22 + Math.floor(i / 3) * 31];

function build(room) {
  const stage = makeStage({ height: 332, name: 'A table of orders, taken apart into four tables' });
  const [first, second, third] = [group({}), group({}), group({})];
  stage.append(backRoom({ height: 332, light: [180, 130, 220] }), first, second, third);
  room.stage.append(stage);

  /* ---------- Task 1: one big table ---------- */

  let big = lines();
  const [deleteBig] = room.bench.buttons([['Delete order 1002', removeFromBig, 'is-main']]);
  const emailsOfAna = () => new Set(big.filter((row) => row[1] === 'Ana').map((row) => row[2]));
  const isRenamed = () => !emailsOfAna().has(OLD);

  function showBig() {
    const isTorn = emailsOfAna().size > 1;
    redraw(
      first,
      drawTable({
        at: [10, 62],
        title: 'orders, with everything in it',
        columns: BIG,
        rows: big,
        height: 30,
        cell: (r, column) =>
          column === 2 && {
            look: big[r][1] !== 'Ana' ? '' : big[r][2] === NEW ? 'is-good' : isTorn ? 'is-bad' : 'is-lit',
            name: `Email in row ${r + 1}, ${big[r][2]}`,
            press: () => changeBig(r),
          },
      }),
      label(isTorn ? 'Two different emails for Ana' : isRenamed() ? 'Three cells changed for one fact' : 'Ana’s new email: ana@new.test', 180, 262, { class: 's-big' })
    );
    deleteBig.parentElement.hidden = room.task() !== 0 || !isRenamed();
    deleteBig.disabled = big.length < 4;
  }

  function changeBig(r) {
    if (big[r][1] !== 'Ana') {
      room.say('That is Ben’s email. It stays as it is.');
      return;
    }
    if (big[r][2] === NEW) return;
    big[r][2] = NEW;
    room.sound('tick');
    showBig();
    const left = big.filter((row) => row[2] === OLD).length;
    if (left) room.say(`Now the table contradicts itself. If the program stopped here, nobody could tell which email is right. ${left} more to go.`, 'is-bad');
    else room.say('The table agrees with itself again. It took three changes for one fact. Now delete order 1002, which is Ben’s only one.');
  }

  function removeFromBig() {
    big = big.filter((row) => row[0] !== 1002);
    room.sound('crack');
    showBig();
    room.reach(0);
    room.say('The order is gone, and so is Ben. His email stood only in that row. A table about orders is a poor place for facts about customers.', 'is-bad');
  }

  /* ---------- Task 2: every fact to its own table ---------- */

  const placed = {}; // fact -> box
  let held = null;
  const boxes = Object.entries(BOXES).map(([id, { at, one, keys }]) => {
    const rows = group({});
    const board = shape('rect', { width: BOX[0], height: BOX[1], class: 'result-board' });
    const el = group({ transform: `translate(${at.join(' ')})`, class: 'split-box' }, board, label(id, 10, 18, { class: 's-label', 'text-anchor': 'start' }), rows);
    onTap(el, `Table ${id}, one row for ${one}`, () => held && drop(held, id));
    second.append(el);
    return { id, el, rows, keys, one };
  });

  const tags = Object.entries(FACTS).map(([id, { text }], i) => {
    const el = group({}, shape('rect', { x: -TAG[0] / 2, y: -TAG[1] / 2, width: TAG[0], height: TAG[1], class: 'tag-paper' }), label(text, 0, 4, { class: 's-ink' }));
    const tag = { id, el, home: tagHome(i), ...sprite(el) };
    tag.jump(...tag.home);
    asButton(el, `Column ${text}`, () => hold(id));
    onDrag(stage, el, {
      move: ({ x, y }) => tag.jump(x, y),
      end: ({ x, y }, { hasMoved }) => {
        if (!hasMoved) {
          hold(id);
          return;
        }
        const box = boxes.find(({ id: name }) => {
          const [left, top] = BOXES[name].at;
          return x > left && x < left + BOX[0] && y > top && y < top + BOX[1];
        });
        if (box) drop(id, box.id);
        else tag.to(...tag.home, 180);
      },
    });
    second.append(el);
    return tag;
  });

  function showBoxes() {
    for (const { id, rows, keys } of boxes) {
      const own = Object.keys(placed).filter((fact) => placed[fact] === id);
      rows.replaceChildren(
        ...keys.map((key, i) => group({ transform: `translate(12 ${37 + i * 17})` }, group({ transform: 'translate(8 -4) scale(0.46)' }, keyShape(key === 'id' ? 'is-brass' : 'is-iron')), label(key, 24, 0, { class: 's-small', 'text-anchor': 'start' }))),
        ...own.map((fact, i) => label(FACTS[fact].text, 36, 37 + (keys.length + i) * 17, { class: 's-small is-placed', 'text-anchor': 'start' }))
      );
    }
    for (const tag of tags) {
      showIf(tag.el, !placed[tag.id]);
      tag.el.classList.toggle('is-picked', held === tag.id);
    }
  }

  function hold(id) {
    held = held === id ? null : id;
    showBoxes();
    room.say(held ? `“${FACTS[id].text}”: what does it describe? Tap its table.` : 'Drag each column into the table whose rows it describes.');
  }

  function drop(id, box) {
    held = null;
    const tag = tags.find((item) => item.id === id);
    if (FACTS[id].home !== box) {
      room.sound('crack');
      tag.to(...tag.home, 220);
      showBoxes();
      room.say(`Not there. A row in ${box} stands for ${BOXES[box].one}. ${id === 'paid' && box === 'products' ? 'What did this order pay for it? That’s another fact.' : 'Would this value be the same in every such row?'}`, 'is-bad');
      return;
    }
    placed[id] = box;
    room.sound('seal');
    showBoxes();
    if (Object.keys(placed).length < tags.length) {
      room.say(FACTS[id].why);
      return;
    }
    room.reach(1);
    room.say('Every fact has one place now. The brass keys identify a row, and the iron ones are foreign keys, which lead to a row in another table.', 'is-good');
  }

  /* ---------- Task 3: the same two changes again ---------- */

  let customers;
  let orders;
  let items;
  const [deleteSplit] = room.bench.buttons([['Delete order 1002', removeFromSplit, 'is-main']]);

  function showSplit() {
    const linked = (column, look = 'is-key') => (_, at) => (at === column ? { look } : null);
    redraw(
      third,
      drawTable({
        at: [8, 26],
        title: 'customers',
        columns: [['id', 26], ['name', 44], ['email', 108]],
        rows: customers,
        height: 25,
        cell: (r, column) => (column === 0 ? { look: 'is-key' } : column === 2 ? { look: r ? '' : customers[0][2] === NEW ? 'is-good' : 'is-lit', name: `Email of ${customers[r][1]}, ${customers[r][2]}`, press: () => changeSplit(r) } : null),
      }),
      drawTable({ at: [202, 26], title: 'orders', columns: [['id', 60], ['customer_id', 90]], rows: orders, height: 25, cell: linked(1) }),
      drawTable({ at: [8, 178], title: 'order_items', columns: [['order_id', 62], ['product_id', 74], ['qty', 42]], rows: items, height: 25, cell: linked(1) }),
      drawTable({ at: [202, 178], title: 'products', height: 25, columns: [['id', 32], ['name', 62], ['price', 56]], rows: [[1, 'Lamp', 40], [2, 'Mug', 12], [3, 'Desk', 180]], cell: linked(0) })
    );
    deleteSplit.parentElement.hidden = room.task() !== 2;
    deleteSplit.disabled = orders.length < 3;
  }

  function checkSplit(text) {
    if (customers[0][2] === NEW && orders.length < 3) {
      room.reach(2);
      room.say(`${text} One cell for one fact, and Ben is still a customer. That’s what normalization is for.`, 'is-good');
    } else room.say(text);
  }

  function changeSplit(r) {
    if (r) {
      room.say('That is Ben’s email. It stays as it is.');
      return;
    }
    if (customers[0][2] === NEW) return;
    customers[0][2] = NEW;
    room.sound('seal');
    showSplit();
    checkSplit('Done with one change. Ana’s orders only hold her number, 1, so there is nothing to correct in them.');
  }

  function removeFromSplit() {
    orders = orders.filter(([id]) => id !== 1002);
    items = items.filter(([order]) => order !== 1002);
    room.sound('crack');
    showSplit();
    checkSplit('Order 1002 is gone, and its line with it. The row in customers wasn’t touched.');
  }

  room.onTask = (task) => {
    [first, second, third].forEach((layer, i) => showIf(layer, i === task));
    if (task === 0) {
      big = lines();
      room.say('Ana has a new email address. Tap every cell that has to change.');
    }
    if (task === 1) room.say('Drag each column into the table whose rows it describes. You can also tap a column and then a table.');
    if (task === 2) {
      customers = [[1, 'Ana', OLD], [2, 'Ben', 'ben@shop.test']];
      orders = [[1001, 1], [1002, 2], [1003, 1]];
      items = [[1001, 1, 1], [1001, 2, 2], [1002, 3, 1], [1003, 2, 1]];
      room.say('The same data in four tables. Change Ana’s email again, and delete order 1002.');
    }
    showBig();
    showBoxes();
    if (customers) showSplit();
    else deleteSplit.parentElement.hidden = true;
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    { transform: 'scale(0.82)' },
    ...[[-31, -20], [31, -20], [-31, 22], [31, 22]].map(([x, y]) =>
      group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -26, y: -17, width: 52, height: 34, class: 'tag-paper' }), shape('path', { d: 'M-26 -7h52M-26 3h52M-9 -17v34', class: 'tool-lines' }))
    )
  );

export const splitLab = {
  title: 'Take a table apart',
  invite: 'Change one fact in a table that repeats it. Then give each column the table it belongs to, and try again.',
  emblem,
  goals: ['Change Ana’s email, then delete order 1002', 'Put each column into the table it describes', 'Make the same two changes in the four tables'],
  build,
};
