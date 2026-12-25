import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { retrieve } from '../public/js/ai-sandboxes.mjs';

describe('RAG lab retrieval', () => {
  const questions = [
    ['Can I get money back for an unused item?', 'refunds'],
    ['What are your support hours?', 'hours'],
    ['When is support open?', 'hours'],
    ['How long does shipping take?', 'shipping'],
    ['How long is the warranty?', 'warranty'],
  ];
  for (const [question, expected] of questions) {
    test(`ranks the ${expected} note first for "${question}"`, () => {
      const [best, second] = retrieve(question);
      assert.equal(best.id, expected);
      assert.ok(best.score > second.score, `${best.score} should beat ${second.score}`);
    });
  }

  test('scores every note 0 when the library does not cover the question', () => {
    assert.ok(retrieve('What is the capital of France?').every((note) => note.score === 0));
  });
});
