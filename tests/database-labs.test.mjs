import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BPlusTree, COLUMNS, COPIES, CUSTOMERS, CheckoutMachine, FACTS, LEVELS, LsmStore, PAGES, PageCache, RACE_STEPS, SCAN_COST, SHARDS, StoreRace, TABLE, TOMBSTONE,
  alwaysMeets, indexCost, leaveCall, meetsNewest, pagesFor, pagesTouched, placeOf, planQuery, readTwice, runQuery, splitOrders, valuesFor, writeQuery,
} from '../public/js/database-engine.mjs';

test('lesson 3: every column has one home, and the lesson’s four tables are all used', () => {
  assert.deepEqual([...new Set(Object.values(FACTS).map((fact) => fact.home))].sort(), ['customers', 'order_items', 'orders', 'products']);
  assert.equal(FACTS.paid.home, 'order_items', 'the price paid stays with the order');
  assert.equal(FACTS.price.home, 'products');
});

test('lesson 4: the query gives the totals the lesson shows, and is written the way it runs', () => {
  const all = { left: true, where: true, group: true, sort: true };
  assert.deepEqual(runQuery(all).map(({ name, orders, total }) => [name, orders, total]), [['Ana', 2, 76], ['Dev', 1, 40], ['Chloe', 0, 0]]);
  assert.ok(!runQuery().some((row) => row.name === 'Chloe'), 'a plain join drops customers without orders');
  assert.equal(runQuery().length, 5);
  assert.equal(runQuery({ left: true }).length, 6);
  // No pair of customer and order is lost or counted twice by grouping.
  assert.deepEqual(runQuery({ group: true }).flatMap((row) => row.from).sort(), runQuery().flatMap((row) => row.from).sort());
  const sql = writeQuery(all).join('\n');
  assert.ok(['SELECT', 'LEFT JOIN', 'WHERE', 'GROUP BY', 'ORDER BY'].every((word, i, words) => !i || sql.indexOf(word) > sql.indexOf(words[i - 1])));
  assert.doesNotMatch(writeQuery().join('\n'), /LEFT|WHERE|GROUP|ORDER BY/);
  assert.equal(CUSTOMERS.length, 4);
});

test('lesson 5: each layout is good at one of the two questions', () => {
  const count = (layout, question) => pagesFor(layout, question).length;
  assert.deepEqual([count('rows', 'one'), count('rows', 'all'), count('columns', 'one'), count('columns', 'all')], [1, PAGES, COLUMNS.length, 2]);
  for (const layout of ['rows', 'columns']) {
    const places = Array.from({ length: 16 }, (_, row) => COLUMNS.map((_c, column) => placeOf(layout, row, column))).flat();
    assert.equal(new Set(places.map(({ page, slot }) => `${page}/${slot}`)).size, 64, 'no two values share a place');
    assert.ok(places.every(({ page }) => page < PAGES));
  }
  assert.equal(valuesFor('one').length, COLUMNS.length);
});

test('lesson 5: a cache keeps what was used last, and a scan bigger than it pushes its own pages out', () => {
  const cache = new PageCache(2);
  assert.deepEqual([1, 2, 1, 3, 2].map((page) => cache.fetch(page)), [
    { isHit: false, dropped: null }, { isHit: false, dropped: null }, { isHit: true, dropped: null }, { isHit: false, dropped: 2 }, { isHit: false, dropped: 1 },
  ]);
  const missesOnSecondRun = (size) => {
    const pages = new PageCache(size);
    const run = () => pagesFor('rows', 'all').filter((page) => !pages.fetch(page).isHit).length;
    run();
    return run();
  };
  assert.equal(missesOnSecondRun(PAGES - 1), PAGES);
  assert.equal(missesOnSecondRun(PAGES), 0);
});

test('lesson 6: the tree stays sorted, balanced, and complete while it grows', () => {
  const tree = new BPlusTree(4);
  const keys = [];
  for (let i = 0; i < 300; i += 1) {
    const key = (i * 7919) % 997;
    assert.equal(tree.insert(key).added, true);
    keys.push(key);
  }
  assert.equal(tree.insert(keys[0]).added, false, 'no duplicates');
  const sorted = [...keys].sort((a, b) => a - b);
  const levels = tree.levels();
  assert.deepEqual(levels.at(-1).flatMap((leaf) => leaf.keys), sorted);
  assert.ok(levels.flat().every((node) => node.keys.length <= 4));
  assert.ok(levels.slice(0, -1).flat().every((node) => !node.leaf), 'every leaf is on the bottom level');
  for (const key of keys) {
    const { found, path } = tree.find(key);
    assert.ok(found);
    assert.equal(path.length, levels.length);
  }
  assert.equal(tree.find(998).found, false);
  assert.deepEqual(tree.range(sorted[100], 40).keys, sorted.slice(100, 140));
});

test('lesson 7: the newest entry wins, deletes hide old values, and merging keeps the answers', () => {
  const store = new LsmStore(3);
  store.set(1001, 'packed');
  store.set(1002, 'packed');
  assert.equal(store.set(1003, 'packed'), true, 'the third entry fills the memtable');
  store.set(1001, 'shipped');
  store.delete(1002);
  store.set(1004, 'packed');
  assert.deepEqual(store.get(1003).checked, ['Memtable', 'File 2', 'File 1']);
  assert.equal(store.get(1001).value, 'shipped');
  assert.equal(store.get(1002).deleted, true);
  assert.ok(store.files[0].entries.some(([key, value]) => key === 1002 && value === TOMBSTONE), 'deleting writes something');
  assert.deepEqual(store.compact(), { before: 6, after: 3 });
  assert.equal(store.get(1001).value, 'shipped');
  assert.equal(store.get(1003).checked.length, 2);
  assert.equal(store.get(1002).found, false);
});

test('lesson 8: the planner matches the numbers measured on a real PostgreSQL, and can be misled', () => {
  assert.equal(SCAN_COST, 20_834);
  const share = (percent) => (TABLE.rows * percent) / 100;
  assert.ok(Math.abs(indexCost(21) - 85.69) < 10, 'one customer');
  assert.ok(Math.abs(pagesTouched(share(0.5)) - 3800) < 100, 'half a percent of the rows is on nearly half of the pages');
  assert.equal(planQuery({ actual: share(3) }).usesIndex, true);
  assert.equal(planQuery({ actual: share(60) }).usesIndex, false);
  // Where the two costs meet, somewhere past half of the table.
  const meets = Array.from({ length: 100 }, (_, i) => i + 1).find((percent) => !planQuery({ actual: share(percent) }).usesIndex);
  assert.ok(meets > 45 && meets < 60, `${meets}%`);
  for (let percent = 1; percent <= 100; percent += 1) assert.ok(planQuery({ actual: share(percent) }).isBest, 'with good statistics it is always right');
  assert.equal(planQuery({ actual: share(85), expected: share(0.1) }).isBest, false);
});

test('lesson 9: with the log, a crash at any moment leaves all of a change or none of it', () => {
  for (let steps = 1; steps <= 5; steps += 1) {
    const machine = new CheckoutMachine({ log: true });
    for (let i = 0; i < steps; i += 1) machine.step();
    const { confirmed } = machine;
    machine.cutPower();
    assert.equal(machine.step(), false, 'nothing runs without power');
    const { makesSense, promiseKept } = machine.restart();
    assert.ok(makesSense && promiseKept, `crash after step ${steps}`);
    assert.equal(machine.disk.order, confirmed);
  }
});

test('lesson 9: without the log, a crash can leave half of a change, or lose one that was confirmed', () => {
  const crashAfter = (steps) => {
    const machine = new CheckoutMachine({ log: false });
    for (let i = 0; i < steps; i += 1) machine.step();
    machine.cutPower();
    return machine.restart();
  };
  assert.equal(crashAfter(3).promiseKept, false);
  assert.equal(crashAfter(4).makesSense, false);
});

/** Every possible way in which two shoppers can take turns. */
function allRaces(strategy) {
  const results = [];
  const play = (moves) => {
    const race = new StoreRace(strategy);
    for (const who of moves) race.step(who);
    if (race.finished) return results.push(race);
    assert.ok(moves.length < 20, `${strategy} never finishes`);
    for (const who of ['ana', 'ben']) {
      // Asking a waiting shopper to move again changes nothing, so skip those branches.
      if (race.shoppers[who].state === 'ready') play([...moves, who]);
    }
  };
  play([]);
  return results;
}

test('lesson 10: only "read, then write" can sell the last lamp twice, whatever the timing', () => {
  assert.ok(allRaces('read-write').some((race) => race.oversold));
  assert.ok(allRaces('read-write').some((race) => !race.oversold), 'it hides when nobody overlaps');
  for (const strategy of ['lock', 'atomic']) {
    for (const race of allRaces(strategy)) {
      assert.equal(race.orders.length, 1, strategy);
      assert.equal(race.stock, 0, strategy);
    }
  }
});

test('lesson 10: opposite lock orders can deadlock, one side always gets through, and one order for both never does', () => {
  const races = allRaces('deadlock');
  assert.ok(races.some((race) => race.deadlocked));
  assert.ok(races.some((race) => !race.deadlocked));
  for (const race of races) {
    const states = Object.values(race.shoppers).map((shopper) => shopper.state);
    assert.ok(states.includes('done'));
    assert.equal(states.includes('cancelled'), race.deadlocked);
    assert.deepEqual(race.locks, {});
  }
  assert.ok(allRaces('ordered').every((race) => !race.deadlocked));
  assert.ok(Object.values(RACE_STEPS).every((steps) => steps.ana.length === steps.ben.length));
});

test('lesson 11: the levels behave like the real PostgreSQL used for the lesson', () => {
  const [committed, repeatable, serializable] = LEVELS;
  const prices = (level, commitAt) => readTwice(level, commitAt).map((read) => read.price);
  assert.deepEqual(prices(committed, 50), [40, 45], 'a non-repeatable read');
  for (const level of [repeatable, serializable]) assert.deepEqual(prices(level, 50), [40, 40]);
  for (const level of LEVELS) {
    assert.deepEqual(prices(level, 10), [45, 45], 'before both reads');
    assert.deepEqual(prices(level, 90), [40, 40], 'after both reads');
  }
  assert.deepEqual(LEVELS.map((level) => leaveCall(level, 10).onCall), [0, 0, 1], 'write skew');
  for (const level of LEVELS) {
    for (const later of [-40, 40]) assert.deepEqual([leaveCall(level, later).overlaps, leaveCall(level, later).onCall], [false, 1]);
  }
});

test('lesson 12: a read is sure to meet the newest value exactly when the numbers overlap', () => {
  const groups = (size) => Array.from({ length: 2 ** COPIES }, (_, bits) => Array.from({ length: COPIES }, (_x, i) => i).filter((i) => bits & (1 << i))).filter((group) => group.length === size);
  for (let written = 1; written <= COPIES; written += 1) {
    for (let asked = 1; asked <= COPIES; asked += 1) {
      const isSure = groups(written).every((w) => groups(asked).every((r) => meetsNewest(w, r)));
      assert.equal(alwaysMeets(written, asked), isSure, `W ${written}, R ${asked}`);
    }
  }
});

test('lesson 12: only the customer spreads the work and keeps each customer’s orders together', () => {
  const good = ['date', 'country', 'order', 'customer'].filter((key) => splitOrders(key).isEven && splitOrders(key).historyShards === 1);
  assert.deepEqual(good, ['customer']);
  assert.equal(splitOrders('date').busiestPct, 100);
  assert.equal(splitOrders('order').historyShards, SHARDS);
});
