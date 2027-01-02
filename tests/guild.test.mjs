/** What belongs to the learner (levels, weeks, backup, and the rest of the guild) in the published app, on a phone and on a computer. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { scanWorkspace } from '../lib/curriculum.mjs';
import { buildPages } from '../scripts/build-pages.mjs';
import { addDays, dayKey } from '../public/js/review.mjs';
import { chromePath, launchChrome } from './chrome.mjs';

const TOPICS = new URL('../topics/', import.meta.url);
const PHONE = { width: 390, height: 844 };
const COMPUTER = { width: 1280, height: 860, isPhone: false };
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const COURSE = 'databases/how-databases-work';
const TODAY = dayKey();

describe('The guild', { skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
  let chrome;
  let workDir;
  let distDir;
  let server;
  let baseUrl;
  const pages = [];

  before(async () => {
    workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-guild-'));
    distDir = path.join(workDir, 'dist');
    // Every course, with nothing finished yet. Whoever runs this may have finished some.
    const topicsDir = path.join(workDir, 'topics');
    await fs.cp(TOPICS, topicsDir, { recursive: true, filter: (source) => path.basename(source) !== 'notes.json' });
    for (const file of await Array.fromAsync(fs.glob('*/*/syllabus.md', { cwd: topicsDir }))) {
      const text = await fs.readFile(path.join(topicsDir, file), 'utf8');
      await fs.writeFile(path.join(topicsDir, file), text.replaceAll('✅', '⬜'));
    }
    await buildPages({ topicsDir, distDir });
    server = http.createServer(async (req, res) => {
      const file = path.join(distDir, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
      const body = await fs.readFile(file).catch(() => null);
      res.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/`;
    chrome = await launchChrome();
  });
  after(async () => {
    await chrome?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(workDir, { recursive: true, force: true });
  });
  afterEach(async () => {
    while (pages.length) await pages.pop().close();
  });

  const isDrawn = () => Boolean(document.querySelector('.ph-screen h1, .stage-header, #main-content h1, #main-content h2'));
  /** Open the app. `saved` is what this browser already holds from before. */
  const open = async (hash = '#/', { phone = PHONE, saved = {}, isNew = false, isMoving = false } = {}) => {
    const page = await chrome.openPage(`${baseUrl}manifest.webmanifest`, { phone: phone || undefined, isNew, isMoving });
    pages.push(page);
    await page.waitFor(() => location.protocol === 'http:' && document.readyState === 'complete');
    await page.evaluate((items) => Object.entries(items).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), saved);
    await page.navigate(`${baseUrl}${hash}`);
    await page.waitFor(isDrawn);
    return page;
  };
  const go = async (page, hash, ready) => {
    await page.evaluate((next) => (location.hash = next), hash);
    await page.waitFor(ready);
  };
  const click = (page, selector, text = '') =>
    page.evaluate((target, words) => [...document.querySelectorAll(target)].find((el) => el.getClientRects().length && el.textContent.includes(words)).click(), selector, text);
  const standing = (page) =>
    page.evaluate(() => {
      const text = (selector) => document.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim();
      return { level: text('.gh-level-words'), xp: text('.gh-level-xp'), week: text('.gh-week-words'), lit: document.querySelectorAll('.gh-candle.is-lit').length };
    });
  /** Everything the top of the home page says, in words. */
  const homeWords = (page) =>
    page.evaluate(() => {
      const words = (selector) => [...document.querySelectorAll(selector)].map((el) => (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ').trim());
      return { head: words('.gh-hello h1, .gh-fire'), room: words('[data-room], .gh-level, .gh-news'), plan: words('.gh-plan h2, .gh-plan li, .gh-plan .gh-button, .gh-plan [aria-pressed="true"]') };
    });
  const isHome = () => Boolean(document.querySelector('.gh-plan'));
  const isAt = (hash) => location.hash === hash;
  const text = (page, selector) => page.evaluate((target) => document.querySelector(target)?.textContent.replace(/\s+/g, ' ').trim(), selector);

  /** What this browser holds for a learner who finished the first lessons of a course. `due` of them are to review today. */
  const learner = ({ done = 2, due = 2, missed = [], minutes = 10, xp = done * 50, days = {} } = {}) => {
    const numbers = Array.from({ length: done }, (_, i) => i + 1);
    const before = addDays(TODAY, -3);
    const review = (i) => ({ step: 1, due: i <= due ? TODAY : addDays(TODAY, 5), rating: 'solid', ratedOn: before });
    const lessons = numbers.map((i) => ({ id: `lesson:${COURSE}/${i}`, on: before, at: '18:00', xp: 50 }));
    return {
      'codex-static-overlay-v1': {
        statuses: { [COURSE]: Object.fromEntries(numbers.map((i) => [i, true])) },
        notes: { [COURSE]: { lessons: {}, reviews: Object.fromEntries(numbers.map((i) => [i, review(i)])) } },
      },
      'codex-journal-v1': {
        v: 1,
        since: before,
        log: [...lessons, ...(xp > done * 50 ? [{ id: 'rank:Apprentice', on: before, at: '', xp: xp - done * 50 }] : [])],
        days: { [before]: { n: done, min: 20 }, ...days },
        missed: Object.fromEntries(missed.map((id) => [id, addDays(TODAY, -2)])),
        quiz: { asked: 0, right: 0 },
      },
      'codex-profile-v1': { name: '', portrait: 'owl', goal: 4, minutes, interests: [], welcomed: true },
    };
  };
  /** Answer whatever the quiz on the page asks, right or wrong, to its end. */
  const answerAll = async (page) => {
    await page.waitFor(() => Boolean(document.querySelector('.gh-card .quiz')));
    for (let i = 0; i < 60; i += 1) {
      const isDone = await page.evaluate(() => {
        const quiz = document.querySelector('.gh-card .quiz');
        if (quiz.matches('.is-done')) return true;
        const open = [...quiz.querySelectorAll('.quiz-body button:not(:disabled)')];
        const isOrder = open.filter((el) => el.matches('.is-step'));
        if (isOrder.length) isOrder.forEach((el) => el.click());
        const next = quiz.querySelector('.quiz-button.is-main:not(:disabled)');
        (next || open.find((el) => !el.matches('.is-step')))?.click();
        return false;
      });
      if (isDone) return;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw new Error(`The quiz never ended: ${await text(page, '.gh-card .quiz')}`);
  };
  const isFinishedQuiz = () => Boolean(document.querySelector('.gh-card .quiz.is-done .quiz-button'));

  const journal = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('codex-journal-v1')));
  const hasStanding = () => Boolean(document.querySelector('.gh-level-xp'));

  test('a finished lesson shows the same level, XP, and week on the phone and on the computer', async () => {
    const page = await open(`#/${COURSE}/lesson/1`);
    await page.tap('[data-act="finish"]');
    await page.waitFor(() => document.querySelector('dialog.ph-sheet .gh-earned')?.textContent === '+50 XP');
    await page.tap('dialog.ph-sheet a', 'Back to the course');
    await go(page, '#/you', hasStanding);
    const onPhone = await standing(page);
    assert.deepEqual(onPhone, { level: 'Level 1 Apprentice', xp: '70 of 100 XP', week: '1 of 4 days this week', lit: 1 }, '50 for the lesson, and 20 because it was the whole plan');

    await go(page, '#/', isHome);
    const phoneHome = await homeWords(page);
    assert.equal(phoneHome.head[1], onPhone.week);
    assert.match(phoneHome.room[1], /Level 1 Apprentice 70 of 100 XP/);
    await page.setSize(COMPUTER);
    await page.waitFor(() => Boolean(document.querySelector('[data-guild-home] .gh-plan')));
    assert.deepEqual(await homeWords(page), phoneHome);
  });

  test('finishing the same lesson over and over pays once', async () => {
    const page = await open(`#/${COURSE}/lesson/1`, { phone: null });
    const label = () => document.querySelector('#btn-toggle-lesson-done')?.textContent.trim();
    for (let i = 0; i < 5; i += 1) {
      const before = await page.evaluate(label);
      await click(page, '#btn-toggle-lesson-done');
      await page.waitFor((old) => ![undefined, old].includes(document.querySelector('#btn-toggle-lesson-done')?.textContent.trim()), before);
    }
    const { log } = await journal(page);
    assert.deepEqual(log.map(({ id, xp }) => [id, xp]), [[`plan:${TODAY}`, 20], ['trophy:first-lesson', 0], [`lesson:${COURSE}/1`, 50]]);
  });

  test('progress from before levels existed is carried over, and the old rank is kept', async () => {
    const probe = await open('#/you');
    await go(probe, `#/${COURSE}/lesson/1`, () => Boolean(document.querySelector('[data-act="finish"]')));
    await probe.tap('[data-act="finish"]');
    await probe.waitFor(() => Boolean(document.querySelector('.gh-earned')));
    const overlay = await probe.evaluate(() => JSON.parse(localStorage.getItem('codex-static-overlay-v1')));
    const page = await open('#/you', { saved: { 'codex-static-overlay-v1': overlay, 'codex-activity': { days: { [addDays(TODAY, -9)]: 3 }, xpBonus: 900 } } });
    assert.equal((await standing(page)).xp, '50 of 100 XP');
    const { log, days } = await journal(page);
    assert.deepEqual(log.map(({ id }) => id).sort(), [`lesson:${COURSE}/1`, 'rank:Arcanist', 'trophy:first-lesson']);
    assert.ok(days[addDays(TODAY, -9)]);
  });

  test('a backup brings a phone’s progress to a computer, and loading it twice changes nothing', async () => {
    const phone = await open(`#/${COURSE}/lesson/1`);
    await phone.tap('[data-act="finish"]');
    await phone.waitFor(() => Boolean(document.querySelector('.gh-earned')));
    await phone.tap('dialog.ph-sheet a', 'Back to the course');
    await go(phone, '#/settings', () => Boolean(document.querySelector('[data-act="goal"]')));
    await phone.evaluate(() => {
      URL.createObjectURL = (blob) => {
        blob.text().then((text) => (window.savedFile = text));
        return '#/settings';
      };
    });
    await phone.tap('[data-act="goal"]', '3');
    await phone.waitFor(() => document.querySelector('[data-act="goal"][aria-pressed="true"]')?.textContent === '3');
    assert.match(await text(phone, '.ph-screen'), /Not saved yet/);
    await phone.tap('[data-act="backup-save"]');
    await phone.waitFor(() => Boolean(window.savedFile) && /Last saved/.test(document.querySelector('.ph-screen').textContent));
    await go(phone, '#/you', () => document.querySelector('.gh-week-words')?.textContent === '1 of 3 days this week');
    const file = await phone.evaluate(() => window.savedFile);

    const computer = await open('#/', { phone: null });
    await computer.evaluate((text) => {
      HTMLInputElement.prototype.click = function pick() {
        const files = new DataTransfer();
        files.items.add(new File([text], 'codex-backup.json', { type: 'application/json' }));
        this.files = files.files;
        this.dispatchEvent(new Event('change'));
      };
    }, file);
    const toast = () => computer.evaluate(() => document.querySelector('.toast')?.textContent);
    await click(computer, '#btn-open-settings');
    await computer.waitFor(() => location.hash === '#/settings' && document.querySelectorAll('[data-act="goal"]').length === 6);
    await click(computer, '[data-act="backup-load"]');
    await computer.waitFor(() => document.querySelector('.toast')?.textContent.startsWith('Backup loaded'));
    assert.equal(await toast(), 'Backup loaded: 1 lesson, 70 XP');
    await computer.waitFor(() => !document.querySelector('[data-act="backup-load"]').disabled);
    await click(computer, '[data-act="backup-load"]');
    await computer.waitFor(() => document.querySelector('.toast')?.textContent.startsWith('Everything in that backup'));
    const { log } = await journal(computer);
    assert.deepEqual(log.map(({ id }) => id.split(':')[0]).sort(), ['lesson', 'plan', 'trophy']);
    await go(computer, '#/you', hasStanding);
    assert.equal(await text(computer, '.gh-level-xp'), '70 of 100 XP');
  });

  test('the card, the shelf, and the settings are the same page on both, and a change on one is there on the other', async () => {
    const page = await open('#/you', { saved: learner({ done: 3, xp: 700 }) });
    const words = () => page.evaluate(() => [...document.querySelectorAll('.gh-sheet, .gh-shelf')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    const both = async (hash, ready) => {
      await page.setSize(PHONE);
      await go(page, hash, ready);
      const onPhone = await words();
      await page.setSize(COMPUTER);
      await page.waitFor(() => Boolean(document.querySelector('.gh-page')));
      assert.deepEqual(await words(), onPhone, hash);
      return onPhone;
    };
    const you = await both('#/you', hasStanding);
    assert.match(you[0], /Add your name.*Level 5 Scribe.*3lessons/);
    assert.match(you[2], /Trophies1 of 24/);
    await both('#/settings', () => Boolean(document.querySelector('[data-act="look"]')));
    await click(page, '[data-act="look"]', 'Dark');
    await page.waitFor(() => document.querySelector('meta[name="color-scheme"]').content === 'dark' && document.activeElement.dataset.value === 'dark');

    await go(page, '#/profile', () => Boolean(document.querySelector('#gh-name')));
    await page.evaluate(() => {
      const input = document.querySelector('#gh-name');
      input.value = '  Ro<b>in  ';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(page, '[data-act="portrait"]', 'Fox');
    await page.waitFor(() => document.querySelector('[data-value="fox"]').getAttribute('aria-pressed') === 'true');
    assert.equal(await page.evaluate(() => document.querySelector('#gh-name').value), 'Ro<b>in', 'what was typed is kept, as text');
    await page.setSize(PHONE);
    await go(page, '#/you', () => document.querySelector('#gh-me-name')?.textContent === 'Ro<b>in');
    await go(page, '#/', isHome);
    assert.match((await homeWords(page)).head[0], /, Ro<b>in$/);
  });

  test('the progress page says the same on both, and any day of the calendar can be looked at', async () => {
    const yesterday = addDays(TODAY, -1);
    const saved = learner({ done: 4, due: 2, days: { [yesterday]: { n: 3, min: 9 } } });
    const entry = (id, xp) => ({ id, on: yesterday, at: '', xp });
    saved['codex-journal-v1'].log.push(entry(`review:${COURSE}/1:${yesterday}`, 15), entry('answer:quick/a#0', 5), entry('answer:quick/a#1', 5));
    saved['codex-static-overlay-v1'].notes[COURSE].reviews[1].due = yesterday;
    const page = await open('#/history', { saved });
    const isReady = () => location.hash === '#/progress' && Boolean(document.querySelector('.gh-cells'));
    await page.waitFor(isReady);
    const words = () => page.evaluate(() => [...document.querySelectorAll('.gh-two .gh-sheet')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    const onPhone = await words();
    assert.match(onPhone[0], /4 of \d+ lessons done.*Hazy.*1$/);
    assert.match(onPhone[1], /Getting hazy.*1 day late.*Review 2 lessons/);
    assert.match(onPhone[2], /Course by course.*4 of \d+ lessons done/);
    assert.match(onPhone[5], /^Coming back for review.*2 lessons/);

    await page.evaluate(() => document.querySelector('.gh-cells .is-today').click());
    await page.evaluate(() => {
      const today = document.querySelector('.gh-cells .is-today');
      today.focus();
      today.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    const detail = await text(page, '[data-day-detail]');
    assert.match(detail, /25 XP/);
    assert.match(detail, /Remembered .*Right answer in a quick quiz, 2 times/s);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.gh-cells [tabindex="0"]').length), 1, 'the calendar is one stop for the Tab key');

    await page.setSize(COMPUTER);
    await page.waitFor(() => Boolean(document.querySelector('.gh-page .gh-cells')));
const isCalendar = (words) => words.startsWith('When you studied');
    assert.deepEqual((await words()).filter((sheet) => !isCalendar(sheet)), onPhone.filter((sheet) => !isCalendar(sheet)));
    assert.match(await text(page, '[data-day-detail]'), /25 XP/, 'it opens on the last day with something in it');
  });

  test('a trophy is announced when it is earned, and its place on the shelf shows it from then on', async () => {
    const page = await open('#/trophies', { saved: learner({ done: 0, due: 0 }) });
    const earned = () => page.evaluate(() => [...document.querySelectorAll('.gh-trophy.is-earned b')].map((el) => el.textContent));
    await page.waitFor(() => document.querySelectorAll('.gh-trophy').length === 24);
    assert.deepEqual(await earned(), []);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.gh-trophy.is-secret').length), 3);
    await go(page, `#/${COURSE}/lesson/1`, () => Boolean(document.querySelector('[data-act="finish"]')));
    await page.tap('[data-act="finish"]');
    await page.waitFor(() => /New trophy: First lesson/.test(document.querySelector('#toast-region, dialog')?.textContent + document.body.textContent));
    await page.tap('dialog.ph-sheet a', 'Back to the course');
    await go(page, '#/trophies', () => Boolean(document.querySelector('.gh-trophy.is-earned')));
    assert.deepEqual(await earned(), ['First lesson']);
  });

  test('the card becomes a picture that can be saved', async () => {
    const page = await open('#/share', { phone: null, saved: learner({ done: 3, xp: 700 }) });
    await page.evaluate(() => {
      URL.createObjectURL = (blob) => ((window.savedPicture = { size: blob.size, type: blob.type }), '#/share');
    });
    const colors = () => page.evaluate(() => {
      const { width, height } = document.querySelector('[data-share]');
      const pixels = new Uint32Array(document.querySelector('[data-share]').getContext('2d').getImageData(0, 0, width, height).data.buffer);
      return [width, height, new Set(pixels).size];
    });
    await page.waitFor(() => document.querySelector('[data-share]').getContext('2d').getImageData(540, 900, 1, 1).data[3] === 255);
    const [width, height, count] = await colors();
    assert.deepEqual([width, height], [1080, 1350]);
    assert.ok(count > 200);
    await click(page, '[data-act="share-card"]');
    await page.waitFor(() => Boolean(window.savedPicture));
    const { size, type } = await page.evaluate(() => window.savedPicture);
    assert.equal(type, 'image/png');
    assert.ok(size > 20_000);
  });

  for (const [name, phone] of [['the phone', PHONE], ['the computer', null]]) {
    test(`today’s plan is played from start to end on ${name}, and its last page adds up`, async () => {
      const page = await open('#/', { phone, saved: learner({ done: 3, missed: [`${COURSE}/3:0`], xp: 210 }) });
      await page.waitFor(isHome);
      const { plan } = await homeWords(page);
      assert.match(plan.join(', '), /Review 2 lessons.*, Fix 1 mistake.*, .*Asking for Data/);

      await click(page, '[data-act="start-plan"]');
      await page.waitFor(isAt, '#/session');
      for (const title of ['Review 1 of 2', 'Review 2 of 2', 'One you once missed']) {
        await page.waitFor((words) => document.querySelector('.gh-step-title')?.textContent === words, title);
        await answerAll(page);
        await page.waitFor(isFinishedQuiz);
        assert.equal(await text(page, '.gh-step-title'), title, 'the answers stay until the learner moves on');
        await click(page, '.gh-card .quiz-button');
      }
      await page.waitFor(() => Boolean(document.querySelector('.gh-open-lesson')));
      await click(page, '.gh-open-lesson .gh-button');
      await page.waitFor(isAt, `#/${COURSE}/lesson/4`);
      await page.waitFor(() => /Today’s plan 0 of \d+ minutes/.test(document.querySelector('.gh-bar:not([hidden])')?.textContent));

      if (phone) {
        await page.tap('[data-act="finish"]');
        await page.tap('dialog.ph-sheet a', 'See what you earned');
      } else {
        await page.waitFor(() => Boolean(document.querySelector('#btn-toggle-lesson-done')));
        await click(page, '#btn-toggle-lesson-done');
        await page.waitFor(() => document.querySelector('.gh-bar .gh-button')?.textContent === 'See what you earned');
        await click(page, '.gh-bar .gh-button');
      }
      await page.waitFor(isAt, '#/done');
      await page.waitFor(() => Boolean(document.querySelector('.gh-finish')));
      assert.equal(await text(page, '.gh-finish h1'), 'That’s today done');
      const gains = await page.evaluate(() => [...document.querySelectorAll('.gh-gains li')].map((el) => Number(el.querySelector('b').textContent)));
      const earned = async () => (await journal(page)).log.filter(({ on }) => on === TODAY).reduce((sum, { xp }) => sum + xp, 0);
      const total = gains.reduce((sum, xp) => sum + xp, 0);
      assert.equal(total, await earned());
      assert.equal(await text(page, '.gh-sum b'), `+${total} XP`);
      assert.match(await text(page, '.gh-prize'), /^Level 3: /, 'from 210 XP, this is the way to level 3');
      assert.ok(await page.evaluate(() => new Set(new Uint32Array(document.querySelector('.gh-prize canvas').getContext('2d').getImageData(0, 0, 56, 44).data.buffer)).size > 5), 'what is new is drawn');

      await click(page, '.gh-finish .gh-button');
      await page.waitFor(() => Boolean(document.querySelector('.gh-plan.is-done')));
      const after = await homeWords(page);
      assert.match(after.room.at(-1), /^New in your room\. /);
      assert.ok(after.plan.includes('Keep practicing'));
      await go(page, '#/session', () => location.hash === '#/done' && Boolean(document.querySelector('.gh-finish')));
      assert.equal(await earned(), total, 'looking again earns nothing');
      assert.equal(await page.evaluate(() => document.querySelector('.gh-bar').hidden), true);
    });
  }

  test('the minutes that were chosen are kept, and both versions go by them', async () => {
    const page = await open('#/', { saved: learner() });
    await page.waitFor(isHome);
    assert.ok((await homeWords(page)).plan.includes('Start, 10 minutes'));
    await page.tap('[data-act="minutes"]', '5');
    await page.waitFor(() => document.querySelector('.gh-plan .is-primary')?.textContent.trim() === 'Start, 5 minutes');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.value), '5', 'the focus stays on the choice');
    await page.setSize(COMPUTER);
    await page.navigate(`${baseUrl}?again#/`);
    await page.waitFor(() => Boolean(document.querySelector('[data-guild-home] .gh-plan')));
    assert.ok((await homeWords(page)).plan.includes('Start, 5 minutes'));
  });

  test('the bar under a lesson is there only while the plan is played, and not inside a lab', async () => {
    const lesson = `#/${COURSE}/lesson/3`;
    const isShowing = (page) => page.evaluate(() => !document.querySelector('.gh-bar').hidden);
    const days = { [TODAY]: { n: 0, min: 4, read: { [`${COURSE}/3`]: 4 } } };
    const page = await open(lesson, { saved: learner({ due: 0, days }) });
    await page.waitFor(() => Boolean(document.querySelector('[data-act="finish"]')));
    assert.equal(await isShowing(page), false);
    await go(page, '#/', isHome);
    assert.ok((await homeWords(page)).plan.includes('Carry on'));
    await click(page, '[data-act="start-plan"]');
    await page.waitFor((hash) => location.hash === hash && !document.querySelector('.gh-bar').hidden, lesson);
    assert.match(await text(page, '.gh-bar'), /^Today’s plan 4 of 10 minutes/);
    const lab = await page.evaluate(() => document.querySelector('.door[href]')?.getAttribute('href'));
    assert.match(lab, /\/lab\/1$/);
    await go(page, lab, () => document.querySelector('.gh-bar').hidden);
    await page.evaluate(() => history.back());
    await page.waitFor(() => !document.querySelector('.gh-bar').hidden);
    await go(page, '#/', isHome);
    await go(page, lesson, () => Boolean(document.querySelector('[data-act="finish"]')));
    assert.equal(await isShowing(page), false, 'going home is the end of playing');
  });

  test('a mixed quiz asks about finished lessons, and there is always another one', async () => {
    const page = await open('#/mixed', { saved: learner({ done: 4, due: 0 }) });
    await answerAll(page);
    await page.waitFor(isFinishedQuiz);
    assert.match(await text(page, '.gh-card .quiz'), /of 5/);
    assert.ok((await journal(page)).log.some(({ id }) => id === `mixed:${TODAY}`));
    await click(page, '.gh-card .quiz-button');
    await page.waitFor(() => Boolean(document.querySelector('.gh-card .quiz:not(.is-done)')));

    const newcomer = await open('#/mixed', { phone: null });
    await answerAll(newcomer);
    await newcomer.waitFor(isFinishedQuiz);
  });

  test('the published app knows all of a course that the local one knows', async () => {
    const page = await open('#/');
    const published = await page.evaluate(async () => {
      const { api } = await import('./js/api.mjs?fresh');
      return (await api.getWorkspace()).categories.flatMap(({ topics }) => topics);
    });
    const local = (await scanWorkspace(path.join(workDir, 'topics'))).categories.flatMap(({ topics }) => topics);
    assert.equal(published.length, local.length);
    for (const topic of local) {
      const same = published.find(({ slug }) => slug === topic.slug);
      for (const key of Object.keys(topic)) if (key !== 'lessons') assert.deepEqual(same[key], topic[key], `${topic.slug}: ${key}`);
      topic.lessons.forEach((lesson, i) => {
        for (const key of Object.keys(lesson)) assert.deepEqual(same.lessons[i][key] ?? null, lesson[key] ?? null, `${topic.slug} ${lesson.number}: ${key}`);
      });
    }
  });

  /* ---------- Practice ---------- */

  const BOTH = [['the phone', PHONE], ['the computer', null]];
  const ready = () => Boolean(document.querySelector('.ph-screen h1, .gh-page h1')) && !document.querySelector('[data-old]');
  const visit = async (page, hash) => {
    await page.evaluate((next) => {
      if (location.hash === next) return;
      document.querySelectorAll('.ph-screen, .gh-page').forEach((el) => (el.dataset.old = 'true'));
      location.hash = next;
    }, hash);
    await page.waitFor(ready);
  };
  const title = (page) => text(page, '.ph-screen h1, .gh-page h1');
  const isTitle = (words) => document.querySelector('.ph-screen h1, .gh-page h1')?.textContent.trim() === words;
  const pageWords = (page) => page.evaluate(() => (document.querySelector('.ph-screen main, .gh-page, .ph-screen')).textContent.replace(/\s+/g, ' ').trim());
  const reviewsOf = (page) => page.evaluate((course) => JSON.parse(localStorage.getItem('codex-static-overlay-v1')).notes[course].reviews, COURSE);
  const currentTab = (page) => page.evaluate(() => [...document.querySelectorAll('.ph-tabs [aria-current], #main-nav [aria-current]')].filter((el) => el.getClientRects().length).map((el) => el.textContent.trim()));

  test('Practice and the pages under it say the same on the phone and on the computer', async () => {
    const saved = learner({ done: 3, missed: [`${COURSE}/3:0`] });
    const [phone, computer] = [await open('#/practice', { saved }), await open('#/practice', { phone: null, saved })];
    const seen = (page) =>
      page.evaluate(() => {
        const words = (selector) => [...document.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
        return [words('h1'), words('.gh-sheet, .gh-hall h2, .gh-hall-count, .door').sort()];
      });
    for (const hash of ['#/practice', '#/reviews', '#/mistakes', '#/cards', '#/quiz', '#/labs', '#/words']) {
      for (const page of [phone, computer]) {
        await visit(page, hash);
        if (hash === '#/labs') await page.waitFor(() => Boolean(document.querySelector('.door[href^="#/labs/"]')));
        assert.deepEqual(await currentTab(page), ['Practice, lessons due'], hash);
      }
      // A quiz puts its options in a new order every time.
      if (hash === '#/reviews' || hash === '#/mistakes') assert.equal(await title(phone), await title(computer), hash);
      else assert.deepEqual(await seen(phone), await seen(computer), hash);
    }
  });

  for (const [name, phone] of BOTH) {
    test(`reviews, mistakes, and a quick quiz are played from Practice on ${name}`, async () => {
      const page = await open('#/practice', { phone, saved: learner({ done: 12, due: 2, missed: [`${COURSE}/3:0`] }) });
      await page.waitFor(() => Boolean(document.querySelector('.gh-first')));
      assert.match(await text(page, '.gh-first'), /2 lessons to review/);

      await click(page, '.gh-first .is-primary');
      for (const words of ['Review 1 of 2', 'Review 2 of 2']) {
        await page.waitFor(isTitle, words);
        await answerAll(page);
        await page.waitFor(isFinishedQuiz);
        await click(page, '.gh-card .quiz-button');
      }
      await page.waitFor(() => document.querySelector('.gh-notice h2')?.textContent === 'All caught up');
      assert.match(await pageWords(page), /2 lessons reviewed/);
      const days = Object.values(await reviewsOf(page)).map(({ due }) => due);
      assert.ok(days.every((day) => day > TODAY), 'nothing is due any more');
      assert.deepEqual(await currentTab(page), ['Practice'], 'and the dot is gone');

      await click(page, '.gh-notice .gh-button');
      await page.waitFor(() => location.hash === '#/practice' && !document.querySelector('.gh-notice'));
      await visit(page, '#/mistakes');
      await answerAll(page);
      await page.waitFor(isFinishedQuiz);
      await click(page, '.gh-card .quiz-button');
      await page.waitFor(() => Boolean(document.querySelector('.gh-notice')));

      await visit(page, '#/quiz-databases');
      const before = await reviewsOf(page);
      await answerAll(page);
      await page.waitFor(isFinishedQuiz);
      const after = await reviewsOf(page);
      const moved = Object.keys(after).filter((n) => after[n].due !== before[n].due);
      const said = await text(page, '.gh-card .quiz');
      assert.ok(moved.every((n) => after[n].due === addDays(TODAY, 1)), JSON.stringify(after));
      if (moved.length) assert.match(said, /comes back for review tomorrow/);
    });

    test(`a lab is opened from the hall on ${name}, and leaving it leads back to its door`, async () => {
      const page = await open('#/practice', { phone, saved: learner({ done: 1 }) });
      await visit(page, '#/labs');
      await page.waitFor(() => Boolean(document.querySelector('.door[href^="#/labs/"]')));
      const doors = await page.evaluate(() => [...document.querySelectorAll('.door')].map((el) => el.getAttribute('href')));
      assert.deepEqual(doors, Array.from({ length: 55 }, (_, i) => `#/labs/lab/${i + 1}`));
      const isOpen = (index) => document.querySelector('dialog.room[open]')?.dataset.lab === String(index);
      const isClosed = () => !document.querySelector('dialog.room[open]');

      await page.evaluate(() => document.querySelectorAll('.door')[6].click());
      await page.waitFor(isOpen, 6);
      assert.equal(await page.evaluate(() => location.hash), '#/labs/lab/7');
      assert.match(await text(page, 'dialog.room[open] .room-exit'), /Labs/);
      await page.evaluate(() => document.querySelector('dialog.room[open] .room-exit').click());
      await page.waitFor(isClosed);
      await page.waitFor(isAt, '#/labs');
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.door')].indexOf(document.activeElement)), 6, 'the focus is on the same door');

      await page.evaluate(() => document.querySelectorAll('.door')[30].click());
      await page.waitFor(isOpen, 30);
      await page.evaluate(() => history.back());
      await page.waitFor(isClosed);

      await page.navigate(`${baseUrl}?again#/labs/lab/55`);
      await page.waitFor(isOpen, 54);
      await page.evaluate(() => document.querySelector('dialog.room[open] .room-exit').click());
      await page.waitFor(isClosed);
      await page.waitFor(isAt, '#/labs');
      await page.waitFor(isTitle, 'Labs');
      await page.waitFor(() => {
        const { left, right } = document.activeElement.getBoundingClientRect();
        return document.activeElement.matches('.door') && left >= 0 && right <= innerWidth;
      });
    });
  }

  test('the word list finds a word as it is typed', async () => {
    const page = await open('#/words', { saved: learner() });
    await page.waitFor(() => document.querySelectorAll('.gh-fold').length > 5);
    await page.evaluate(() => {
      const input = document.querySelector('#gh-word-search');
      input.focus();
      input.value = 'token';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitFor(() => document.querySelector('.gh-word summary')?.textContent.toLowerCase().startsWith('token'));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'gh-word-search', 'typing can go on');
    await click(page, '.gh-word summary');
    await click(page, '.gh-word[open] .gh-link');
    await page.waitFor(() => /^#\/[^/]+\/[^/]+\/lesson\/\d+$/.test(location.hash));
  });

  test('on the computer a page opens at its top, and Back leads to where the last one was left', async () => {
    const page = await open('#/labs', { phone: null, saved: learner() });
    const scrolled = () => page.evaluate(() => Math.round(scrollY));
    const leaveAt = (top) => page.evaluate((y) => scrollTo(0, y), top);
    const at = (top) => Math.abs(scrollY - top) < 2;
    await page.waitFor(() => document.querySelectorAll('.door').length > 50);
    await leaveAt(900);
    await click(page, '#main-nav a', 'You');
    await page.waitFor(isTitle, 'You');
    assert.equal(await scrolled(), 0);
    await leaveAt(300);
    await page.evaluate(() => history.back());
    await page.waitFor(isTitle, 'Labs');
    await page.waitFor(at, 900);
    await page.evaluate(() => history.forward());
    await page.waitFor(isTitle, 'You');
    await page.waitFor(at, 300);
    await page.evaluate(() => void setTimeout(() => location.reload(), 0));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await page.waitFor(isTitle, 'You');
    await page.waitFor(at, 300);
  });

  test('Courses, its search, and the ideas say the same on the phone and on the computer', async () => {
    const saved = learner({ done: 3, due: 1 });
    const [phone, computer] = [await open('#/courses', { saved }), await open('#/courses', { phone: null, saved })];
    const seen = (page) =>
      page.evaluate(() => {
        const words = (selector) => [...document.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
        return [words('.gh-group h2'), words('.gh-lines b'), words('.gh-lines small'), words('.slate-shelf a')];
      });
    for (const hash of ['#/courses', '#/ideas', '#/search']) {
      for (const page of [phone, computer]) {
        await visit(page, hash);
        assert.deepEqual(await currentTab(page), ['Courses'], hash);
      }
      assert.deepEqual(await seen(phone), await seen(computer), hash);
    }
    const [groups, , counts, slates] = await (await visit(phone, '#/courses'), seen(phone));
    assert.deepEqual(groups, ['In progress', 'Not started', 'Short courses']);
    assert.match(counts[0], /^3 of 13 lessons done/);
    assert.ok(slates.length >= 8);

    for (const page of [phone, computer]) {
      await visit(page, '#/search');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'gh-search', 'ready to type');
      const find = (words) =>
        page.evaluate((value) => {
          const input = document.querySelector('#gh-search');
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return document.querySelector('[data-results]').textContent.replace(/\s+/g, ' ').trim();
        }, words);
      assert.match(await find('zzz'), /Nothing matches “zzz”/);
      assert.match(await find('git stores'), /Courses What Git Stores/);
      assert.match(await find('query plans'), /Query Plans/);
      await click(page, '[data-results] a', 'Query Plans');
      await page.waitFor(() => location.hash.startsWith('#/databases/how-databases-work/lesson/'));
    }
  });

  for (const [name, phone] of BOTH) {
    test(`a course can be added from Courses and from an idea on ${name}`, async () => {
      const page = await open('#/courses', { phone, saved: learner() });
      const panel = () => [...document.querySelectorAll('dialog[open]')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()).join(' | ');
      const waitForPanel = (words) => page.waitFor((expected) => [...document.querySelectorAll('dialog[open]')].some((el) => el.textContent.includes(expected)), words);
      await click(page, '[data-act="add-course"]');
      await waitForPanel('Paste from an AI chat');
      assert.match(await page.evaluate(panel), /Add a course.*Generate with AI.*Start empty/);
      await click(page, 'dialog[open] [data-act="add-generate"]');
      await waitForPanel('with your own Gemini key');
      await click(page, 'dialog[open] [data-act="add-paste"]');
      await page.waitFor(() => document.querySelector('#modal-ingest').open && document.querySelectorAll('dialog[open]').length === 1);

      await page.evaluate(() => document.querySelector('#modal-ingest').close());
      await visit(page, '#/ideas');
      await click(page, '[data-act="idea"]', 'Finding and Fixing Bugs');
      await waitForPanel('Reading errors');
      await click(page, 'dialog[open] [data-act="add-empty"]');
      await page.waitFor(() => document.querySelector('#modal-new-topic').open && document.querySelectorAll('dialog[open]').length === 1);
      assert.equal(await page.evaluate(() => document.querySelector('#new-topic-name').value), 'Finding and Fixing Bugs');
    });
  }

  test('the home page also leads to the other courses that are open', async () => {
    const saved = learner({ done: 3, due: 0 });
    saved['codex-static-overlay-v1'].statuses['security/encryption'] = { 1: true };
    const seen = [];
    for (const phone of [PHONE, null]) {
      const page = await open('#/', { phone, saved });
      await page.waitFor(isHome);
      const also = await page.evaluate(() => [...document.querySelectorAll('[data-part="more"] .gh-sheet')].find((el) => el.querySelector('h2')?.textContent === 'Also started')?.textContent.replace(/\s+/g, ' ').trim());
      assert.match(also || '', /^Also started .*lesson \d+ of \d+$/);
      const plan = await text(page, '.gh-plan');
      assert.ok(!plan.includes(also.replace(/^Also started /, '').split(/, lesson/)[0]), 'not what the plan has already');
      seen.push(also);
      assert.equal(await page.evaluate(() => Boolean(document.querySelector('.gh-glance h2')?.getClientRects().length)), !phone, 'the computer has room for the progress too');
      await click(page, '[data-part="more"] a');
      await page.waitFor(() => /\/lesson\/\d+$/.test(location.hash));
    }
    assert.equal(seen[0], seen[1]);

    const first = await open('#/');
    await first.waitFor(isHome);
    assert.match(await text(first, '[data-part="more"]'), /^Or pick another course/);
  });

  test('the top bar of the computer is one row in every window', async () => {
    const page = await open('#/', { phone: null, saved: learner() });
    await page.waitFor(isHome);
    for (const width of [1600, 1280, 1100, 1000, 900, 820, 769]) {
      await page.setSize({ width, height: 860, isPhone: false });
      const bar = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.tavern-banner :is(a, button)')].filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect());
        return { isOneRow: Math.max(...boxes.map(({ top }) => top)) < Math.min(...boxes.map(({ bottom }) => bottom)), ends: Math.max(...boxes.map(({ right }) => right)) <= innerWidth, width: document.documentElement.scrollWidth <= innerWidth };
      });
      assert.deepEqual(bar, { isOneRow: true, ends: true, width: true }, `${width} pixels wide`);
    }
  });

  test('the top bar of the computer leads everywhere, and keeps the level up to date', async () => {
    const page = await open('#/', { phone: null, saved: learner({ done: 1, due: 0 }) });
    await page.waitFor(isHome);
    const chip = () => text(page, '#level-chip');
    assert.match(await chip(), /Level 1/);
    assert.deepEqual(await currentTab(page), ['Today']);
    for (const [link, words] of [['Courses', 'Courses'], ['Practice', 'Practice'], ['You', '']]) {
      await click(page, '#main-nav a', link);
      await page.waitFor((name) => [...document.querySelectorAll('#main-nav [aria-current]')].some((el) => el.textContent.trim() === name), link);
      if (words) assert.equal(await title(page), words);
    }
    await click(page, '#level-chip');
    await page.waitFor(isTitle, 'Progress');
    const shown = await page.evaluate(() => document.querySelector('#level-chip .gh-rod > i').style.inlineSize);
    await visit(page, `#/${COURSE}/lesson/2`).catch(() => {});
    await page.waitFor(() => Boolean(document.querySelector('#btn-toggle-lesson-done')));
    await click(page, '#btn-toggle-lesson-done');
    await page.waitFor((before) => document.querySelector('#level-chip .gh-rod > i').style.inlineSize !== before, shown);
  });

  /* ---------- The feel of an app ---------- */

  const isWelcome = () => Boolean(document.querySelector('.gh-welcome'));
  const profileOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('codex-profile-v1')));
  const stepWords = (page) => text(page, '.gh-welcome h1');

  for (const [name, phone] of BOTH) {
    test(`someone new is shown around on ${name}, and the plan goes by what they chose`, async () => {
      const page = await open('#/', { phone, isNew: true });
      await page.waitFor(isWelcome);
      assert.equal(await page.evaluate(() => location.hash), '#/welcome');
      assert.equal(await stepWords(page), 'Welcome to Alchemist’s Codex');
      assert.ok(await page.evaluate(() => !document.querySelector('.ph-tabs')?.getClientRects().length), 'no tabs yet');
      const next = async (words, title) => {
        await click(page, '.gh-welcome-next .gh-button', words);
        await page.waitFor((expected) => document.querySelector('.gh-welcome h1')?.textContent === expected, title);
      };
      await next('Get started', 'Who’s studying?');
      await page.evaluate(() => {
        const input = document.querySelector('#gh-name');
        input.value = 'Robin';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await click(page, '[data-act="portrait"]', 'Raven');
      await page.waitFor(() => document.querySelector('[data-value="raven"]').getAttribute('aria-pressed') === 'true');
      await next('Next', 'How much do you want to study?');
      await click(page, '[data-act="goal"]', '3');
      await page.waitFor(() => document.querySelector('[data-act="goal"][aria-pressed="true"]')?.textContent === '3');
      await click(page, '[data-act="minutes"]', '20');
      await page.waitFor(() => document.querySelector('[data-act="minutes"][aria-pressed="true"]')?.textContent === '20');
      await next('Next', 'What would you like to learn?');
      assert.equal(await page.evaluate(() => document.querySelectorAll('.gh-pick').length), 12);
      await click(page, '.gh-pick', 'Shipping Code Safely');
      await click(page, '.gh-pick', 'Chromium');
      await click(page, '.gh-pick', 'Chromium'); // and not after all
      // Going back and on again keeps everything.
      await click(page, '.gh-welcome-link', 'Back');
      await page.waitFor((expected) => document.querySelector('.gh-welcome h1')?.textContent === expected, 'How much do you want to study?');
      await next('Next', 'What would you like to learn?');
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.gh-pick[aria-pressed="true"] b')].map((el) => el.textContent)), ['Shipping Code Safely']);
      await click(page, '.gh-welcome-next .gh-button', 'Enter the guild hall');
      await page.waitFor(isHome);
      const { name: called, portrait, goal, minutes, interests, welcomed } = await profileOf(page);
      assert.deepEqual([called, portrait, goal, minutes, welcomed], ['Robin', 'raven', 3, 20, true]);
      assert.equal(interests.length, 1);
      const words = await homeWords(page);
      assert.match(words.head[0], /, Robin$/);
      assert.match(words.plan.join(' '), /Shipping Code Safely/);
      await page.evaluate(() => void setTimeout(() => location.reload(), 0));
      await new Promise((resolve) => setTimeout(resolve, 300));
      await page.waitFor(isHome);
      assert.ok(!(await page.evaluate(isWelcome)), 'once is enough');
    });
  }

  test('the welcome can be skipped, and never stands in the way', async () => {
    const reader = await open(`#/${COURSE}/lesson/1`, { isNew: true });
    assert.equal(await reader.evaluate(() => location.hash), `#/${COURSE}/lesson/1`, 'a link to a lesson opens the lesson');
    const page = await open('#/', { isNew: true });
    await page.waitFor(isWelcome);
    await page.tap('.gh-welcome-link', 'Skip');
    await page.waitFor(isHome);
    const { goal, minutes } = await profileOf(page);
    assert.deepEqual([goal, minutes], [4, 10]);
    const { 'codex-profile-v1': profile, ...progress } = learner();
    for (const phone of [PHONE, null]) {
      const old = await open('#/', { phone, isNew: true, saved: progress });
      await old.waitFor(isHome);
      assert.equal((await profileOf(old)).welcomed, true, 'whoever has studied before is known here');
    }
  });

  test('a reminder goes into the learner’s own calendar', async () => {
    for (const [, phone] of BOTH) {
      const page = await open('#/settings', { phone, saved: learner() });
      await click(page, 'a', 'Remind me');
      await page.waitFor(isTitle, 'Remind me');
      await page.evaluate(() => {
        URL.createObjectURL = (blob) => {
          blob.text().then((file) => (window.savedFile = file));
          return '#/reminder';
        };
        const time = document.querySelector('#gh-time');
        time.value = '07:45';
        time.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const days = () => page.evaluate(() => [...document.querySelectorAll('[data-act="reminder-day"][aria-pressed="true"]')].map((el) => el.dataset.value));
      assert.equal((await days()).length, 4, 'as many as the goal');
      await click(page, '[data-value="WE"]');
      await page.waitFor(() => document.querySelector('[data-value="WE"]').getAttribute('aria-pressed') === 'true');
      assert.equal(await page.evaluate(() => document.querySelector('#gh-time').value), '07:45');
      await click(page, '[data-act="reminder-save"]');
      await page.waitFor(() => Boolean(window.savedFile));
      const file = await page.evaluate(() => window.savedFile);
      assert.match(file, /DTSTART:\d{8}T074500\r\n/);
      assert.match(file, new RegExp(`BYDAY=${(await days()).join()}\r\n`));
      assert.match(await page.evaluate(() => document.querySelector('[data-google]').href), /T074500%2F/);
    }
  });

  test('screens slide the right way, and quick taps end on the last one', async () => {
    const page = await open('#/', { saved: learner(), isMoving: true });
    await page.waitFor(isHome);
    await page.evaluate(() => {
      window.ways = [];
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (change) => {
        window.ways.push(document.documentElement.dataset.way);
        return start(change);
      };
    });
    const still = () => !document.documentElement.dataset.way;
    await page.tap('.ph-tabs a', 'Practice');
    await page.waitFor(isTitle, 'Practice');
    await page.waitFor(still);
    await page.tap('a', 'Labs');
    await page.waitFor(isTitle, 'Labs');
    await page.waitFor(still);
    await page.evaluate(() => scrollTo(0, 700));
    await page.tap('.ph-tabs a', 'You');
    await page.waitFor(() => Boolean(document.querySelector('#gh-me-name')));
    await page.waitFor(still);
    await page.evaluate(() => history.back());
    await page.waitFor(isTitle, 'Labs');
    await page.waitFor(() => Math.abs(scrollY - 700) < 2);
    await page.waitFor(still);
    await page.evaluate(() => scrollTo(0, 0));
    await page.tap('[data-act="up"], [data-act="back"]');
    await page.waitFor(isTitle, 'Practice');
    await page.waitFor(still);
    assert.deepEqual(await page.evaluate(() => window.ways), ['across', 'on', 'across', 'back', 'back']);
    await page.evaluate(async () => {
      for (const hash of ['#/you', '#/labs', '#/courses', '#/settings']) {
        location.hash = hash;
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
    });
    await page.waitFor(isTitle, 'Settings');
    await page.waitFor(still);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(await title(page), 'Settings');
    assert.deepEqual(await currentTab(page), ['You']);
  });

  test('vibration and the number on the icon are offered where they work, and can be turned off', async () => {
    const page = await open('#/settings', { saved: learner() });
    const isOffered = (act) => page.evaluate((name) => Boolean(document.querySelector(`[data-act="${name}"]`)), act);
    assert.deepEqual([await isOffered('touch'), await isOffered('badge')], [true, false]);
    await page.evaluate(() => {
      window.felt = [];
      navigator.vibrate = (pattern) => window.felt.push(pattern);
      window.badges = [];
      navigator.setAppBadge = async (count) => window.badges.push(count);
      navigator.clearAppBadge = async () => window.badges.push(0);
      const ask = window.matchMedia.bind(window);
      window.matchMedia = (query) => (query.includes('standalone') ? { matches: true } : ask(query));
    });
    const press = async (act, value) => {
      await click(page, `[data-act="${act}"][data-value="${value}"]`);
      await page.waitFor((target) => document.querySelector(target)?.getAttribute('aria-pressed') === 'true', `[data-act="${act}"][data-value="${value}"]`);
    };
    const felt = () => page.evaluate(() => window.felt.splice(0).length);
    await page.tap('.ph-tabs a', 'Practice');
    await page.waitFor(isTitle, 'Practice');
    assert.ok(await felt());
    await visit(page, '#/settings');
    assert.equal(await isOffered('badge'), true, 'on the home screen');
    await press('badge', 'true');
    assert.deepEqual(await page.evaluate(() => window.badges), [2]);
    await press('badge', 'false');
    assert.deepEqual(await page.evaluate(() => window.badges), [2, 0]);
    await press('touch', 'false');
    await felt();
    await page.tap('.ph-tabs a', 'Practice');
    await page.waitFor(isTitle, 'Practice');
    assert.equal(await felt(), 0);

    const computer = await open('#/settings', { phone: null, saved: learner() });
    assert.equal(await computer.evaluate(() => Boolean(document.querySelector('[data-act="touch"]'))), false);
  });

  test('the shortcuts on the app’s icon lead to pages that exist', async () => {
    const { shortcuts } = JSON.parse(await fs.readFile(path.join(distDir, 'manifest.webmanifest'), 'utf8'));
    assert.equal(shortcuts.length, 4);
    const page = await open('#/', { saved: learner({ done: 3 }) });
    for (const { url, icons } of shortcuts) {
      await fs.access(path.join(distDir, icons[0].src));
      await visit(page, url.replace('./', ''));
      assert.equal(await page.evaluate(() => location.hash), url.replace('./', ''));
    }
  });
});
