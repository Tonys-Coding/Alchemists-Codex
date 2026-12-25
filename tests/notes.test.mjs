import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { getTopicDetail, scanWorkspace } from '../lib/curriculum.mjs';
import { createAppServer } from '../server.mjs';

const REVIEW = { step: 1, due: '2026-03-13', rating: 'solid', ratedOn: '2026-03-10', previous: null };

describe('Saving notes and reviews', () => {
  let topicsDir;
  let server;
  let url;

  before(async () => {
    topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-notes-'));
    await fs.mkdir(path.join(topicsDir, 'databases/course/lessons'), { recursive: true });
    await fs.writeFile(path.join(topicsDir, 'databases/course/lessons/01-one.md'), '📍 Lesson 1 of 1 — One\n\n## Active Recall Check\n\nWhy?\n');
    server = createAppServer({ topicsDir });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}/api/topics/databases/course/notes`;
  });

  after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(topicsDir, { recursive: true, force: true });
  });

  const save = (body) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  test('a review keeps the written answer, and an answer keeps the review', async () => {
    await save({ lessonNumber: 1, answer: 'First answer' });
    await save({ reviews: { 1: REVIEW } });
    await save({ lessonNumber: 1, answer: 'Second answer' });
    await save({ selfTestNote: 'Self-test' });

    const { notes, lessons } = await getTopicDetail(topicsDir, 'databases', 'course');
    assert.equal(notes.lessons['1'].answer, 'Second answer');
    assert.equal(notes.selfTest, 'Self-test');
    assert.deepEqual(lessons[0].review, REVIEW);

    const [listed] = (await scanWorkspace(topicsDir)).categories[0].topics[0].lessons;
    assert.deepEqual([listed.savedAnswer, listed.review], ['Second answer', REVIEW]);
  });

  test('saves that arrive together all land', async () => {
    const numbers = Array.from({ length: 20 }, (_, i) => i + 1);
    await Promise.all(
      numbers.flatMap((n) => [save({ lessonNumber: n, answer: `Answer ${n}` }), save({ reviews: { [n]: REVIEW } })])
    );
    const { notes } = await getTopicDetail(topicsDir, 'databases', 'course');
    assert.deepEqual(numbers.filter((n) => notes.lessons[n]?.answer !== `Answer ${n}` || !notes.reviews[n]), []);
  });

  test('a malformed review is refused and changes nothing', async () => {
    const before = await getTopicDetail(topicsDir, 'databases', 'course');
    for (const reviews of [{ 1: { step: 99, due: '2026-03-13' } }, { 1: { step: 0, due: 'soon' } }, { x: REVIEW }]) {
      assert.equal((await save({ reviews })).status, 400);
    }
    assert.deepEqual((await getTopicDetail(topicsDir, 'databases', 'course')).notes, before.notes);
    assert.equal((await save({ reviews: { 1: REVIEW } })).status, 200, 'a refused save does not block the next one');
  });

  test('a hand-edited review that makes no sense is ignored', async () => {
    const notesPath = path.join(topicsDir, 'databases/course/notes.json');
    const notes = JSON.parse(await fs.readFile(notesPath, 'utf8'));
    await fs.writeFile(notesPath, JSON.stringify({ ...notes, reviews: { 1: { step: 2, due: 'next week' } } }));
    const { lessons } = await getTopicDetail(topicsDir, 'databases', 'course');
    assert.equal(lessons[0].review, null);
  });
});

describe('Saving on the published site', () => {
  test('reviews and answers are kept in the browser, side by side', async () => {
    const stored = new Map();
    const topic = {
      category: 'databases',
      categoryLabel: 'Databases',
      slug: 'course',
      title: 'Course',
      lessons: [{ number: 1, title: 'One', hasContent: true, completed: false, modelAnswer: 'Because.', review: null }],
      notes: { lessons: {}, selfTest: '' },
    };
    globalThis.location = { hostname: 'example.github.io' };
    globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ topics: { 'databases/course': topic }, files: {} });
    try {
      const { api } = await import('../public/js/api.mjs');
      await api.saveNote('databases', 'course', { lessonNumber: 1, answer: 'My answer' });
      await api.saveReview('databases', 'course', 1, REVIEW);
      await api.setLessonStatus('databases', 'course', 1, true);

      const detail = await api.getTopic('databases', 'course');
      assert.equal(detail.notes.lessons['1'].answer, 'My answer');
      assert.deepEqual(detail.lessons[0].review, REVIEW);
      const [listed] = (await api.getWorkspace()).categories[0].topics[0].lessons;
      assert.deepEqual(
        [listed.savedAnswer, listed.review, listed.completed, listed.modelAnswer],
        ['My answer', REVIEW, true, 'Because.']
      );
    } finally {
      globalThis.fetch = realFetch;
      delete globalThis.location;
      delete globalThis.localStorage;
    }
  });
});
