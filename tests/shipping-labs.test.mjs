import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AI_ROUNDS,
  BROKEN_VERSIONS,
  BUGS,
  CHANGES,
  FEATURE_BUGS,
  FLAKY_FIXES,
  FLAKY_TESTS,
  GradualRelease,
  Incident,
  NET_CHECKS,
  PIECES,
  PR_SLOTS,
  RELEASES,
  REVIEW_LINES,
  STAGES,
  TEAMS,
  TEST_BUDGET,
  TEST_MENU,
  canComment,
  checkSplit,
  clockTime,
  followBug,
  judgeNet,
  judgeReview,
  releaseCheckout,
  runCheckoutTests,
  runFlaky,
  runPipeline,
  runTestSet,
  tryInput,
} from '../public/js/shipping-engine.mjs';

const subsets = (items) => Array.from({ length: 2 ** items.length }, (_, bits) => items.filter((_item, i) => bits & (1 << i)));
const CHECKS = STAGES.map((s) => s.id).filter((id) => id !== 'live');

test('lesson 1: no single check catches every bug, and finding one later costs more', () => {
  for (const check of CHECKS) assert.ok(BUGS.some((bug) => followBug(bug.id, [check]).foundAt.id === 'live'), check);
  for (const bug of BUGS) {
    assert.equal(followBug(bug.id, []).foundAt.id, 'live');
    assert.notEqual(followBug(bug.id, CHECKS).foundAt.id, 'live', `${bug.id} is caught when every check is on`);
  }
  assert.deepEqual(BUGS.filter((bug) => followBug(bug.id, CHECKS).shoppers).map((b) => b.id), ['slow']);
  const order = (key) => STAGES.map((s) => s[key]);
  for (const key of ['minutes', 'shoppers']) assert.deepEqual(order(key), order(key).toSorted((a, b) => a - b));
});

test('lesson 2: the inputs the lesson suggests expose the bugs it names', () => {
  const caught = (dollars, code) => tryInput(Math.round(dollars * 100), code).results.filter((r) => r.caught).map((r) => r.id);
  assert.deepEqual(caught(100, 'SAVE10'), [], '$100 can’t tell $10 off from 10% off');
  assert.deepEqual(caught(64, 'SAVE10'), ['flat']);
  assert.ok(caught(20, 'SAVE10').includes('edge'));
  assert.ok(caught(25.55, 'SAVE10').includes('rounding'));
  assert.ok(caught(64, ' save10 ').includes('case'));
  assert.deepEqual(caught(64, 'HELLO'), ['unknown']);
  assert.equal(tryInput(2555, 'SAVE10').expected, 2299);
  assert.equal(tryInput(1999, 'SAVE10').expected, 1999);
  for (const { id } of BROKEN_VERSIONS.filter((v) => v.id === 'edge')) {
    for (const cents of [1999, 2001, 6400]) assert.ok(!caught(cents / 100, 'SAVE10').includes(id), 'only exactly $20 exposes the edge');
  }
});

test('lesson 3: catching everything in time takes all three kinds of test', () => {
  const winners = subsets(TEST_MENU.map((t) => t.id)).filter((ids) => runTestSet(ids).good);
  assert.ok(winners.length);
  for (const ids of winners) assert.equal(runTestSet(ids).kinds.length, 3, ids.join());

  const ofKind = (kind) => runTestSet(TEST_MENU.filter((t) => t.kind === kind).map((t) => t.id));
  assert.ok(ofKind('unit').seconds < 1);
  assert.deepEqual(ofKind('unit').missed.map((b) => b.id), ['twice', 'saved', 'button']);
  assert.ok(ofKind('browser').seconds > TEST_BUDGET);
  assert.deepEqual(ofKind('browser').missed.map((b) => b.id), ['twice']);
  assert.equal(runTestSet([]).missed.length, FEATURE_BUGS.length);
});

test('lesson 4: a fake that is too kind hides the bug, and a strict one finds it', () => {
  const run = (payments, skipZero) => runCheckoutTests({ payments, skipZero, clock: 'last' }).green;
  assert.equal(run('simple', false), true);
  assert.equal(releaseCheckout({ skipZero: false }).ok, false);
  for (const payments of ['strict', 'real']) {
    assert.equal(run(payments, false), false, payments);
    assert.equal(run(payments, true), true, payments);
  }
  assert.equal(releaseCheckout({ skipZero: true }).ok, true);
});

test('lesson 5: only the real fix gives 50 out of 50, and retries leave the last lamp broken', () => {
  for (const [id, { cure }] of Object.entries(FLAKY_TESTS)) {
    let once = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      for (const [fix] of FLAKY_FIXES.filter(([f]) => f !== 'retry' && f !== cure)) assert.ok(runFlaky(id, fix, { seed }).failed > 0, `${id} with ${fix}`);
      assert.equal(runFlaky(id, cure, { seed }).failed, 0);
      if (!runFlaky(id, 'none', { seed, times: 1 }).failed) once += 1;
      const again = runFlaky(id, 'retry', { seed });
      assert.ok(again.failed < runFlaky(id, 'none', { seed }).failed || !again.failed);
      assert.equal(again.stillBroken, id === 'lamp');
    }
    assert.ok(once > 20, `${id} passes most of the time when it is run once`);
  }
});

test('lesson 6: the big pull request is 1,068 lines, and good splits follow the lesson’s advice', () => {
  const all = (n) => Object.fromEntries(PIECES.map((p) => [p.id, n]));
  const one = checkSplit(all(1));
  assert.equal(one.requests[0].lines, 1068);
  assert.ok(!one.good && !one.breaks);

  const lesson = checkSplit({ rename: 1, format: 2, column: 3, rules: 4, save: 5, box: 5 });
  assert.ok(lesson.good, JSON.stringify(lesson.requests.map((r) => r.problems)));
  assert.ok(checkSplit({ ...all(1), column: 2 }).breaks, 'the checkout can’t save a code before the column exists');

  let good = 0;
  for (let i = 0; i < PR_SLOTS ** PIECES.length; i += 1) {
    const homes = Object.fromEntries(PIECES.map((p, at) => [p.id, (Math.floor(i / PR_SLOTS ** at) % PR_SLOTS) + 1]));
    const { good: isGood } = checkSplit(homes);
    if (!isGood) continue;
    good += 1;
    assert.ok(homes.column < homes.save && homes.rules <= homes.save && homes.save <= homes.box);
    assert.notEqual(homes.rename, homes.format);
  }
  assert.ok(good > 1, 'there is more than one right answer');
});

test('lesson 7: each “must fix” line is a real bug in code that really runs', async () => {
  const source = REVIEW_LINES.filter((line) => line.mark !== '-').map((line) => line.code).join('\n');
  const { placeOrder } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  const run = async (cart, code) => {
    const seen = { logs: [] };
    const log = console.log;
    console.log = (...parts) => seen.logs.push(parts.join(' '));
    try {
      const db = { findCode: async (c) => (c === 'SAVE10' ? { percentOff: 10 } : undefined), saveOrder: async (_c, _i, total) => { seen.saved = total; } };
      await placeOrder(db, { charge: async (_c, cents) => { seen.charged = cents; } }, { email: 'ana@example.com', card: '4242' }, cart, code);
    } finally {
      console.log = log;
    }
    return seen;
  };
  const honest = await run({ items: ['lamp'], total: 6400 }, 'SAVE10');
  assert.equal((await run({ items: ['lamp'], total: 1 }, 'SAVE10')).charged, 0.9, 'price: the shopper chose it');
  await assert.rejects(run({ items: ['lamp'], total: 6400 }, 'HELLO'), TypeError, 'missing: an unknown code stops the sale');
  assert.match(honest.logs.join(), /4242/, 'private: the card is in the logs');
  assert.deepEqual([honest.charged, honest.saved], [5760, 6400], 'saved: the order doesn’t say what was paid');

  const real = REVIEW_LINES.flatMap((line, i) => (line.must ? [i] : []));
  assert.equal(real.length, 4);
  assert.ok(REVIEW_LINES.filter(canComment).every((line) => line.note));
  assert.ok(judgeReview(Object.fromEntries(real.map((i) => [i, 'must']))).foundAll);
  const blockAll = judgeReview(Object.fromEntries(REVIEW_LINES.flatMap((line, i) => (canComment(line) ? [[i, 'must']] : []))));
  assert.ok(blockAll.foundAll && blockAll.overBlocked.length === 5);
});

test('lesson 8: the times in the table are right, and only a release that waits stops bad changes', () => {
  const time = (parallel, cache) => clockTime(runPipeline({ order: 'quick', gate: 'all', parallel, cache }, 'good').liveAt);
  assert.deepEqual([time(false, false), time(false, true), time(true, false), time(true, true)], ['5:40', '5:05', '4:10', '3:35']);

  for (const id of Object.keys(CHANGES).filter((c) => c !== 'good')) {
    for (const order of ['quick', 'slow']) {
      for (const parallel of [true, false]) {
        const run = (gate) => runPipeline({ order, gate, parallel, cache: false }, id);
        assert.ok(run('nothing').brokenLive, id);
        assert.ok(!run('all').brokenLive && run('all').liveAt === null, id);
        for (const job of run('all').jobs.filter((j) => j.state !== 'skipped')) assert.ok(job.end > job.start, job.name);
      }
    }
  }
  assert.ok(runPipeline({ order: 'quick', gate: 'unit', parallel: true, cache: false }, 'page').brokenLive, 'waiting for some checks isn’t enough');
  const typo = (order) => runPipeline({ order, gate: 'all', parallel: false, cache: false }, 'typo').answerAt;
  assert.ok(typo('quick') < typo('slow'), 'quick checks first means a quicker answer');
});

test('lesson 9: the numbers never point the wrong way, and small groups can’t show a small drop', () => {
  const truth = { A: 'fewer', B: 'fine', C: 'errors' };
  for (const id of Object.keys(RELEASES)) {
    for (const percent of [1, 5, 25, 100]) {
      const release = new GradualRelease(id);
      for (let hour = 0; hour < 60; hour += 1) {
        const verdict = release.watch(percent);
        assert.ok([truth[id], 'unsure', ...(id === 'C' ? ['fewer'] : [])].includes(verdict), `${id} at ${percent}% said ${verdict}`);
      }
      assert.equal(release.verdict(), truth[id], `${id} at ${percent}%`);
    }
  }
  assert.equal(new GradualRelease('A').watch(1), 'unsure', '20 shoppers aren’t enough to see a drop');
  const crash = new GradualRelease('C');
  while (crash.verdict() !== 'errors') crash.watch(1);
  assert.ok(crash.hours <= 3 && crash.lost < 50, `${crash.hours} hours, ${crash.lost} lost`);
  const everyone = new GradualRelease('C');
  everyone.watch(100);
  assert.ok(everyone.lost > 200, 'going to everyone at once costs far more');
});

test('lesson 10: every AI change has evidence to look at and one best answer', () => {
  assert.deepEqual(AI_ROUNDS.map((r) => r.best), ['fix', 'accept', 'reject', 'fix', 'reject', 'accept']);
  for (const round of AI_ROUNDS) {
    assert.equal(round.checks.length, 3, round.title);
    assert.deepEqual(Object.keys(round.replies), ['accept', 'fix', 'reject'], round.title);
  }
  // The first round’s mistake is real: the end date is a day too early.
  const ends = new Date('2026-12-31T00:00:00');
  assert.ok(!(new Date('2026-12-31T12:00:00') < ends));
});

test('lesson 11: a switch is quickest, and rolling back past a renamed column makes it worse', () => {
  const play = (id, actions, options) => {
    const incident = new Incident(id, options);
    for (const action of actions) assert.ok(incident.choose(action), action);
    return incident;
  };
  const quick = play('switch', ['switch']);
  assert.ok(quick.over && quick.minute === 6);
  assert.equal(new Incident('plain').choose('switch'), null, 'there is no switch to turn off');

  const cost = (actions) => play('plain', actions).failed;
  assert.ok(quick.failed < cost(['rollback']) && cost(['rollback']) < cost(['forward']) && cost(['forward']) < cost(['restore']));
  assert.ok(cost(['rollback']) < cost(['wait', 'rollback']));

  const worse = play('rename', ['rollback']);
  assert.ok(worse.madeWorse && worse.rate === 100 && !worse.over);
  assert.ok(play('rename', ['rollback', 'forward']).over);
  const safe = play('rename', ['rollback'], { safeSteps: true });
  assert.ok(safe.over && !safe.madeWorse);
  assert.ok(play('plain', ['restore']).lostOrders > 0);
});

test('lesson 12: each team has a plan that fits, and it matches the lesson’s table', () => {
  const table = {
    solo: ['tests', 'ci', 'rollback', 'backups'],
    store: ['tests', 'ci', 'review', 'gradual', 'alerts', 'rollback', 'backups'],
    bank: NET_CHECKS.map((c) => c.id),
  };
  for (const team of Object.keys(TEAMS)) {
    const good = subsets(NET_CHECKS.map((c) => c.id)).filter((picked) => judgeNet(team, picked).good);
    assert.deepEqual(good.map((ids) => ids.toSorted()), [table[team].toSorted()], team);
  }
  assert.ok(judgeNet('solo', table.bank).over, 'copying the bank doesn’t fit a small site');
});
