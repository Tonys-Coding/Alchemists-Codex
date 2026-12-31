import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import { addDays, dayKey } from '../public/js/review.mjs';
import { createAppServer } from '../server.mjs';
import { chromePath, launchChrome } from './chrome.mjs';

const TOPICS = new URL('../topics/', import.meta.url);
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 375, height: 667 };
const COURSE = '#/databases/how-databases-work';
/** The written courses end their lessons with a quiz. A course of the learner's own can end them with an open question, as this one does. */
const OPEN = { folder: 'software-engineering/open-questions', name: 'Open Questions', lessons: ['Small Steps', 'Second Looks'] };
const OPEN_LESSON = `#/${OPEN.folder}/lesson/1`;

async function writeOpenCourse(topicsDir) {
  const row = (title, i) => `| ${i + 1} | ${title} | Why it helps | 🟢 | ⬜ |`;
  const files = {
    'meta.json': JSON.stringify({ title: OPEN.name, category: 'software-engineering', familiarity: 'new' }),
    'syllabus.md': `# ${OPEN.name}\n\n| # | Title | Covers | Level | Status |\n|---|---|---|---|---|\n${OPEN.lessons.map(row).join('\n')}\n`,
  };
  OPEN.lessons.forEach((title, i) => {
    files[`lessons/0${i + 1}-part.md`] =
      `📍 Lesson ${i + 1} of 2 — ${title}\n\n## What it is\n\nMost teams keep their changes small.\n\n` +
      `${'A paragraph of lesson text.\n\n'.repeat(40)}## Active Recall Check\n\nWhy does part ${i + 1} help?\n\n## Model Answer\n\nBecause it is **small**.\n`;
  });
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(topicsDir, OPEN.folder, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }
}

describe('On a phone', { skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
  let chrome;
  let page;
  let server;
  let topicsDir;
  let baseUrl;

  before(async () => {
    chrome = await launchChrome();
  });
  after(() => chrome?.close());

  beforeEach(async () => {
    topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-phone-'));
    await fs.cp(TOPICS, topicsDir, { recursive: true, filter: (source) => path.basename(source) !== 'notes.json' });
    await writeOpenCourse(topicsDir);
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

  const open = async (hash = '#/', phone = PHONE) => {
    page = await chrome.openPage(`${baseUrl}${hash}`, { phone });
    await page.waitFor(() => Boolean(document.querySelector('.ph-screen h1')));
  };
  const goTo = async (hash) => {
    await page.evaluate((next) => {
      document.querySelector('.ph-screen').dataset.old = 'true';
      location.hash = next;
    }, hash);
    await page.waitFor(() => Boolean(document.querySelector('.ph-screen:not([data-old]) h1')));
  };
  const heading = () => page.evaluate(() => document.querySelector('.ph-screen h1').textContent);
  const waitForHeading = (text) => page.waitFor((words) => document.querySelector('.ph-screen h1')?.textContent === words, text);
  const readNotes = async (course) => JSON.parse(await fs.readFile(path.join(topicsDir, course, 'notes.json'), 'utf8'));

  test('every screen fits a small phone, and everything to press is big enough', async () => {
    await open('#/', SMALL_PHONE);
    const screens = [
      '#/courses', '#/search', '#/ideas', '#/review', '#/quiz', '#/quiz-databases', '#/cards', '#/you', '#/notes', '#/history',
      COURSE, `${COURSE}/lesson/6`, OPEN_LESSON, `${COURSE}/file/capstone%2Fcheatsheet.md`, `${COURSE}/file/capstone%2Fself-test.md`, '#/',
    ];
    for (const hash of screens) {
      await goTo(hash);
      const seen = await page.evaluate(() => {
        const controls = document.querySelectorAll('.ph-screen :is(a, button, input, textarea, select), .ph-tabs a');
        const isInText = (el) => el.matches('.prose a, .ph-link');
        return {
          width: document.documentElement.scrollWidth,
          small: [...controls]
            .filter((el) => el.getClientRects().length && !isInText(el) && el.getBoundingClientRect().height < 37)
            .map((el) => el.outerHTML.slice(0, 90)),
        };
      });
      assert.deepEqual(seen, { width: SMALL_PHONE.width, small: [] }, hash);
    }
  });

  test('a lesson can be read, answered, compared, finished, and followed by the next one', async () => {
    await open(OPEN_LESSON);
    await page.tap('#ph-answer');
    await page.evaluate(() => {
      const input = document.querySelector('#ph-answer');
      input.value = 'My own words';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitFor(() => document.querySelector('#ph-answer-status').textContent === 'Saved');
    assert.equal(await page.evaluate(() => document.querySelector('#ph-check').textContent.includes('Model answer')), false);
    await page.tap('[data-act="compare"]');
    await page.waitFor(() => document.querySelector('#ph-compare h3')?.textContent === 'Model answer');

    await page.tap('[data-act="finish"]');
    await page.waitFor(() => document.querySelector('dialog.ph-sheet')?.textContent.includes('Small Steps, sealed'));
    const notes = await readNotes(OPEN.folder);
    assert.equal(notes.lessons['1'].answer, 'My own words');
    assert.equal(notes.reviews['1'].due, addDays(dayKey(), 1));

    await page.tap('dialog.ph-sheet a', 'Next:');
    await waitForHeading(OPEN.lessons[1]);
    assert.equal(await page.evaluate(() => document.querySelectorAll('dialog[open]').length), 0);
  });

  test('Back goes to the page before, at the place it was left', async () => {
    await open('#/courses');
    await page.tap('.ph-row', 'How Databases Work');
    await waitForHeading('How Databases Work');
    await page.tap('.drawer', 'Query Plans');
    await waitForHeading('Query Plans');
    await page.tap('[aria-label="Back"]');
    await waitForHeading('How Databases Work');
    assert.ok((await page.evaluate(() => window.scrollY)) > 0, 'the course is where it was left');
    await page.tap('[aria-label="Back"]');
    await waitForHeading('Courses');
  });

  test('Back from a lesson opened by its address goes to its course', async () => {
    await open(OPEN_LESSON);
    await page.tap('[aria-label="Back"]');
    await waitForHeading(OPEN.name);
  });

  test('today’s reviews are answered one at a time', async () => {
    const today = dayKey();
    const course = path.join(topicsDir, OPEN.folder);
    const reviews = { 1: { step: 0, due: today }, 2: { step: 0, due: addDays(today, -1) } };
    await fs.writeFile(path.join(course, 'notes.json'), JSON.stringify({ lessons: {}, reviews }));
    const syllabus = path.join(course, 'syllabus.md');
    await fs.writeFile(syllabus, (await fs.readFile(syllabus, 'utf8')).replaceAll('⬜', '✅'));
    await open('#/review');
    const ready = () => document.querySelector('.ph-head').textContent.match(/\d+ ready today|$/)[0];
    const before = Number.parseInt(await page.evaluate(ready), 10);
    assert.ok(before >= 2);
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('.ph-answer'))), false);
    await page.tap('[data-act="show-answer"]');
    await page.waitFor(() => Boolean(document.querySelector('.ph-answer')));
    await page.tap('[data-recall-rating="solid"]');
    await page.waitFor((left) => document.querySelector('.ph-head').textContent.includes(`${left} ready today`), before - 1);
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('.ph-answer'))), false, 'the next answer starts hidden');
  });

  test('a quiz can be taken to its score', async () => {
    await open('#/quiz-shipping');
    const total = await page.evaluate(() => Number(document.querySelector('.ph-top-title').textContent.match(/of (\d+)/)[1]));
    for (let n = 1; n <= total; n += 1) {
      await page.waitFor((number) => document.querySelector('.ph-top-title').textContent.startsWith(`Question ${number} `), n);
      await page.tap('.ph-option');
      await page.waitFor(() => Boolean(document.querySelector('.ph-option.is-right')));
      await page.tap('[data-act="next-question"]');
    }
    await page.waitFor((count) => document.querySelector('.ph-notice-title')?.textContent.endsWith(`of ${count} right`), total);
  });

  test('adding an empty course opens it', async () => {
    await open('#/courses');
    await page.tap('[data-act="add-course"]');
    await page.tap('dialog.ph-sheet .ph-row', 'Start empty');
    await page.waitFor(() => document.querySelector('#modal-new-topic').open);
    assert.equal(await page.evaluate(() => document.querySelector('#new-topic-category').value), 'System design');
    await page.evaluate(() => {
      document.querySelector('#new-topic-name').value = 'How DNS Works';
    });
    await page.tap('#modal-new-topic [type="submit"]');
    await waitForHeading('How DNS Works');
    assert.equal(await page.evaluate(() => location.hash), '#/system-design/how-dns-works');
  });

  test('turning a tablet swaps the two versions, and what was typed is kept', async () => {
    await open(OPEN_LESSON);
    await page.evaluate(() => {
      const input = document.querySelector('#ph-answer');
      input.value = 'Typed just before turning';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.setSize({ width: 1180, height: 820 });
    await page.waitFor(() => document.querySelector('#recall-answer-input')?.value === 'Typed just before turning');
    assert.equal(await page.evaluate(() => document.querySelectorAll('.ph-tabs, .ph-screen').length), 0);
    assert.equal(await page.evaluate(() => document.querySelector('#new-topic-title').textContent), 'Bind New Topic Tome');
    await page.setSize({ width: 820, height: 1180 });
    await page.setSize(PHONE);
    await page.waitFor(() => document.querySelector('#ph-answer')?.value === 'Typed just before turning');
  });

  test('a lab outside the lessons stays as it is when something else is saved', async () => {
    await open('#/security/encryption/file/capstone%2Ffinal-challenge.md');
    await page.waitFor(() => document.querySelector('.door-go')?.textContent === 'Step inside');
    await page.tap('.door-go');
    await page.waitFor(() => Boolean(document.querySelector('dialog.room[open] .stage')));
    const loads = () => performance.getEntriesByType('resource').filter(({ name }) => name.includes('final-challenge')).length;
    const before = await page.evaluate(loads);
    await page.evaluate(() => (document.querySelector('dialog.room[open]').dataset.mark = 'the same room'));
    const syllabus = path.join(topicsDir, 'security/encryption/syllabus.md');
    await fs.appendFile(syllabus, '\n');
    // The app looks at the page again, and finds that nothing on it has changed.
    await page.waitFor((count) => performance.getEntriesByType('resource').filter(({ name }) => name.includes('final-challenge')).length > count, before);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(await page.evaluate(() => document.querySelector('dialog.room[open]')?.dataset.mark), 'the same room');
  });

  test('an answer being typed survives a change to the lesson’s file', async () => {
    await open(OPEN_LESSON);
    const type = (text) =>
      page.evaluate((words) => {
        const input = document.activeElement;
        input.setRangeText(words, input.selectionStart, input.selectionEnd, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, text);
    await page.tap('#ph-answer');
    await page.waitFor(() => document.activeElement.id === 'ph-answer');
    await type('First half, ');
    const lessons = path.join(topicsDir, OPEN.folder, 'lessons');
    const file = path.join(lessons, '01-part.md');
    await fs.writeFile(file, (await fs.readFile(file, 'utf8')).replace('Most teams keep', 'Put simply, most teams keep'));
    await page.waitFor(() => document.querySelector('#ph-prose').textContent.includes('Put simply, most teams keep'));
    await type('second half');
    await page.waitFor(() => document.querySelector('#ph-answer-status').textContent === 'Saved');
    assert.equal((await readNotes(OPEN.folder)).lessons['1'].answer, 'First half, second half');
  });
});
