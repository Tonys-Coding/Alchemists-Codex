import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BPlusTree,
  CheckoutMachine,
  GROWTH_ROUNDS,
  LEVELS,
  LsmStore,
  PageCache,
  RACE_STEPS,
  ReplicaPair,
  StoreRace,
  buildQuery,
  createDesign,
  familyWork,
  indexCost,
  planQuery,
  playIsolation,
  runAccident,
  scanCost,
  splitOrders,
} from '../public/js/database-engine.mjs';

test('lesson 1: every accident hurts the file and none of them hurts the database', () => {
  for (const accident of ['race', 'crash', 'bad']) {
    assert.equal(runAccident('file', accident).ok, false, accident);
    const { ok, orders } = runAccident('database', accident);
    assert.equal(ok, true, accident);
    assert.deepEqual(orders.slice(0, 2).map((o) => o.id), [1001, 1002]);
  }
  assert.ok(!runAccident('file', 'race').orders.some((o) => o.id === 1003), 'Ana’s order is overwritten');
  assert.equal(runAccident('file', 'crash').orders, null, 'half a file cannot be read');
});

test('lesson 2: every family gives the same answer, and only the work differs', () => {
  const families = ['relational', 'key-value', 'document', 'wide-column', 'graph'];
  const expected = {
    page: '1 × Lamp, 2 × Mug, total $64',
    history: '1003, 1001',
    totals: 'Lamp 2, Mug 5, Desk 1',
    similar: 'Desk',
  };
  for (const [question, answer] of Object.entries(expected)) {
    for (const family of families) assert.equal(familyWork(family, question).answer, answer, `${family}/${question}`);
  }
  assert.equal(familyWork('document', 'page').count, 1);
  assert.equal(familyWork('key-value', 'history').who, 'Your code');
  assert.deepEqual(families.filter((f) => familyWork(f, 'similar').fit === 'good'), ['graph']);
});

test('lesson 3: the big table contradicts itself and forgets Ben, separate tables do neither', () => {
  const flat = createDesign('flat');
  const separate = createDesign('separate');
  for (const design of [flat, separate]) {
    design.changeEmail();
    design.cancelBensOrder();
  }
  assert.equal(flat.emailsOf('Ana').length, 2);
  assert.equal(flat.emailsOf('Ben').length, 0);
  assert.equal(flat.addChloe(), false);
  assert.equal(separate.emailsOf('Ana').length, 1);
  assert.equal(separate.emailsOf('Ben').length, 1);
  assert.equal(separate.addChloe(), true);
});

test('lesson 4: the query builder gives the totals the lesson shows', () => {
  const { rows } = buildQuery({ join: 'left', lisbon: true, group: true, sort: true });
  assert.deepEqual(rows, [
    { name: 'Ana', orders: 2, total: 76 },
    { name: 'Dev', orders: 1, total: 40 },
    { name: 'Chloe', orders: 0, total: 0 },
  ]);
  assert.ok(!buildQuery({ join: 'inner' }).rows.some((r) => r.name === 'Chloe'));
  assert.equal(buildQuery({ join: 'inner' }).rows.length, 5);
});

test('lesson 5: a warm cache avoids the disk, and each layout wins at something', () => {
  const cache = new PageCache(8);
  assert.equal(cache.run('row', 'one').reads, 1);
  assert.equal(cache.run('row', 'one').reads, 0);
  assert.equal(new PageCache(8).run('row', 'average').reads, 48);
  assert.equal(new PageCache(8).run('column', 'average').reads, 6);
  assert.equal(new PageCache(8).run('column', 'one').reads, 8);
  const small = new PageCache(8);
  small.run('row', 'average');
  assert.equal(small.run('row', 'average').reads, 48, 'a scan bigger than the cache pushes its own pages out');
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
  const from = sorted[100];
  assert.deepEqual(tree.range(from, 40).keys, sorted.slice(100, 140));
});

test('lesson 7: the newest entry wins, deletes hide old values, and merging keeps the answers', () => {
  const store = new LsmStore(3);
  store.set(1001, 'packed');
  store.set(1002, 'packed');
  assert.equal(store.set(1003, 'packed'), true, 'the third entry flushes');
  store.set(1001, 'shipped');
  store.delete(1002);
  store.set(1004, 'packed');
  assert.deepEqual(store.get(1003).checked, ['Memtable', 'File 2', 'File 1']);
  assert.equal(store.get(1001).value, 'shipped');
  assert.equal(store.get(1002).deleted, true);
  assert.deepEqual(store.compact(), { before: 6, after: 3 });
  assert.equal(store.get(1001).value, 'shipped');
  assert.equal(store.get(1003).checked.length, 2);
  assert.equal(store.get(1002).found, false);
});

test('lesson 8: the planner matches the real PostgreSQL numbers and can be misled', () => {
  assert.equal(scanCost(1_000_000), 20_834);
  const plan = (actualPct, statsPct = actualPct) => planQuery({ rows: 1_000_000, actualPct, statsPct, hasIndex: true });
  assert.equal(plan(0.1).useIndex, true, 'refunded orders');
  assert.equal(plan(99.9).useIndex, false, 'shipped orders');
  assert.equal(plan(0.0024).useIndex, true, 'one customer');
  assert.ok(indexCost(1_000_000, 24) < 120);
  const stale = plan(30, 0.01);
  assert.equal(stale.rightChoice, false);
  assert.ok(stale.realCost > stale.bestCost);
  assert.equal(plan(30).rightChoice, true);
});

test('lesson 9: with the log on, a crash at any moment leaves a store that makes sense', () => {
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

test('lesson 9: with the log off, a crash after "confirmed" breaks the store', () => {
  const crashAfter = (steps) => {
    const machine = new CheckoutMachine({ log: false });
    for (let i = 0; i < steps; i += 1) machine.step();
    machine.cutPower();
    return machine.restart();
  };
  assert.equal(crashAfter(3).promiseKept, false);
  assert.equal(crashAfter(4).makesSense, false);
});

/** Every possible way to interleave two shoppers. */
function allOrders(strategy) {
  const results = [];
  const play = (moves) => {
    const race = new StoreRace(strategy);
    for (const who of moves) race.step(who);
    if (race.finished) return results.push(race);
    assert.ok(moves.length < 20, `${strategy} never finishes`);
    for (const who of ['ana', 'ben']) {
      const { state } = race.shoppers[who];
      // Asking a waiting shopper to move again changes nothing, so skip those branches.
      if (state === 'ready') play([...moves, who]);
    }
  };
  play([]);
  return results;
}

test('lesson 10: only "read, then write" can sell the last lamp twice, whatever the timing', () => {
  assert.ok(allOrders('read-write').some((race) => race.oversold));
  assert.ok(allOrders('read-write').some((race) => !race.oversold), 'it hides when nobody overlaps');
  for (const strategy of ['lock', 'atomic']) {
    for (const race of allOrders(strategy)) {
      assert.equal(race.orders.length, 1, strategy);
      assert.equal(race.stock, 0, strategy);
    }
  }
});

test('lesson 10: opposite lock orders can deadlock, and one side always gets through', () => {
  const races = allOrders('deadlock');
  assert.ok(races.some((race) => race.deadlocked));
  assert.ok(races.some((race) => !race.deadlocked));
  for (const race of races) {
    const states = Object.values(race.shoppers).map((s) => s.state);
    assert.ok(states.includes('done'));
    assert.equal(states.includes('cancelled'), race.deadlocked);
    assert.deepEqual(race.locks, {});
  }
  assert.ok(Object.values(RACE_STEPS).every((s) => s.ana.length === s.ben.length));
});

test('lesson 11: the levels behave like the real PostgreSQL server used for the lesson', () => {
  const problems = (situation) => LEVELS.map((level) => playIsolation(situation, level).problem);
  assert.deepEqual(problems('twice'), [true, false, false]);
  assert.deepEqual(problems('lost'), [true, false, false]);
  assert.deepEqual(problems('skew'), [true, true, false]);
});

test('lesson 12: a follower can be behind, and a cut network forces a choice', () => {
  const pair = new ReplicaPair();
  assert.equal(pair.readFollower('refuse').stale, false);
  assert.equal(pair.place(), 1006);
  assert.equal(pair.readFollower('refuse').stale, true);
  pair.connected = false;
  assert.equal(pair.catchUp(), null);
  assert.equal(pair.readFollower('refuse').refused, true);
  assert.equal(pair.readFollower('answer').stale, true);
  pair.connected = true;
  assert.deepEqual(pair.catchUp(), [1006]);
  assert.equal(pair.lag, 0);
});

test('lesson 12: only a hash of the customer is both even and kept together', () => {
  const good = ['date', 'country', 'order', 'customer'].filter((key) => {
    const { even, historyShards } = splitOrders(key);
    return even && historyShards === 1;
  });
  assert.deepEqual(good, ['customer']);
  assert.equal(splitOrders('date').busiestPct, 100);
});

test('lesson 13: every round has one best answer and explains the others', () => {
  assert.equal(GROWTH_ROUNDS.length, 6);
  for (const { title, options } of GROWTH_ROUNDS) {
    assert.equal(options.length, 4, title);
    assert.equal(options.filter((o) => o.best).length, 1, title);
    assert.ok(options.every((o) => o.reply.length > 40), title);
  }
});
