import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { describe, test } from 'node:test';
import { scanWorkspace } from '../lib/curriculum.mjs';
import { QUIZ_BLOCK, faultIn, findQuiz, isClose, parseQuiz, questionsForReview, ratingFor } from '../public/js/quiz-text.mjs';
import { LAB_NAMES } from '../public/js/sandboxes.mjs';
import { fileURLToPath } from 'node:url';

const TOPICS = new URL('../topics/', import.meta.url);

describe('Reading a quiz', () => {
  const quiz = parseQuiz(`title: Four kinds

# pick
Which one?
- Not me | Because.
* Me | Because yes.

# order
In what order?
1. One
2. Two
3. Three
= Counting.

# guess
How many?
scale: 1 to 1000 log
unit: keys
answer: 25
within: 4
= Few.

# line
Which line?
| a = 1
> b = 2
= That one.

# riddle
Nobody knows this kind.
`);

  test('reads all four kinds, and leaves out what it does not know', () => {
    assert.equal(quiz.title, 'Four kinds');
    assert.deepEqual(quiz.questions.map((q) => q.kind), ['pick', 'order', 'guess', 'line']);
    assert.deepEqual(quiz.questions[0].options[1], { text: 'Me', why: 'Because yes.', isRight: true });
    assert.deepEqual(quiz.questions[1].steps, ['One', 'Two', 'Three']);
    assert.deepEqual([quiz.questions[2].low, quiz.questions[2].high, quiz.questions[2].isLog], [1, 1000, true]);
  });

  test('a question nobody could answer is left out', () => {
    const { questions } = parseQuiz('# pick\nTwo right?\n* A | a\n* B | b\n\n# order\nToo short?\n1. A\n2. B\n\n# guess\nNo answer?\nscale: 1 to 10\n');
    assert.deepEqual(questions, []);
    assert.deepEqual(findQuiz('No quiz here.').questions, []);
  });

  test('an estimate is close or not on its own kind of scale', () => {
    const [, , guess] = quiz.questions;
    assert.deepEqual([6, 7, 100, 101].map((value) => isClose(guess, value)), [false, true, true, false]);
    assert.deepEqual([7, 8, 12, 13].map((value) => isClose({ answer: 10, within: 2, isLog: false }, value)), [false, true, true, false]);
  });

  test('the score becomes a review rating', () => {
    assert.deepEqual([[5, 5], [3, 5], [2, 5], [4, 5]].map(([right, total]) => ratingFor(right, total)), ['solid', 'shaky', 'missed', 'shaky']);
  });

  test('a review brings back what was missed, or else takes turns', () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ ask: String(i) }));
    const places = (review) => questionsForReview(five, review).map((q) => q.index);
    assert.deepEqual(places({ step: 0, missed: [1, 4] }), [1, 4]);
    assert.deepEqual(places({ step: 0 }), [0, 1, 2]);
    assert.deepEqual(places({ step: 1 }), [3, 4, 0]);
  });
});

/** Courses with a form of their own are held to the rules that keep them from all feeling the same. */
describe('Courses with a form of their own', async () => {
  const { categories } = await scanWorkspace(fileURLToPath(TOPICS));
  const folders = await Promise.all(
    categories.flatMap((c) => c.topics.map(async (t) => {
      const folder = new URL(`${c.slug}/${t.slug}/`, TOPICS);
      const { form } = JSON.parse(await fs.readFile(new URL('meta.json', folder), 'utf8'));
      const names = (await fs.readdir(new URL('lessons/', folder))).filter((name) => name.endsWith('.md')).sort();
      const lessons = await Promise.all(names.map(async (name) => ({ name, text: await fs.readFile(new URL(`lessons/${name}`, folder), 'utf8') })));
      return { slug: t.slug, folder, form, lessons };
    }))
  );
  const courses = folders.filter((course) => course.form);

  for (const { slug, folder, form, lessons } of courses) {
    test(`${slug}: the course keeps its plain name`, () => assert.equal(form.name, undefined));

    test(`${slug}: every lesson ends with 3 to 5 whole questions, and wrong answers explain themselves`, () => {
      for (const { name, text } of lessons) {
        const written = text.match(QUIZ_BLOCK)?.[1].match(/^# /gm)?.length;
        const { title, questions } = findQuiz(text);
        assert.ok(title, name);
        assert.equal(questions.length, written, `${name} has a question with a fault in it`);
        assert.ok(questions.length >= 3 && questions.length <= 5, name);
        for (const question of questions) {
          assert.equal(faultIn(question), '');
          const reasons = question.kind === 'pick' ? question.options.map((option) => option.why) : [question.why];
          assert.ok(reasons.every(Boolean), `${name}: ${question.ask}`);
        }
      }
    });

    test(`${slug}: the longest answer is not usually the right one`, () => {
      const picks = lessons.flatMap(({ text }) => findQuiz(text).questions).filter((question) => question.kind === 'pick');
      const givenAway = picks.filter(({ options }) => {
        const right = options.find((option) => option.isRight).text.length;
        return options.every((option) => option.isRight || option.text.length < right * 0.8);
      });
      assert.ok(givenAway.length <= picks.length / 4, givenAway.map((question) => question.ask).join('\n'));
    });

    test(`${slug}: no two lessons share a heading, and neighbors are built differently`, () => {
      const headings = lessons.flatMap(({ text }) => [...text.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^## (.+)$/gm)].map((match) => match[1]));
      assert.equal(new Set(headings).size, headings.length);
      assert.deepEqual(headings.filter((heading) => /gotcha|misconception|how to read|active recall|recap/i.test(heading)), []);
      // The outline of a lesson: its headings and set pieces, in order, without their words.
      const outline = (text) => [...text.matchAll(/^(##) |^```(\w+)\n/gm)].map((match) => match[1] || match[2]).join(' ');
      lessons.slice(1).forEach(({ name, text }, i) => assert.notEqual(outline(text), outline(lessons[i].text), name));
    });

    test(`${slug}: every lesson teaches: it defines its terms, shows them in a table or in code, and has one lab at most`, () => {
      for (const { name, text } of lessons) {
        assert.ok(text.match(/\*\*[^*\n]+\*\*/g).length >= 5, `${name} defines too little`);
        assert.match(text, /^```(js|json|dockerfile|yaml)$|^\|[-| ]+\|$/m, name);
        assert.ok((text.match(/^```sandbox$/gm) || []).length <= 1, name);
      }
    });

    test(`${slug}: the course page says what every lesson teaches, and every page goes by the same name everywhere`, async () => {
      const entries = form.locks || form.drawers || form.wheels || form.stops || form.lessons;
      assert.equal(entries.length, lessons.length);
      for (const [i, { art, teaches, takeaway }] of entries.entries()) assert.ok(art && teaches && takeaway, `lesson ${i + 1}`);
      if (form.sections) assert.equal(form.sections.reduce((sum, section) => sum + section.lessons, 0), lessons.length);
      for (const [page, name] of [[form.ending.file, form.ending.name], ...Object.entries(form.pages)]) {
        assert.equal((await fs.readFile(new URL(page, folder), 'utf8')).split('\n')[0], `# ${name}`);
      }
    });
  }

  test('Encryption, Databases, Modern AI, and Shipping Code Safely are among them, each with a course page of its own kind', () => {
    const kinds = courses.filter(({ form }) => form.kind !== 'slate').map(({ slug, form }) => [slug, form.kind]);
    for (const slug of ['encryption', 'how-databases-work', 'modern-ai-concepts', 'shipping-code-safely']) assert.ok(kinds.some(([name]) => name === slug), slug);
    assert.equal(new Set(kinds.map(([, kind]) => kind)).size, kinds.length);
  });

  test('every lab named in a course with a form of its own exists', () => {
    for (const { lessons } of courses) {
      for (const { name, text } of lessons) {
        for (const [, type] of text.matchAll(/^```sandbox\ntype: (\S+)/gm)) assert.ok(LAB_NAMES.includes(type), `${name}: ${type}`);
      }
    }
  });
});
