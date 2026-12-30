import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { parseLessonMarkdown, scanWorkspace } from '../lib/curriculum.mjs';
import { extractLessonOutline, renderMarkdown } from '../public/js/markdown.mjs';
import {
  addDays,
  buildReviewQueue,
  describeDay,
  firstReview,
  isReview,
  rateReview,
  reviewAfterQuizMiss,
  reviewDay,
} from '../public/js/review.mjs';

const TODAY = '2026-03-10';
const TOPICS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../topics');

describe('Review schedule', () => {
  test('"Got it" on each due day spaces reviews out, up to 60 days', () => {
    let review = firstReview(TODAY);
    assert.equal(review.due, addDays(TODAY, 1));
    for (const gap of [3, 7, 21, 60, 60]) {
      const day = review.due;
      review = rateReview(review, 'solid', day);
      assert.equal(review.due, addDays(day, gap));
    }
  });

  test('"Shaky" repeats the gap and "Missed it" starts over', () => {
    const due = { step: 2, due: TODAY, rating: 'solid', ratedOn: '2026-03-03', previous: null };
    assert.deepEqual([rateReview(due, 'shaky', TODAY).step, rateReview(due, 'shaky', TODAY).due], [2, addDays(TODAY, 7)]);
    assert.deepEqual([rateReview(due, 'missed', TODAY).step, rateReview(due, 'missed', TODAY).due], [0, addDays(TODAY, 1)]);
  });

  test('a lesson that was never scheduled can be rated', () => {
    assert.equal(rateReview(null, 'missed', TODAY).due, addDays(TODAY, 1));
    assert.equal(rateReview(null, 'shaky', TODAY).due, addDays(TODAY, 1));
    assert.equal(rateReview(null, 'solid', TODAY).due, addDays(TODAY, 3));
  });

  test('rating again the same day replaces the first rating instead of adding to it', () => {
    const due = { step: 1, due: TODAY, rating: 'solid', ratedOn: '2026-03-07', previous: null };
    const once = rateReview(due, 'solid', TODAY);
    assert.deepEqual(rateReview(once, 'solid', TODAY), once);
    assert.deepEqual(rateReview(rateReview(due, 'missed', TODAY), 'solid', TODAY), once);
  });

  test('reviewing early cannot lengthen the gap, but forgetting still resets it', () => {
    const later = { step: 3, due: addDays(TODAY, 10), rating: 'solid', ratedOn: '2026-02-27', previous: null };
    for (const rating of ['solid', 'shaky']) {
      const review = rateReview(later, rating, TODAY);
      assert.deepEqual([review.step, review.due], [3, later.due]);
    }
    assert.equal(rateReview(later, 'missed', TODAY).due, addDays(TODAY, 1));
  });

  test('a missed quiz question brings the lesson back tomorrow', () => {
    const later = { step: 3, due: addDays(TODAY, 10), rating: 'solid', ratedOn: '2026-02-27', previous: null };
    const review = reviewAfterQuizMiss(later, TODAY);
    assert.deepEqual([review.step, review.due], [0, addDays(TODAY, 1)]);
    assert.equal(rateReview(review, 'solid', review.due).due, addDays(review.due, 3));
  });

  test('every review the schedule makes is one it accepts back from storage', () => {
    let review = firstReview(TODAY);
    for (const rating of ['solid', 'solid', 'missed', 'shaky', 'solid']) {
      assert.equal(isReview(JSON.parse(JSON.stringify(review))), true);
      review = rateReview(review, rating, review.due);
    }
    for (const bad of [null, {}, 'x', { step: 9, due: TODAY }, { step: 0, due: 'soon' }, { step: 0.5, due: TODAY }, { step: 0, due: TODAY, previous: { step: 0 } }]) {
      assert.equal(isReview(bad), false, JSON.stringify(bad));
    }
  });

  test('day arithmetic crosses months, leap days, and clock changes', () => {
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    for (let i = 0; i < 366; i += 1) {
      const day = addDays('2026-01-01', i);
      assert.equal(describeDay(addDays(day, 1), day), 'tomorrow', day);
      assert.equal(describeDay(addDays(day, 3), day), 'in 3 days', day);
    }
    assert.equal(describeDay(addDays(TODAY, -4), TODAY), 'today');
  });

  test('only studied lessons are scheduled', () => {
    const lesson = (extra) => ({ number: 1, hasContent: true, completed: false, review: null, ...extra });
    assert.equal(reviewDay(lesson(), TODAY), null, 'not studied');
    assert.equal(reviewDay(lesson({ completed: true }), TODAY), TODAY, 'sealed before reviews existed');
    assert.equal(reviewDay(lesson({ completed: true, hasContent: false }), TODAY), null, 'nothing to review');
    assert.equal(reviewDay(lesson({ review: firstReview(TODAY) }), TODAY), null, 'sealed, then reopened without a rating');
    assert.equal(reviewDay(lesson({ review: rateReview(null, 'solid', TODAY) }), TODAY), addDays(TODAY, 3), 'rated but not sealed');
  });

  test("today's queue starts with the longest overdue, then names the next day", () => {
    const lesson = (number, due) => ({ number, hasContent: true, completed: true, review: { step: 0, due } });
    const topics = [
      { slug: 'a', lessons: [lesson(1, TODAY), lesson(2, addDays(TODAY, 2)), lesson(3, addDays(TODAY, 9))] },
      { slug: 'b', lessons: [lesson(1, addDays(TODAY, -5)), lesson(2, addDays(TODAY, 2))] },
    ];
    const queue = buildReviewQueue(topics, TODAY);
    assert.deepEqual(queue.due.map(({ topic, lesson: { number } }) => `${topic.slug}${number}`), ['b1', 'a1']);
    assert.deepEqual([queue.nextDay, queue.nextCount], [addDays(TODAY, 2), 2]);
    assert.deepEqual(buildReviewQueue([], TODAY), { due: [], nextDay: null, nextCount: 0 });
  });
});

describe('Model answers', () => {
  const lesson = (ending) => `# 📍 Lesson 1 of 2 — Title\n\n## Definition & Framing\n\nBody.\n\n${ending}`;
  const endings = {
    'a heading': ['## Active Recall Check\n\nWhy?\n\n## Model Answer\n\nSECRET one.\n\nSECRET two.\n', 'SECRET one.\n\nSECRET two.'],
    'bold labels': ['**Active Recall Check:** Why?\n\n**Model Answer:** SECRET one.\n', 'SECRET one.'],
    'plain labels': ['Active Recall Check: Why?\nModel Answer: SECRET one.', 'SECRET one.'],
    'Windows line endings': ['## Active Recall Check\r\n\r\nWhy?\r\n\r\n## Model Answer\r\n\r\nSECRET one.\r\n', 'SECRET one.'],
    'a later section': ['## Active Recall Check\n\nWhy?\n\n### Model Answer\n\nSECRET one.\n\n## Further Reading\n\nMore.\n', 'SECRET one.'],
    'code comments in the answer': ['## Active Recall Check\n\nWhy?\n\n## Model Answer\n\n```python\n# SECRET\n```\n\nSECRET end.', '```python\n# SECRET\n```\n\nSECRET end.'],
  };

  for (const [name, [ending, expected]] of Object.entries(endings)) {
    test(`is separated from the question and hidden from the scroll with ${name}`, () => {
      const markdown = lesson(ending);
      const parsed = parseLessonMarkdown(markdown);
      assert.equal(parsed.activeRecallPrompt, 'Why?');
      assert.equal(parsed.modelAnswer, expected);
      assert.doesNotMatch(renderMarkdown(markdown, { stripActiveRecall: true }), /SECRET|Model Answer/);
      assert.doesNotMatch(JSON.stringify(extractLessonOutline(markdown)), /Model Answer/);
    });
  }

  test('does not leak through an empty question or a sentence that mentions one', () => {
    const empty = parseLessonMarkdown(lesson('## Active Recall Check\n\n## Model Answer\n\nSECRET.\n'));
    assert.deepEqual([empty.activeRecallPrompt, empty.modelAnswer], ['', 'SECRET.']);
    const mention = parseLessonMarkdown(lesson('## Active Recall Check\n\nModel answers vary. Why?\n'));
    assert.deepEqual([mention.activeRecallPrompt, mention.modelAnswer], ['Model answers vary. Why?', '']);
  });

  test('a code comment in the question does not cut it short', () => {
    const { activeRecallPrompt } = parseLessonMarkdown(lesson('## Active Recall Check\n\n```python\n# setup\nprint(1)\n```\n\nWhat prints?\n'));
    assert.match(activeRecallPrompt, /# setup\nprint\(1\)\n```\n\nWhat prints\?$/);
  });

  test('every written lesson in the library ends with a quiz, or with a question and a model answer', async () => {
    const { categories } = await scanWorkspace(TOPICS_DIR);
    const lessons = categories.flatMap((c) => c.topics).flatMap((t) => t.lessons.map((l) => ({ ...l, topic: t.slug })))
      .filter((l) => l.hasContent); // A new course can list its lessons before they are written.
    assert.ok(lessons.length > 0);
    const incomplete = lessons.filter((l) => !l.quiz && (!l.activeRecallPrompt || !l.modelAnswer)).map((l) => `${l.topic} ${l.number}`);
    assert.deepEqual(incomplete, []);
  });
});
