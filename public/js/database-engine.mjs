/**
 * Small working models behind the labs of the Databases course.
 * No page code here, so the tests can check every lab against what the lessons teach.
 */

/* The tables used throughout the course. */
export const CUSTOMERS = [
  { id: 1, name: 'Ana', city: 'Lisbon' },
  { id: 2, name: 'Ben', city: 'Austin' },
  { id: 3, name: 'Chloe', city: 'Lisbon' },
  { id: 4, name: 'Dev', city: 'Lisbon' },
];
export const ORDERS = [
  { id: 1001, customer: 1, total: 64 },
  { id: 1002, customer: 2, total: 180 },
  { id: 1003, customer: 1, total: 12 },
  { id: 1004, customer: 2, total: 24 },
  { id: 1005, customer: 4, total: 40 },
];

/* ---------- Lesson 3: one big table, or one for each thing ---------- */

/** Each column of the big table, and the table whose rows it describes. */
export const FACTS = {
  name: { text: 'customer name', home: 'customers', why: 'A name describes a customer.' },
  qty: { text: 'quantity', home: 'order_items', why: 'A quantity describes one product in one order.' },
  email: { text: 'email', home: 'customers', why: 'An email describes a customer.' },
  product: { text: 'product name', home: 'products', why: 'A product’s name describes the product, whoever orders it.' },
  date: { text: 'order date', home: 'orders', why: 'A date describes the whole order, not one line of it.' },
  paid: { text: 'price paid', home: 'order_items', why: 'The price paid belongs to this product in this order. Tomorrow’s price may differ.' },
  price: { text: 'price today', home: 'products', why: 'Today’s price describes the product.' },
};

/* ---------- Lesson 4: a query, part by part ---------- */

/** The rows a query returns. Each one lists the pairs of customer and order that it was made from. */
export function runQuery({ left = false, where = false, group = false, sort = false } = {}) {
  let rows = CUSTOMERS.flatMap(({ id, name, city }) => {
    const own = ORDERS.filter((order) => order.customer === id);
    if (!own.length) return left ? [{ from: [`${id}-`], name, city, order: null, total: null }] : [];
    return own.map((order) => ({ from: [`${id}-${order.id}`], name, city, order: order.id, total: order.total }));
  });
  if (where) rows = rows.filter((row) => row.city === 'Lisbon');
  if (group) {
    const groups = new Map();
    for (const row of rows) {
      const sum = groups.get(row.name) || { from: [], name: row.name, orders: 0, total: 0 };
      sum.from.push(...row.from);
      sum.orders += row.order === null ? 0 : 1;
      sum.total += row.total ?? 0; // COALESCE
      groups.set(row.name, sum);
    }
    rows = [...groups.values()];
  }
  return sort ? rows.toSorted((a, b) => (b.total ?? -1) - (a.total ?? -1)) : rows;
}

export function writeQuery({ left = false, where = false, group = false, sort = false } = {}) {
  return [
    group ? 'SELECT c.name, COUNT(o.id), COALESCE(SUM(o.total), 0) AS spent' : 'SELECT c.name, c.city, o.id, o.total',
    `FROM customers c ${left ? 'LEFT JOIN' : 'JOIN'} orders o ON o.customer_id = c.id`,
    where && "WHERE c.city = 'Lisbon'",
    group && 'GROUP BY c.id, c.name',
    sort && `ORDER BY ${group ? 'spent' : 'o.total'} DESC`,
  ].filter(Boolean);
}

/* ---------- Lesson 5: pages, layouts, and the cache ---------- */

export const PAGES = 8;
export const VALUES_PER_PAGE = 8;
export const COLUMNS = ['id', 'name', 'status', 'total'];
const NAMES = ['Ana', 'Ben', 'Dev', 'Chloe'];
export const PAGE_ROWS = Array.from({ length: (PAGES * VALUES_PER_PAGE) / COLUMNS.length }, (_, i) => ({
  id: 1001 + i,
  name: NAMES[(i * 3 + (i >> 2)) % NAMES.length],
  status: i % 5 === 4 ? 'new' : 'sent',
  total: `$${12 + ((i * 37) % 88)}`,
}));

/** Where a value is: the page, and its place on that page. */
export function placeOf(layout, row, column) {
  const at = layout === 'rows' ? row * COLUMNS.length + column : column * PAGE_ROWS.length + row;
  return { page: Math.floor(at / VALUES_PER_PAGE), slot: at % VALUES_PER_PAGE };
}

/** The values a question needs, as [row, column]: everything about one order, or one column of every order. */
export const valuesFor = (question) =>
  question === 'one' ? COLUMNS.map((_, column) => [5, column]) : PAGE_ROWS.map((_, row) => [row, COLUMNS.indexOf('total')]);

export const pagesFor = (layout, question) => [...new Set(valuesFor(question).map(([row, column]) => placeOf(layout, row, column).page))];

/** A cache that drops whatever has gone unused for longest. */
export class PageCache {
  pages = [];

  constructor(size) {
    this.size = size;
  }

  /** Returns whether the page was in memory, and which page had to go. */
  fetch(page) {
    const isHit = this.pages.includes(page);
    this.pages = [...this.pages.filter((item) => item !== page), page];
    const dropped = this.pages.length > this.size ? this.pages.shift() : null;
    return { isHit, dropped };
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

/* ---------- Lesson 8: the planner ---------- */

export const TABLE = { rows: 1_000_000, pages: 8334, indexPages: 975 };

/** Reading the whole table, in PostgreSQL's units: 1 for each page, and a little for each row. */
export const SCAN_COST = TABLE.pages + TABLE.rows * 0.0125;

/** How many pages hold at least one of the matching rows, when those are scattered over the table. */
export const pagesTouched = (matching) => Math.round(Math.min(TABLE.pages, (2 * TABLE.pages * matching) / (2 * TABLE.pages + matching)));

/** A bitmap scan. The more pages it needs, the closer together they are, and the less each one costs. */
export function indexCost(matching) {
  const pages = pagesTouched(matching);
  const perPage = 4 - 3 * Math.sqrt(pages / TABLE.pages);
  const inIndex = Math.ceil((TABLE.indexPages * matching) / TABLE.rows) * 4;
  return pages * perPage + inIndex + matching * 0.02;
}

/** The planner goes by what the statistics say, whatever the data really looks like. */
export function planQuery({ actual, expected = actual }) {
  const usesIndex = indexCost(expected) < SCAN_COST;
  const realCost = usesIndex ? indexCost(actual) : SCAN_COST;
  return { usesIndex, realCost, isBest: realCost <= Math.min(SCAN_COST, indexCost(actual)) };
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
  ordered: {
    ana: ['lock-lamp', 'lock-mug', 'commit'],
    ben: ['lock-lamp', 'lock-mug', 'commit'],
  },
};

export class StoreRace {
  constructor(strategy) {
    this.strategy = strategy;
    this.stock = 1;
    this.orders = [];
    this.locks = {}; // row -> who holds it
    this.deadlocked = false;
    this.moves = 0;
    this.hasTwoRows = strategy === 'deadlock' || strategy === 'ordered';
    // `notes` says what came out of each step.
    const shopper = (name, steps) => ({ name, steps, at: 0, seen: null, waitingFor: null, state: 'ready', notes: [] });
    this.shoppers = {
      ana: shopper('Ana', RACE_STEPS[strategy].ana),
      ben: shopper('Ben', RACE_STEPS[strategy].ben),
    };
  }

  get finished() {
    return Object.values(this.shoppers).every((s) => s.state === 'done' || s.state === 'cancelled');
  }

  get oversold() {
    return this.orders.length > 1;
  }

  /** Move one shopper forward by one step. Returns a sentence describing what happened. */
  step(who) {
    const me = this.shoppers[who];
    if (me.state === 'done' || me.state === 'cancelled') return null;
    this.moves += 1;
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
      me.notes[me.at - 1] = `read: ${me.seen}`;
      const how = action === 'read' ? 'reads the stock' : 'locks the lamp row and reads the stock';
      if (me.seen > 0) return `${me.name} ${how}: ${me.seen} left.`;
      this.#release(who);
      me.state = 'done';
      return `${me.name} ${how}: 0 left. The lamp is sold out.`;
    }
    if (action === 'write') {
      this.stock = me.seen - 1;
      me.notes[me.at - 1] = `wrote: ${this.stock}`;
      return `${me.name} writes ${me.seen} − 1 = ${this.stock}.`;
    }
    if (action === 'take') {
      if (this.stock > 0) {
        this.stock -= 1;
        me.notes[me.at - 1] = '1 row changed';
        return `${me.name}’s statement changed 1 row, and the stock is ${this.stock} now.`;
      }
      me.state = 'done';
      me.notes[me.at - 1] = '0 rows changed';
      return `${me.name}’s statement changed 0 rows, so the lamp is sold out.`;
    }
    if (action === 'order') {
      this.orders.push(me.name);
      if (me.at >= me.steps.length) me.state = 'done';
      return `${me.name}’s order is saved.`;
    }
    if (row) return `${me.name} locks the ${row} row.`;
    this.#release(who);
    me.state = 'done';
    return `${me.name} commits, and the locks are released.`;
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
      return `${me.name} needs the ${row} row, but ${them.name} has it and is waiting for ${me.name}. That’s a deadlock. The database cancels ${me.name}, so ${them.name} can go on.`;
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

/* ---------- Lesson 11: what each level sees ---------- */

export const LEVELS = ['Read Committed', 'Repeatable Read', 'Serializable'];
export const READS_AT = [30, 70];

/** The two answers of a transaction that reads a price twice, while another one changes it from 40 to 45 at `commitAt`. */
export function readTwice(level, commitAt) {
  return READS_AT.map((at) => {
    const snapshot = level === LEVELS[0] ? at : READS_AT[0];
    return { at, snapshot, price: snapshot >= commitAt ? 45 : 40 };
  });
}

export const ON_CALL = { count: 30, commit: 60 };

/** Ana and Ben each count who is on call and leave if there are two. Ben begins `later` than Ana, or earlier. */
export function leaveCall(level, later) {
  const plans = [
    { name: 'Ana', count: ON_CALL.count, commit: ON_CALL.commit },
    { name: 'Ben', count: ON_CALL.count + later, commit: ON_CALL.commit + later },
  ].sort((a, b) => a.commit - b.commit);
  const [first, second] = plans;
  // Whoever counts after the other's commit sees one person.
  const sawChange = second.count >= first.commit;
  const overlaps = !sawChange;
  const isStopped = overlaps && level === LEVELS[2];
  const outcomes = {
    [first.name]: { counted: 2, left: true },
    [second.name]: { counted: sawChange ? 1 : 2, left: overlaps && !isStopped, isStopped },
  };
  return { overlaps, outcomes, onCall: Object.values(outcomes).filter((outcome) => !outcome.left).length };
}

/* ---------- Lesson 12: copies and pieces ---------- */

export const COPIES = 3;

/** Whether a read that asks these copies meets the newest value, which these other copies have. */
export const meetsNewest = (written, asked) => asked.some((copy) => written.includes(copy));
export const alwaysMeets = (written, asked) => written + asked > COPIES;

/** Four machines, and a month of orders to divide between them. */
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

/** A customer with nine orders in that month. */
export const REGULAR = 704;
export const regularOrder = MONTH_OF_ORDERS.find((order) => order.customer === REGULAR && order.day > 20) || MONTH_OF_ORDERS.find((order) => order.customer === REGULAR);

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
  const history = Array(SHARDS).fill(0);
  for (const order of MONTH_OF_ORDERS) if (order.customer === REGULAR) history[rule(order)] += 1;
  return { today, placed, busiestPct, historyShards, history, isEven: busiestPct <= 35 };
}
