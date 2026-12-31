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

  const openDashboard = async () => {
    page = await chrome.openPage(baseUrl);
    await page.waitFor(() => Boolean(document.querySelector('#dash-quiz-arena')));
  };

  const openQuizFold = () =>
    page.evaluate(async () => {
      const fold = document.querySelector('#dash-quiz-arena').closest('details');
      await new Promise((resolve) => {
        fold.addEventListener('toggle', resolve, { once: true });
        fold.querySelector('summary').click();
      });
    });

  const isQuizFoldOpen = () => document.querySelector('#dash-quiz-arena').closest('details').open;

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

  test('the quiz stays open after an answer, the next question, and a file change', async () => {
    await openDashboard();
    await openQuizFold();

    await page.evaluate(() => document.querySelector('[data-quiz-option]').click());
    assert.equal(await page.evaluate(isQuizFoldOpen), true, 'after answering');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-quiz-next');

    await page.evaluate(() => document.querySelector('#btn-quiz-next').click());
    assert.equal(await page.evaluate(isQuizFoldOpen), true, 'after the next question');
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-quiz-option')), true);

    await changeFilesAndSettle(() => fs.writeFile(path.join(courseDir, 'references.md'), 'new'));
    assert.equal(await page.evaluate(isQuizFoldOpen), true, 'after a file change');
  });

  test('a fold the learner closed stays closed', async () => {
    await openDashboard();
    await openQuizFold();
    await openQuizFold(); // the same click closes it again
    await page.evaluate(() => document.querySelector('[data-select-realm]').click());
    assert.equal(await page.evaluate(isQuizFoldOpen), false);
  });

  test('a lesson opens at its top, and reopens where the learner left off', async () => {
    const scrollTo = (top) =>
      page.evaluate(async (y) => {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 150));
        return Math.round(window.scrollY);
      }, top);
    const openLesson = async () => {
      await page.evaluate(() => document.querySelector('[data-dash-open-lesson]').click());
      await page.waitFor(() => Boolean(document.querySelector('#recall-answer-input')));
      return scrollYWhenSettled();
    };
    const scrollYWhenSettled = () =>
      page.evaluate(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return Math.round(window.scrollY);
      });

    await openDashboard();
    await openQuizFold();
    assert.ok((await scrollTo(100_000)) > 300, 'the dashboard should be scrolled well down');
    assert.equal(await openLesson(), 0);

    assert.equal(await scrollTo(700), 700);
    await page.evaluate(() => document.querySelector('#btn-open-dashboard').click());
    await page.waitFor(() => Boolean(document.querySelector('#dash-quiz-arena')));
    assert.equal(await scrollYWhenSettled(), 0, 'the dashboard also opens at its top');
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

    test('answers save on their own and earn XP once', async () => {
      const bonusXp = () => JSON.parse(localStorage.getItem('codex-activity') || '{}').xpBonus || 0;
      const isSaved = () => document.querySelector('#selftest-save-status').textContent === 'Saved';
      await typeInto('#selftest-answer-input', 'First draft');
      await page.waitFor(isSaved);
      assert.equal((await savedNotes()).selfTest, 'First draft');
      const earned = await page.evaluate(bonusXp);
      assert.equal(earned, 25);

      await typeInto('#selftest-answer-input', 'Second draft');
      await page.waitFor(isSaved);
      assert.equal((await savedNotes()).selfTest, 'Second draft');
      assert.equal(await page.evaluate(bonusXp), earned);
    });

    test('leaving right after typing still saves', async () => {
      await typeInto('#selftest-answer-input', 'Typed, then left');
      await page.evaluate(() => document.querySelector('#btn-open-dashboard').click());
      await page.waitFor(() => Boolean(document.querySelector('#dash-quiz-arena')));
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
    const bonusXp = () => JSON.parse(localStorage.getItem('codex-activity') || '{}').xpBonus || 0;
    const click = (selector) => page.evaluate((target) => document.querySelector(target).click(), selector);
    const dueText = () => document.querySelector('#dash-due-heading').closest('section').textContent.replace(/\s+/g, ' ');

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

      const xp = await page.evaluate(bonusXp);
      await click('[data-recall-rating="missed"]');
      await page.waitFor(() => document.querySelector('[data-recall-rating="missed"]').getAttribute('aria-pressed') === 'true');
      assert.equal((await readNotes()).reviews['1'].due, addDays(today, 1), 'a second rating replaces the first');
      assert.equal(await page.evaluate(bonusXp), xp, 'and earns no more XP');

      await click('[data-jump-lesson="2"]');
      await page.waitFor(() => document.querySelector('.sage-riddle').textContent.includes('Question 2?'));
      assert.doesNotMatch(await page.evaluate(mainText), /Secret 2/, 'the next lesson starts hidden');
    });

    test('the dashboard shows a rating given a moment ago in the lesson', async () => {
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
        document.querySelector('#btn-open-dashboard').click();
        return (await until('#dash-due-heading')).closest('section').textContent;
      });
      assert.match(text, /1 scroll comes back in 3 days/);
    });

    test('sealing a lesson books its first review for tomorrow', async () => {
      page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
      await page.waitFor(() => Boolean(document.querySelector('#btn-toggle-lesson-done')));
      await click('#btn-toggle-lesson-done');
      await page.waitFor(() => document.querySelector('#recall-check').textContent.includes('Next review tomorrow'));
      assert.deepEqual((await readNotes()).reviews['1'], { step: 0, due: addDays(today, 1) });
      await click('#btn-open-dashboard');
      await page.waitFor(() => Boolean(document.querySelector('#dash-due-heading')));
      assert.match(await page.evaluate(dueText), /All caught up\. 1 scroll comes back tomorrow/);
    });

    test('the dashboard works through what is due and remembers it', async () => {
      const reviews = {
        1: { step: 0, due: today },
        2: { step: 1, due: addDays(today, -2), rating: 'solid', ratedOn: addDays(today, -5), previous: null },
      };
      await fs.writeFile(path.join(courseDir, 'notes.json'), JSON.stringify({ lessons: { 2: { answer: 'Note two' } }, reviews }));
      const syllabus = path.join(courseDir, 'syllabus.md');
      await fs.writeFile(syllabus, (await fs.readFile(syllabus, 'utf8')).replaceAll('⬜', '✅'));

      await openDashboard();
      assert.match(await page.evaluate(dueText), /Due Today \(2\).*Question 2\?/, 'longest overdue first');
      assert.doesNotMatch(await page.evaluate(dueText), /Secret 2|Note two/);
      await click('[data-recall-deck="due"] [data-reveal-card]');
      assert.match(await page.evaluate(dueText), /Secret 2\..*Note two/);

      await click('[data-recall-deck="due"] [data-recall-rating="solid"]');
      await page.waitFor(() => document.querySelector('#dash-due-heading').textContent.includes('(1)'));
      assert.match(await page.evaluate(dueText), /Question 1\?/);
      assert.doesNotMatch(await page.evaluate(dueText), /Secret 1/);

      // The save comes back as a file change, which must not redraw the page under the learner.
      await page.evaluate(async () => {
        window.shell = document.querySelector('.dashboard-shell');
        await new Promise((resolve) => setTimeout(resolve, 700));
      });
      assert.equal(await page.evaluate(() => window.shell.isConnected), true);
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-reveal-card')), true);

      await click('[data-recall-deck="due"] [data-reveal-card]');
      await click('[data-recall-deck="due"] [data-recall-rating="missed"]');
      await page.waitFor(() => !document.querySelector('[data-recall-deck="due"]'));
      assert.match(await page.evaluate(dueText), /All caught up\. 1 scroll comes back tomorrow/);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'dash-due-heading');

      const saved = (await readNotes()).reviews;
      assert.deepEqual([saved['1'].due, saved['2'].due], [addDays(today, 1), addDays(today, 7)]);
      assert.equal((await readNotes()).lessons['2'].answer, 'Note two');

      // The second save echoes back too, and must leave the page alone just like the first.
      await page.evaluate(async () => {
        window.shell = document.querySelector('.dashboard-shell');
        await new Promise((resolve) => setTimeout(resolve, 700));
      });
      assert.equal(await page.evaluate(() => window.shell.isConnected), true);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'dash-due-heading');
    });

    test('a rating given while a file change is loading is not undone by it', async () => {
      const notesFile = path.join(courseDir, 'notes.json');
      const notes = JSON.stringify({ lessons: {}, reviews: { 1: { step: 0, due: today }, 2: { step: 0, due: addDays(today, -1) } } });
      await fs.writeFile(notesFile, notes);
      const syllabus = path.join(courseDir, 'syllabus.md');
      await fs.writeFile(syllabus, (await fs.readFile(syllabus, 'utf8')).replaceAll('⬜', '✅'));
      await openDashboard();
      assert.match(await page.evaluate(dueText), /Due Today \(2\)/);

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
      await click('[data-recall-deck="due"] [data-reveal-card]');
      await click('[data-recall-deck="due"] [data-recall-rating="solid"]');
      await page.waitFor(() => document.querySelector('#dash-due-heading').textContent.includes('(1)'));
      await page.evaluate(async () => {
        window.shell = document.querySelector('.dashboard-shell');
        window.releaseLoad();
        await new Promise((resolve) => setTimeout(resolve, 900));
      });
      assert.match(await page.evaluate(dueText), /Due Today \(1\).*Question 1\?/);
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

      await openDashboard();
      await openQuizFold();
      const wrong = await page.evaluate(() => {
        while (true) {
          document.querySelector('[data-quiz-option]').click();
          if (document.querySelector('.quiz-feedback.is-wrong')) return document.querySelector('.quiz-feedback').textContent;
          document.querySelector('#btn-quiz-next').click();
        }
      });
      const [, number] = wrong.match(/Scroll (\d+) comes back for review tomorrow/);
      await page.waitFor(() => Boolean(document.querySelector('#btn-quiz-next')));
      await new Promise((resolve) => setTimeout(resolve, 300));
      const { reviews } = await readNotes(quizCourse);
      assert.deepEqual([reviews[number].step, reviews[number].due], [0, addDays(today, 1)]);
      assert.equal(Object.values(reviews).filter((review) => review.due === later.due).length, 14, 'the others are untouched');
    });
  });

  /**
   * How a learner finishes each lab, in lesson order.
   * "a=b" picks a choice, "~a" flips a checkbox, "a:b" types, slides, or picks from a menu, "#a" presses an
   * option, and anything else presses a button. "+" stands for a space.
   */
  const WALKTHROUGHS = {
    'software-engineering/shipping-code-safely': {
      'ship-bug-path': 'send bug=rule ~tests ~review send ~staging ~gradual bug=slow send',
      'ship-pick-inputs': 'run total:20 run total:25.55 code:+save10+ run code:HELLO run',
      'ship-test-budget': '~unit-percent ~unit-minimum ~unit-expiry ~unit-percent ~unit-minimum ~unit-expiry ~web-buy ~web-rules ~web-rules ~unit-minimum ~unit-expiry ~db-once',
      'ship-fakes': 'test release payments=strict test ~skipZero test clock=last test clock=after test',
      'ship-flaky': 'once many test=lamp fix=retry many fix=app many test=shared fix=data many test=apply fix=wait many',
      'ship-split-pr': 'check format:2 column:3 rules:4 check save:5 box:5 check',
      'ship-review': 'line2:must send line4:must line5:must line7:must line9:must send line9:suggest send',
      'ship-pipeline': 'send gate=all send change=good order=quick ~parallel ~cache send',
      'ship-gradual': 'release=C watch watch stop release=A percent=5 watch watch watch stop release=B percent=25 watch percent=100 watch',
      'ship-ai-review': '#0 #fix next #0 #accept next #0 #reject next #1 #fix next #2 #reject next #1 #accept',
      'ship-incident': 'switch id=rename rollback forward ~safeSteps rollback',
      'ship-safety-net':
        '~tests ~ci ~rollback ~backups team=store ~tests ~ci ~review ~gradual ~alerts ~rollback ~backups team=bank ~tests ~ci ~review ~staging ~gradual ~alerts ~rollback ~backups ~approval',
    },
  };

  for (const [course, labs] of Object.entries(WALKTHROUGHS)) {
    const total = Object.keys(labs).length;
    test(`all ${total} labs in ${course} can be finished, and finishing is what marks them verified`, async () => {
      await fs.cp(new URL(`../topics/${course}`, import.meta.url), path.join(topicsDir, course), { recursive: true });
      page = await chrome.openPage(`${baseUrl}#/${course}/lesson/1`);
      for (const [index, [lab, walkthrough]] of Object.entries(labs).entries()) {
        await page.evaluate((hash) => { location.hash = hash; }, `#/${course}/lesson/${index + 1}`);
        await page.waitFor((type) => Boolean(document.querySelector(`[data-sandbox-type="${type}"] .sb-goals`)), lab);
        const seen = await page.evaluate((steps) => {
          const card = document.querySelector('[data-sandbox-type]');
          const badge = card.querySelector('.sandbox-status-badge');
          const log = [];
          const find = (selector) => {
            const el = card.querySelector(selector);
            if (!el || el.disabled) throw new Error(`cannot use ${selector}`);
            return el;
          };
          for (const step of steps) {
            log.push(badge.classList.contains('is-done'));
            const [, name, kind, text] = step.match(/^([^=:]*)([=:]?)(.*)$/);
            const value = text.replaceAll('+', ' ');
            if (kind === '=') find(`[data-set="${name}"][data-value="${value}"]`).click();
            else if (kind === ':') {
              const input = find(`[data-input="${name}"]`);
              input.value = value;
              input.dispatchEvent(new Event('input', { bubbles: true }));
            } else if (step.startsWith('~')) find(`[data-toggle="${step.slice(1)}"]`).click();
            else if (step.startsWith('#')) find(`[data-option="${step.slice(1)}"]`).click();
            else find(`[data-do="${step}"]`).click();
          }
          return {
            early: log.includes(true),
            done: badge.classList.contains('is-done'),
            goals: [...card.querySelectorAll('.sb-goals li')].map((li) => li.classList.contains('is-done')),
            blankCells: [...card.querySelectorAll('td')].filter((td) => !td.textContent.trim()).length,
          };
        }, walkthrough.split(' '));
        assert.deepEqual(seen, { early: false, done: true, goals: seen.goals.map(() => true), blankCells: 0 }, lab);
      }
      await page.evaluate(() => { location.hash = '#/'; });
      await page.waitFor(() => Boolean(document.querySelector('.ring-kpi-list')));
      const count = await page.evaluate(() => document.querySelector('.ring-kpi-list').textContent.match(/Labs Verified\s*(\S+)/)[1]);
      assert.equal(count, `${total}/${LAB_COUNT}`);
    });
  }
});
