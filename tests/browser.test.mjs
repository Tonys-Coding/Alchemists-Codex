import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import { addDays, dayKey } from '../public/js/review.mjs';
import { LAB_COUNT } from '../public/js/sandboxes.mjs';
import { createAppServer } from '../server.mjs';
import { chromePath, launchChrome } from './chrome.mjs';

const SELF_TEST = '#/databases/test-course/file/capstone%2Fself-test.md';

describe('In the browser', { skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
  let chrome;
  let page;
  let server;
  let topicsDir;
  let courseDir;
  let baseUrl;

  before(async () => {
    chrome = await launchChrome();
  });
  after(() => chrome?.close());

  beforeEach(async () => {
    topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-browser-'));
    courseDir = path.join(topicsDir, 'databases/test-course');
    const lesson = (number) =>
      `📍 Lesson ${number} of 2 — Part ${number}\n\n${'## Section\n\nA paragraph of lesson text.\n\n'.repeat(60)}`;
    const files = {
      'meta.json': JSON.stringify({ title: 'Test Course', category: 'databases', familiarity: 'new' }),
      'syllabus.md':
        '# Test Course\n\n| # | Title | Covers | Level | Status |\n|---|---|---|---|---|\n| 1 | Part 1 | A | 🟢 | ⬜ |\n| 2 | Part 2 | B | 🟢 | ⬜ |\n',
      'lessons/01-part-1.md': lesson(1),
      'lessons/02-part-2.md': lesson(2),
      'capstone/self-test.md': '## Self-test\n\n1. Why?\n',
    };
    for (const [name, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(courseDir, name)), { recursive: true });
      await fs.writeFile(path.join(courseDir, name), content);
    }
    server = createAppServer({ topicsDir });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/`;
  });

  afterEach(async () => {
    await page?.close();
    page = null;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(topicsDir, { recursive: true, force: true });
  });

  const isHome = () => Boolean(document.querySelector('[data-guild-home] .gh-plan'));
  const goHome = async () => {
    await page.evaluate(() => document.querySelector('#main-nav [data-tab="today"]').click());
    await page.waitFor(isHome);
  };

  /** Change course files on disk, then wait until the page has heard about it and settled. */
  const changeFilesAndSettle = async (change) => {
    await page.evaluate(async () => {
      const source = new EventSource('/api/events');
      window.workspaceChanged = new Promise((resolve) => source.addEventListener('workspace', resolve, { once: true }));
      await new Promise((resolve) => source.addEventListener('connected', resolve, { once: true }));
    });
    await change();
    await page.evaluate(async () => {
      await window.workspaceChanged;
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
  };

  const typeInto = (selector, text) =>
    page.evaluate(
      (target, value) => {
        const input = document.querySelector(target);
        input.focus();
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      selector,
      text
    );

  test('a pinned idea stays pinned, and the page keeps its place, when the files change', async () => {
    page = await chrome.openPage(`${baseUrl}#/ideas`);
    await page.waitFor(() => Boolean(document.querySelector('[data-act="pin"]')));
    const isPinned = () => document.querySelector('[data-act="pin"]').getAttribute('aria-pressed') === 'true';
    const place = () => page.evaluate(() => Math.round(document.querySelector('[data-act="pin"]').getBoundingClientRect().top));
    await page.evaluate(async () => {
      await Promise.all([document.fonts.ready, ...document.getAnimations().map(({ finished }) => finished)]);
      document.querySelector('[data-act="pin"]').scrollIntoView({ block: 'center' });
    });
    const before = await place();
    await page.evaluate(() => document.querySelector('[data-act="pin"]').click());
    await page.waitFor(isPinned);
    assert.ok(Math.abs((await place()) - before) < 2, 'after the press');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.act), 'pin');
    await changeFilesAndSettle(() => fs.writeFile(path.join(courseDir, 'references.md'), 'new'));
    assert.equal(await page.evaluate(isPinned), true, 'after a file change');
    assert.ok(Math.abs((await place()) - before) < 2, 'after a file change');
  });

  test('a lesson opens at its top, and reopens where the learner left off', async () => {
    const scrollTo = (top) =>
      page.evaluate(async (y) => {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 150));
        return Math.round(window.scrollY);
      }, top);
    const openLesson = async () => {
      await page.evaluate(() => document.querySelector('.gh-plan a[href$="/lesson/1"]').click());
      await page.waitFor(() => Boolean(document.querySelector('#recall-answer-input')));
      return scrollYWhenSettled();
    };
    const scrollYWhenSettled = () =>
      page.evaluate(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return Math.round(window.scrollY);
      });

    page = await chrome.openPage(`${baseUrl}#/ideas`);
    await page.waitFor(() => Boolean(document.querySelector('[data-act="pin"]')));
    assert.ok((await scrollTo(100_000)) > 300, 'the ideas should be scrolled well down');
    await goHome();
    assert.equal(await scrollYWhenSettled(), 0, 'the home page opens at its top');
    assert.equal(await openLesson(), 0);

    assert.equal(await scrollTo(700), 700);
    await goHome();
    assert.equal(await scrollYWhenSettled(), 0);
    assert.equal(await openLesson(), 700);

    await changeFilesAndSettle(() => fs.appendFile(path.join(courseDir, 'lessons/01-part-1.md'), '\nMore.\n'));
    assert.equal(await scrollYWhenSettled(), 700, 'a live update keeps the place');
  });

  describe('capstone self-test', () => {
    const answer = () => document.querySelector('#selftest-answer-input')?.value;
    const savedNotes = async () => JSON.parse(await fs.readFile(path.join(courseDir, 'notes.json'), 'utf8'));

    beforeEach(async () => {
      page = await chrome.openPage(baseUrl + SELF_TEST);
      await page.waitFor(() => Boolean(document.querySelector('#selftest-answer-input')));
    });

    test('typed answers survive a change the page has to redraw for', async () => {
      await page.evaluate(() => (window.originalInput = document.querySelector('#selftest-answer-input')));
      await typeInto('#selftest-answer-input', 'Readers never block writers.');
      await changeFilesAndSettle(async () => {
        await fs.mkdir(path.join(courseDir, 'references'), { recursive: true });
        await fs.writeFile(path.join(courseDir, 'references/new-note.md'), '# New note');
      });
      assert.equal(await page.evaluate(() => window.originalInput.isConnected), false, 'the page should have redrawn');
      assert.equal(await page.evaluate(answer), 'Readers never block writers.');
    });

    test('an unrelated file change leaves the field alone while the learner types', async () => {
      await page.evaluate(() => (window.originalInput = document.querySelector('#selftest-answer-input')));
      await typeInto('#selftest-answer-input', 'Half an ans');
      await changeFilesAndSettle(() => fs.appendFile(path.join(courseDir, 'lessons/02-part-2.md'), '\nMore.\n'));
      assert.equal(await page.evaluate(() => document.activeElement === window.originalInput), true);
      assert.equal(await page.evaluate(answer), 'Half an ans');
    });

    test('answers save on their own and count as one note', async () => {
      const written = () => JSON.parse(localStorage.getItem('codex-journal-v1')).log.filter((entry) => entry.id.startsWith('note:')).length;
      const isSaved = () => document.querySelector('#selftest-save-status').textContent === 'Saved';
      await typeInto('#selftest-answer-input', 'First draft');
      await page.waitFor(isSaved);
      assert.equal((await savedNotes()).selfTest, 'First draft');
      assert.equal(await page.evaluate(written), 1);

      await typeInto('#selftest-answer-input', 'Second draft');
      await page.waitFor(isSaved);
      assert.equal((await savedNotes()).selfTest, 'Second draft');
      assert.equal(await page.evaluate(written), 1);
    });

    test('leaving right after typing still saves', async () => {
      await typeInto('#selftest-answer-input', 'Typed, then left');
      await goHome();
      assert.equal((await savedNotes()).selfTest, 'Typed, then left');
    });
  });

  describe('the parts of a scroll, beside it', () => {
    const LESSON = '#/databases/how-databases-work/lesson/6';
    const openLesson = async () => {
      await fs.cp(new URL('../topics/databases/how-databases-work', import.meta.url), path.join(topicsDir, 'databases/how-databases-work'), { recursive: true });
      page = await chrome.openPage(`${baseUrl}${LESSON}`);
      await page.waitFor(() => document.querySelectorAll('.part-link').length > 3);
    };
    const current = () => page.evaluate(() => document.querySelector('.part-link[aria-current]')?.textContent.replace(/\s+/g, ' ').trim());
    const toggle = () => page.evaluate(() => document.querySelector('#btn-toggle-parts').click());

    test('lists every section, the lab, and the quiz, and there is no strip of parts across the top', async () => {
      await openLesson();
      const seen = await page.evaluate(() => ({
        list: [...document.querySelectorAll('.part-name')].map((el) => el.textContent),
        sections: [...document.querySelectorAll('.prose > h2[id]:not(:first-child)')].map((el) => el.textContent.trim()),
        isBeside: document.querySelector('#parts').getBoundingClientRect().left >= document.querySelector('.prose').getBoundingClientRect().right,
        isAbove: Boolean(document.querySelector('.scroll-toc-bar, .scroll-toc-pill')),
      }));
      const labAt = seen.list.findIndex((name) => name.startsWith('Lab: '));
      assert.ok(labAt > 0, 'the lab stands between the sections, where it is in the scroll');
      assert.equal(seen.list.at(-1), 'Quiz');
      assert.deepEqual(seen.list.filter((name, i) => i !== labAt && name !== 'Quiz'), seen.sections);
      assert.deepEqual([seen.isBeside, seen.isAbove], [true, false]);
    });

    test('jumps to a part, and follows the reader', async () => {
      await openLesson();
      assert.match(await current(), /^1 /);
      await page.evaluate(() => document.querySelectorAll('.part-link')[3].click());
      await page.waitFor(() => {
        const { top } = document.getElementById(document.querySelectorAll('.part-link')[3].dataset.jumpSec).getBoundingClientRect();
        return top >= 0 && top < 200;
      });
      const jumped = await current();
      assert.equal(jumped, await page.evaluate(() => document.querySelectorAll('.part-link')[3].textContent.replace(/\s+/g, ' ').trim()));
      await new Promise((resolve) => setTimeout(resolve, 800));
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      await page.waitFor(() => document.querySelector('.part-link[aria-current]').textContent.trim().endsWith('Quiz'));
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitFor(() => /^\s*1\s/.test(document.querySelector('.part-link[aria-current]').textContent));
    });

    test('folds up, gives the room to the text, and stays that way', async () => {
      await openLesson();
      const look = () =>
        page.evaluate(() => ({
          width: Math.round(document.querySelector('#parts').getBoundingClientRect().width),
          isOpen: document.querySelector('#btn-toggle-parts').getAttribute('aria-expanded'),
        }));
      const open = await look();
      await toggle();
      await page.waitFor((before) => document.querySelector('#parts').getBoundingClientRect().width < before / 2, open.width);
      const folded = await look();
      assert.deepEqual([open.isOpen, folded.isOpen], ['true', 'false']);
      // The numbers still work.
      await page.evaluate(() => document.querySelectorAll('.part-link')[2].click());
      await page.waitFor(() => window.scrollY > 200);
      await page.evaluate(() => { location.hash = location.hash.replace(/6$/, '7'); });
      await page.waitFor(() => document.querySelector('.prose')?.textContent.includes('LSM') && document.querySelectorAll('.part-link').length > 3);
      assert.deepEqual(await look(), folded, 'in the next lesson too');
      await toggle();
      await page.waitFor((before) => Math.round(document.querySelector('#parts').getBoundingClientRect().width) === before, open.width);
    });

    test('on a narrow window, the list opens over the page and closes after a jump', async () => {
      await openLesson();
      await page.setSize({ width: 1000, height: 720, isPhone: false });
      const isOpen = () => page.evaluate(() => document.querySelector('.parts-list').getClientRects().length > 0);
      await page.waitFor(() => !document.querySelector('.parts-list').getClientRects().length);
      await toggle();
      assert.equal(await isOpen(), true);
      await page.evaluate(() => document.querySelectorAll('.part-link')[2].click());
      await page.waitFor(() => window.scrollY > 200);
      assert.equal(await isOpen(), false);
    });
  });

  test('lesson recall notes still save on their own', async () => {
    page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
    await page.waitFor(() => Boolean(document.querySelector('#recall-answer-input')));
    await typeInto('#recall-answer-input', 'Recalled');
    await page.waitFor(() => document.querySelector('#recall-save-status').textContent === 'Saved');
    const notes = JSON.parse(await fs.readFile(path.join(courseDir, 'notes.json'), 'utf8'));
    assert.equal(notes.lessons['1'].answer, 'Recalled');
  });

  describe('reviews', () => {
    const today = dayKey();
    const readNotes = async (dir = courseDir) => JSON.parse(await fs.readFile(path.join(dir, 'notes.json'), 'utf8'));
    const earnedXp = () => JSON.parse(localStorage.getItem('codex-journal-v1')).log.reduce((sum, entry) => sum + entry.xp, 0);
    const click = (selector) => page.evaluate((target) => document.querySelector(target).click(), selector);
    const pageText = () => document.querySelector('.gh-page').textContent.replace(/\s+/g, ' ');
    const openPractice = async (hash = '#/practice') => {
      page = await chrome.openPage(`${baseUrl}${hash}`);
      await page.waitFor(() => Boolean(document.querySelector('.gh-page h1')));
    };
    const isPractice = () => Boolean(document.querySelector('.gh-first'));

    beforeEach(async () => {
      for (const [number, name] of [[1, '01-part-1'], [2, '02-part-2']]) {
        await fs.appendFile(
          path.join(courseDir, `lessons/${name}.md`),
          `## Active Recall Check\n\nQuestion ${number}?\n\n## Model Answer\n\nSecret ${number}.\n`
        );
      }
    });

    test('a lesson hides its model answer until asked, and rating keeps the written note', async () => {
      page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
      await page.waitFor(() => Boolean(document.querySelector('#btn-reveal-answer')));
      const mainText = () => document.querySelector('#main-content').textContent;
      assert.match(await page.evaluate(mainText), /Question 1\?/);
      assert.doesNotMatch(await page.evaluate(mainText), /Secret 1|Model Answer\s*Secret/);

      await typeInto('#recall-answer-input', 'My own words');
      await click('#btn-reveal-answer');
      assert.match(await page.evaluate(mainText), /Secret 1/);
      await click('[data-recall-rating="solid"]');
      await page.waitFor(() => document.querySelector('[data-recall-rating="solid"]').getAttribute('aria-pressed') === 'true');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.recallRating), 'solid');
      assert.match(await page.evaluate(mainText), /Next review in 3 days/);
      await page.waitFor(() => document.querySelector('#recall-save-status').textContent === 'Saved');

      const notes = await readNotes();
      assert.equal(notes.lessons['1'].answer, 'My own words');
      assert.equal(notes.reviews['1'].due, addDays(today, 3));

      const xp = await page.evaluate(earnedXp);
      await click('[data-recall-rating="missed"]');
      await page.waitFor(() => document.querySelector('[data-recall-rating="missed"]').getAttribute('aria-pressed') === 'true');
      assert.equal((await readNotes()).reviews['1'].due, addDays(today, 1), 'a second rating replaces the first');
      assert.equal(await page.evaluate(earnedXp), xp, 'and earns no more XP');

      await click('[data-jump-lesson="2"]');
      await page.waitFor(() => document.querySelector('.sage-riddle').textContent.includes('Question 2?'));
      assert.doesNotMatch(await page.evaluate(mainText), /Secret 2/, 'the next lesson starts hidden');
    });

    test('Practice shows a rating given a moment ago in the lesson', async () => {
      page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
      await page.waitFor(() => Boolean(document.querySelector('#btn-reveal-answer')));
      const text = await page.evaluate(async () => {
        const until = async (selector) => {
          while (!document.querySelector(selector)) await new Promise((resolve) => setTimeout(resolve, 5));
          return document.querySelector(selector);
        };
        document.querySelector('#btn-reveal-answer').click();
        document.querySelector('[data-recall-rating="solid"]').click();
        await until('[data-recall-rating="solid"][aria-pressed="true"]');
        document.querySelector('[data-tab="practice"]').click();
        return (await until('.gh-first')).textContent;
      });
      assert.match(text, /All caught up.*Next up: 1 lesson in 3 days/s);
    });

    test('sealing a lesson books its first review for tomorrow', async () => {
      page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
      await page.waitFor(() => Boolean(document.querySelector('#btn-toggle-lesson-done')));
      await click('#btn-toggle-lesson-done');
      await page.waitFor(() => document.querySelector('#recall-check').textContent.includes('Next review tomorrow'));
      assert.deepEqual((await readNotes()).reviews['1'], { step: 0, due: addDays(today, 1) });
      await click('[data-tab="practice"]');
      await page.waitFor(isPractice);
      assert.match(await page.evaluate(pageText), /All caught up.*Next up: 1 lesson tomorrow/);
    });

    test('reviews are answered one at a time, and remembered', async () => {
      const reviews = {
        1: { step: 0, due: today },
        2: { step: 1, due: addDays(today, -2), rating: 'solid', ratedOn: addDays(today, -5), previous: null },
      };
      await fs.writeFile(path.join(courseDir, 'notes.json'), JSON.stringify({ lessons: { 2: { answer: 'Note two' } }, reviews }));
      const syllabus = path.join(courseDir, 'syllabus.md');
      await fs.writeFile(syllabus, (await fs.readFile(syllabus, 'utf8')).replaceAll('⬜', '✅'));

      await openPractice();
      assert.match(await page.evaluate(pageText), /2 lessons to review/);
      await click('.gh-first .is-primary');
      await page.waitFor(() => document.querySelector('h1').textContent === 'Review 1 of 2');
      assert.match(await page.evaluate(pageText), /Question 2\?/, 'longest overdue first');
      assert.doesNotMatch(await page.evaluate(pageText), /Secret 2/);
      await click('[data-act="turn-card"]');
      await page.waitFor(() => Boolean(document.querySelector('.gh-answer')));
      assert.match(await page.evaluate(pageText), /Secret 2\./);

      await click('[data-recall-rating="solid"]');
      await page.waitFor(() => document.querySelector('h1').textContent === 'Review 2 of 2');
      assert.match(await page.evaluate(pageText), /Question 1\?/);
      assert.doesNotMatch(await page.evaluate(pageText), /Secret 1/);

      // The save comes back as a file change, which must not redraw the page under the learner.
      const staysPut = async () => {
        await page.evaluate(async () => {
          window.shell = document.querySelector('.gh-page');
          await new Promise((resolve) => setTimeout(resolve, 700));
        });
        return page.evaluate(() => window.shell.isConnected);
      };
      assert.equal(await staysPut(), true);
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');

      await click('[data-act="turn-card"]');
      await page.waitFor(() => Boolean(document.querySelector('.gh-answer')));
      await click('[data-recall-rating="missed"]');
      await page.waitFor(() => Boolean(document.querySelector('.gh-notice')));
      assert.match(await page.evaluate(pageText), /All caught up\s*2 lessons reviewed\. Next up: 1 lesson tomorrow/);
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');

      const saved = (await readNotes()).reviews;
      assert.deepEqual([saved['1'].due, saved['2'].due], [addDays(today, 1), addDays(today, 7)]);
      assert.equal((await readNotes()).lessons['2'].answer, 'Note two');
      assert.equal(await staysPut(), true, 'the second save leaves the page alone just like the first');
    });

    test('a rating given while a file change is loading is not undone by it', async () => {
      const notesFile = path.join(courseDir, 'notes.json');
      const notes = JSON.stringify({ lessons: {}, reviews: { 1: { step: 0, due: today }, 2: { step: 0, due: addDays(today, -1) } } });
      await fs.writeFile(notesFile, notes);
      const syllabus = path.join(courseDir, 'syllabus.md');
      await fs.writeFile(syllabus, (await fs.readFile(syllabus, 'utf8')).replaceAll('⬜', '✅'));
      await openPractice('#/reviews');
      assert.match(await page.evaluate(pageText), /Review 1 of 2/);

      // Hold the next library load after the server has answered it, so its copy predates the rating.
      await page.evaluate(() => {
        const realFetch = window.fetch;
        window.fetch = async (url, ...rest) => {
          const response = await realFetch(url, ...rest);
          if (String(url).endsWith('/api/workspace') && !window.releaseLoad) {
            await new Promise((resolve) => { window.releaseLoad = resolve; });
          }
          return response;
        };
      });
      await fs.writeFile(notesFile, notes);
      await page.waitFor(() => Boolean(window.releaseLoad));
      await click('[data-act="turn-card"]');
      await page.waitFor(() => Boolean(document.querySelector('.gh-answer')));
      await click('[data-recall-rating="solid"]');
      await page.waitFor(() => document.querySelector('h1').textContent === 'Review 2 of 2');
      await page.evaluate(async () => {
        window.shell = document.querySelector('.gh-page');
        window.releaseLoad();
        await new Promise((resolve) => setTimeout(resolve, 900));
      });
      assert.match(await page.evaluate(pageText), /Review 2 of 2.*Question 1\?/);
      assert.equal(await page.evaluate(() => window.shell.isConnected), true, 'the page was not redrawn');
    });

    test('a missed quiz question brings a studied lesson back tomorrow', async () => {
      const quizCourse = path.join(topicsDir, 'artificial-intelligence/modern-ai-concepts');
      const numbers = Array.from({ length: 15 }, (_, i) => i + 1);
      const later = { step: 3, due: addDays(today, 15), rating: 'solid', ratedOn: addDays(today, -6), previous: null };
      await fs.mkdir(path.join(quizCourse, 'lessons'), { recursive: true });
      for (const n of numbers) {
        await fs.writeFile(path.join(quizCourse, `lessons/${String(n).padStart(2, '0')}-part.md`), `📍 Lesson ${n} of 15 — Part ${n}\n\nText.\n`);
      }
      await fs.writeFile(
        path.join(quizCourse, 'notes.json'),
        JSON.stringify({ lessons: {}, reviews: Object.fromEntries(numbers.map((n) => [n, later])) })
      );

      await openPractice('#/quiz-modern-ai');
      await page.waitFor(() => Boolean(document.querySelector('.gh-card .quiz')));
      // Press the first option until one is wrong. Then go on to the last page with right ones only, which is where it says what comes back.
      const words = await page.evaluate(async () => {
        const quiz = () => document.querySelector('.gh-card .quiz');
        const soon = () => new Promise((resolve) => setTimeout(resolve, 30));
        const { QUIZ_BANKS } = await import('/js/quiz-banks.mjs?v=1');
        const answers = new Map(QUIZ_BANKS['modern-ai'].questions.map((q) => [q.question, q.options[q.correctIndex]]));
        let hasMissed = false;
        while (!quiz().matches('.is-done')) {
          const options = [...quiz().querySelectorAll('.quiz-option')];
          const right = answers.get(quiz().querySelector('.quiz-ask').textContent.trim());
          options.find((el) => (el.textContent.trim() === right) === hasMissed).click();
          hasMissed = true;
          await soon();
          quiz().querySelector('.quiz-button.is-main').click();
          await soon();
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
        return quiz().textContent;
      });
      const [, title] = words.match(/“(Part \d+)” comes back for review tomorrow/);
      const number = title.replace('Part ', '');
      const { reviews } = await readNotes(quizCourse);
      assert.deepEqual([reviews[number].step, reviews[number].due], [0, addDays(today, 1)]);
      assert.equal(Object.values(reviews).filter((review) => review.due === later.due).length, 14, 'the others are untouched');
    });
  });

  test('a lab can be finished with the keyboard alone, and that marks it verified', async () => {
    const course = 'software-engineering/shipping-code-safely';
    await fs.cp(new URL(`../topics/${course}`, import.meta.url), path.join(topicsDir, course), { recursive: true });
    const labsVerified = async () => {
      await page.evaluate(() => { location.hash = '#/practice'; });
      await page.waitFor(() => Boolean(document.querySelector('.gh-first')));
      return page.evaluate(() => document.querySelector('.gh-page').textContent.match(/(\d+ of \d+) finished/)[1]);
    };
    /** Press a key on the part of the open lab whose name begins with these words. */
    const press = async (name, key, times = 1) => {
      for (let i = 0; i < times; i += 1) {
        await page.evaluate((words, which) => {
          const el = [...document.querySelectorAll('dialog.room[open] .stage [aria-label]')].find((part) => part.getAttribute('aria-label').startsWith(words));
          el.focus();
          if (document.activeElement !== el) throw new Error(`${words} can’t have the focus`);
          el.dispatchEvent(new KeyboardEvent('keydown', { key: which, bubbles: true, cancelable: true }));
        }, name, key);
      }
    };
    const goOn = async (count) => {
      await page.waitFor((met) => document.querySelectorAll('dialog.room[open] .room-seals .is-met').length === met, count);
      await page.evaluate(() => document.querySelector('dialog.room[open] .room-next').click());
    };

    page = await chrome.openPage(baseUrl);
    assert.equal(await labsVerified(), `0 of ${LAB_COUNT}`);
    await page.evaluate((hash) => { location.hash = hash; }, `#/${course}/lesson/1`);
    await page.waitFor(() => document.querySelector('.door-go')?.textContent === 'Step inside');
    await page.evaluate(() => document.querySelector('.door').click());
    await page.waitFor(() => Boolean(document.querySelector('dialog.room[open] .stage')));
    await press('Discount', 'ArrowRight', 4);
    await goOn(1);
    await press('The shipping rule', 'Enter');
    await goOn(2);
    for (const part of ['discount', 'shipping', 'total', 'card charge', 'receipt']) await press(part, 'Enter');
    await page.waitFor(() => document.querySelectorAll('dialog.room[open] .room-seals .is-met').length === 3);
    await page.evaluate(() => document.querySelector('dialog.room[open] .room-exit').click());
    await page.waitFor(() => !document.querySelector('dialog[open]'));
    assert.equal(await page.evaluate(() => document.querySelector('.door-go').textContent), 'Go in again');
    assert.equal(await labsVerified(), `1 of ${LAB_COUNT}`);
  });
});
