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
/** A course whose lessons still end with an open question, and whose labs open on a sheet. */
const OPEN = { folder: 'software-engineering/shipping-code-safely', name: 'Shipping Code Safely', title: 'Commits, Branches & Pull Requests', next: 'Reviewing Code' };
const OPEN_LESSON = `#/${OPEN.folder}/lesson/6`;

/**
 * How a learner reaches every goal of the labs that have no goals list of their own, in lesson order.
 * "|" separates the steps. "a<=b" types or slides b into a, and anything else is pressed.
 */
const repeat = (step, times) => Array(times).fill(step).join('|');
const OLDER_LABS = {
  'artificial-intelligence/modern-ai-concepts': {
    'ai-next-token': '[data-train="cat"]|[data-predict]',
    'ai-tokenizer': '[data-run]|#ai-tok-budget<=4|[data-run]',
    'ai-attention': '[data-word="6"]|[data-word="1"]',
    'ai-sampling': '[data-sample]|#ai-temp<=1.4|[data-sample]|#ai-temp<=0.2|[data-sample]',
    'ai-prompt-roles': '[data-run]|#ai-system<=Explain each step.|[data-run]',
    'ai-embeddings': '[data-run]|#ai-emb<=invoice|[data-run]',
    'ai-rag': '[data-run]|#ai-rag-q<=Who won the match?|[data-run]',
    'ai-tool-call': '[data-ask]|[data-run]',
    'ai-agent-loop': repeat('[data-step]', 6),
    'ai-multimodal': '[data-ask]|[data-cell="3"]|[data-ask]',
    'ai-adaptation': '[data-mode="prompt"]|[data-mode="rag"]|[data-mode="tune"]',
    'ai-eval': '[data-run]',
    'ai-injection': '[data-run]|[data-guard]|[data-run]',
    'ai-routing': '[data-run]|#ai-route<=hard|[data-run]',
    'ai-feature-pipeline': repeat('[data-step]', 6),
  },
};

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
    await page.waitFor(() => document.querySelector('dialog.ph-sheet')?.textContent.includes('Pull Requests, sealed'));
    const notes = await readNotes(OPEN.folder);
    assert.equal(notes.lessons['6'].answer, 'My own words');
    assert.equal(notes.reviews['6'].due, addDays(dayKey(), 1));

    await page.tap('dialog.ph-sheet a', 'Next:');
    await waitForHeading(OPEN.next);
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

  test('closing a lab returns to the same place in the lesson', async () => {
    await open(OPEN_LESSON);
    await page.tap('.ph-lab-card .ph-button');
    await page.waitFor(() => Boolean(document.querySelector('dialog.ph-lab[open]')));
    const top = await page.evaluate(() => window.scrollY);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Check the one big pull request, and see what is wrong with it.');
    await page.tap('dialog.ph-lab [data-act="close-lab"]');
    await page.waitFor(() => !document.querySelector('dialog.ph-lab[open]'));
    assert.equal(await page.evaluate(() => window.scrollY), top);
    assert.equal(await heading(), OPEN.title);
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
    const file = path.join(lessons, (await fs.readdir(lessons)).find((name) => name.startsWith('06')));
    await fs.writeFile(file, (await fs.readFile(file, 'utf8')).replace('Most teams keep', 'Put simply, most teams keep'));
    await page.waitFor(() => document.querySelector('#ph-prose').textContent.includes('Put simply, most teams keep'));
    await type('second half');
    await page.waitFor(() => document.querySelector('#ph-answer-status').textContent === 'Saved');
    assert.equal((await readNotes(OPEN.folder)).lessons['6'].answer, 'First half, second half');
  });

  for (const [course, labs] of Object.entries(OLDER_LABS)) {
    const total = Object.keys(labs).length;
    test(`every goal of the ${total} labs in ${course} can be reached`, async () => {
      await open(`#/${course}`);
      for (const [index, [lab, steps]] of Object.entries(labs).entries()) {
        await goTo(`#/${course}/lesson/${index + 1}/lab/1`);
        await page.waitFor((type) => Boolean(document.querySelector(`dialog.ph-lab[open] [data-sandbox-type="${type}"]`)), lab);
        await page.evaluate(async (script) => {
          const screen = document.querySelector('dialog.ph-lab[open]');
          const until = async (find, what) => {
            for (let i = 0; i < 100; i += 1) {
              const found = find();
              if (found) return found;
              await new Promise((resolve) => setTimeout(resolve, 20));
            }
            throw new Error(`Waited too long for ${what}`);
          };
          for (const step of script) {
            const [selector, value] = step.split('<=');
            const el = await until(() => screen.querySelector(`${selector}:enabled`), selector);
            if (value === undefined) el.click();
            else {
              el.value = value;
              el.dispatchEvent(new Event('input', { bubbles: true }));
            }
            await new Promise((resolve) => setTimeout(resolve, 60)); // Real encryption takes a moment.
          }
        }, steps.split('|'));
        const next = () => document.querySelector('dialog.ph-lab[open] .ph-lab-foot .ph-button:not([hidden])')?.textContent;
        await page.waitFor(`() => (${next})() === 'Back to the lesson'`);
        await page.tap('dialog.ph-lab[open] .ph-lab-foot .ph-button');
        await page.waitFor(() => /^Lab finished/.test(document.querySelector('.ph-lab-card .ph-button').textContent));
      }
    });
  }
});
