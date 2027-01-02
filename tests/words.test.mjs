/** The word list: which words a lesson explains, and what it says about them. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { describe, test } from 'node:test';
import { findWords } from '../lib/words.mjs';
import { wordLists, wordsOf } from '../public/js/practice.mjs';

const TOPICS = new URL('../topics/', import.meta.url);

describe('Words in a lesson', () => {
  test('a word is taken from the sentence that says what it is', () => {
    const words = findWords('A **token** is a piece of text that a model reads, often a whole word. Some text about nothing.\n\nThe score for this is called the **loss**, and training makes it smaller.');
    assert.deepEqual(words, [
      ['Token', 'A token is a piece of text that a model reads, often a whole word.'],
      ['Loss', 'The score for this is called the loss, and training makes it smaller.'],
    ]);
  });

  test('a sentence that points back brings the one before it, and a very short one the one after', () => {
    assert.deepEqual(findWords('Tests run on every push. This is **continuous integration**.'), [['Continuous integration', 'Tests run on every push. This is continuous integration.']]);
    assert.deepEqual(findWords('A **seal** is wax. It shows that nobody opened the letter.'), [['Seal', 'A seal is wax. It shows that nobody opened the letter.']]);
  });

  test('points inside code don’t end a sentence, and links and code lose their marks', () => {
    const [[word, meaning]] = findWords('A **manifest** is a file such as `app.json` that [the browser](https://example.com) reads first.');
    assert.deepEqual([word, meaning], ['Manifest', 'A manifest is a file such as app.json that the browser reads first.']);
  });

  test('emphasis, labels, headings, tables, and code are no words to learn', () => {
    const text = '## A **heading** is not one\n\nYou should **never** do that in a live system.\n\n- **Speed:** How long do the slowest take?\n\n| A **cell** is in a table |\n\n```\nA **comment** is in the code.\n```\n\n**Step one** is to open the door of the room.';
    assert.deepEqual(findWords(text), []);
  });

  test('every course explains some words, in sentences that fit on a card', async () => {
    for (const course of ['databases/how-databases-work', 'security/encryption', 'artificial-intelligence/modern-ai-concepts', 'software-engineering/shipping-code-safely', 'short-courses/mcp']) {
      const files = await Array.fromAsync(fs.glob(`${course}/lessons/*.md`, { cwd: TOPICS }));
      const found = (await Promise.all(files.map(async (file) => findWords(await fs.readFile(new URL(file, TOPICS), 'utf8'))))).flat();
      assert.ok(found.length >= 2 * files.length, `${course}: ${found.length} words in ${files.length} lessons`);
      for (const [word, meaning] of found) {
        assert.ok(meaning.length <= 320 && /[.!?)”"’]$/.test(meaning), `${word}: ${meaning}`);
        assert.doesNotMatch(`${word} ${meaning}`, /\*\*|`/, word);
      }
    }
  });
});

describe('The word list', () => {
  const detail = (slug, isStarted, words) => ({ category: 'databases', slug, title: slug, lessons: [{ number: 1, title: 'One', completed: isStarted, words }] });
  const courses = wordsOf([
    detail('untouched', false, [['Index', 'An index finds rows.']]),
    detail('begun', true, [['Table', 'A table has rows, and an index can speed it up.'], ['Page', 'A page is a block of a table.'], ['table', 'Said again.']]),
  ]);

  test('courses the learner has begun come first, and a word is there once', () => {
    assert.deepEqual(courses.map(({ detail: { slug }, words }) => [slug, words.map(({ word }) => word)]), [['begun', ['Page', 'Table']], ['untouched', ['Index']]]);
  });

  test('a search finds names before meanings, across all courses', () => {
    const found = [...wordLists(courses, 'table').matchAll(/<summary>([^<]+)</g)].map(([, word]) => word);
    assert.deepEqual(found, ['Table', 'Page']);
    assert.deepEqual([...wordLists(courses, ' INDEX ').matchAll(/<summary>([^<]+)</g)].map(([, word]) => word), ['Index', 'Table']);
    assert.match(wordLists(courses, '<b>'), /No word like “&lt;b&gt;”/);
  });
});
