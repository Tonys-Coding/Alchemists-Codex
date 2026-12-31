/**
 * Small working models behind the labs of Shipping Code Safely.
 * There is no page code here, so the tests can compare every lab with what its lesson says.
 */

export const money = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Numbers that look random and are the same every time. */
export function dice(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/* ---------- Lesson 1: how far a change reaches ---------- */

export const SHIPPING = 700;
export const FREE_FROM = 5000;

/** What a customer pays. Free shipping can depend on the price before the discount or after it. */
export function checkoutTotal(cart, percentOff, { basis = 'after' } = {}) {
  const after = cart - Math.round((cart * percentOff) / 100);
  const shipping = (basis === 'after' ? after : cart) >= FREE_FROM ? 0 : SHIPPING;
  return { after, shipping, total: after + shipping };
}

/** The parts of a small shop, and which other parts each one gets its values from. */
export const PARTS = {
  prices: { text: 'price list', from: [] },
  search: { text: 'search', from: ['prices'] },
  cart: { text: 'cart total', from: ['prices'] },
  discount: { text: 'discount', from: ['cart'] },
  shipping: { text: 'shipping', from: ['discount'] },
  total: { text: 'total', from: ['discount', 'shipping'] },
  charge: { text: 'card charge', from: ['total'] },
  receipt: { text: 'receipt', from: ['total'] },
};

/** Every part that a change to `name` can affect, in the order the effect gets there. */
export function reachOf(name, parts = PARTS) {
  const waves = [];
  const seen = new Set([name]);
  for (let last = [name]; last.length;) {
    last = Object.keys(parts).filter((part) => !seen.has(part) && parts[part].from.some((source) => last.includes(source)));
    for (const part of last) seen.add(part);
    if (last.length) waves.push(last);
  }
  return waves;
}

/* ---------- Lesson 2: inputs that catch mistakes ---------- */

const MINIMUM = 2000;

/** 10% off orders of $20 or more, rounded to a whole cent. */
export const priceAfterCode = (cents) => (cents >= MINIMUM ? cents - Math.round(cents / 10) : cents);

export const BROKEN_PRICES = [
  { id: 'flat', text: '$10 off instead of 10%', price: (cents) => (cents >= MINIMUM ? cents - 1000 : cents) },
  { id: 'edge', text: '“more than $20”', price: (cents) => (cents > MINIMUM ? priceAfterCode(cents) : cents) },
  { id: 'open', text: 'no minimum at all', price: (cents) => cents - Math.round(cents / 10) },
  { id: 'cents', text: 'rounds the wrong way', price: (cents) => (cents >= MINIMUM ? cents - Math.floor(cents / 10) : cents) },
  { id: 'cap', text: 'never more than $10 off', price: (cents) => Math.max(priceAfterCode(cents), cents - 1000) },
];

/** Which broken versions give a wrong answer for this order. */
export const caughtBy = (cents) => BROKEN_PRICES.filter(({ price }) => price(cents) !== priceAfterCode(cents)).map(({ id }) => id);

/* ---------- Lesson 3: how much one test covers ---------- */

/** The way of an order through the shop, from left to right. `ms` is how long each piece takes in a test. */
export const CHAIN = [
  { id: 'button', text: 'button', ms: 2300 },
  { id: 'page', text: 'page', ms: 700 },
  { id: 'price', text: 'price rule', ms: 1 },
  { id: 'order', text: 'order', ms: 4 },
  { id: 'table', text: 'database', ms: 95 },
];

export const CHAIN_BUGS = {
  rule: { at: ['price'], text: 'It takes 1% off instead of 10%.' },
  units: { at: ['order', 'table'], text: 'The order sends cents, and the database column stores dollars.' },
  code: { at: ['page', 'price'], text: 'The page sends the code in small letters now, and the price rule only knows capitals.' },
};

/** Run one test over the pieces from `from` to `to`. Only what it runs can make it fail. */
export function runSpan([from, to], bug, cases = 1) {
  const pieces = CHAIN.slice(from, to + 1);
  const ids = pieces.map(({ id }) => id);
  return {
    pieces: ids,
    ms: pieces.reduce((sum, { ms }) => sum + ms, 0) * cases,
    fails: Boolean(bug) && CHAIN_BUGS[bug].at.every((id) => ids.includes(id)),
    suspects: pieces.length * 2 - 1, // the pieces, and the places where two of them meet
  };
}

/* ---------- Lesson 4: a fake that behaves like the real thing ---------- */

export const REAL_LIMITS = { least: 50, most: 99_999_999 };
export const accepts = (cents, { least, most }) => cents >= least && cents <= most;

/** The amounts that both services are asked about in the contract test. */
export const CONTRACT = [10, 49, 50, 5760, 250_000, 99_999_999, 150_000_000];
export const compareServices = (limits) => CONTRACT.map((cents) => ({ cents, fake: accepts(cents, limits), real: accepts(cents, REAL_LIMITS) }));

/** SAVE10 works through December 31. `seconds` count from that day's midnight. */
export const DAY = 86_400;
export const codeWorksAt = (seconds) => seconds < DAY;

/* ---------- Lesson 5: how long a test should wait ---------- */

/** How long 50 answers took, in milliseconds: usually quick, now and then slow. */
export function answerTimes(count = 50, seed = 5) {
  const roll = dice(seed);
  return Array.from({ length: count }, () => {
    const bell = Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
    return Math.round(130 * Math.exp(0.52 * bell));
  });
}

const POLL = 20;
/** Every run waits the same time, and then looks once. */
export const fixedWait = (times, wait) => ({ failed: times.filter((time) => time > wait).length, total: times.length * wait });
/** Every run looks every 20 ms, and goes on as soon as the answer is there. */
export const waitUntil = (times, limit) => ({
  failed: times.filter((time) => time > limit).length,
  total: times.reduce((sum, time) => sum + Math.min(limit, Math.ceil(time / POLL) * POLL), 0),
});

/** The chance that a whole run is red although nothing is wrong. */
export const falseAlarm = (tests, rate) => 1 - (1 - rate) ** tests;

/* ---------- Lesson 6: merging three versions ---------- */

/** Compare two branches with the version they both started from, line by line, as Git does. */
export function threeWay(base, mine, theirs) {
  return base.map((line, i) => {
    if (mine[i] === theirs[i]) return { take: mine[i] === line ? 'same' : 'both', text: mine[i] };
    if (mine[i] === line) return { take: 'theirs', text: theirs[i] };
    if (theirs[i] === line) return { take: 'mine', text: mine[i] };
    return { take: 'conflict', text: null };
  });
}

/* ---------- Lesson 7: where a value comes from ---------- */

const PRICE_LIST = { lamp: 4000, mug: 1200 };

/** An order, with or without the two repairs. The request is whatever the browser sent. */
export function placeOrder(request, { ownPrices = false, checksItems = false } = {}) {
  const { items } = request;
  if (checksItems && !items.every(({ id, count }) => PRICE_LIST[id] && Number.isInteger(count) && count > 0 && count < 100)) return { refused: true };
  return { refused: false, charged: ownPrices ? items.reduce((sum, { id, count }) => sum + PRICE_LIST[id] * count, 0) : request.total };
}

/* ---------- Lesson 8: a pipeline ---------- */

export const INSTALL = { plain: 40, cached: 5 };
export const JOBS = {
  lint: { text: 'lint', seconds: 10, isCheck: true },
  unit: { text: 'unit tests', seconds: 25, isCheck: true },
  browser: { text: 'browser tests', seconds: 150, isCheck: true },
  build: { text: 'build', seconds: 30 },
};
export const RELEASE = 30;

/**
 * Work out when everything runs. `lanes` are computers, each with its jobs in order. Every computer that has
 * jobs installs the packages first. The release waits for the jobs in `needs`. `fails` is a check that finds something.
 */
export function runPipeline({ lanes, needs, isCached = false, fails = null }) {
  const install = isCached ? INSTALL.cached : INSTALL.plain;
  const jobs = {};
  lanes.forEach((lane, computer) => {
    let clock = install;
    let hasStopped = false;
    for (const id of lane) {
      if (hasStopped) {
        jobs[id] = { computer, state: 'skipped' };
        continue;
      }
      jobs[id] = { computer, start: clock, end: clock + JOBS[id].seconds, state: id === fails ? 'failed' : 'passed' };
      clock = jobs[id].end;
      hasStopped = id === fails;
    }
  });
  const waitsFor = needs.map((id) => jobs[id]);
  const mayRelease = waitsFor.every(({ state }) => state === 'passed');
  const start = Math.max(0, ...waitsFor.map(({ end }) => end || 0));
  return {
    install,
    jobs,
    release: mayRelease ? { start, end: start + RELEASE } : null,
    toldAt: fails ? jobs[fails].end : null,
  };
}

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

/* ---------- Lesson 9: a gradual release ---------- */

export const PEOPLE_PER_HOUR = 2000;
export const OLD_VERSION = { error: 0.01, finish: 0.6, seed: 2 };
export const NEW_VERSIONS = {
  crash: { error: 0.2, finish: 0.45, seed: 18 },
  worse: { error: 0.01, finish: 0.52, seed: 25 },
  fine: { error: 0.01, finish: 0.61, seed: 494 },
};

/** People arriving at one version, one after another. The first 300 are the same 300, however long it takes them. */
class Crowd {
  constructor({ error, finish, seed }) {
    Object.assign(this, { error, finish, roll: dice(seed), people: 0, errors: 0, finished: 0 });
  }

  serve(people) {
    for (let i = 0; i < people; i += 1) {
      if (this.roll() < this.error) this.errors += 1;
      if (this.roll() < this.finish) this.finished += 1;
    }
    this.people += people;
  }

  share(what) {
    return this.people ? this[what] / this.people : 0;
  }
}

/** How far apart two groups can be by luck alone. In 95 of 100 comparisons it's no more than this. */
export const luck = (people, others = Infinity, share = OLD_VERSION.finish) => (people && others ? 1.96 * Math.sqrt(share * (1 - share) * (1 / people + 1 / others)) : 1);

export class Rollout {
  constructor(id) {
    this.hours = 0;
    this.old = new Crowd(OLD_VERSION);
    this.new = new Crowd(NEW_VERSIONS[id]);
  }

  /** An hour goes by with `share` percent of people on the new version. */
  hour(share) {
    const onNew = Math.round((PEOPLE_PER_HOUR * share) / 100);
    this.new.serve(onNew);
    this.old.serve(PEOPLE_PER_HOUR - onNew);
    this.hours += 1;
  }

  /** How much of the difference luck could explain, to either side. */
  get range() {
    return luck(this.new.people, this.old.people);
  }

  /** 'worse', 'fine', or 'unclear' for as long as luck could explain what is seen. */
  verdict() {
    const [now, before] = [this.new, this.old];
    if (!now.people || !before.people) return 'unclear';
    if (now.errors >= 5 && now.share('errors') > 3 * before.share('errors')) return 'worse';
    if (now.share('finished') - before.share('finished') < -this.range) return 'worse';
    return this.range <= 0.04 ? 'fine' : 'unclear';
  }
}

/* ---------- Lesson 11: changing a column that is in use ---------- */

export const COLUMN_STEPS = {
  add: { text: 'Add the new column', kind: 'table' },
  both: { text: 'Save to both', kind: 'code' },
  copy: { text: 'Copy the older rows', kind: 'table' },
  read: { text: 'Read the new one', kind: 'code' },
  stop: { text: 'Save only the new one', kind: 'code' },
  drop: { text: 'Remove the old column', kind: 'table' },
};
export const GOOD_ORDER = ['add', 'both', 'copy', 'read', 'stop', 'drop'];
export const RENAME = ['rename'];

/** What one step does to the code, and what it does to the table. */
const newCode = (code, name) =>
  ({
    both: { ...code, saves: ['old', 'new'] },
    read: { ...code, reads: 'new' },
    stop: { ...code, saves: ['new'] },
    rename: { saves: ['new'], reads: 'new' },
  })[name] || code;
const newTable = (columns, name) => ({ add: ['old', 'new'], drop: columns.filter((column) => column !== 'old'), rename: ['new'] })[name] || columns;

/**
 * Carry out the first `at` steps, with an order coming in before them and after each one. Then, if `backTo` is
 * given, bring back the code as it was after that many steps. The table can't be brought back with it.
 */
export function changeColumn(order, at, backTo = at) {
  const rows = [];
  const codes = [{ saves: ['old'], reads: 'old' }];
  let columns = ['old'];
  let problem = '';
  const sell = (code) => {
    const missing = [code.reads, ...code.saves].find((column) => !columns.includes(column));
    if (missing) {
      problem = `The code asks for the ${missing} column, and there isn’t one.`;
      return;
    }
    rows.push({ id: rows.length + 1, old: code.saves.includes('old'), new: code.saves.includes('new') });
    const empty = rows.find((row) => !row[code.reads]);
    if (empty) problem = `Order ${empty.id} has no total in the ${code.reads} column.`;
  };
  sell(codes[0]);
  for (const name of order.slice(0, at)) {
    if (name === 'copy' && !columns.includes('new')) problem = 'There’s no new column to copy into.';
    columns = newTable(columns, name);
    codes.push(newCode(codes.at(-1), name));
    if (name === 'copy' && !problem) for (const row of rows) row.new ||= row.old;
    if (name === 'rename') for (const row of rows) row.new = row.old;
    for (const row of rows) for (const column of ['old', 'new']) row[column] &&= columns.includes(column);
    if (!problem) sell(codes.at(-1));
    if (problem) return { columns, code: codes.at(-1), rows, problem, stuckAt: codes.length - 1 };
  }
  if (backTo < at) sell(codes[backTo]);
  return { columns, code: codes[backTo], rows, problem, stuckAt: null };
}

/* ---------- Lesson 12: layers with holes ---------- */

/** 24 kinds of problems, side by side. For each check, an x marks a kind that it stops. */
const WIDTH = 24;
export const LAYERS = {
  tests: { text: 'tests', stops: 'xxxxxxxxxx.x.xx....x....', hours: 6 },
  review: { text: 'review', stops: '..x.x..x..xxxxx.xxx.....', hours: 6 },
  staging: { text: 'test site', stops: '.x...x....x...xxx..xxx..', hours: 5 },
  gradual: { text: 'gradual release', stops: 'x..x..x...x..x.x.x.xxxx.', hours: 5 },
};
export const stops = (name, kind) => LAYERS[name].stops[kind] === 'x';
export const getsThrough = (names) => Array.from({ length: WIDTH }, (_, kind) => kind).filter((kind) => !names.some((name) => stops(name, kind)));
export const leak = (names) => getsThrough(names).length / WIDTH;

/** Minutes until someone notices a problem, and until it is undone. */
export const RECOVERY = { notice: { slow: 180, fast: 5, hours: 2 }, undo: { slow: 60, fast: 5, hours: 1 } };

/** Of 100 changes, 24 have a problem. Every problem that gets through does harm until it is noticed and undone. */
export function harm(names, { notice = false, undo = false } = {}) {
  const minutes = (notice ? RECOVERY.notice.fast : RECOVERY.notice.slow) + (undo ? RECOVERY.undo.fast : RECOVERY.undo.slow);
  const through = getsThrough(names).length;
  const hours = names.reduce((sum, name) => sum + LAYERS[name].hours, 0) + (notice ? RECOVERY.notice.hours : 0) + (undo ? RECOVERY.undo.hours : 0);
  return { through, minutes, total: through * minutes, hours };
}

/* ---------- Final Challenge ---------- */

/** Searching a row of changes for the first bad one, by halves. Tests between `good` and `bad` narrow it down. */
export class Bisect {
  constructor(count, culprit) {
    Object.assign(this, { count, culprit, good: 0, bad: count, tests: 0 });
  }

  /** Test the code as it was after change `at`. */
  test(at) {
    if (at <= this.good || at >= this.bad) return null;
    this.tests += 1;
    const isBad = at >= this.culprit;
    if (isBad) this.bad = at;
    else this.good = at;
    return isBad;
  }

  get left() {
    return this.bad - this.good;
  }

  get found() {
    return this.left === 1 ? this.bad : null;
  }
}
