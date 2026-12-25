import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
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

  test('lesson recall notes still save on their own', async () => {
    page = await chrome.openPage(`${baseUrl}#/databases/test-course/lesson/1`);
    await page.waitFor(() => Boolean(document.querySelector('#recall-answer-input')));
    await typeInto('#recall-answer-input', 'Recalled');
    await page.waitFor(() => document.querySelector('#recall-save-status').textContent === 'Saved');
    const notes = JSON.parse(await fs.readFile(path.join(courseDir, 'notes.json'), 'utf8'));
    assert.equal(notes.lessons['1'].answer, 'Recalled');
  });
});
