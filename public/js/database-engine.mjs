/**
 * Small working models behind the "How Databases Work" labs.
 * No DOM code here, so the tests can check every lab against what the lessons teach.
 */

/* The store used throughout the course. */
export const STORE = {
  customers: [
    { id: 1, name: 'Ana', city: 'Lisbon' },
    { id: 2, name: 'Ben', city: 'Austin' },
    { id: 3, name: 'Chloe', city: 'Lisbon' },
    { id: 4, name: 'Dev', city: 'Lisbon' },
  ],
  products: [
    { id: 1, name: 'Lamp', price: 40 },
    { id: 2, name: 'Mug', price: 12 },
    { id: 3, name: 'Desk', price: 180 },
  ],
  orders: [
    { id: 1001, customerId: 1, items: [{ productId: 1, qty: 1 }, { productId: 2, qty: 2 }] },
    { id: 1002, customerId: 2, items: [{ productId: 3, qty: 1 }] },
    { id: 1003, customerId: 1, items: [{ productId: 2, qty: 1 }] },
    { id: 1004, customerId: 2, items: [{ productId: 2, qty: 2 }] },
    { id: 1005, customerId: 4, items: [{ productId: 1, qty: 1 }] },
  ],
};

const customerOf = (id) => STORE.customers.find((c) => c.id === id);
const productOf = (id) => STORE.products.find((p) => p.id === id);
export const orderTotal = (order) =>
  order.items.reduce((sum, item) => sum + item.qty * productOf(item.productId).price, 0);

/* ---------- Lesson 1: a plain file against a database ---------- */

const FIRST_ORDERS = [
  { id: 1001, customer: 'Ana', total: 64 },
  { id: 1002, customer: 'Ben', total: 180 },
];

export function runAccident(storage, accident) {
  const anas = { id: 1003, customer: 'Ana', total: 12 };
  const bens = { id: 1004, customer: 'Ben', total: 24 };

  if (storage === 'file') {
    let disk = JSON.stringify(FIRST_ORDERS);
    if (accident === 'race') {
      const anasCopy = JSON.parse(disk);
      const bensCopy = JSON.parse(disk);
      anasCopy.push(anas);
      bensCopy.push(bens);
      disk = JSON.stringify(anasCopy);
      disk = JSON.stringify(bensCopy);
      return {
        ok: false,
        orders: JSON.parse(disk),
        steps: [
          'Ana’s checkout reads the file: 2 orders.',
          'Ben’s checkout reads the file: 2 orders.',
          'Ana’s checkout writes the whole file back with order 1003 added.',
          'Ben’s checkout writes the whole file back with order 1004 added. His copy never had 1003.',
        ],
        verdict: 'Ana paid, and order 1003 is gone. No error appeared.',
      };
    }
    if (accident === 'crash') {
      const next = JSON.stringify([...FIRST_ORDERS, anas]);
      disk = next.slice(0, Math.round(next.length * 0.55));
      let orders = null;
      try {
        orders = JSON.parse(disk);
      } catch {
        // Half a file is not readable, which is the point of this accident.
      }
      return {
        ok: false,
        orders,
        raw: disk,
        steps: [
          'The program starts writing the whole file again, with order 1003 added.',
          'The power fails partway through the write.',
          'After the restart, the program tries to read the file.',
        ],
        verdict: 'The file stops in the middle, so none of the orders can be read. The old ones are lost too.',
      };
    }
    const orders = JSON.parse(disk);
    orders.push({ id: 1003, customer: 'Zed', total: 'free' });
    return {
      ok: false,
      orders,
      steps: [
        'A bug sends the total "free" for a customer called Zed, who doesn’t exist.',
        'The file saves it. A file accepts anything.',
        `Later, a report adds up the totals and gets: ${orders.reduce((sum, o) => sum + o.total, 0)}`,
      ],
      verdict: 'Bad data got in quietly and broke something else later.',
    };
  }

  const table = [...FIRST_ORDERS];
  if (accident === 'race') {
    table.push(anas, bens);
    return {
      ok: true,
      orders: table,
      steps: [
        'Ana’s checkout asks the database to add order 1003.',
        'Ben’s checkout asks the database to add order 1004.',
        'The database adds each one as its own row. Nobody rewrites the whole list.',
      ],
      verdict: 'Both orders are there.',
    };
  }
  if (accident === 'crash') {
    return {
      ok: true,
      orders: table,
      steps: [
        'The database starts adding order 1003.',
        'The power fails partway through.',
        'After the restart, the database sees that the change never finished and removes the leftovers.',
      ],
      verdict: 'The old orders are safe. Order 1003 was never confirmed, so Ana can try again.',
    };
  }
  return {
    ok: true,
    orders: table,
    steps: [
      'A bug sends the total "free" for a customer called Zed, who doesn’t exist.',
      'The database checks its rules: a total must be a number, and the customer must exist.',
      'It refuses the order and returns an error straight away.',
    ],
    verdict: 'The bad order never got in, and the bug was noticed at once.',
  };
}

/* ---------- Lesson 2: one question, five shapes ---------- */

const ANA = 1;
const itemKey = (order, item) => `item ${order.id}/${item.productId}`;

/** Answer a question the way each family would, counting every record it reads. */
export function familyWork(family, question) {
  const read = new Set();
  const { orders, products } = STORE;
  const anas = orders.filter((o) => o.customerId === ANA);
  const anasProducts = new Set(anas.flatMap((o) => o.items.map((i) => i.productId)));
  const similarBuyers = new Set(
    orders
      .filter((o) => o.customerId !== ANA && o.items.some((i) => anasProducts.has(i.productId)))
      .map((o) => o.customerId)
  );
  const alsoBought = [
    ...new Set(
      orders
        .filter((o) => similarBuyers.has(o.customerId))
        .flatMap((o) => o.items.map((i) => i.productId))
        .filter((id) => !anasProducts.has(id))
    ),
  ];
  const readAllOrders = () => orders.forEach((o) => read.add(`order ${o.id}`));
  const readOrderWithItems = (o) => {
    read.add(`order ${o.id}`);
    o.items.forEach((i) => read.add(itemKey(o, i)));
  };

  if (family === 'relational') {
    if (question === 'page') {
      readOrderWithItems(orders[0]);
      orders[0].items.forEach((i) => read.add(`product ${i.productId}`));
    } else if (question === 'history') {
      anas.forEach((o) => read.add(`order ${o.id}`));
    } else if (question === 'totals') {
      orders.forEach((o) => o.items.forEach((i) => read.add(itemKey(o, i))));
      products.forEach((p) => read.add(`product ${p.id}`));
    } else {
      anas.forEach(readOrderWithItems);
      orders.filter((o) => similarBuyers.has(o.customerId)).forEach(readOrderWithItems);
      alsoBought.forEach((id) => read.add(`product ${id}`));
    }
  } else if (family === 'key-value') {
    if (question === 'page') read.add('order 1001');
    else readAllOrders();
  } else if (family === 'document') {
    if (question === 'page') read.add('order 1001');
    else if (question === 'history') anas.forEach((o) => read.add(`order ${o.id}`));
    else readAllOrders();
  } else if (family === 'wide-column') {
    if (question === 'history') anas.forEach((o) => read.add(`order ${o.id}`));
    else readAllOrders();
  } else if (question === 'page') {
    read.add('order 1001');
    orders[0].items.forEach((i) => read.add(`product ${i.productId}`));
  } else if (question === 'history') {
    read.add('customer 1');
    anas.forEach((o) => read.add(`order ${o.id}`));
  } else if (question === 'totals') {
    readAllOrders();
    products.forEach((p) => read.add(`product ${p.id}`));
  } else {
    read.add('customer 1');
    anas.forEach((o) => read.add(`order ${o.id}`));
    anasProducts.forEach((id) => read.add(`product ${id}`));
    similarBuyers.forEach((id) => read.add(`customer ${id}`));
    orders.filter((o) => similarBuyers.has(o.customerId)).forEach((o) => read.add(`order ${o.id}`));
    alsoBought.forEach((id) => read.add(`product ${id}`));
  }

  const units = products.map((p) => {
    const sold = orders.flatMap((o) => o.items).filter((i) => i.productId === p.id);
    return `${p.name} ${sold.reduce((sum, i) => sum + i.qty, 0)}`;
  });
  const answers = {
    page: orders[0].items.map((i) => `${i.qty} × ${productOf(i.productId).name}`).join(', ') + `, total $${orderTotal(orders[0])}`,
    history: anas.map((o) => o.id).sort((a, b) => b - a).join(', '),
    totals: units.join(', '),
    similar: alsoBought.map((id) => productOf(id).name).join(', '),
  };
  return { answer: answers[question], read: [...read], count: read.size, ...FAMILY_NOTES[family][question] };
}

/* fit: how well the shape suits the question. scale: records read if there were a million orders. */
const FAMILY_NOTES = {
  relational: {
    page: { fit: 'good', scale: 'Still about 5', who: 'The database', note: 'It joins the order, its lines, and the product names in one query.' },
    history: { fit: 'good', scale: 'Only Ana’s orders', who: 'The database', note: 'An index on the customer column takes it straight to her rows.' },
    totals: { fit: 'okay', scale: 'Every order line', who: 'The database', note: 'One short query does it, but it has to read every line. For huge tables a column store is quicker.' },
    similar: { fit: 'okay', scale: 'Only related rows', who: 'The database', note: 'It works, with several joins stacked on top of each other. Each extra step makes the query longer.' },
  },
  'key-value': {
    page: { fit: 'good', scale: 'Still 1', who: 'The database', note: 'You know the key, so this is as fast as it gets.' },
    history: { fit: 'poor', scale: 'All 1,000,000', who: 'Your code', note: 'There is no key for “Ana’s orders”, so your code opens everything. In practice you would keep a second list per customer yourself.' },
    totals: { fit: 'poor', scale: 'All 1,000,000', who: 'Your code', note: 'Your code has to fetch every value and do the adding up.' },
    similar: { fit: 'poor', scale: 'All 1,000,000', who: 'Your code', note: 'Nothing links one order to another. Your code would have to work it all out.' },
  },
  document: {
    page: { fit: 'good', scale: 'Still 1', who: 'The database', note: 'The items are nested inside the order, so one read is enough.' },
    history: { fit: 'good', scale: 'Only Ana’s orders', who: 'The database', note: 'An index on the nested customer ID finds her documents.' },
    totals: { fit: 'okay', scale: 'All 1,000,000', who: 'The database', note: 'A pipeline can unpack and group the items, but it reads every order.' },
    similar: { fit: 'okay', scale: 'Only related orders', who: 'Both', note: 'It takes several lookups in a row: her products, then other buyers, then their orders.' },
  },
  'wide-column': {
    page: { fit: 'poor', scale: 'All 1,000,000', who: 'The database', note: 'This table is split by customer, and the question doesn’t say which customer. You would need a second table, split by order number.' },
    history: { fit: 'good', scale: 'Only Ana’s orders', who: 'The database', note: 'This is the question the table was designed for: open one drawer and read in date order.' },
    totals: { fit: 'poor', scale: 'All 1,000,000', who: 'Both', note: 'Every drawer on every machine has to be opened.' },
    similar: { fit: 'poor', scale: 'All 1,000,000', who: 'Your code', note: 'The table knows which orders a customer has, but not which customers share a product.' },
  },
  graph: {
    page: { fit: 'good', scale: 'Still about 3', who: 'The database', note: 'Start at the order and follow its two CONTAINS arrows.' },
    history: { fit: 'good', scale: 'Only Ana’s orders', who: 'The database', note: 'Start at Ana and follow her PLACED arrows.' },
    totals: { fit: 'poor', scale: 'Everything', who: 'The database', note: 'There is no starting point to walk from, so it visits the whole graph.' },
    similar: { fit: 'good', scale: 'Only what is connected', who: 'The database', note: 'It walks from Ana to her products, to other buyers, to what they bought. Unconnected data is never touched.' },
  },
};

/* ---------- Lesson 3: one big table against separate tables ---------- */

export const OLD_EMAIL = 'ana@old.test';
export const NEW_EMAIL = 'ana@new.test';

export function createDesign(kind) {
  const flat = kind === 'flat';
  const lines = [
    { order: 1001, customer: 'Ana', email: OLD_EMAIL, product: 'Lamp', qty: 1 },
    { order: 1001, customer: 'Ana', email: OLD_EMAIL, product: 'Mug', qty: 2 },
    { order: 1002, customer: 'Ben', email: 'ben@shop.test', product: 'Desk', qty: 1 },
    { order: 1003, customer: 'Ana', email: OLD_EMAIL, product: 'Mug', qty: 1 },
  ];
  const customers = [
    { id: 1, name: 'Ana', email: OLD_EMAIL },
    { id: 2, name: 'Ben', email: 'ben@shop.test' },
  ];
  const orders = [
    { id: 1001, customer_id: 1 },
    { id: 1002, customer_id: 2 },
    { id: 1003, customer_id: 1 },
  ];
  return {
    kind,
    lines,
    customers,
    orders,
    /** The big-table version repeats a real bug: it only updates the newest order. */
    changeEmail() {
      if (flat) lines.filter((l) => l.order === 1003).forEach((l) => { l.email = NEW_EMAIL; });
      else customers[0].email = NEW_EMAIL;
    },
    cancelBensOrder() {
      if (flat) lines.splice(0, lines.length, ...lines.filter((l) => l.order !== 1002));
      else orders.splice(0, orders.length, ...orders.filter((o) => o.id !== 1002));
    },
    addChloe() {
      if (flat) return false; // every row needs an order, and she has none
      if (!customers.some((c) => c.name === 'Chloe')) customers.push({ id: 3, name: 'Chloe', email: 'chloe@shop.test' });
      return true;
    },
    emailsOf(name) {
      const rows = flat ? lines.filter((l) => l.customer === name) : customers.filter((c) => c.name === name);
      return [...new Set(rows.map((r) => r.email))];
    },
  };
}

/* ---------- Lesson 4: a query built from switches ---------- */

export function buildQuery({ join = 'inner', lisbon = false, group = false, sort = false } = {}) {
  const left = join === 'left';
  let rows = STORE.customers.flatMap((c) => {
    const own = STORE.orders.filter((o) => o.customerId === c.id);
    if (!own.length) return left ? [{ name: c.name, city: c.city, order: null, total: null }] : [];
    return own.map((o) => ({ name: c.name, city: c.city, order: o.id, total: orderTotal(o) }));
  });
  if (lisbon) rows = rows.filter((r) => r.city === 'Lisbon');
  if (group) {
    const piles = new Map();
    for (const row of rows) {
      const pile = piles.get(row.name) || { name: row.name, orders: 0, total: 0 };
      if (row.order !== null) pile.orders += 1;
      pile.total += row.total ?? 0;
      piles.set(row.name, pile);
    }
    rows = [...piles.values()];
  }
  if (sort) rows = [...rows].sort((a, b) => (b.total ?? -1) - (a.total ?? -1));

  const sql = [
    group
      ? 'SELECT c.name, COUNT(o.id) AS orders, COALESCE(SUM(o.total), 0) AS total'
      : 'SELECT c.name, c.city, o.id AS "order", o.total',
    'FROM customers c',
    `${left ? 'LEFT JOIN' : 'JOIN'} orders o ON o.customer_id = c.id`,
    lisbon && "WHERE c.city = 'Lisbon'",
    group && 'GROUP BY c.id, c.name',
    sort && `ORDER BY total DESC${left && !group ? ' NULLS LAST' : ''}`,
  ].filter(Boolean).join('\n') + ';';

  const stages = left
    ? [
        lisbon && "{ $match: { city: 'Lisbon' } }",
        "{ $lookup: { from: 'orders', localField: '_id', foreignField: 'customer.id', as: 'orders' } }",
        group
          ? "{ $project: { name: 1, orders: { $size: '$orders' }, total: { $sum: '$orders.total' } } }"
          : "{ $unwind: { path: '$orders', preserveNullAndEmptyArrays: true } }",
        sort && `{ $sort: { ${group ? 'total' : "'orders.total'"}: -1 } }`,
      ]
    : [
        lisbon && "{ $match: { 'customer.city': 'Lisbon' } }",
        group && "{ $group: { _id: '$customer.name', orders: { $sum: 1 }, total: { $sum: '$total' } } }",
        sort && '{ $sort: { total: -1 } }',
      ];
  const steps = stages.filter(Boolean);
  const mongo = `db.${left ? 'customers' : 'orders'}.aggregate([${steps.length ? `\n  ${steps.join(',\n  ')}\n` : ''}]);`;
  return { columns: group ? ['name', 'orders', 'total'] : ['name', 'city', 'order', 'total'], rows, sql, mongo };
}

/* ---------- Lesson 5: pages and the cache ---------- */

export const PAGE_COLUMNS = ['order', 'customer', 'status', 'total', 'date', 'address', 'city', 'courier'];
const ROW_PAGES = 48;
const PAGES_PER_COLUMN = ROW_PAGES / PAGE_COLUMNS.length;

const rangeOf = (from, count) => Array.from({ length: count }, (_, i) => from + i);
const columnPages = (name) => rangeOf(PAGE_COLUMNS.indexOf(name) * PAGES_PER_COLUMN, PAGES_PER_COLUMN);

/** Which of the 48 pages a question needs in each layout. */
export function pagesNeeded(layout, question) {
  if (layout === 'row') {
    if (question === 'one') return [21];
    if (question === 'add') return [ROW_PAGES - 1];
    return rangeOf(0, ROW_PAGES);
  }
  if (question === 'one') return PAGE_COLUMNS.map((name) => columnPages(name)[2]);
  if (question === 'add') return PAGE_COLUMNS.map((name) => columnPages(name).at(-1));
  return columnPages(question === 'average' ? 'total' : 'status');
}

/** A cache that drops whatever has gone unused for longest. */
export class PageCache {
  #pages = new Map();

  constructor(size) {
    this.size = size;
  }

  fetch(id) {
    const hit = this.#pages.delete(id);
    this.#pages.set(id, true);
    if (this.#pages.size > this.size) this.#pages.delete(this.#pages.keys().next().value);
    return hit;
  }

  clear() {
    this.#pages.clear();
  }

  run(layout, question) {
    const pages = pagesNeeded(layout, question).map((page) => ({ page, hit: this.fetch(`${layout}:${page}`) }));
    const hits = pages.filter((p) => p.hit).length;
    return { pages, hits, reads: pages.length - hits };
  }
}

/* ---------- Lesson 6: a B+ tree ---------- */

export class BPlusTree {
  #nextId = 1;

  constructor(maxKeys = 4) {
    this.maxKeys = maxKeys;
    this.root = this.#node(true);
    this.size = 0;
  }

  #node(leaf) {
    const node = { id: this.#nextId, leaf, keys: [], next: null, children: leaf ? null : [] };
    this.#nextId += 1;
    return node;
  }

  #childIndex(node, key) {
    let i = 0;
    while (i < node.keys.length && key >= node.keys[i]) i += 1;
    return i;
  }

  /** The pages visited from the root to the leaf that would hold this key. */
  find(key) {
    const path = [];
    let node = this.root;
    while (!node.leaf) {
      path.push(node.id);
      node = node.children[this.#childIndex(node, key)];
    }
    path.push(node.id);
    return { path, found: node.keys.includes(key), leaf: node };
  }

  /** Walk down once, then follow the links between leaves. */
  range(from, count) {
    const { path, leaf } = this.find(from);
    const keys = [];
    const pages = [...path];
    for (let node = leaf; node && keys.length < count; node = node.next) {
      if (node !== leaf) pages.push(node.id);
      keys.push(...node.keys.filter((k) => k >= from).slice(0, count - keys.length));
    }
    return { keys, pages };
  }

  insert(key) {
    if (this.find(key).found) return { added: false, splits: [] };
    const splits = [];
    const promoted = this.#insertInto(this.root, key, splits);
    if (promoted) {
      const root = this.#node(false);
      root.keys = [promoted.key];
      root.children = [this.root, promoted.node];
      this.root = root;
      splits.push(root.id);
    }
    this.size += 1;
    return { added: true, splits };
  }

  #insertInto(node, key, splits) {
    if (node.leaf) {
      node.keys.push(key);
      node.keys.sort((a, b) => a - b);
    } else {
      const i = this.#childIndex(node, key);
      const promoted = this.#insertInto(node.children[i], key, splits);
      if (!promoted) return null;
      node.keys.splice(i, 0, promoted.key);
      node.children.splice(i + 1, 0, promoted.node);
    }
    return node.keys.length > this.maxKeys ? this.#split(node, splits) : null;
  }

  #split(node, splits) {
    const right = this.#node(node.leaf);
    const middle = Math.floor(node.keys.length / 2);
    let key;
    if (node.leaf) {
      right.keys = node.keys.splice(middle);
      right.next = node.next;
      node.next = right;
      [key] = right.keys;
    } else {
      right.keys = node.keys.splice(middle);
      key = right.keys.shift();
      right.children = node.children.splice(middle + 1);
    }
    splits.push(node.id, right.id);
    return { key, node: right };
  }

  /** Nodes grouped by level, root first, for drawing. */
  levels() {
    const levels = [];
    for (let row = [this.root]; row.length; row = row.flatMap((n) => n.children || [])) levels.push(row);
    return levels;
  }
}

/* ---------- Lesson 7: an LSM tree ---------- */

export const TOMBSTONE = Symbol('deleted');

export class LsmStore {
  constructor(limit = 3) {
    this.limit = limit;
    this.memtable = new Map();
    this.files = []; // newest first
    this.fileCount = 0;
  }

  set(key, value) {
    this.memtable.set(key, value);
    if (this.memtable.size < this.limit) return false;
    this.fileCount += 1;
    this.files.unshift({ name: `File ${this.fileCount}`, entries: this.#sorted(this.memtable) });
    this.memtable = new Map();
    return true;
  }

  delete(key) {
    return this.set(key, TOMBSTONE);
  }

  /** Look from newest to oldest and report every place checked. */
  get(key) {
    const checked = ['Memtable'];
    if (this.memtable.has(key)) return this.#result(this.memtable.get(key), checked);
    for (const file of this.files) {
      checked.push(file.name);
      const entry = file.entries.find(([k]) => k === key);
      if (entry) return this.#result(entry[1], checked);
    }
    return { found: false, deleted: false, checked };
  }

  compact() {
    const merged = new Map();
    for (const file of [...this.files].reverse()) for (const [key, value] of file.entries) merged.set(key, value);
    const before = this.files.reduce((sum, file) => sum + file.entries.length, 0);
    const live = new Map([...merged].filter(([, value]) => value !== TOMBSTONE));
    this.fileCount += 1;
    this.files = live.size ? [{ name: `File ${this.fileCount}`, entries: this.#sorted(live) }] : [];
    return { before, after: live.size };
  }

  #sorted(map) {
    return [...map].sort(([a], [b]) => a - b);
  }

  #result(value, checked) {
    const deleted = value === TOMBSTONE;
    return { found: !deleted, deleted, value: deleted ? undefined : value, checked };
  }
}

/* ---------- Lesson 8: a query planner ---------- */

const ROWS_PER_PAGE = 120;

/** Cost of reading the whole table, in PostgreSQL's units: 1 per page plus a little per row. */
export function scanCost(rows) {
  return Math.ceil(rows / ROWS_PER_PAGE) + rows * 0.0125;
}

/** Cost of using the index: jumping to a page costs 4 times more than reading the next one. */
export function indexCost(rows, matching) {
  const pages = Math.ceil(rows / ROWS_PER_PAGE);
  const pagesVisited = pages * (1 - (1 - 1 / pages) ** matching);
  return (Math.min(3, pages) + pagesVisited) * 4 + matching * 0.0075;
}

export function planQuery({ rows, actualPct, statsPct, hasIndex }) {
  const expected = Math.max(1, Math.round((rows * statsPct) / 100));
  const actual = Math.max(1, Math.round((rows * actualPct) / 100));
  const scan = scanCost(rows);
  const useIndex = hasIndex && indexCost(rows, expected) < scan;
  const realIndex = hasIndex ? indexCost(rows, actual) : Infinity;
  return {
    expected,
    actual,
    useIndex,
    scanCost: scan,
    indexGuess: indexCost(rows, expected),
    indexReal: indexCost(rows, actual),
    realCost: useIndex ? realIndex : scan,
    bestCost: Math.min(scan, realIndex),
    rightChoice: useIndex === realIndex < scan,
  };
}

/* ---------- Lesson 9: a crash halfway through a checkout ---------- */

export class CheckoutMachine {
  constructor({ log }) {
    this.log = log;
    this.position = 0;
    this.power = true;
    this.confirmed = false;
    this.memory = { stock: 1, order: false };
    this.disk = { stock: 1, order: false };
    this.logInMemory = [];
    this.logOnDisk = [];
    this.steps = [
      ['Take one lamp out of stock, in memory', () => {
        this.memory.stock = 0;
        this.#note('stock: 1 → 0');
      }],
      ['Add Ana’s order, in memory', () => {
        this.memory.order = true;
        this.#note('new order for Ana');
      }],
      [log ? 'COMMIT: save the log to disk, then tell Ana “confirmed”' : 'Tell Ana “confirmed”', () => {
        this.#note('COMMIT');
        this.logOnDisk = [...this.logInMemory];
        this.confirmed = true;
      }],
      ['Later: write the stock page to disk', () => { this.disk.stock = this.memory.stock; }],
      ['Later: write the orders page to disk', () => { this.disk.order = this.memory.order; }],
    ];
  }

  #note(entry) {
    if (this.log) this.logInMemory.push(entry);
  }

  step() {
    if (!this.power || this.position >= this.steps.length) return false;
    this.steps[this.position][1]();
    this.position += 1;
    return true;
  }

  cutPower() {
    this.power = false;
    this.memory = null;
    this.logInMemory = [];
  }

  restart() {
    const replayed = this.logOnDisk.includes('COMMIT') && !(this.disk.stock === 0 && this.disk.order);
    if (this.logOnDisk.includes('COMMIT')) this.disk = { stock: 0, order: true };
    this.memory = { ...this.disk };
    this.logInMemory = [...this.logOnDisk];
    this.power = true;
    const { stock, order } = this.disk;
    return {
      replayed,
      makesSense: (stock === 1 && !order) || (stock === 0 && order),
      promiseKept: !this.confirmed || order,
    };
  }
}

/* ---------- Lesson 10: two shoppers at once ---------- */

export const RACE_STEPS = {
  'read-write': {
    ana: ['read', 'write', 'order'],
    ben: ['read', 'write', 'order'],
  },
  lock: {
    ana: ['lock-read', 'write', 'order', 'commit'],
    ben: ['lock-read', 'write', 'order', 'commit'],
  },
  atomic: { ana: ['take', 'order'], ben: ['take', 'order'] },
  deadlock: {
    ana: ['lock-lamp', 'lock-mug', 'commit'],
    ben: ['lock-mug', 'lock-lamp', 'commit'],
  },
};

export class StoreRace {
  constructor(strategy) {
    this.strategy = strategy;
    this.stock = 1;
    this.orders = [];
    this.locks = {}; // row -> who holds it
    this.deadlocked = false;
    const shopper = (name, steps) => ({ name, steps, at: 0, seen: null, waitingFor: null, state: 'ready' });
    this.shoppers = {
      ana: shopper('Ana', RACE_STEPS[strategy].ana),
      ben: shopper('Ben', RACE_STEPS[strategy].ben),
    };
  }

  get finished() {
    return Object.values(this.shoppers).every((s) => s.state === 'done' || s.state === 'cancelled');
  }

  get oversold() {
    return this.strategy !== 'deadlock' && this.orders.length > 1;
  }

  /** Move one shopper forward by one step. Returns a sentence describing what happened. */
  step(who) {
    const me = this.shoppers[who];
    if (me.state === 'done' || me.state === 'cancelled') return null;
    const action = me.steps[me.at];
    const row = { 'lock-read': 'lamp', 'lock-lamp': 'lamp', 'lock-mug': 'mug' }[action];
    if (row) {
      const holder = this.locks[row];
      if (holder && holder !== who) return this.#wait(who, row);
      this.locks[row] = who;
      me.waitingFor = null;
      me.state = 'ready';
    }
    me.at += 1;
    return this.#act(who, me, action, row);
  }

  #act(who, me, action, row) {
    if (action === 'read' || action === 'lock-read') {
      me.seen = this.stock;
      const how = action === 'read' ? 'reads the stock' : 'locks the lamp row and reads the stock';
      if (me.seen > 0) return `${me.name} ${how}: ${me.seen} left.`;
      this.#release(who);
      me.state = 'done';
      return `${me.name} ${how}: 0 left. The page says “sold out”.`;
    }
    if (action === 'write') {
      this.stock = me.seen - 1;
      return `${me.name} saves the stock as ${me.seen} − 1 = ${this.stock}.`;
    }
    if (action === 'take') {
      if (this.stock > 0) {
        this.stock -= 1;
        return `${me.name} runs “take one if any are left”. 1 row changed, and the stock is now ${this.stock}.`;
      }
      me.state = 'done';
      return `${me.name} runs “take one if any are left”. 0 rows changed, so the page says “sold out”.`;
    }
    if (action === 'order') {
      this.orders.push(me.name);
      if (me.at >= me.steps.length) me.state = 'done';
      return `${me.name}’s order is saved.`;
    }
    if (row) return `${me.name} locks the ${row} row.`;
    this.#release(who);
    me.state = 'done';
    return `${me.name} commits and lets go of the locks.`;
  }

  #wait(who, row) {
    const me = this.shoppers[who];
    const other = who === 'ana' ? 'ben' : 'ana';
    const them = this.shoppers[other];
    if (them.waitingFor && this.locks[them.waitingFor] === who) {
      this.deadlocked = true;
      me.state = 'cancelled';
      me.waitingFor = null;
      this.#release(who);
      return `${me.name} needs the ${row} row, but ${them.name} has it and is waiting for ${me.name}. Deadlock! The database cancels ${me.name}, so ${them.name} can go on.`;
    }
    const again = me.state === 'waiting';
    me.waitingFor = row;
    me.state = 'waiting';
    return `${me.name} ${again ? 'is still waiting' : 'has to wait'} for the ${row} row, because ${them.name} has locked it.`;
  }

  #release(who) {
    for (const row of Object.keys(this.locks)) if (this.locks[row] === who) delete this.locks[row];
    for (const s of Object.values(this.shoppers)) {
      if (s.state === 'waiting' && !this.locks[s.waitingFor]) {
        s.state = 'ready';
        s.waitingFor = null;
      }
    }
  }
}

/* ---------- Lesson 11: isolation levels, following PostgreSQL's rules ---------- */

export const LEVELS = ['Read Committed', 'Repeatable Read', 'Serializable'];

class SerializationError extends Error {}

class VersionedRows {
  constructor(rows) {
    this.clock = 0;
    this.versions = Object.fromEntries(Object.entries(rows).map(([key, value]) => [key, [{ value, at: 0 }]]));
  }

  latest(key) {
    return this.versions[key].at(-1);
  }

  begin(level) {
    const snapshot = this.clock;
    const reads = new Set();
    const writes = new Map();
    const strict = level !== 'Read Committed';
    return {
      read: (key) => {
        reads.add(key);
        if (writes.has(key)) return writes.get(key);
        const seenUpTo = strict ? snapshot : this.clock;
        return this.versions[key].findLast((v) => v.at <= seenUpTo).value;
      },
      write: (key, value) => {
        if (strict && this.latest(key).at > snapshot) {
          throw new SerializationError('could not serialize access due to concurrent update');
        }
        writes.set(key, value);
      },
      commit: () => {
        const stale = [...reads].some((key) => this.latest(key).at > snapshot);
        if (level === 'Serializable' && writes.size && stale) {
          throw new SerializationError('could not serialize access due to read/write dependencies among transactions');
        }
        if (!writes.size) return;
        this.clock += 1;
        for (const [key, value] of writes) this.versions[key].push({ value, at: this.clock });
      },
    };
  }
}

/** Play one situation at one level. Returns the steps and whether the problem got through. */
export function playIsolation(situation, level) {
  const steps = [];
  const say = (who, text, kind = 'ok') => steps.push({ who, text, kind });

  if (situation === 'twice') {
    const db = new VersionedRows({ stock: 5 });
    const report = db.begin(level);
    const first = report.read('stock');
    say('Report', `Reads the mug stock: ${first}.`);
    const sale = db.begin('Read Committed');
    sale.write('stock', 3);
    sale.commit();
    say('Checkout', 'Sells 2 mugs and commits. The stock is now 3.');
    const second = report.read('stock');
    say('Report', `Reads the mug stock again: ${second}.`, first === second ? 'ok' : 'bad');
    const problem = first !== second;
    return {
      steps,
      problem,
      summary: problem
        ? 'One report, two different answers for the same row. Its totals won’t add up.'
        : 'Both reads agree. The report works from one snapshot, taken when it started.',
    };
  }

  if (situation === 'lost') {
    const db = new VersionedRows({ stock: 5 });
    const ana = db.begin(level);
    const ben = db.begin(level);
    const anaSaw = ana.read('stock');
    say('Ana', `Reads the mug stock: ${anaSaw}.`);
    const benSaw = ben.read('stock');
    say('Ben', `Reads the mug stock: ${benSaw}.`);
    ana.write('stock', anaSaw - 1);
    ana.commit();
    say('Ana', `Buys one: saves ${anaSaw - 1} and commits.`);
    try {
      ben.write('stock', benSaw - 1);
      ben.commit();
      say('Ben', `Buys one: saves ${benSaw - 1} and commits.`, 'bad');
    } catch (error) {
      if (!(error instanceof SerializationError)) throw error;
      say('Ben', `ERROR: ${error.message}`, 'stopped');
      const retry = db.begin(level);
      const now = retry.read('stock');
      retry.write('stock', now - 1);
      retry.commit();
      say('Ben', `His app runs the transaction again: reads ${now}, saves ${now - 1}.`);
    }
    const left = db.latest('stock').value;
    const problem = left !== 3;
    return {
      steps,
      problem,
      summary: problem
        ? `Two mugs were sold, but the stock only dropped from 5 to ${left}. Ana’s change was lost.`
        : `Two mugs were sold and the stock is ${left}. The second shopper was stopped and tried again.`,
    };
  }

  const db = new VersionedRows({ ana: true, ben: true });
  const onShift = (tx) => ['ana', 'ben'].filter((name) => tx.read(name)).length;
  const ana = db.begin(level);
  const ben = db.begin(level);
  say('Ana', `Counts the people on shift: ${onShift(ana)}. It looks safe to leave.`);
  say('Ben', `Counts the people on shift: ${onShift(ben)}. It looks safe to leave.`);
  ana.write('ana', false);
  ana.commit();
  say('Ana', 'Takes herself off shift and commits.');
  try {
    ben.write('ben', false);
    ben.commit();
    say('Ben', 'Takes himself off shift and commits.', 'bad');
  } catch (error) {
    if (!(error instanceof SerializationError)) throw error;
    say('Ben', `ERROR: ${error.message}`, 'stopped');
    say('Ben', `His app runs the transaction again: ${onShift(db.begin(level))} person on shift, so he has to stay.`);
  }
  const left = ['ana', 'ben'].filter((name) => db.latest(name).value).length;
  const problem = left === 0;
  return {
    steps,
    problem,
    summary: problem
      ? 'Nobody is on shift. Each check was true when it ran, and the rule is broken anyway.'
      : 'One person is still on shift. The database noticed that the two decisions depended on each other.',
  };
}

/* ---------- Lesson 12: copies and splits ---------- */

export class ReplicaPair {
  constructor() {
    this.leader = [1001, 1003];
    this.follower = [1001, 1003];
    this.connected = true;
  }

  place() {
    const id = Math.max(1005, ...this.leader) + 1;
    this.leader.push(id);
    return id;
  }

  /** Send everything the follower is missing. */
  catchUp() {
    if (!this.connected) return null;
    const missing = this.leader.filter((id) => !this.follower.includes(id));
    this.follower.push(...missing);
    return missing;
  }

  get lag() {
    return this.leader.length - this.follower.length;
  }

  /** policy only matters while the network is cut: "refuse" or "answer". */
  readFollower(policy) {
    if (!this.connected && policy === 'refuse') return { refused: true, stale: false, orders: null };
    return { refused: false, stale: this.lag > 0, orders: [...this.follower] };
  }
}

export const SHARDS = 4;
const COUNTRIES = ['United States', 'United Kingdom', 'Portugal', 'Japan'];
const TODAY = 30;

function hash(value) {
  let h = 2166136261;
  for (const char of String(value)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** A month of made-up orders, the same every time. Most customers live in one country. */
export const MONTH_OF_ORDERS = Array.from({ length: 2400 }, (_, i) => {
  const customer = 1 + (hash(`customer-${i}`) % 800);
  const where = hash(`home-${customer}`) % 100;
  return {
    id: 5000 + i,
    customer,
    country: COUNTRIES[where < 60 ? 0 : where < 80 ? 1 : where < 92 ? 2 : 3],
    day: 1 + Math.floor((i / 2400) * TODAY),
  };
});

const SHARD_RULES = {
  date: (order) => Math.floor(((order.day - 1) / TODAY) * SHARDS),
  country: (order) => COUNTRIES.indexOf(order.country),
  order: (order) => hash(order.id) % SHARDS,
  customer: (order) => hash(order.customer) % SHARDS,
};

export function splitOrders(key) {
  const rule = SHARD_RULES[key];
  const today = Array(SHARDS).fill(0);
  for (const order of MONTH_OF_ORDERS) if (order.day === TODAY) today[rule(order)] += 1;
  const placed = today.reduce((sum, n) => sum + n, 0);
  // The most machines any one customer's order history is spread over.
  const homes = new Map();
  for (const order of MONTH_OF_ORDERS) {
    if (!homes.has(order.customer)) homes.set(order.customer, new Set());
    homes.get(order.customer).add(rule(order));
  }
  const historyShards = Math.max(...[...homes.values()].map((set) => set.size));
  const busiestPct = Math.round((Math.max(...today) / placed) * 100);
  return { today, placed, busiestPct, historyShards, even: busiestPct <= 35 };
}

/* ---------- Lesson 13: growing the store ---------- */

export const GROWTH_ROUNDS = [
  {
    title: 'Opening day',
    problem: 'You expect about 50 orders a day. You are the only developer, and you aren’t sure yet what reports you will need.',
    options: [
      { text: 'A graph database, so customers and products are connected from the start', reply: 'Your orders are simple linked records. You would give up easy totals and familiar tools for walks you don’t need yet.' },
      { text: 'One relational database', best: true, reply: 'It protects your data with rules and transactions, and it can answer questions you haven’t thought of yet.' },
      { text: 'Four databases, one for each kind of data', reply: 'That is four things to run and back up, and no transaction can cover all of them. Nothing here needs it.' },
      { text: 'Split the data over eight machines so you never have to do it later', reply: 'One machine can handle 50 orders a day without noticing. Sharding would make every query harder for no gain.' },
    ],
  },
  {
    title: 'The order history page is slow',
    problem: 'There are now 2 million orders. The query plan says “Seq Scan”: it reads all 2 million rows to show one customer’s 12 orders.',
    options: [
      { text: 'Move orders to a key-value database', reply: 'It would still need a way to find one customer’s orders. You would be building your own index by hand.' },
      { text: 'Buy a server with twice the power', reply: 'It would read 2 million rows a little faster, and the page would be slow again next year.' },
      { text: 'Add a follower and send this page there', reply: 'The follower would run the same slow scan. You would have moved the problem to a second machine.' },
      { text: 'Add an index on customer and date', best: true, reply: 'The database can jump straight to those 12 rows, already in date order. It takes one line to add.' },
    ],
  },
  {
    title: 'The home page is melting the database',
    problem: 'A video went viral. The same 50 popular products are loaded 5,000 times a second. The query is already fast, there are just too many of them.',
    options: [
      { text: 'Keep those answers in a cache for a minute', best: true, reply: 'The database is asked once a minute instead of 5,000 times a second. A price that is a minute old on the home page does no harm, as long as the checkout reads the real one.' },
      { text: 'Add more indexes to the products table', reply: 'The query already uses an index. Indexes make one query cheaper, and they can’t make 5,000 a second go away.' },
      { text: 'Use the Serializable isolation level', reply: 'That protects changes that overlap. Here nobody is changing anything. It would only add work.' },
      { text: 'Rewrite the store on a document database', reply: 'Months of work, and it would still be asked the same question 5,000 times a second.' },
    ],
  },
  {
    title: 'Reports slow down the checkout',
    problem: 'Each morning the finance team runs a report that reads two years of orders. For ten minutes the checkout crawls.',
    options: [
      { text: 'Tell finance to stop running reports', reply: 'It fixes the checkout, but the business needs those numbers.' },
      { text: 'Put an index on every column', reply: 'The report reads nearly every row, so indexes won’t help it, and every new order would get slower.' },
      { text: 'Run the reports on a follower or a column store', best: true, reply: 'The heavy reading happens on another machine. A report that is a few seconds behind is fine.' },
      { text: 'Shard the orders by date', reply: 'All of today’s orders would land on one machine. You would have a new problem and still have the old one.' },
    ],
  },
  {
    title: 'Record every click',
    problem: 'Marketing wants to store every click: 50,000 writes a second. They only ever ask “what did this visitor do, in order?”',
    options: [
      { text: 'Add the clicks to the orders table', reply: 'The flood of clicks would compete with your checkouts for the same disk and memory.' },
      { text: 'Use a wide-column database for the clicks only, split by visitor', best: true, reply: 'It is built for a flood of writes, and the one question it must answer is one drawer in time order. Orders stay where they are.' },
      { text: 'Keep the clicks in a cache', reply: 'A cache is allowed to forget. The clicks would vanish when it fills up or restarts.' },
      { text: 'Move everything, orders too, to a wide-column database', reply: 'Orders need joins, rules, and transactions. One new need isn’t a reason to give those up everywhere.' },
    ],
  },
  {
    title: 'Loyalty points',
    problem: 'Every order should add points. If an order is saved, the points must be there too. If the order fails, there must be no points.',
    options: [
      { text: 'A separate points database, updated right after each order', reply: 'If the program crashes between the two saves, the order exists and the points don’t. That is the dual-write problem.' },
      { text: 'Add up the points once a night', reply: 'Customers would see the wrong balance all day, and the rule says order and points belong together.' },
      { text: 'Keep the points in the cache, because it is fast', reply: 'Points are worth money. They can’t live somewhere that is allowed to lose them.' },
      { text: 'A points table in the same database, saved in the same transaction', best: true, reply: 'Both changes happen or neither does. Things that must change together belong in one database.' },
    ],
  },
];
