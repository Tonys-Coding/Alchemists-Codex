/** The Practice page and the hall of labs. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { scanWorkspace } from '../lib/curriculum.mjs';
import { hallCounts, inHallOrder, labsOf, practicePage } from '../public/js/practice.mjs';
import { LAB_NAMES } from '../public/js/sandboxes.mjs';

const TODAY = '2026-12-30';
const nothing = { queue: { due: [], nextDay: null, nextCount: 0 }, mistakes: 0, waiting: 0, cards: false, labs: 0, labCount: 55, today: TODAY };
const mainButtons = (html) =>
  [...html.matchAll(/<a\b([^>]*\bis-primary\b[^>]*)>([^<]+)</g)].map(([, attributes, text]) => [attributes.match(/href="([^"]+)"/)[1], text.trim()]);

describe('The Practice page', () => {
  test('has one main button, and it is for what matters most', () => {
    const due = [{}, {}];
    assert.deepEqual(mainButtons(practicePage({ ...nothing, queue: { due }, mistakes: 3 })), [['#/reviews', 'Start reviewing']]);
    assert.deepEqual(mainButtons(practicePage({ ...nothing, mistakes: 3 })), [['#/mistakes', 'Fix 3 mistakes']]);
    assert.deepEqual(mainButtons(practicePage(nothing)), [['#/mixed', 'Take a mixed quiz']]);
  });

  test('says when the next lessons come back, and where missed questions are', () => {
    const html = practicePage({ ...nothing, queue: { due: [], nextDay: '2026-12-31', nextCount: 2 }, waiting: 1 });
    assert.match(html, /All caught up/);
    assert.match(html, /Next up: 2 lessons tomorrow\./);
    assert.match(html, /1 from today, ready tomorrow/);
    assert.match(practicePage(nothing), /Nothing to review yet/);
  });
});

describe('The hall of labs', () => {
  test('has a door for every lab there is, once, and each leads to its lesson or its course', async () => {
    const { categories } = await scanWorkspace(fileURLToPath(new URL('../topics', import.meta.url)));
    const labs = inHallOrder(labsOf(categories.flatMap(({ topics }) => topics)));
    assert.deepEqual(labs.map(({ name }) => name).sort(), [...LAB_NAMES].sort());
    for (const { name, lesson, file } of labs) assert.ok(lesson || file, name);
    assert.ok(labs.slice(-8).every(({ topic }) => topic.category === 'short-courses'), 'the short courses share the last row');
  });

  test('counts what is finished, in all and in each row', () => {
    const topic = (category, slug, names) => ({ category, slug, title: slug, lessons: [{ number: 1 }], labs: names.map((name) => ({ name, lesson: 1, place: 0 })) });
    const labs = labsOf([topic('short-courses', 'mcp', ['m']), topic('databases', 'big', ['a', 'b']), topic('short-courses', 'cdn', ['c'])]);
    assert.deepEqual(hallCounts(labs, new Set(['a', 'c', 'gone'])), { all: '2 of 4', share: 0.5, rows: ['1 of 2', '1 of 2'] });
  });
});
