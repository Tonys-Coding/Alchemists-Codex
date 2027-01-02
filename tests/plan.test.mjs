import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { tidyJournal } from '../public/js/journal.mjs';
import { makePlan } from '../public/js/plan.mjs';
import { findQuestion, mixedQuestions, oldMistakes } from '../public/js/questions.mjs';
import { useStorage } from './storage.mjs';

const TODAY = '2027-01-01';
const YESTERDAY = '2026-12-31';
const regular = { slug: 'encryption' };
const short = { slug: 'chromium', isShort: true };
const waiting = (n) => Array.from({ length: n }, (_, i) => ({ i }));
const entry = (id, on = TODAY) => ({ id, on, at: '', xp: 0 });
const plan = ({ log = [], day = {}, minutes = 10, due = 0, mistakes = 0, upNext = { topic: regular, lesson: {} } } = {}) =>
  makePlan({
    journal: tidyJournal({ log, days: { [TODAY]: { n: 1, min: 0, ...day } } }, TODAY),
    minutes, upNext, due: waiting(due), mistakes: waiting(mistakes), isShort: (topic) => Boolean(topic.isShort), today: TODAY,
  });
const shape = ({ items }) => items.map((item) => `${item.kind}${item.count ? ` ${item.count}` : ''}${item.kind === 'lesson' ? (item.isWhole ? ' whole' : ` ${item.minutes}`) : ''}`).join(', ');

describe('the day’s plan', () => {
  test('fits the minutes: what is due, then old mistakes, then reading', () => {
    assert.equal(shape(plan({ minutes: 5, due: 5, mistakes: 4 })), 'reviews 2, mistakes 2');
    assert.equal(shape(plan({ minutes: 10, due: 5, mistakes: 4 })), 'reviews 2, mistakes 2, lesson 5');
    assert.equal(shape(plan({ minutes: 20, due: 5, mistakes: 4 })), 'reviews 3, mistakes 2, lesson whole');
    assert.equal(shape(plan({ minutes: 5, due: 1 })), 'reviews 1, lesson 3');
  });

  test('a new learner just reads', () => {
    assert.equal(shape(plan({ minutes: 5 })), 'lesson 5');
    assert.equal(shape(plan({ minutes: 10 })), 'lesson 10');
    assert.equal(shape(plan({ minutes: 20 })), 'lesson whole');
    assert.equal(shape(plan({ minutes: 10, upNext: { topic: short, lesson: {} } })), 'lesson whole', 'a short lesson fits in ten minutes');
  });

  test('with every lesson done there is a mixed quiz', () => {
    const before = plan({ upNext: null });
    assert.equal(shape(before), 'mixed');
    assert.equal(before.isDone, false);
    assert.equal(plan({ upNext: null, log: [entry(`mixed:${TODAY}`)] }).isDone, true);
  });

  test('never holds more than its minutes, give or take the end of a lesson', () => {
    for (const minutes of [5, 10, 20])
      for (let due = 0; due < 6; due += 1)
        for (let mistakes = 0; mistakes < 4; mistakes += 1)
          for (const topic of [regular, short]) {
            const { items } = plan({ minutes, due, mistakes, upNext: { topic, lesson: {} } });
            const sum = items.reduce((total, item) => total + item.minutes, 0);
            assert.ok(items.length && sum <= minutes * 1.35 + 1, `${minutes} minutes, ${due} due, ${mistakes} mistakes came to ${sum}`);
          }
  });

  test('keeps its size while it is being done', () => {
    const halfway = plan({ log: [entry(`review:a/b/1:${TODAY}`)], due: 1, mistakes: 1, day: { again: ['q:1'] } });
    assert.equal(shape(halfway), 'reviews 2, mistakes 2, lesson 5');
    assert.deepEqual(halfway.items.map((item) => item.done ?? null), [1, 1, null]);
    assert.equal(halfway.isStarted, true);
    assert.equal(halfway.isDone, false);
  });

  test('reading counts by the minute, and a finished lesson counts at once', () => {
    const some = plan({ day: { read: { 'a/b/1': 3.4, 'a/b/2': 2 } } });
    assert.deepEqual([some.items[0].read, some.isDone], [5, false]);
    assert.equal(plan({ day: { read: { 'a/b/1': 10 } } }).isDone, true);
    assert.equal(plan({ log: [entry('lesson:a/b/1')] }).isDone, true);
    assert.equal(plan({ log: [entry('lesson:a/b/1', YESTERDAY)] }).isDone, false);
    assert.equal(plan({ minutes: 20, day: { read: { 'a/b/1': 60 } } }).isDone, false, 'a whole lesson has to be finished');
  });

  test('once it is done it stays done, also when the learner picks a longer one', () => {
    const later = plan({ minutes: 20, log: [entry(`plan:${TODAY}`), entry(`review:a/b/1:${TODAY}`)], due: 4 });
    assert.equal(later.isDone, true);
    assert.ok(later.items.every((item) => item.isDone));
  });
});

describe('questions by name', () => {
  const pick = (ask) => ({ kind: 'pick', ask, options: [{ text: 'Yes', isRight: true, why: 'So.' }, { text: 'No', why: 'Not so.' }], why: '' });
  const lesson = (number, completed = false) => ({ number, title: `Lesson ${number}`, completed, hasContent: true, quiz: { questions: [pick(`${number}a`), pick(`${number}b`)] } });
  const topic = { category: 'security', slug: 'encryption', title: 'Encryption', progress: { completed: 0 }, lessons: [lesson(1, true), lesson(2, true), lesson(3)] };
  const workspace = { categories: [{ topics: [topic] }] };

  test('finds them in lessons, quick quizzes, and self-tests', () => {
    assert.equal(findQuestion(workspace, 'security/encryption/2:1').question.ask, '2b');
    assert.equal(findQuestion(workspace, 'security/encryption/2:9'), null);
    assert.equal(findQuestion(workspace, 'gone/course/2:0'), null);
    const quick = findQuestion(workspace, 'quick/encryption:0');
    assert.equal(quick.question.options.filter((option) => option.isRight).length, 1);
    const path = 'security/encryption/capstone/self-test.md';
    assert.equal(findQuestion(workspace, `${path}:0`), null);
    const page = '# Self-test\n\n```quiz\n# pick\nWhich?\n- A | No.\n* B | Yes.\n```\n';
    assert.equal(findQuestion(workspace, `${path}:0`, { [path]: page }).question.ask, 'Which?');
  });

  test('old mistakes are those from earlier days, oldest first, without the ones already tried today', () => {
    const journal = { days: { [TODAY]: { again: ['security/encryption/1:0'] } }, missed: { 'security/encryption/1:0': '2026-12-01', 'security/encryption/2:0': YESTERDAY, 'security/encryption/1:1': '2026-12-20', 'security/encryption/3:0': TODAY, 'gone/x/1:0': YESTERDAY } };
    assert.deepEqual(oldMistakes(journal, workspace, TODAY).map(({ id }) => id), ['security/encryption/1:1', 'security/encryption/2:0']);
  });

  test('a mixed quiz takes turns between finished lessons', () => {
    useStorage();
    for (let i = 0; i < 20; i += 1) {
      const picked = mixedQuestions(workspace, 3).map(({ id }) => id);
      assert.equal(new Set(picked).size, 3);
      assert.ok(picked.every((id) => !id.includes('/3:')), 'not from a lesson that isn’t done');
      assert.equal(new Set(picked.slice(0, 2).map((id) => id.split(':')[0])).size, 2);
    }
    assert.equal(mixedQuestions(workspace, 9).length, 4);
  });
});
