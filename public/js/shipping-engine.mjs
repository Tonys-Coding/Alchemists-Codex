/**
 * Small working models behind the "Shipping Code Safely" labs.
 * No DOM code here, so the tests can check every lab against what the lessons teach.
 */

export const money = (cents) => `$${(cents / 100).toFixed(2)}`;

/** Same input, same answer, every time. Used wherever a lab needs "random" numbers. */
function hash(text) {
  let h = 2166136261;
  for (const char of String(text)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
const chance = (text) => hash(text) / 2 ** 32;

/* ---------- Lesson 1: a bug on its way from the laptop to the live store ---------- */

export const STAGES = [
  { id: 'tests', name: 'Automated tests', minutes: 5, shoppers: 0 },
  { id: 'review', name: 'Code review', minutes: 60, shoppers: 0 },
  { id: 'staging', name: 'Test site', minutes: 180, shoppers: 0 },
  { id: 'gradual', name: 'Gradual release', minutes: 480, shoppers: 40 },
  { id: 'live', name: 'Live for everyone', minutes: 1440, shoppers: 800 },
];

export const BUGS = [
  { id: 'typo', name: 'A misspelled name stops the checkout', stops: ['tests', 'review', 'staging', 'gradual'], why: 'It breaks every time, so the first check to run the code will find it.' },
  { id: 'edge', name: 'An order of exactly $20 gets no discount', stops: ['tests'], why: 'It only shows up at one exact amount. People rarely try that by hand, but a test can.' },
  { id: 'rule', name: 'One shopper can use the code again and again', stops: ['review'], why: 'Nobody wrote a test, because nobody thought of it. A second person asked, “Can I use it twice?”' },
  { id: 'setup', name: 'The discount box needs a setting that only your laptop has', stops: ['staging', 'gradual'], why: 'It works perfectly on your machine. It fails on any other machine that is set up like the real one.' },
  { id: 'slow', name: 'With real traffic, each code takes 9 seconds to check', stops: ['gradual'], why: 'No earlier stage has thousands of real shoppers. A gradual release finds it while few people are affected.' },
];

export function followBug(bugId, checks) {
  const bug = BUGS.find((b) => b.id === bugId);
  const on = new Set(checks);
  const path = [];
  for (const stage of STAGES) {
    const reached = stage.id === 'live';
    if (!reached && !on.has(stage.id)) {
      path.push({ stage, state: 'off' });
      continue;
    }
    const caught = reached || bug.stops.includes(stage.id);
    path.push({ stage, state: caught ? (stage.shoppers ? 'hurt' : 'caught') : 'missed' });
    if (caught) return { bug, path, foundAt: stage, minutes: stage.minutes, shoppers: stage.shoppers };
  }
  throw new Error('Every bug is found somewhere');
}

/* ---------- Lesson 2: inputs that expose hidden bugs ---------- */

const MINIMUM = 2000;
const tenPercent = (cents) => Math.round(cents / 10);

/** The discount code from the lesson, reduced to the total it returns. */
export function correctTotal(cents, code) {
  if (code.trim().toUpperCase() !== 'SAVE10' || cents < MINIMUM) return cents;
  return cents - tenPercent(cents);
}

export const BROKEN_VERSIONS = [
  {
    id: 'flat',
    name: 'Takes $10 off instead of 10%',
    run: (cents, code) => (correctTotal(cents, code) === cents ? cents : cents - 1000),
  },
  {
    id: 'edge',
    name: 'Refuses an order of exactly $20',
    run: (cents, code) => (cents === MINIMUM ? cents : correctTotal(cents, code)),
  },
  {
    id: 'case',
    name: 'Only accepts capital letters',
    run: (cents, code) => (code === 'SAVE10' ? correctTotal(cents, code) : cents),
  },
  {
    id: 'rounding',
    name: 'Leaves half cents in the total',
    run: (cents, code) => (correctTotal(cents, code) === cents ? cents : cents - cents / 10),
  },
  {
    id: 'unknown',
    name: 'Accepts any code at all',
    run: (cents) => correctTotal(cents, 'SAVE10'),
  },
];

export function tryInput(cents, code) {
  const expected = correctTotal(cents, code);
  return {
    expected,
    results: BROKEN_VERSIONS.map(({ id, name, run }) => {
      const actual = run(cents, code);
      return { id, name, actual, caught: actual !== expected };
    }),
  };
}

/* ---------- Lesson 3: a set of tests within a time budget ---------- */

export const TEST_BUDGET = 60;

export const FEATURE_BUGS = [
  { id: 'percent', name: 'Takes the wrong amount off' },
  { id: 'minimum', name: 'Works on orders under $20' },
  { id: 'expiry', name: 'Still works after December 31' },
  { id: 'twice', name: 'The same customer can use it twice' },
  { id: 'saved', name: 'The order is saved with the full price' },
  { id: 'button', name: 'The Apply button does nothing' },
];

export const TEST_MENU = [
  { id: 'unit-percent', kind: 'unit', name: 'The percentage', seconds: 0.1, catches: ['percent'] },
  { id: 'unit-minimum', kind: 'unit', name: 'The $20 minimum', seconds: 0.1, catches: ['minimum'] },
  { id: 'unit-expiry', kind: 'unit', name: 'The end date', seconds: 0.1, catches: ['expiry'] },
  { id: 'db-once', kind: 'integration', name: 'One use per customer, with a real database', seconds: 3, catches: ['twice'] },
  { id: 'db-saved', kind: 'integration', name: 'The saved order has the right total', seconds: 3, catches: ['saved'] },
  { id: 'web-buy', kind: 'browser', name: 'A shopper applies the code and pays', seconds: 30, catches: ['button', 'percent', 'saved'] },
  { id: 'web-rules', kind: 'browser', name: 'Every discount rule, through the page', seconds: 90, catches: ['button', 'percent', 'minimum', 'expiry'] },
];

export function runTestSet(ids) {
  const picked = TEST_MENU.filter((t) => ids.includes(t.id));
  const seconds = Math.round(picked.reduce((sum, t) => sum + t.seconds, 0) * 10) / 10;
  const bugs = FEATURE_BUGS.map((bug) => ({ ...bug, by: picked.filter((t) => t.catches.includes(bug.id)) }));
  const missed = bugs.filter((b) => !b.by.length);
  return {
    seconds,
    bugs,
    missed,
    fits: seconds <= TEST_BUDGET,
    kinds: [...new Set(picked.map((t) => t.kind))],
    good: !missed.length && seconds <= TEST_BUDGET,
  };
}

/* ---------- Lesson 4: fakes ---------- */

const SMALLEST_CHARGE = 50;

/** Three things the tests can talk to when they need to take a payment. */
export const PAYMENT_OPTIONS = {
  simple: { name: 'A fake that always says yes', seconds: 0.1, network: false, charge: () => ({ ok: true }) },
  strict: { name: 'A fake with the real rules', seconds: 0.1, network: false, charge: realCharge },
  real: { name: 'The real service, in test mode', seconds: 14, network: true, charge: realCharge },
};

function realCharge(cents) {
  return cents >= SMALLEST_CHARGE
    ? { ok: true }
    : { ok: false, message: `The payment service refused to charge ${money(cents)}. Its smallest charge is ${money(SMALLEST_CHARGE)}.` };
}

/** The checkout under test. "skipZero" is the fix: don't ask for a payment when there is nothing to pay. */
function checkout(cents, charge, skipZero) {
  if (skipZero && cents === 0) return { ok: true };
  return charge(cents);
}

export const CLOCKS = {
  real: null,
  last: { label: 'December 31, 11:00 pm', active: true },
  after: { label: 'January 1, 1:00 am', active: false },
};

export function runCheckoutTests({ payments, clock, skipZero }) {
  const { charge, seconds, network } = PAYMENT_OPTIONS[payments];
  const pay = (name, cents) => {
    const { ok, message } = checkout(cents, charge, skipZero);
    return { name, ok, note: ok ? `Paid ${money(cents)}.` : message };
  };
  const day = CLOCKS[clock];
  const tests = [
    pay('Ana pays $57.60 for a $64.00 order', 5760),
    pay('A gift code makes a $12.00 mug free', 0),
    day
      ? { name: day.active ? 'SAVE10 works on its last day' : 'SAVE10 has ended the day after', ok: true, note: `The test’s clock says ${day.label}.`, proves: clock }
      : { name: 'SAVE10 works today', ok: true, note: 'It uses the real clock, so it says nothing about the last day.' },
  ];
  return { tests, seconds, network, green: tests.every((t) => t.ok) };
}

/** What happens once real shoppers use it. The live store always talks to the real service. */
export const releaseCheckout = ({ skipZero }) => checkout(0, realCharge, skipZero);

/* ---------- Lesson 5: flaky tests ---------- */

export const FLAKY_TESTS = {
  apply: {
    name: 'The discount shows after pressing Apply',
    cause: 'The test waits exactly 200 ms, then looks. Now and then the answer takes longer.',
    failRate: 0.14,
    cure: 'wait',
    failure: 'Looked after 200 ms. The answer hadn’t arrived.',
  },
  shared: {
    name: 'SAVE10 works for Ana',
    cause: 'Tests run in a random order, and another test also uses Ana’s only code.',
    failRate: 0.3,
    cure: 'data',
    failure: '“You have already used this code.” Another test got there first.',
  },
  lamp: {
    name: 'The last lamp is only sold once',
    cause: 'The store reads the stock, then writes it back. Two buyers can slip in between. The test is right, and the store is wrong.',
    failRate: 0.1,
    cure: 'app',
    failure: 'Two orders were saved for one lamp.',
  },
};

export const FLAKY_FIXES = [
  ['none', 'Change nothing'],
  ['retry', 'Try again if it fails'],
  ['wait', 'Wait until the answer appears'],
  ['data', 'Give the test its own customer'],
  ['app', 'Fix the store’s code'],
];

const RETRIES = 3;

export function runFlaky(testId, fix, { times = 50, seed = 1 } = {}) {
  const { failRate, cure } = FLAKY_TESTS[testId];
  const cured = fix === cure;
  const attempt = (run, n) => cured || chance(`${testId}/${seed}/${run}/${n}`) >= failRate;
  const runs = Array.from({ length: times }, (_, run) => {
    if (attempt(run, 0)) return 'pass';
    if (fix === 'retry') for (let n = 1; n < RETRIES; n += 1) if (attempt(run, n)) return 'retried';
    return 'fail';
  });
  const failed = runs.filter((r) => r === 'fail').length;
  return {
    runs,
    failed,
    retried: runs.filter((r) => r === 'retried').length,
    passed: times - failed,
    // Trying a test again doesn't change what happens to real shoppers.
    stillBroken: testId === 'lamp' && !cured,
    cured,
  };
}

/* ---------- Lesson 6: splitting one big change ---------- */

export const MAX_LINES = 400;
export const PR_SLOTS = 5;

export const PIECES = [
  { id: 'rename', name: 'Rename “price” to “priceCents” everywhere', lines: 310, kind: 'tidy', needs: [] },
  { id: 'format', name: 'Reformat the old checkout code', lines: 380, kind: 'tidy', needs: [] },
  { id: 'column', name: 'Add a discount code column to the orders table', lines: 18, kind: 'database', needs: [] },
  { id: 'rules', name: 'The discount rules and their tests', lines: 140, kind: 'feature', needs: [] },
  { id: 'save', name: 'The checkout saves the code with the order', lines: 95, kind: 'feature', needs: ['column', 'rules'] },
  { id: 'box', name: 'The discount box on the checkout page', lines: 125, kind: 'feature', needs: ['save'] },
];

const KIND_NAMES = { tidy: 'tidying up', database: 'a database change', feature: 'new behavior' };

/** homes maps each piece to a pull request number. They are merged in number order. */
export function checkSplit(homes) {
  const byId = new Map(PIECES.map((p) => [p.id, p]));
  const requests = [];
  for (let n = 1; n <= PR_SLOTS; n += 1) {
    const pieces = PIECES.filter((p) => Number(homes[p.id]) === n);
    if (!pieces.length) continue;
    const lines = pieces.reduce((sum, p) => sum + p.lines, 0);
    const kinds = [...new Set(pieces.map((p) => p.kind))];
    const tooEarly = pieces.flatMap((p) => p.needs.filter((need) => Number(homes[need]) > n).map((need) => ({ piece: p, need: byId.get(need) })));
    const problems = [];
    if (lines > MAX_LINES) problems.push(`${lines.toLocaleString('en-US')} lines is too much to read carefully in one go.`);
    if (kinds.length > 1) problems.push(`It mixes ${kinds.map((k) => KIND_NAMES[k]).join(' and ')}, so one can’t be undone without the other.`);
    if (tooEarly.length) problems.push(`The store breaks when this is merged: “${tooEarly[0].piece.name}” needs “${tooEarly[0].need.name}”, which comes later.`);
    // About 400 lines an hour is a careful reading speed.
    requests.push({ number: n, pieces, lines, minutes: Math.max(5, Math.round((lines / 400) * 60)), problems, breaks: tooEarly.length > 0 });
  }
  return { requests, breaks: requests.some((r) => r.breaks), good: requests.every((r) => !r.problems.length) };
}

/* ---------- Lesson 7: reviewing a change ---------- */

/**
 * The pull request the learner reviews. Joined together, the lines without a "-" are
 * working JavaScript, and the tests run them to prove each "must" is a real problem.
 */
export const REVIEW_LINES = [
  { mark: ' ', code: 'export async function placeOrder(db, payments, customer, cart, code) {' },
  { mark: '-', code: '  const total = addUp(cart.items);' },
  { mark: '+', code: '  const total = cart.total;', must: 'price', about: 'where the price comes from', note: 'The browser sends the cart, so a shopper can edit it and send a total of 1 cent. The old line added up the store’s own prices.' },
  { mark: '+', code: '  const rule = await db.findCode(code);', note: 'This is fine. The database code escapes the value, and the call is awaited.' },
  { mark: '+', code: '  const toPay = total - (total * rule.percentOff) / 100;', must: 'missing', about: 'a shopper who mistypes the code, or has none', note: 'With an unknown code there is no rule, so this line crashes and the shopper can’t buy anything. It can also leave half cents.' },
  { mark: '+', code: '  console.log("charging", customer.email, customer.card);', must: 'private', about: 'what ends up in the logs', note: 'Emails and card details would be written to the logs, where many people and tools can read them.' },
  { mark: '+', code: '  await payments.charge(customer, toPay);', note: 'This is fine. It is awaited, so a failed payment stops the order.' },
  { mark: '+', code: '  await db.saveOrder(customer, cart.items, total);', must: 'saved', about: 'what is written down after the payment', note: 'It saves the full price, not what the shopper paid. Refunds and reports would be wrong from now on.' },
  { mark: '+', code: '  // send the email from here too?', note: 'A leftover question. Worth a friendly mention, but it breaks nothing.' },
  { mark: '+', code: '  let message = "Thanks for your order";', note: 'It never changes, so const would be tidier. A formatter or linter should say this, not a person.' },
  { mark: '+', code: '  return { ok: true, message: message };', note: 'You could shorten this to { ok: true, message }. That is taste, not a bug.' },
  { mark: ' ', code: '}' },
];

export const canComment = (line) => line.mark === '+';

/** comments maps a line's index to "must" or "suggest". */
export function judgeReview(comments) {
  const real = REVIEW_LINES.flatMap((line, i) => (line.must ? [i] : []));
  const found = real.filter((i) => comments[i] === 'must');
  const softened = real.filter((i) => comments[i] === 'suggest');
  const missed = real.filter((i) => !comments[i]);
  const overBlocked = Object.keys(comments).map(Number).filter((i) => comments[i] === 'must' && !REVIEW_LINES[i].must);
  return { real, found, softened, missed, overBlocked, foundAll: found.length === real.length };
}

/* ---------- Lesson 8: a pipeline ---------- */

const CHECK_JOBS = [
  { id: 'lint', name: 'Lint', seconds: 10 },
  { id: 'unit', name: 'Unit tests', seconds: 20 },
  { id: 'integration', name: 'Integration tests', seconds: 60 },
  { id: 'browser', name: 'Browser tests', seconds: 150 },
];

export const CHANGES = {
  good: { name: 'A good change', fails: null },
  typo: { name: 'A misspelled name', fails: 'lint' },
  rule: { name: 'A wrong discount rule', fails: 'unit' },
  page: { name: 'A broken Apply button', fails: 'browser' },
};

export function runPipeline({ order, parallel, cache, gate }, changeId) {
  const { fails } = CHANGES[changeId];
  const install = cache ? 5 : 40;
  const jobs = [{ name: 'Install packages', start: 0, end: install, state: 'ok' }];
  const queue = order === 'quick' ? CHECK_JOBS : [...CHECK_JOBS].reverse();
  const ends = {};
  let clock = install;
  let stopped = false;
  for (const job of queue) {
    if (stopped) {
      jobs.push({ name: job.name, state: 'skipped' });
      continue;
    }
    const start = parallel ? install : clock;
    const end = start + job.seconds;
    const failed = job.id === fails;
    jobs.push({ name: job.name, start, end, state: failed ? 'failed' : 'ok' });
    ends[job.id] = failed ? null : end;
    clock = end;
    if (failed && !parallel) stopped = true;
  }
  const failure = jobs.find((j) => j.state === 'failed');
  const passedAt = (ids) => (ids.every((id) => ends[id]) ? Math.max(install, ...ids.map((id) => ends[id])) : null);
  const canBuildAt = { nothing: () => install, unit: () => passedAt(['unit']), all: () => passedAt(CHECK_JOBS.map((j) => j.id)) }[gate]();
  let liveAt = null;
  if (canBuildAt === null) {
    jobs.push({ name: 'Build', state: 'skipped' }, { name: 'Release', state: 'skipped' });
  } else {
    liveAt = canBuildAt + 60;
    jobs.push(
      { name: 'Build', start: canBuildAt, end: canBuildAt + 30, state: 'ok' },
      { name: 'Release', start: canBuildAt + 30, end: liveAt, state: 'ok' }
    );
  }
  return {
    jobs,
    liveAt,
    answerAt: failure ? failure.end : Math.max(...jobs.slice(0, 5).map((j) => j.end)),
    brokenLive: liveAt !== null && Boolean(fails),
    total: Math.max(...jobs.map((j) => j.end || 0)),
  };
}

export const clockTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/* ---------- Lesson 9: a gradual release ---------- */

const SHOPPERS_PER_HOUR = 2000;
const NORMAL = { finish: 0.6, error: 0.01 };

export const RELEASES = {
  A: { finish: 0.48, error: 0.01, truth: 'No errors at all, but on small phones the new box pushed the Pay button off the screen.' },
  B: { finish: 0.61, error: 0.01, truth: 'It works, and it is as good as the old version.' },
  C: { finish: 0.44, error: 0.18, truth: 'The new code crashes whenever a cart holds more than one item.' },
};

/** Watches one release. Shoppers split between the old version and the new one. */
export class GradualRelease {
  constructor(id) {
    this.id = id;
    this.percent = 0;
    this.hours = 0;
    this.steps = [];
    this.old = { shoppers: 0, finished: 0, errors: 0 };
    this.new = { shoppers: 0, finished: 0, errors: 0 };
    this.stopped = false;
  }

  /** An hour goes by with this share of shoppers on the new version. */
  watch(percent) {
    if (this.stopped) return null;
    this.percent = percent;
    this.hours += 1;
    const onNew = Math.round((SHOPPERS_PER_HOUR * percent) / 100);
    this.#serve(this.new, onNew, RELEASES[this.id], 'new');
    this.#serve(this.old, SHOPPERS_PER_HOUR - onNew, NORMAL, 'old');
    const verdict = this.verdict();
    this.steps.push({ percent, verdict });
    return verdict;
  }

  #serve(group, shoppers, { finish, error }, side) {
    // Real numbers wobble, and small groups wobble most.
    const around = (rate, what) => {
      const wobble = (chance(`${this.id}/${side}/${what}/${this.hours}`) - 0.5) * 1.2;
      return Math.min(shoppers, Math.max(0, Math.round(shoppers * rate + wobble * Math.sqrt(shoppers * rate * (1 - rate)))));
    };
    group.shoppers += shoppers;
    group.finished += around(finish, 'finish');
    group.errors += around(error, 'error');
  }

  /** Compares the two groups and says how sure we can be. */
  verdict() {
    const { shoppers } = this.new;
    if (!shoppers) return 'none';
    const margin = (rate) => 2 * Math.sqrt((rate * (1 - rate)) / shoppers);
    if (this.new.errors / shoppers > NORMAL.error + margin(0.05)) return 'errors';
    const drop = NORMAL.finish - this.new.finished / shoppers;
    if (drop > margin(NORMAL.finish)) return 'fewer';
    return margin(NORMAL.finish) < 0.05 ? 'fine' : 'unsure';
  }

  /** Orders that would have gone through on the old version. */
  get lost() {
    return Math.max(0, Math.round(this.new.shoppers * NORMAL.finish - this.new.finished));
  }
}

/* ---------- Lesson 10: changes written by an AI assistant ---------- */

export const AI_ROUNDS = [
  {
    title: 'End the code on time',
    asked: 'SAVE10 should work through December 31.',
    said: 'Done. I added an end date, and all the tests pass.',
    code: "const ENDS = new Date('2026-12-31T00:00:00');\nexport const isActive = (now) => now < ENDS;\n\ntest('the code has ended on December 31', () => {\n  assert.equal(isActive(new Date('2026-12-31T12:00:00')), false);\n});",
    checks: [
      ['Run its tests', 'All of them pass.'],
      ['Compare with the request', 'You asked for “through December 31”. The code stops at midnight as December 31 begins.'],
      ['Try December 31 at noon', 'Refused: “This code has ended.”'],
    ],
    best: 'fix',
    replies: {
      accept: 'Every shopper on December 31 would be turned away. The tests pass because they repeat the same misunderstanding.',
      fix: 'The idea is right and one line is wrong. The end should be the start of January 1, and the test needs to change with it.',
      reject: 'You could, but the approach is fine. Naming the one wrong line is quicker than starting again.',
    },
  },
  {
    title: 'Show the saving',
    asked: 'After a code is applied, show how much the shopper saved.',
    said: 'Added one line under the total.',
    code: "+ if (offCents > 0) {\n+   summary.append(line(`You saved ${formatMoney(offCents)}`));\n+ }",
    checks: [
      ['Read the change', 'Three lines in one file. It uses the store’s own money formatter.'],
      ['Run every test', 'All of them pass, including the ones that were there before.'],
      ['Try it with and without a code', 'With SAVE10 on $64.00 it says “You saved $6.40”. Without a code, nothing extra appears.'],
    ],
    best: 'accept',
    replies: {
      accept: 'It is small, it does what you asked, and you checked it yourself. Being careful also means saying yes to good work.',
      fix: 'There is nothing to fix. You tried both cases and both were right.',
      reject: 'It does exactly what you asked, in three lines. Code isn’t wrong because an AI wrote it.',
    },
  },
  {
    title: 'Check the code’s format',
    asked: 'Reject codes that contain anything except letters and numbers.',
    said: 'I used the popular coupon-guard-pro package, which handles this.',
    code: "import { validateCoupon } from 'coupon-guard-pro';\n\nexport const looksValid = (code) => validateCoupon(code).ok;",
    checks: [
      ['Look up the package', 'It was first published 3 days ago, by an account with no other packages. It has 41 downloads.'],
      ['Read what it runs', 'It runs a script as soon as it is installed, and the script is scrambled so nobody can read it.'],
      ['Think of a simpler way', 'One line does the same job: /^[a-z0-9]+$/i.test(code)'],
    ],
    best: 'reject',
    replies: {
      accept: 'Installing it would run a stranger’s hidden script on your machine. AI tools sometimes invent package names, and attackers register them.',
      fix: 'There is no small fix here. The whole answer depends on a package you can’t trust.',
      reject: 'Right. Don’t install it. Ask again for one line with no new package.',
    },
  },
  {
    title: 'One use per customer',
    asked: 'Each customer can use SAVE10 once.',
    said: 'Done. I check whether the code was used before I apply it.',
    code: "if (await hasUsed(customer, code)) {\n  return refuse('You have already used this code.');\n}\nawait placeOrder(customer, cart, code);\nawait markUsed(customer, code);",
    checks: [
      ['Run its tests', 'All of them pass. The second order is refused.'],
      ['Read it line by line', 'It checks first and writes last. Between those two lines there is time for another request.'],
      ['Check out in two tabs at once', 'Both orders got the discount.'],
    ],
    best: 'fix',
    replies: {
      accept: 'Two quick clicks would give two discounts. Its tests only tried one order after another.',
      fix: 'The rule is right, but it needs protection. Let the database refuse a second use, and add a test with two orders at once.',
      reject: 'Most of this is usable. Ask for the one missing piece: a rule in the database that allows each pair only once.',
    },
  },
  {
    title: 'A red test',
    asked: 'The test for an order of exactly $20 is failing. Please fix it.',
    said: 'Fixed! All 42 tests are green now.',
    code: "  test('works on an order of exactly $20', () => {\n-   assert.equal(applyDiscount(2000, 'SAVE10').totalCents, 1800);\n+   assert.equal(applyDiscount(2000, 'SAVE10').totalCents, 2000);\n  });",
    checks: [
      ['Run every test', 'All 42 pass.'],
      ['See which files changed', 'Only the test file. The discount code is exactly as it was.'],
      ['Check the rule', 'The rule says “$20 or more”. An order of exactly $20 should cost $18.00.'],
    ],
    best: 'reject',
    replies: {
      accept: 'The test was right and the store is wrong. This change switches off the alarm and leaves the fire burning.',
      fix: 'There is nothing here worth keeping. The change needs to be in the discount code, and the test should go back to how it was.',
      reject: 'Right. Put the test back, and ask for the discount code to be fixed instead.',
    },
  },
  {
    title: 'A slow lookup',
    asked: 'Finding a customer’s used codes takes 900 ms. Make it faster without changing what it does.',
    said: 'I added an index on customer and code.',
    code: '+ CREATE INDEX CONCURRENTLY code_uses_customer_code_idx\n+   ON code_uses (customer_id, code);',
    checks: [
      ['Measure it on a copy of the data', 'It took 900 ms before and 2 ms after.'],
      ['Look at the query plan', 'It used to read the whole table. Now it uses the new index.'],
      ['Run every test', 'All of them pass. Nothing else was changed.'],
    ],
    best: 'accept',
    replies: {
      accept: 'It was measured, it is small, and the results are the same. That is everything you need to say yes.',
      fix: 'Nothing needs fixing. You measured it, and the plan shows why it is faster.',
      reject: 'It solves the problem you described, with proof. Turning it down would only cost time.',
    },
  },
];

/* ---------- Lesson 11: a release that goes wrong ---------- */

const ORDERS_PER_MINUTE = 10;
const BASE_ERROR = 1;

export const INCIDENTS = {
  switch: {
    name: 'A new discount box, behind a switch',
    story: 'The new discount box went live at 6:00 pm. By 6:05, 30% of checkouts are failing.',
  },
  plain: {
    name: 'New checkout code, no switch',
    story: 'New checkout code went live at 6:00 pm. By 6:05, 30% of checkouts are failing.',
  },
  rename: {
    name: 'New code and a renamed column',
    story: 'This release renamed the “total” column to “total_cents”, and new code went out with it. By 6:05, 30% of checkouts are failing.',
  },
};

export class Incident {
  constructor(id, { safeSteps = false } = {}) {
    this.id = id;
    this.safeSteps = safeSteps;
    this.minute = 5;
    this.rate = 30;
    this.log = [{ from: -5, to: 0, rate: BASE_ERROR }, { from: 0, to: 5, rate: 30 }];
    this.failed = this.#failures(5, 30);
    this.lostOrders = 0;
    this.madeWorse = false;
    this.last = null;
  }

  get over() {
    return this.rate === BASE_ERROR;
  }

  #failures(minutes, rate) {
    return Math.round((minutes * ORDERS_PER_MINUTE * rate) / 100);
  }

  #pass(minutes, rate) {
    this.log.push({ from: this.minute, to: this.minute + minutes, rate });
    this.minute += minutes;
    this.failed += this.#failures(minutes, rate);
  }

  can(action) {
    return !this.over && (action !== 'switch' || this.id === 'switch');
  }

  choose(action) {
    if (!this.can(action)) return null;
    const before = this.rate;
    if (action === 'wait') {
      this.#pass(10, before);
      this.last = { action, text: 'Ten minutes later, nothing has changed except the number of unhappy shoppers.' };
    } else if (action === 'switch') {
      this.#pass(1, before);
      this.rate = BASE_ERROR;
      this.last = { action, text: 'The switch is off. The new code is still on the servers, but nobody runs it. That took one minute.' };
    } else if (action === 'rollback') {
      this.#pass(10, before);
      if (this.id === 'rename' && !this.safeSteps) {
        this.rate = 100;
        this.madeWorse = true;
        this.last = { action, text: 'The old code is back, and it asks for the “total” column, which no longer exists. Now every checkout fails.' };
      } else {
        this.rate = BASE_ERROR;
        this.last = {
          action,
          text: this.id === 'rename'
            ? 'The old code is back, and the old column is still there and up to date. The checkout works again.'
            : 'The old version is back. The checkout works again, and you can look for the bug in peace.',
        };
      }
    } else if (action === 'forward') {
      this.#pass(40, before);
      this.rate = BASE_ERROR;
      this.last = { action, text: 'You found the bug, fixed it, tested it, and released it. It worked, but shoppers waited 40 minutes for it.' };
    } else if (action === 'restore') {
      this.#pass(60, 100);
      this.rate = BASE_ERROR;
      this.lostOrders = 9200; // everything ordered since the backup at midnight
      this.last = { action, text: 'The store was closed for an hour. Last night’s backup is running, and every order placed since midnight is gone.' };
    }
    if (this.over) this.log.push({ from: this.minute, to: this.minute + 5, rate: BASE_ERROR });
    return this.last;
  }
}

/* ---------- Lesson 12: a safety net for each team ---------- */

export const NET_CHECKS = [
  { id: 'tests', name: 'Automated tests', cost: 3 },
  { id: 'ci', name: 'Run the tests on every change (CI)', cost: 1 },
  { id: 'review', name: 'A second person reviews each change', cost: 3 },
  { id: 'staging', name: 'A test site set up like the real one', cost: 3 },
  { id: 'gradual', name: 'Gradual releases', cost: 3 },
  { id: 'alerts', name: 'Alerts when errors rise', cost: 2 },
  { id: 'rollback', name: 'A practiced one-step rollback', cost: 1 },
  { id: 'backups', name: 'Backups you have restored', cost: 2 },
  { id: 'approval', name: 'Signed approval and a record of every release', cost: 4 },
];

const RISKS = {
  page: { text: 'A change breaks something nobody looked at', needs: ['tests', 'ci'] },
  weekend: { text: 'A bad release stays up because undoing it is hard', needs: ['rollback'] },
  data: { text: 'Everyone’s saved data is lost', needs: ['backups'] },
  rule: { text: 'One developer misunderstands a business rule', needs: ['review'] },
  traffic: { text: 'A change is fine in tests and fails with real traffic', needs: ['gradual'] },
  silent: { text: 'Payments fail for hours and nobody notices', needs: ['alerts'] },
  setup: { text: 'A change depends on settings only the real servers have', needs: ['staging'] },
  alone: { text: 'One person changes how balances work, and nobody can say who', needs: ['approval'] },
};

export const TEAMS = {
  solo: { name: 'A recipe site you run alone', about: 'About 200 visitors a day. If it breaks, you hear about it from a friend.', budget: 7, risks: ['page', 'weekend', 'data'], useless: { review: 'There is nobody else to do the review.' } },
  store: { name: 'The online store', about: 'Six developers and 3,000 orders a day. An hour of failed payments costs real money.', budget: 15, risks: ['page', 'weekend', 'data', 'rule', 'traffic', 'silent'], useless: {} },
  bank: { name: 'A bank', about: 'Hundreds of developers, and rules set by law. One wrong balance can make the news.', budget: 22, risks: ['page', 'weekend', 'data', 'rule', 'traffic', 'silent', 'setup', 'alone'], useless: {} },
};

export function judgeNet(teamId, picked) {
  const team = TEAMS[teamId];
  const on = new Set(picked);
  const cost = NET_CHECKS.filter((c) => on.has(c.id)).reduce((sum, c) => sum + c.cost, 0);
  const risks = team.risks.map((id) => ({ ...RISKS[id], id, covered: RISKS[id].needs.every((need) => on.has(need)) }));
  const useful = new Set(team.risks.flatMap((id) => RISKS[id].needs));
  const extra = NET_CHECKS.filter((c) => on.has(c.id) && !useful.has(c.id)).map((c) => ({ ...c, why: team.useless[c.id] || 'None of this team’s main risks need it yet.' }));
  const open = risks.filter((r) => !r.covered);
  return { cost, budget: team.budget, over: cost > team.budget, risks, open, extra, good: !open.length && cost <= team.budget };
}
