import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { describe, test } from 'node:test';
import * as ai from '../public/js/ai-engine.mjs';
import { HANDBOOK, OTHER_STARS, PLANTS, PLANT_NET, STARS, WORD_MAP } from '../public/js/ai-numbers.mjs';

const LESSONS = new URL('../topics/artificial-intelligence/modern-ai-concepts/lessons/', import.meta.url);
/** The lesson has to say exactly what the lab's engine works out, so neither can change alone. */
async function lessonSays(number, ...lines) {
  const name = (await fs.readdir(LESSONS)).find((file) => file.startsWith(String(number).padStart(2, '0')));
  const text = await fs.readFile(new URL(name, LESSONS), 'utf8');
  for (const line of lines) assert.ok(text.includes(line), `lesson ${number} should say: ${line}`);
}
const percent = (part, digits = 0) => `${(part * 100).toFixed(digits)}%`;

describe('What the Modern AI labs work out', { concurrency: true }, () => {
  test('lesson 1: training makes the network less surprised, and using it changes nothing', () => {
    const examples = ai.examplesFrom(PLANTS.split(' '));
    const net = new ai.LetterNet();
    const before = net.loss(examples);
    ai.trainer(net, examples)(300);
    const after = net.loss(examples);
    assert.ok(after < before - 0.5, `${before} to ${after}`);
    const weights = JSON.stringify(net.weights.map((layer) => [...layer]));
    net.write(ai.randomFrom(3));
    assert.equal(JSON.stringify(net.weights.map((layer) => [...layer])), weights);
  });

  test('lesson 2: four joins, with the counts and totals in the table', async () => {
    let words = ai.TOKEN_WORDS.map((word) => [...word]);
    const joins = [];
    const rows = [['i', 'n'], ['in', 'g'], ['r', 'ing'], ['s', 't']].map((pair) => {
      const seen = ai.countPairs(words).find((one) => one.pair.join() === pair.join()).count;
      assert.equal(seen, ai.countPairs(words)[0].count, `${pair} is among the most common pairs`);
      words = words.map((pieces) => ai.joinPair(pieces, pair));
      joins.push(pair);
      return `| \`${pair[0]}\` + \`${pair[1]}\` | ${seen} times | \`${pair.join('')}\` | ${words.flat().length} |`;
    });
    await lessonSays(2, ...rows);
    assert.deepEqual(ai.tokenize('stringing', joins), ['st', 'ring', 'ing']);
    assert.equal(ai.tokenize('zither', joins).length, 6);
  });

  test('lesson 3: without places, both word orders blend to the same numbers', () => {
    const blends = (withPlaces) => [['dog', 'bites', 'man'], ['man', 'bites', 'dog']].map((words) => ai.readLine(words, withPlaces).blend);
    const [one, other] = blends(false);
    one.forEach((number, i) => assert.ok(Math.abs(number - other[i]) < 1e-9));
    assert.ok(ai.closeness(...blends(true)) < 0.5, 'with places, they point in clearly different directions');
  });

  test('lesson 4: the chances of the words after “The kettle is”', async () => {
    const chances = ai.softmax(ai.NEXT_WORDS.map(({ score }) => score));
    assert.ok(Math.abs(chances.reduce((sum, chance) => sum + chance) - 1) < 1e-9);
    await lessonSays(4, ...ai.NEXT_WORDS.slice(0, 2).map(({ word, score }, i) => `| ${word} | ${score.toFixed(1)} | ${percent(chances[i])} |`));
    assert.deepEqual(ai.softmax([1, 3, 2], 0), [0, 1, 0]);
    const kept = ai.keepTop(chances, 0.75);
    assert.equal(kept.filter(Boolean).length, 2);
    assert.ok(Math.abs(kept[0] + kept[1] - 1) < 1e-9);
  });

  test('lesson 6: closeness follows the topic, and a word that isn’t on the map finds its neighbors', async () => {
    const pairs = [['kitten', 'cat'], ['violin', 'piano'], ['nurse', 'doctor'], ['violin', 'hammer'], ['kitten', 'invoice'], ['happy', 'glad'], ['happy', 'sad'], ['happy', 'angry']];
    await lessonSays(6, ...pairs.map(([a, b]) => `| ${a}, ${b} | ${ai.wordCloseness(WORD_MAP, a, b).toFixed(2)} |`));
    const best = WORD_MAP.words.map(([word], i) => [word, WORD_MAP.feline[i]]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    await lessonSays(6, best.map(([word, near]) => `${word} (0.${near})`).join(', '));
  });

  test('lesson 7: only the right cut brings the whole answer to the top', async () => {
    const best = (cuts) => ai.rankPieces(HANDBOOK, 1, ai.cutIntoPieces(cuts, 10))[0];
    const single = best([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const wrong = best([3, 5, 7]);
    const right = best([4, 6]);
    assert.deepEqual([single, wrong, right].map(({ from, to }) => [from, to]), [[5, 5], [4, 5], [5, 6]]);
    await lessonSays(7, `| 5 | ${single.close.toFixed(2)} |`, `| 4–5 | ${wrong.close.toFixed(2)} |`, `| 5–6 | ${right.close.toFixed(2)} |`);
  });

  test('lesson 8: shape first, then permission, then the limit', () => {
    const order = ['shape', 'owner', 'limit'];
    const ask = (name, order_id) => ai.passChecks({ name, input: { order_id } }, order).stoppedBy;
    assert.equal(ask('lookup_order', '1001'), null);
    assert.equal(ask('delete_order', '1001'), 'shape');
    assert.equal(ask('lookup_order', 'my last one'), 'shape');
    assert.equal(ask('lookup_order', '1002'), 'owner');
    assert.equal(ask('refund_order', '1001'), 'limit');
    assert.equal(ask('refund_order', '1003'), null);
    assert.equal(ai.passChecks({ name: 'lookup_order', input: { order_id: 'my last one' } }, ['owner', 'shape', 'limit']).isBroken, true);
  });

  test('lesson 10: tokens of a picture', async () => {
    await lessonSays(10, ...[200, 1000, 1092].map((side) => `| ${side} × ${side} | ${Math.ceil(side / 28)} × ${Math.ceil(side / 28)} | ${ai.pictureTokens(side, side).toLocaleString('en-US')} |`));
  });

  test('lesson 11: training on eight names, measured the way the table shows it', async () => {
    const stars = STARS.split(' ');
    const net = new ai.LetterNet({ weights: ai.unpackWeights(PLANT_NET) });
    const [own, other, plants] = [STARS, OTHER_STARS, PLANTS].map((names) => ai.examplesFrom(names.split(' ')));
    const rows = [];
    for (const passes of [0, 20, 100, 400]) {
      while (net.steps < passes) net.train(own, 0.05);
      rows.push(`| ${passes} | ${[own, other, plants].map((examples) => net.loss(examples).toFixed(2)).join(' | ')} | ${percent(ai.describeWriting(net, stars).copied)} |`);
    }
    await lessonSays(11, ...rows);
  });

  test('lesson 12: how far a test can be off', async () => {
    const between = (cases) => [-1, 1].map((way) => percent(0.8 + way * ai.testError(0.8, cases)));
    await lessonSays(12, ...[50, 100, 400].map((cases) => `| ${cases} | ${between(cases).join(' and ')} |`));
    const runs = Array.from({ length: 2000 }, ((random) => () => ai.runTests(0.8, 50, random))(ai.randomFrom(4)));
    const within = runs.filter((rate) => Math.abs(rate - 0.8) <= ai.testError(0.8, 50)).length / runs.length;
    assert.ok(within > 0.92 && within < 0.98, `${within}`);
  });

  test('lesson 13: a leak needs all three, and a warning only makes it rarer', () => {
    const all = { readsStrangers: true, readsPrivate: true, sendsOut: true };
    assert.equal(ai.attack(all).isLeaked, true);
    for (const missing of Object.keys(all)) assert.equal(ai.attack({ ...all, [missing]: false }).isLeaked, false, missing);
    const random = ai.randomFrom(2);
    const leaks = Array.from({ length: 1000 }, () => ai.attack({ ...all, isWarned: true }, random)).filter(({ isLeaked }) => isLeaked).length;
    assert.ok(leaks > 50 && leaks < 150, `${leaks} of 1000`);
  });

  test('lesson 14: what the order of a prompt saves, and what a router costs', async () => {
    const shown = (number) => number.toLocaleString('en-US');
    const rows = [['clock', 'rules', 'tools', 'examples', 'notes', 'question'], ['rules', 'tools', 'examples', 'notes', 'question', 'clock']].map(ai.priceSecondCall);
    await lessonSays(14, ...rows.map(({ reused, paid }) => `| ${shown(reused)} | ${shown(paid)} |`));
    const requests = ai.makeRequests(60);
    const results = Array.from({ length: 101 }, (_, i) => ai.route(requests, i / 100)).map(({ price, right }) => `| ${percent(price)} | ${percent(right)} |`);
    await lessonSays(14, results[0], results[100]);
    assert.ok(results.includes('| 46% | 98% |') && results.includes('| 28% | 80% |'), results.join('\n'));
  });
});
