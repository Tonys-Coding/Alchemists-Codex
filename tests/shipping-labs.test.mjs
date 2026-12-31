import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BROKEN_PRICES, Bisect, CHAIN, CHAIN_BUGS, DAY, GOOD_ORDER, JOBS, PEOPLE_PER_HOUR, RENAME, Rollout,
  accepts, answerTimes, caughtBy, changeColumn, checkoutTotal, clock, codeWorksAt, compareServices, falseAlarm, fixedWait,
  getsThrough, harm, luck, placeOrder, priceAfterCode, reachOf, runPipeline, runSpan, threeWay, waitUntil,
} from '../public/js/shipping-engine.mjs';

/** The models behind the labs have to agree with the numbers in the lessons. */

const orders = (items) => (items.length ? items.flatMap((item, i) => orders(items.toSpliced(i, 1)).map((rest) => [item, ...rest])) : [[]]);

test('lesson 1: a discount can cost more, and a change reaches what depends on it', () => {
  const pays = (off, basis) => checkoutTotal(5200, off, { basis }).total;
  assert.deepEqual([pays(0, 'after'), pays(10, 'after'), pays(10, 'before')], [5200, 5380, 4680]);
  for (let off = 0; off <= 30; off += 1) assert.ok(pays(off, 'before') <= 5200, `${off}% off`);

  const reach = (part) => reachOf(part).flat().toSorted();
  assert.deepEqual(reach('receipt'), []);
  assert.deepEqual(reach('shipping'), ['charge', 'receipt', 'total']);
  assert.deepEqual(reach('prices'), ['cart', 'charge', 'discount', 'receipt', 'search', 'shipping', 'total']);
});

test('lesson 2: each input in the table catches what the table says', () => {
  assert.deepEqual([6400, 2000, 1999, 2555].map(priceAfterCode), [5760, 1800, 1999, 2299]);
  assert.ok(caughtBy(6400).includes('flat'));
  assert.ok(caughtBy(1999).includes('open'));
  assert.ok(caughtBy(2555).includes('cents'));
  assert.ok(caughtBy(14_000).includes('cap'));
  assert.ok(!caughtBy(10_000).includes('flat'), '$100 can’t tell 10% from $10');
  const showsTheEdge = Array.from({ length: 14_001 }, (_, cents) => cents).filter((cents) => caughtBy(cents).includes('edge'));
  assert.deepEqual(showsTheEdge, [2000], 'only exactly $20 shows it');
  const all = [1999, 2000, 2555, 14_000].flatMap(caughtBy);
  for (const { id } of BROKEN_PRICES) assert.ok(all.includes(id), id);
});

test('lesson 3: a test sees only what it runs, and ten prices don’t need ten browsers', () => {
  const spans = CHAIN.flatMap((_, from) => CHAIN.slice(from).map((_piece, i) => [from, from + i]));
  const quickest = (bug) => spans.filter((span) => runSpan(span, bug).fails).toSorted((a, b) => runSpan(a).ms - runSpan(b).ms)[0];
  assert.deepEqual(quickest('rule'), [2, 2]);
  assert.deepEqual(quickest('units'), [3, 4]);
  assert.deepEqual(quickest('code'), [1, 2]);
  assert.deepEqual(Object.keys(CHAIN_BUGS).filter((bug) => !runSpan([0, 4], bug).fails), [], 'the whole app shows all of them');

  const [browser, unit] = [runSpan([0, 4], null).ms, runSpan([2, 2], null).ms];
  assert.deepEqual([browser * 10, browser + unit * 10].map((ms) => Number((ms / 1000).toFixed(1))), [31, 3.1]);
});

test('lesson 4: the code ends with the last second, and the contract shows where the fake is too kind', () => {
  assert.deepEqual([DAY - 1, DAY].map(codeWorksAt), [true, false]);
  const differs = (limits) => compareServices(limits).filter(({ fake, real }) => fake !== real).map(({ cents }) => cents);
  assert.deepEqual(differs({ least: 0, most: Infinity }), [10, 49, 150_000_000]);
  assert.deepEqual(differs({ least: 50, most: 99_999_999 }), []);
  assert.equal(accepts(30, { least: 50, most: 99_999_999 }), false);
});

test('lesson 5: a small rate adds up, and waiting for the answer beats waiting for a time', () => {
  assert.deepEqual([1, 100].map((tests) => Math.round(falseAlarm(tests, 0.01) * 100)), [1, 63]);
  const times = answerTimes();
  const slowest = Math.max(...times);
  assert.equal(fixedWait(times, slowest).failed, 0);
  assert.ok(fixedWait(times, 200).failed > 0, 'a short wait misses slow answers');
  assert.equal(waitUntil(times, 3000).failed, 0);
  assert.ok(waitUntil(times, 3000).total < fixedWait(times, slowest).total / 3, 'a high limit costs nothing');
});

test('lesson 6: three versions, compared as in the table', () => {
  const merged = threeWay(['a', 'b', 'c', 'd', 'e'], ['a', 'B', 'c', 'D', 'E1'], ['a', 'b', 'C', 'D', 'E2']);
  assert.deepEqual(merged.map(({ take }) => take), ['same', 'mine', 'theirs', 'both', 'conflict']);
  assert.deepEqual(merged.map(({ text }) => text), ['a', 'B', 'C', 'D', null]);
});

test('lesson 7: the browser may say what it wants, and not what that costs', () => {
  const cheat = { items: [{ id: 'lamp', count: 2 }], total: 1 };
  assert.equal(placeOrder(cheat).charged, 1);
  assert.equal(placeOrder(cheat, { ownPrices: true }).charged, 8000);
  const negative = { items: [{ id: 'lamp', count: -1 }], total: 0 };
  assert.ok(placeOrder(negative, { ownPrices: true }).charged < 0, 'own prices alone aren’t enough');
  assert.equal(placeOrder(negative, { ownPrices: true, checksItems: true }).refused, true);
});

test('lesson 8: the three arrangements take what the table says, and only a full gate holds', () => {
  const needs = Object.keys(JOBS);
  const time = (lanes, isCached) => clock(runPipeline({ lanes, needs, isCached }).release.end);
  const side = [['lint', 'unit'], ['browser'], ['build']];
  assert.deepEqual([time([needs]), time(side), time(side, true)], ['4:45', '3:40', '3:05']);

  for (const fails of needs.filter((id) => JOBS[id].isCheck)) {
    assert.equal(runPipeline({ lanes: side, needs, fails }).release, null, fails);
    assert.ok(runPipeline({ lanes: side, needs: needs.filter((id) => id !== fails && id !== 'unit'), fails }).release, `nobody waits for ${fails}`);
  }
  const told = (lane) => runPipeline({ lanes: [lane], needs, fails: 'lint' }).toldAt;
  assert.ok(told(['lint', 'unit', 'browser', 'build']) < told(['browser', 'unit', 'lint', 'build']));
});

test('lesson 9: the verdict is never wrong, and small groups can’t show a small drop', () => {
  assert.deepEqual([1, 5, 25, 100].map((share) => (PEOPLE_PER_HOUR * share) / 100), [20, 100, 500, 2000]);
  assert.deepEqual([20, 100, 500, 2000].map((people) => Math.round(luck(people) * 100)), [21, 10, 4, 2]);
  assert.ok(Math.abs(luck(400) * 2 - luck(100)) < 1e-9, 'half the range takes four times as many');

  for (const [id, truth] of [['crash', 'worse'], ['worse', 'worse'], ['fine', 'fine']]) {
    for (const share of [1, 5, 25]) {
      const release = new Rollout(id);
      for (let hour = 0; hour < 100 && release.verdict() !== truth; hour += 1) {
        release.hour(share);
        assert.ok(['unclear', truth].includes(release.verdict()), `${id} at ${share}% after ${release.hours} hours`);
      }
      assert.equal(release.verdict(), truth, `${id} at ${share}%`);
    }
  }
  const [crash, worse] = ['crash', 'worse'].map((id) => new Rollout(id));
  for (const release of [crash, worse]) release.hour(1);
  assert.deepEqual([crash.verdict(), worse.verdict()], ['worse', 'unclear'], '20 people show a crash, and not a small drop');
});

test('lesson 11: the steps keep the way back open for as long as the table says', () => {
  assert.equal(changeColumn(RENAME, 1).problem, '');
  assert.notEqual(changeColumn(RENAME, 1, 0).problem, '', 'after a rename, the old code finds nothing');

  const both = ['old', 'new'];
  const table = [[both, ['old'], 'old'], [both, both, 'old'], [both, both, 'old'], [both, both, 'new'], [both, ['new'], 'new'], [['new'], ['new'], 'new']];
  table.forEach(([columns, saves, reads], i) => {
    const now = changeColumn(GOOD_ORDER, i + 1);
    assert.deepEqual([now.columns, now.code.saves, now.code.reads, now.problem], [columns, saves, reads, ''], `step ${i + 1}`);
    const canReturn = Array.from({ length: i + 1 }, (_, to) => !changeColumn(GOOD_ORDER, i + 1, to).problem);
    if (i < 4) assert.ok(canReturn.every(Boolean), `after step ${i + 1}, every earlier version works`);
    else assert.equal(canReturn[0], false, `after step ${i + 1}, the first version doesn’t`);
  });
  assert.deepEqual(orders(GOOD_ORDER).filter((order) => !changeColumn(order, 6).problem), [GOOD_ORDER], 'there is one order that works');
});

test('lesson 12: getting faster can be worth more than another check', () => {
  assert.equal(24 - getsThrough(['tests', 'review']).length, 19);
  assert.equal(harm(['tests', 'review']).total, 1200);
  assert.equal(harm(['tests', 'review'], { notice: true, undo: true }).total, 50);
  assert.ok(harm(['tests', 'review'], { notice: true, undo: true }).hours <= 15);
  assert.ok(harm(['tests', 'review', 'staging', 'gradual']).total > 50, 'all four checks without a quick way back do worse');
});

test('final challenge: five tests are enough for 32 changes, and ten for 1,000', () => {
  for (const [count, most] of [[32, 5], [1000, 10]]) {
    for (let culprit = 1; culprit <= count; culprit += 1) {
      const search = new Bisect(count, culprit);
      while (!search.found) search.test(Math.floor((search.good + search.bad) / 2));
      assert.equal(search.found, culprit);
      assert.ok(search.tests <= most, `${search.tests} tests for change ${culprit}`);
    }
  }
});
