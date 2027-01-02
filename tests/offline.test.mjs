import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import { buildPages } from '../scripts/build-pages.mjs';
import { chromePath, launchChrome } from './chrome.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const BASE = '/Codex/'; // The published site also lives in a folder, not at the root.
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>';

let workDir;
let topicsDir;
let courseDir;
let distDir;

const writeLesson = (number, text) =>
  fs.writeFile(
    path.join(courseDir, `lessons/0${number}-part-${number}.md`),
    `📍 Lesson ${number} of 2 — Part ${number}\n\n## Section\n\n${text}\n\n![A picture](assets/picture-${number}.svg)\n\n## Active Recall Check\n\nWhy?\n`
  );
const build = () => buildPages({ topicsDir, distDir });
const readServiceWorker = () => fs.readFile(path.join(distDir, 'sw.js'), 'utf8');
const listedFiles = (source) => new Map(JSON.parse(source.match(/new Map\((\[\[.*\]\])\)/)[1]));

beforeEach(async () => {
  workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-offline-'));
  topicsDir = path.join(workDir, 'topics');
  distDir = path.join(workDir, 'dist');
  courseDir = path.join(topicsDir, 'databases/test-course');
  await fs.mkdir(path.join(courseDir, 'lessons'), { recursive: true });
  await fs.mkdir(path.join(courseDir, 'assets'));
  await fs.writeFile(path.join(courseDir, 'meta.json'), JSON.stringify({ title: 'Test Course', category: 'databases', familiarity: 'new' }));
  await fs.writeFile(
    path.join(courseDir, 'syllabus.md'),
    '# Test Course\n\n| # | Title | Covers | Level | Status |\n|---|---|---|---|---|\n| 1 | Part 1 | A | 🟢 | ⬜ |\n| 2 | Part 2 | B | 🟢 | ⬜ |\n'
  );
  for (const number of [1, 2]) {
    await writeLesson(number, `Original text ${number}.`);
    await fs.writeFile(path.join(courseDir, `assets/picture-${number}.svg`), SVG);
  }
  await build();
});
afterEach(() => fs.rm(workDir, { recursive: true, force: true }));

describe('the published site’s file list', () => {
  test('covers every file, with a hash of what is in it', async () => {
    const listed = listedFiles(await readServiceWorker());
    const entries = await fs.readdir(distDir, { recursive: true, withFileTypes: true });
    const onDisk = entries
      .filter((entry) => entry.isFile() && !['sw.js', '.nojekyll'].includes(entry.name))
      .map((entry) => path.relative(distDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
    assert.deepEqual([...listed.keys()], onDisk.sort());
    for (const [file, hash] of listed) {
      const content = await fs.readFile(path.join(distDir, file));
      assert.equal(hash, `sha256-${createHash('sha256').update(content).digest('base64')}`, file);
    }
  });

  test('stays the same when nothing changed, and one lesson changes one file', async () => {
    const first = await readServiceWorker();
    await build();
    assert.equal(await readServiceWorker(), first);

    await writeLesson(1, 'New text.');
    await build();
    const [before, after] = [listedFiles(first), listedFiles(await readServiceWorker())];
    assert.deepEqual([...after].filter(([file, hash]) => before.get(file) !== hash).map(([file]) => file), ['static-data/bundle.json']);
  });

  test('nothing on the page comes from another site', async () => {
    const sources = ['index.html', ...['tokens', 'layout', 'components', 'phone', 'scrolls', 'rooms', 'slate', 'fonts'].map((name) => `styles/${name}.css`)];
    for (const file of sources) {
      const text = await fs.readFile(path.join(distDir, file), 'utf8');
      assert.doesNotMatch(text, /(?:src|href)="https?:|url\(['"]?https?:|@import/, file);
    }
  });
});

describe('with no connection', { skip: chromePath ? false : 'Chrome not found (set CHROME_PATH to run these)' }, () => {
  let chrome;
  let page;
  let server;
  let port = 0;
  let requested;
  let broken;

  const goOnline = async () => {
    server = http.createServer(async (req, res) => {
      const { pathname } = new URL(req.url, 'http://localhost');
      const file = pathname.startsWith(BASE) ? decodeURIComponent(pathname.slice(BASE.length)).replace(/(^|\/)$/, '$1index.html') : '';
      requested.push(file);
      const content = file && !broken.has(file) && (await fs.readFile(path.join(distDir, file)).catch(() => null));
      // Nothing may come from the browser's ordinary cache, or these tests would prove nothing.
      res.writeHead(content ? 200 : 404, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain', 'Cache-Control': 'no-store' });
      res.end(content || 'Not found');
    });
    await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
    port = server.address().port;
  };
  const goOffline = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };

  const open = async (hash = '') => {
    // Leaving for a blank page first makes this a real page load, not a move within the page.
    await page.evaluate((url) => location.replace(url), 'about:blank').catch(() => {});
    await page.waitFor(() => location.href === 'about:blank');
    await page.navigate(`http://127.0.0.1:${port}${BASE}${hash}`);
  };
  const waitForStatus = (status) =>
    page.waitFor((expected) => document.querySelector('#sync-status')?.dataset.offline === expected, status);
  const lessonText = () => document.querySelector('main').textContent;
  const lesson = (number) => `#/databases/test-course/lesson/${number}`;

  before(async () => {
    chrome = await launchChrome();
  });
  after(() => chrome?.close());

  beforeEach(async () => {
    requested = [];
    broken = new Set();
    port = 0;
    await goOnline();
    page = await chrome.openPage('about:blank');
  });
  afterEach(async () => {
    await page.close();
    if (server.listening) await goOffline();
  });

  test('one visit is enough to open every page, picture, and font later', async () => {
    await open();
    await waitForStatus('ready');
    assert.match(await page.evaluate(() => document.querySelector('#toast-region').textContent), /Saved to this device/);

    await goOffline();
    await open();
    await page.waitFor(() => Boolean(document.querySelector('.gh-plan')));
    await waitForStatus('ready');

    for (const number of [1, 2]) {
      await open(lesson(number)); // Neither lesson was opened while online.
      await page.waitFor((text) => document.querySelector('main').textContent.includes(text), `Original text ${number}.`);
      await page.waitFor(() => document.querySelector('main img[src*="picture"]')?.naturalWidth > 0);
    }
    await open('#/labs'); // Nor was the hall of labs.
    await page.waitFor(() => Boolean(document.querySelector('.gh-page h1')));
    await open('#/session'); // Nor was today's plan.
    await page.waitFor(() => Boolean(document.querySelector('.gh-step-title')));
    const fonts = await page.evaluate(async () => {
      const faces = [...document.fonts];
      await Promise.all(faces.map((face) => face.load()));
      return faces.map((face) => face.status);
    });
    assert.equal(fonts.length, 12);
    assert.ok(fonts.every((status) => status === 'loaded'));
  });

  test('the prototype gallery opens from Settings, with its lesson and picture, online and later offline', async () => {
    const galleryWorks = async () => {
      await page.waitFor(() => document.querySelector('#proto-stage').textContent.includes('Original text 1.'));
      await page.waitFor(() => document.querySelector('#proto-stage img[src*="picture-1"]')?.naturalWidth > 0);
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgba(0, 0, 0, 0)', 'styled');
    };
    await open();
    await waitForStatus('ready');
    const link = await page.evaluate(() => document.querySelector('#modal-settings a[href$="prototypes/"]').getAttribute('href'));
    await open(link);
    await galleryWorks();
    assert.equal(await page.evaluate(() => new URL(document.querySelector('.pixel-link').href).pathname), BASE);

    await goOffline();
    await open(link);
    await galleryWorks();
  });

  test('an update waits for the learner, downloads only what changed, and keeps their notes', async () => {
    await open(lesson(1));
    await waitForStatus('ready');
    await writeLesson(1, 'Rewritten text.');
    await build();

    requested.length = 0;
    await open(lesson(1));
    await page.waitFor(() => !document.querySelector('#update-notice').hidden);
    assert.deepEqual([...new Set(requested)].sort(), ['', 'static-data/bundle.json', 'sw.js']); // '' is the check for a local server.
    assert.match(await page.evaluate(lessonText), /Original text 1\./, 'the open lesson was left alone');

    await page.evaluate(() => {
      const input = document.querySelector('#recall-answer-input');
      input.value = 'My half-finished note';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#btn-update-now').click();
    });
    await page.waitFor(() => document.querySelector('main').textContent.includes('Rewritten text.'));
    assert.equal(await page.evaluate(() => document.querySelector('#recall-answer-input').value), 'My half-finished note');
    assert.equal(await page.evaluate(() => document.querySelector('#update-notice').hidden), true);

    await goOffline();
    await open(lesson(1));
    await page.waitFor(() => document.querySelector('main').textContent.includes('Rewritten text.'));
    const saved = await page.evaluate(async () => (await (await caches.open('alchemists-codex')).keys()).length);
    assert.equal(saved, listedFiles(await readServiceWorker()).size, 'the old version was cleared away');
  });

  test('it never claims to be saved when a file is missing, and picks up where it stopped', async () => {
    const missing = 'static-data/assets/databases/test-course/assets/picture-2.svg';
    broken.add(missing);
    await open();
    await waitForStatus('failed');
    assert.match(await page.evaluate(() => document.querySelector('#sync-status').title), /Not fully saved yet/);

    broken.clear();
    requested.length = 0;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await waitForStatus('ready');
    assert.deepEqual(requested.filter((file) => file !== 'sw.js'), [missing]);
  });

  test('a file the browser lost is noticed and saved again', async () => {
    await open();
    await waitForStatus('ready');
    const loseOne = () =>
      page.evaluate(async () => {
        const cache = await caches.open('alchemists-codex');
        const [first] = (await cache.keys()).filter(({ url }) => url.includes('picture-1'));
        return cache.delete(first);
      });

    assert.equal(await loseOne(), true);
    await goOffline();
    await open();
    await waitForStatus('failed');

    await goOnline();
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await waitForStatus('ready');
  });
});
