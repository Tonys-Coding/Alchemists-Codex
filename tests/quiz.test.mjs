import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { QUIZ_BANKS } from '../public/js/quiz-banks.mjs';

test('every quiz question is answerable and points at a lesson that exists', async () => {
  const ids = new Set();
  for (const bank of Object.values(QUIZ_BANKS)) {
    const files = await fs.readdir(new URL(`../topics/${bank.category}/${bank.topicSlug}/lessons`, import.meta.url));
    const lessons = new Set(files.map((name) => Number.parseInt(name, 10)));
    for (const question of bank.questions) {
      assert.ok(!ids.has(question.id), `${question.id} is used twice`);
      ids.add(question.id);
      assert.equal(new Set(question.options).size, 4, question.id);
      assert.ok(question.options[question.correctIndex], question.id);
      assert.ok(question.explanation, question.id);
      assert.ok(lessons.has(question.lessonNumber), `${question.id} points at lesson ${question.lessonNumber}`);
    }
  }
});

test('the Chromium quiz asks about every lesson', () => {
  assert.deepEqual(new Set(QUIZ_BANKS.chromium.questions.map((q) => q.lessonNumber)), new Set([1, 2, 3]));
});

test('the databases quiz covers every lesson once', () => {
  const lessons = QUIZ_BANKS.databases.questions.map((q) => q.lessonNumber);
  assert.deepEqual(lessons, Array.from({ length: 13 }, (_, i) => i + 1));
});

test('the shipping quiz covers every lesson once', () => {
  const lessons = QUIZ_BANKS.shipping.questions.map((q) => q.lessonNumber);
  assert.deepEqual(lessons, Array.from({ length: 12 }, (_, i) => i + 1));
});
