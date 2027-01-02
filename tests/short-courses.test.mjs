import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSyllabusMarkdown, scanWorkspace } from '../lib/curriculum.mjs';
import { DRAWING_NAMES, drawing } from '../public/js/chalk.mjs';
import * as engine from '../public/js/chromium-engine.mjs';
import * as docker from '../public/js/container-engine.mjs';
import * as cdn from '../public/js/cdn-engine.mjs';
import * as code from '../public/js/code-engine.mjs';
import * as git from '../public/js/git-engine.mjs';
import { ashore, isLand, projection } from '../public/js/lab-world.mjs';
import * as mcp from '../public/js/mcp-engine.mjs';
import * as pictures from '../public/js/picture-engine.mjs';
import * as voice from '../public/js/voice-engine.mjs';
import { highlightCode } from '../public/js/highlighter.mjs';
import { renderMarkdown } from '../public/js/markdown.mjs';
import { MOST_LESSONS, SHORT_COURSES, formOf, isShort, minutesOf, sizeOf, slateEntry, slateFront, smallSlate, unitOf } from '../public/js/slate.mjs';

const TOPICS = new URL('../topics/', import.meta.url);
const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;

describe('Short courses', async () => {
  const { categories } = await scanWorkspace(fileURLToPath(TOPICS));
  const slugs = categories.find(({ slug }) => slug === SHORT_COURSES).topics.map(({ slug }) => slug);
  const courses = await Promise.all(
    slugs.map(async (slug) => ({ slug, ...JSON.parse(await fs.readFile(new URL(`${SHORT_COURSES}/${slug}/meta.json`, TOPICS), 'utf8')) }))
  );
  const lessonsOf = async (slug) => {
    const folder = new URL(`${SHORT_COURSES}/${slug}/lessons/`, TOPICS);
    const names = (await fs.readdir(folder)).filter((name) => name.endsWith('.md')).sort();
    return Promise.all(names.map((name) => fs.readFile(new URL(name, folder), 'utf8')));
  };

  test('Chromium, Containers and Docker, MCP, CDNs, Git, generated pictures, voices, and generated code are eight of them', () => assert.ok(['chromium', 'containers-and-docker', 'mcp', 'cdn', 'git', 'pictures-and-videos', 'listening-and-speaking', 'generating-code'].every((name) => slugs.includes(name))));

  for (const { slug, form } of courses) {
    test(`${slug}: one to three short lessons, and one lab at most in the whole course`, async () => {
      const lessons = await lessonsOf(slug);
      assert.ok(lessons.length >= 1 && lessons.length <= MOST_LESSONS, `${lessons.length} lessons`);
      for (const [i, text] of lessons.entries()) assert.ok(wordsIn(text) <= 800, `lesson ${i + 1} has ${wordsIn(text)} words`);
      const labs = lessons.map((text) => (text.match(/^```sandbox$/gm) || []).length);
      assert.ok(labs.reduce((sum, count) => sum + count, 0) <= 1, 'more than one lab');
      assert.deepEqual(form.lessons.map(({ hasLab }) => Number(Boolean(hasLab))), labs, 'the course page says where the lab is');
    });

    test(`${slug}: its slate knows how long it takes, and every drawing it names exists`, async () => {
      assert.equal(form.kind, 'slate');
      assert.ok(form.lessons.every(({ minutes }) => minutes > 0 && minutes <= 12));
      const named = (await lessonsOf(slug)).flatMap((text) => [...text.matchAll(/^```chalk\n(\S+)/gm)].map((match) => match[1]));
      for (const name of [form.sketch, ...named]) assert.ok(DRAWING_NAMES.includes(name), name);
    });
  }

  test('the whole section gets the slate, and no other course does', () => {
    assert.deepEqual(formOf(SHORT_COURSES, undefined), { kind: 'slate' });
    assert.equal(formOf('databases', undefined), null);
    assert.deepEqual(formOf('databases', { kind: 'cabinet' }), { kind: 'cabinet' });
    assert.deepEqual([isShort({ category: SHORT_COURSES }), isShort({ category: 'databases' }), isShort(null)], [true, false, false]);
    assert.deepEqual([unitOf({ category: SHORT_COURSES }), unitOf({ category: 'databases' })], ['Lesson', 'Scroll']);
  });

  test('a course someone adds works without any notes for the slate', () => {
    const lesson = { number: 1, title: 'Images & layers', covers: 'What an image is', completed: false, hasContent: true };
    const detail = { category: SHORT_COURSES, form: formOf(SHORT_COURSES), lessons: [lesson] };
    assert.equal(slateEntry(detail, lesson).teaches, 'What an image is');
    assert.equal(slateEntry({ ...detail, form: null }, lesson), null);
    const page = slateFront(detail, () => 'href="#"');
    assert.match(page, /Images &amp; layers/);
    assert.doesNotMatch(page, /undefined|NaN|null/);
    assert.equal(minutesOf(detail.form), 0);
    const card = smallSlate({ title: 'A <b>', lessons: [lesson], progress: { completed: 0, total: 1 }, minutes: 0 }, 'a', 'href="#"');
    assert.match(card, /A &lt;b&gt;/);
    assert.match(card, /1 lesson</);
  });

  test('the size of a course reads like a sentence', () => {
    assert.equal(sizeOf(1, 0), '1 short lesson');
    assert.equal(sizeOf(3, 19), '3 short lessons, about 19 minutes');
  });

  test('a syllabus with a single lesson is still a syllabus', () => {
    const { rows, lessons = rows } = parseSyllabusMarkdown('# DNS\n\nFamiliarity: 🟢 New\n\n| # | Title | Covers | Level | Status |\n|---|---|---|---|---|\n| 1 | Names and numbers | What a lookup does | 🟢 | Not started |\n');
    assert.equal(lessons.length, 1);
  });

  test('a chalk drawing says what it shows, and an unknown one leaves nothing behind', () => {
    for (const name of DRAWING_NAMES) {
      assert.match(drawing(name), /^\s*<svg[^>]*role="img"[^>]*aria-label="[^"]{20,}"/, name);
      assert.match(renderMarkdown(`\`\`\`chalk\n${name}\n\`\`\``), /<figure class="chalk-figure">/);
    }
    assert.equal(drawing('nobody-drew-this'), '');
  });
});

describe('The small browser engine behind the lab', () => {
  const elements = engine.parse(engine.PAGE);
  const boxes = engine.layout(elements);
  const named = (tag, className = '') => elements.find((element) => element.tag === tag && element.className === className);

  test('parsing makes a tree: every element knows what it is inside of', () => {
    assert.deepEqual(elements.map(({ tag }) => tag), ['body', 'header', 'h1', 'img', 'p', 'p', 'button']);
    assert.equal(named('h1').parent, named('header').id);
    assert.equal(named('img').parent, named('body').id, 'an image has no closing tag, and still nothing ends up inside it');
    assert.deepEqual([named('h1').words, named('h1').depth, named('h1').line], ['The Kettle', 2, 2]);
  });

  test('layout gives every element a box inside its parent’s, except the one with display: none', () => {
    const hidden = named('p', 'late');
    assert.deepEqual(boxes.flatMap((box, id) => (box ? [] : [id])), [hidden.id]);
    for (const { id, parent } of elements) {
      if (!boxes[id] || parent === null) continue;
      const [inner, outer] = [boxes[id], boxes[parent]];
      assert.ok(inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h, elements[id].tag);
    }
  });

  test('nothing overlaps what stands beside it', () => {
    const row = elements.filter(({ id, parent }) => parent === 0 && boxes[id]).map(({ id }) => boxes[id]);
    row.slice(1).forEach((box, i) => assert.ok(box.y >= row[i].y + row[i].h));
  });

  test('without the rule, the hidden element takes its place, and the rest moves down', () => {
    const shown = engine.layout(elements, { rules: [] });
    assert.ok(shown[named('p', 'late').id]);
    assert.ok(shown[named('button').id].y > boxes[named('button').id].y);
  });

  test('painting puts only the button on a sheet of its own', () => {
    const drawn = engine.paint(elements, boxes);
    assert.equal(drawn.length, 6);
    assert.deepEqual(drawn.filter(({ sheet }) => sheet).map(({ id }) => id), [named('button').id]);
  });

  test('a change repeats the steps the lesson says it does', () => {
    for (const property of ['left', 'top', 'width']) assert.deepEqual(engine.stepsFor(property).slice(-3), ['layout', 'paint', 'composite'], property);
    for (const property of ['color', 'box-shadow']) assert.deepEqual(engine.stepsFor(property), ['style', 'paint', 'composite'], property);
    for (const property of ['transform', 'opacity']) assert.deepEqual(engine.stepsFor(property), ['composite'], property);
  });

  test('moving by left gets slower with every element, and by transform it doesn’t', () => {
    assert.equal(engine.refreshesFor('left', 1000), 1);
    assert.equal(engine.refreshesFor('left', 3000), 2);
    assert.ok(engine.refreshesFor('left', 5000) > 2);
    assert.equal(engine.frameTime('transform', 100), engine.frameTime('transform', 5000));
    assert.deepEqual(['left', 'transform'].map((property) => engine.picturesPerSecond(property, 3000)), [30, 60]);
  });

  test('while JavaScript is busy, only what the compositor does goes on', () => {
    assert.deepEqual(['left', 'color', 'transform', 'opacity'].map(engine.movesWhileBusy), [false, false, true, true]);
    assert.equal(engine.picturesWhileBusy('left', { work: 3000, piece: 3000 }), 0);
    assert.equal(engine.picturesWhileBusy('left', { work: 3000, piece: 100 }), 29);
    assert.equal(engine.picturesWhileBusy('transform', { work: 3000, piece: 3000 }), 180);
  });

  test('a tap waits for the piece in progress, and never longer than one piece', () => {
    assert.equal(engine.waitFor(700, { work: 3000, piece: 3000 }), 2300);
    assert.equal(engine.waitFor(700, { work: 3000, piece: 500 }), 300);
    assert.equal(engine.waitFor(3000, { work: 3000, piece: 500 }), 0);
    for (const piece of [50, 100, 200, 300, 500, 750, 1500]) {
      for (let tap = 0; tap < 3000; tap += 7) {
        const wait = engine.waitFor(tap, { work: 3000, piece });
        assert.ok(wait > 0 && wait <= piece && tap + wait <= 3000, `${tap} in pieces of ${piece}: ${wait}`);
      }
    }
  });
});

describe('The small container engine behind the lab', () => {
  const first = { 'package.json': 1, 'server.js': 1 };
  const ids = ['base', 'list', 'packages', 'code'];

  /** How long it takes to build again in this order, once `files` have changed. */
  const again = (order, files) => {
    const cache = new Set(docker.build(order, first).steps.map(({ key }) => key));
    return docker.build(order, { ...first, ...files }, cache);
  };

  test('nothing changed, nothing built', () => {
    const { steps, seconds } = again(ids, {});
    assert.ok(steps.every(({ isCached }) => isCached));
    assert.equal(seconds, 0);
  });

  test('from the first change on, every layer is built again', () => {
    assert.deepEqual(again(ids, { 'server.js': 2 }).steps.map(({ isCached }) => isCached), [true, true, true, false]);
    assert.deepEqual(again(ids, { 'package.json': 2 }).steps.map(({ isCached }) => isCached), [true, false, false, false]);
    assert.deepEqual(again(['base', 'code', 'packages'], { 'server.js': 2 }).steps.map(({ isCached }) => isCached), [true, false, false]);
  });

  test('only one order that starts is quick after an edit, and it is the one from the lesson', () => {
    const orders = (rest) => [[], ...rest.flatMap((id) => orders(rest.filter((other) => other !== id)).map((more) => [id, ...more]))];
    const quick = orders(ids.slice(1)).map((rest) => ['base', ...rest]).filter((order) => {
      const { starts, seconds } = again(order, { 'server.js': 2 });
      return starts && seconds < 5;
    });
    assert.deepEqual(quick, [ids]);
  });

  test('npm ci stops without a package.json', () => {
    const { stoppedAt, starts, steps } = docker.build(['base', 'packages', 'code'], first);
    assert.deepEqual([stoppedAt, starts, steps.length], ['packages', false, 1]);
  });

  test('a container reads the upper of two files, and a deleted one is hidden but still there', () => {
    assert.equal(docker.read(docker.IMAGE, 'menu.json'), 'Soup $6');
    assert.equal(docker.layersWith(docker.IMAGE, 'menu.json').length, 2);
    assert.equal(docker.read(docker.IMAGE, '.env'), null);
    assert.equal(docker.layersWith(docker.IMAGE, '.env').length, 1);
    assert.equal(docker.read(docker.IMAGE, 'nowhere'), null);
  });

  test('the final stage starts, and stays light, with two things and nothing big', () => {
    assert.equal(docker.complaint(['dist', 'run']), null);
    assert.ok(docker.weigh(['dist', 'run']) < docker.LIMIT);
    assert.ok(docker.complaint(['dist']) && docker.complaint(['run']) && docker.complaint([]));
    for (const big of ['tools', 'dev']) assert.ok(docker.weigh(['dist', 'run', big]) > docker.LIMIT, big);
  });

  test('what one container writes, neither the image nor another container has', () => {
    const before = structuredClone(docker.IMAGE);
    const [one, two] = [docker.writeIn(docker.start(docker.IMAGE), 'menu.json', 'Soup $8'), docker.start(docker.IMAGE)];
    assert.deepEqual([one, two].map((box) => docker.readIn(box, 'menu.json')), ['Soup $8', 'Soup $6']);
    assert.deepEqual([one, two].map(docker.hasWritten), [true, false]);
    assert.deepEqual(docker.IMAGE, before);
  });
});

describe('Colors in code', () => {
  test('two slashes begin a comment in JavaScript, and not in YAML, a shell, or a Dockerfile', () => {
    assert.match(highlightCode('a(); // note', 'js'), /tok-com">\/\/ note/);
    for (const language of ['yaml', 'bash', 'dockerfile']) assert.doesNotMatch(highlightCode('x: postgres://db/orders', language), /tok-com/, language);
    assert.match(highlightCode('a: 1 # note', 'yaml'), /tok-com"># note/);
  });

  test('in a Dockerfile, only its instructions are keywords', () => {
    const code = highlightCode('FROM node AS build\nRUN rm default', 'dockerfile');
    assert.deepEqual([...code.matchAll(/tok-kw">(\w+)/g)].map((match) => match[1]), ['FROM', 'AS', 'RUN']);
  });
});

describe('The messages, tools, and taps behind the MCP lab', () => {
  /** Carry whatever is in the tray to the places named, one after the other. */
  const play = (question, places) => {
    let round = mcp.begin(question);
    const log = [];
    for (const place of places) {
      const { round: next, why } = mcp.deliver(round, round.tray[0], place);
      round = next;
      log.push(why);
    }
    return { round, log };
  };
  const toModel = ['model', 'model', 'model'];

  test('the model reads an error, and writes a better call', () => {
    const { round, log } = play('teas', [...toModel, 'stock', 'model', 'stock', 'model', 'guest']);
    assert.deepEqual(log, ['more', 'more', 'wrote-call', 'error', 'wrote-call', 'result', 'wrote-answer', 'done']);
    assert.deepEqual(round.read.filter(({ kind }) => kind === 'call').map(({ input }) => input.item), ['teas', 'tea']);
    assert.ok(round.isDone);
    assert.equal(round.calls, 2);
  });

  test('a question that needs no tool gets no call', () => {
    const { round, log } = play('rhyme', [...toModel, 'guest']);
    assert.deepEqual([log.at(-2), log.at(-1), round.calls], ['wrote-answer', 'done', 0]);
  });

  test('each question ends with an answer, and the model never reads it from thin air', () => {
    const owners = { teas: ['stock', 'model', 'stock', 'model'], delivery: ['calendar', 'model'], rhyme: [] };
    for (const question of mcp.QUESTION_NAMES) assert.ok(play(question, [...toModel, ...owners[question], 'guest']).round.isDone, question);
  });

  test('a server sees calls, and nothing of the conversation', () => {
    const start = mcp.begin('teas');
    const [question, stock] = start.tray;
    for (const place of ['stock', 'calendar']) {
      const { round, why } = mcp.deliver(start, question, place);
      assert.deepEqual([why, round], ['no-chat', start]);
    }
    assert.deepEqual(mcp.deliver(start, stock, 'calendar').why, 'not-its-own');
    const { round } = play('teas', [...toModel, 'calendar', 'stock', 'model', 'stock', 'model', 'guest']);
    assert.ok(Object.values(round.seen).flat().every(({ method, kind }) => method === 'tools/list' || kind === 'call'));
    assert.equal(round.seen.calendar.length, 2, 'the wrong server saw the call before it refused');
    assert.equal(round.calls, 2);
  });

  test('on each day one tool is bad, and the app shows nothing of it', () => {
    for (const tools of mcp.DAYS) assert.equal(tools.filter(({ isBad }) => isBad).length, 1);
    const [before, after] = mcp.DAYS;
    const changed = after.find(({ isBad }) => isBad);
    const old = before.find(({ tool }) => tool === changed.tool);
    assert.equal(old.shown, changed.shown);
    assert.ok(!old.isBad);
    assert.notDeepEqual(old.more, changed.more);
  });

  test('each job is safe with exactly one of the taps closed, and it’s another one each time', () => {
    const sets = Array.from({ length: 8 }, (_, bits) => mcp.TAPS.filter((_tap, i) => (bits >> i) & 1));
    const closed = Object.keys(mcp.JOBS).map((job) => {
      assert.ok(mcp.work(job, mcp.TAPS).isStolen, job);
      const good = sets.filter((open) => mcp.work(job, open).isDone);
      assert.equal(good.length, 1, job);
      return mcp.TAPS.find((tap) => !good[0].includes(tap));
    });
    assert.deepEqual([...closed].sort(), [...mcp.TAPS].sort());
  });
});

describe('The distances, copies, and keys behind the CDN lab', () => {
  const edgesAt = (...places) => places.map((at) => ({ at, hasCopy: true }));
  const slowest = (edges) => Math.max(...cdn.READERS.map(({ at }) => cdn.visit(at, edges).total));
  const sydney = cdn.READERS.find(({ name }) => name === 'Sydney').at;

  test('a first visit makes three round trips, and a miss adds only one', () => {
    const far = cdn.visit(sydney, []);
    assert.equal(far.server, cdn.ORIGIN);
    assert.ok(Math.abs(far.total - 3 * cdn.roundTrip(sydney, cdn.ORIGIN.at)) < 1e-9);
    const near = [[151, -33.6]];
    const [miss, hit] = [false, true].map((hasCopy) => cdn.visit(sydney, [{ at: near[0], hasCopy }]));
    assert.ok(hit.total < 50 && miss.total > 150 && miss.total < far.total / 2);
    assert.ok(Math.abs(miss.total - hit.total - cdn.roundTrip(near[0], cdn.ORIGIN.at)) < 1e-9);
  });

  test('three servers are enough, but not in any three places, and one is never enough', () => {
    assert.ok(slowest(edgesAt([145, -30], [100, 28], [-38, -8])) <= 250);
    assert.ok(slowest(edgesAt([151, -33.6], [139.8, 36], [-46.8, -23.3])) > 250, 'three big cities leave some too far away');
    for (let lon = -120; lon <= 150; lon += 5) for (let lat = -40; lat <= 60; lat += 5) assert.ok(slowest(edgesAt([lon, lat])) > 250, `${lon}, ${lat}`);
    assert.ok(slowest(cdn.MORE.map((at) => ({ at, hasCopy: true }))) < 50);
  });

  test('a server dropped into the sea lands on the nearest coast, and the map can find every place again', () => {
    for (const place of [[-30, 30], [-150, 0], [80, -30], [170, 20]]) {
      assert.ok(!isLand(place), `${place} is at sea`);
      const [lon, lat] = ashore(place); // right on the coast, so there is ground on one side of it
      assert.ok([[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].some(([x, y]) => isLand([lon + x, lat + y])), `${place} came ashore`);
    }
    assert.deepEqual(ashore([10, 20]), [10, 20]);
    const { toPoint, toPlace } = projection({ left: 6, top: 6, width: 348 });
    for (const { at } of cdn.READERS) toPlace(toPoint(at)).forEach((n, i) => assert.ok(Math.abs(n - at[i]) < 1e-6));
  });

  test('a longer max-age means fewer requests, and older prices', () => {
    const [short, long] = [20, 150].map((maxAge) => cdn.watch({ maxAge }));
    assert.ok(short.asked > long.asked && short.old < long.old);
    for (const { asked, waited } of [short, long]) assert.equal(asked, waited, 'each request made somebody wait');
    const fits = [20, 40, 45, 55, 60, 65].filter((maxAge) => {
      const { asked, worst } = cdn.watch({ maxAge });
      return asked <= 6 && worst <= 60;
    });
    assert.deepEqual(fits, [45, 55, 60]);
  });

  test('with a stale copy at hand, only the very first reader waits', () => {
    const { waited, fetches, asked } = cdn.watch({ maxAge: 50, stale: 40 });
    assert.equal(waited, 1);
    assert.deepEqual(fetches.map(({ isQuiet }) => isQuiet), [false, ...Array(asked - 1).fill(true)]);
  });

  test('a purge right when the price changes leaves nothing old, and one that is too early does', () => {
    const [, second, third] = cdn.CHANGES;
    const good = cdn.watch({ maxAge: 150, purges: [third, second] });
    assert.deepEqual([good.asked, good.old, good.copies.map(({ version }) => version)], [3, 0, [0, 1, 2]]);
    assert.ok(cdn.watch({ maxAge: 150, purges: [second - 10, third] }).old > 0);
  });

  test('one key only, with one path that is never kept, gives everyone the right page with five requests', () => {
    const keys = Array.from({ length: 16 }, (_, bits) => cdn.PARTS.filter((_part, i) => (bits >> i) & 1));
    const good = [];
    for (const key of keys) {
      for (const unkept of [[], ['/menu'], ['/hours'], ['/account']]) {
        const { asked, wrong } = cdn.pile(key, unkept);
        if (!wrong.length && asked <= 5) good.push([key.join(' '), ...unkept]);
      }
    }
    assert.deepEqual(good, [['path language', '/account']]);
    assert.equal(cdn.pile(cdn.PARTS).asked, cdn.REQUESTS.length);
    assert.equal(cdn.pile(['path', 'language']).leak.request.reader, 'Gwen');
  });
});

describe('The small Git behind the lab of the Git course', () => {
  const byMessage = (repo, message) => Object.values(repo.commits).filter((commit) => commit.message === message).map(({ id }) => id);
  const keys = (repo) => Object.values(repo.commits).filter(git.hasSecret).map(({ id }) => id);

  test('gives objects the names that Git 2.50 gave them', () => {
    assert.equal(git.blobOf('Soup $6\n').id, 'b6dea5b4189f5b8ccb2d6b0e1a7d5d4d86d19f05', 'the example in lesson 1');
    const files = { 'menu.txt': 'Soup $6\n', 'copy.txt': 'Soup $6\n', 'css/site.css': 'body {}\n' };
    assert.equal(git.treeOf(files).id, '43908fa33fdb878c726e4cdefbc00cfb1d6a5a19');
    assert.equal(git.commitOf({ files, message: 'Add the menu', wrote: 1767603600 }).id, '30ae0081d6953503eb8182b91aace72432925bd2');
    assert.equal(git.toHex(git.sha1(new TextEncoder().encode('a'.repeat(120)))), 'f34c1488385346a55709ba056ddd08280dd4c6d6', 'a message over two blocks');
  });

  test('agrees with the Git on this computer about every object in the lab', async (t) => {
    const run = (args, { input, env = {}, cwd } = {}) =>
      execFileSync('git', args, { cwd, input, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1', ...env } }).toString().trim();
    try {
      run(['--version']);
    } catch {
      t.skip('there is no Git here');
      return;
    }
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'git-lab-'));
    try {
      run(['init', '-q', '--object-format=sha1', '.'], { cwd });
      const store = (object) =>
        object.type === 'blob'
          ? run(['hash-object', '-w', '--stdin'], { cwd, input: object.text })
          : run(['mktree'], { cwd, input: object.entries.map(({ name, object: held }) => `${held.type === 'tree' ? '040000 tree' : '100644 blob'} ${store(held)}\t${name}\n`).join('') });
      const who = { GIT_AUTHOR_NAME: 'Ada', GIT_AUTHOR_EMAIL: 'ada@example.com', GIT_COMMITTER_NAME: 'Ada', GIT_COMMITTER_EMAIL: 'ada@example.com' };
      assert.equal(store(git.treeOf(git.SITE)), git.treeOf(git.SITE).id);
      const two = git.twoBranches();
      const merged = git.merge(git.merge(two, two.refs.tea, 'main').repo, two.refs.soup, 'main').repo;
      for (const repo of [merged, git.rebase(two, byMessage(two, 'Cheaper soup')[0], two.refs.tea).repo]) {
        for (const { id, files, parents, message, wrote, made } of Object.values(repo.commits).sort((a, b) => a.made - b.made)) {
          const args = ['commit-tree', store(git.treeOf(files)), ...parents.flatMap((parent) => ['-p', parent]), '-m', message];
          assert.equal(run(args, { cwd, env: { ...who, GIT_AUTHOR_DATE: `${wrote} +0000`, GIT_COMMITTER_DATE: `${made} +0000` } }), id, message);
        }
      }
    } finally {
      await fs.rm(cwd, { recursive: true, force: true });
    }
  });

  test('one changed file makes four new objects, and only one text has the wanted name', () => {
    const all = (object) => [object.id, ...(object.entries ?? []).flatMap((entry) => all(entry.object))];
    const before = new Set(all(git.treeOf(git.SITE)));
    const now = all(git.treeOf({ ...git.SITE, 'css/site.css': git.NEW_STYLE }));
    assert.equal(now.filter((id) => !before.has(id)).length + 1, 4, 'the commit is the fourth');
    const names = git.WORDS.flatMap((_, word) => Array.from({ length: 10 }, (_, price) => git.blobOf(git.menuText({ word, price })).id));
    assert.equal(names.filter((id) => id.startsWith('43bbdd0')).length, 1, 'the name in the first task');
    assert.ok(names[3 + 10 * git.WANTED.word].startsWith('43bbdd0') && git.WANTED.price === 3);
  });

  test('a merge keeps every commit, and a rebase makes copies and leaves the old ones behind', () => {
    const two = git.twoBranches();
    const { tea, soup } = two.refs;
    const ahead = git.merge(two, tea, 'main');
    assert.deepEqual([ahead.why, ahead.made.length, ahead.repo.refs.main], ['moved', 0, tea]);
    const tied = git.merge(ahead.repo, soup, 'main');
    assert.deepEqual(tied.repo.commits[tied.made[0]].parents, [tea, soup]);
    assert.equal(git.merge(tied.repo, soup, 'main').why, 'has-it');
    const first = byMessage(two, 'Cheaper soup')[0];
    const copied = git.rebase(two, first, tea);
    assert.equal(copied.made.length, 2);
    const lit = git.reach(copied.repo);
    assert.ok(!lit.has(first) && !lit.has(soup) && copied.repo.commits[first], 'dark, but not gone');
    assert.deepEqual(copied.repo.commits[copied.repo.refs.soup].files, tied.repo.commits[tied.made[0]].files, 'both ways lead to the same files');
    assert.equal(git.rebase(tied.repo, tied.made[0], soup).why, 'no-branch', 'merge commits are left out of a rebase');
  });

  test('stops at a conflict, and where a commit would follow itself', () => {
    const two = git.twoBranches();
    const clash = git.rebase(two, two.refs.tea, two.refs.soup);
    assert.deepEqual([clash.why, clash.clash, clash.repo === two], ['conflict', 'tea.txt', true], 'the new price of a tea that isn’t there');
    let both = git.commitTo(two, 'main', 'Dearer soup', { 'menu.txt': 'Soup $9\n' });
    assert.equal(git.merge(both, both.refs.soup, 'main').why, 'conflict');
    both = git.rebase(two, byMessage(two, 'Add tea')[0], two.refs.tea);
    assert.equal(both.why, 'itself');
  });

  test('the log leads to the lost commits, and not to the older copy', () => {
    const { repo, log, lost, draft, old } = git.afterReset();
    assert.equal(log[1].id, lost);
    assert.ok(log.some(({ id }) => id === draft) && !log.some(({ id }) => id === old));
    assert.ok(![lost, draft, old].some((id) => git.reach(repo).has(id)));
    assert.equal(git.reach(git.point(repo, 'main', lost)).size, 4);
  });

  test('a key is only gone when no branch and no tag leads to it, and the dark is swept', () => {
    const start = git.leakedKey();
    assert.ok(!git.hasSecret(start.commits[start.refs.main]), 'deleted in the newest commit');
    const [added] = byMessage(start, 'Add the settings');
    const out = git.leaveOut(start, added, 'main');
    assert.deepEqual(out.dropped, [start.refs.main], 'nothing is left to delete');
    assert.equal(keys(git.sweep(out.repo)).length, 2, 'the tag still leads to it');
    const moved = git.point(out.repo, 'v1', out.repo.refs.main);
    assert.equal(keys(moved).length, 2, 'still there in the dark');
    const clean = git.sweep(moved);
    assert.deepEqual([keys(clean).length, clean.commits[clean.refs.main].files['menu.txt']], [0, 'Soup $8\n']);
    assert.equal(git.leaveOut(start, byMessage(start, 'Add the menu')[0], 'main').why, 'first');
  });
});

describe('The model behind the lab on generated pictures', () => {
  const { STEPS, advance, clearUp, closest, drawing, levelAt, noiseOf, settled } = pictures;
  const endOf = (noise, options) => closest(clearUp(noise, options).at(-1));
  const shows = ({ item }, wanted) => Object.entries(wanted).every(([part, value]) => item[part] === value);
  const isOpen = (left, right, top, bottom) => Uint8Array.from({ length: pictures.SIZE ** 2 }, (_, spot) => Number(spot % 32 >= left && spot % 32 <= right && spot >> 5 >= top && spot >> 5 <= bottom));

  test('the lesson names the right number of pictures and clips', async () => {
    const text = await fs.readFile(new URL('short-courses/pictures-and-videos/lessons/03-from-pictures-to-videos.md', TOPICS), 'utf8');
    assert.ok(text.includes(`${pictures.gallery().items.length} little pictures and ${pictures.film().clips.length} clips`));
  });

  test('the same seed gives the same noise and the same picture, and noise is as strong as it should be', () => {
    const noise = noiseOf(14);
    assert.deepEqual(noise, noiseOf(14));
    assert.notDeepEqual(noise, noiseOf(15));
    const mean = noise.reduce((sum, value) => sum + value, 0) / noise.length;
    const spread = Math.sqrt(noise.reduce((sum, value) => sum + (value - mean) ** 2, 0) / noise.length);
    assert.ok(Math.abs(mean) < 0.05 && Math.abs(spread - 1) < 0.05, `${mean}, ${spread}`);
    assert.deepEqual([levelAt(0), levelAt(STEPS)], [1, 0]);
    const end = endOf(noise);
    assert.ok(shows(end, { thing: 'cat', sky: 'night', disc: 27 }) && end.far < 0.01, 'the picture of the first task, and no noise left');
  });

  test('the first guess is a blur, and the sky is settled before the thing', () => {
    const states = clearUp(noiseOf(14));
    assert.ok(closest(advance(states[0], 0).best).far > 0.1, 'an average of everything');
    const order = states.slice(0, STEPS).map((state, done) => settled(state, levelAt(done)));
    const when = (part) => order.findIndex((parts) => parts.includes(part));
    assert.equal(order[0].length, 0);
    assert.ok(when('sky') < when('disc') && when('disc') < when('thing'), `${['sky', 'disc', 'thing'].map(when)}`);
  });

  test('a little light moves the moon early on, and does nothing later', () => {
    const states = clearUp(noiseOf(14));
    const litAt = (step) => {
      let picture = states[step].map((value, i) => value + (Math.hypot(((i / 3) | 0) % 32 - 5, ((i / 96) | 0) - 5) <= 3.4 ? [0.5, 0.5, 0.35][i % 3] * levelAt(step) : 0));
      for (let done = step; done < STEPS; done += 1) picture = advance(picture, done).next;
      return closest(picture);
    };
    assert.ok(shows(litAt(0), { thing: 'cat', sky: 'night', disc: 5 }), 'the same cat under another moon');
    assert.ok(shows(litAt(14), { thing: 'cat', sky: 'night', disc: 27 }), 'too late');
  });

  test('words pull harder the more they count, until all pictures are the same', () => {
    const look = (strength) => [16, 34, 40, 20].map((seed) => endOf(noiseOf(seed), { words: { thing: 'cat', sky: 'night' }, strength }).item);
    const hits = (items) => items.filter(({ thing, sky }) => thing === 'cat' && sky === 'night');
    const [none, some, right, most] = [0, 2, 3, 8].map(look);
    assert.deepEqual(none, [16, 34, 40, 20].map((seed) => endOf(noiseOf(seed)).item), 'at 0, the words change nothing');
    assert.ok(hits(some).length < 4);
    assert.ok(hits(right).length === 4 && new Set(right.map(({ tone }) => tone)).size > 1);
    assert.ok(hits(most).length === 4 && new Set(most.map(({ tone }) => tone)).size === 1);
  });

  test('only what is under noise changes, and the rest still counts', () => {
    const picture = drawing({ thing: 'cat', tone: 0, x: 20, sky: 'night', disc: 5 });
    const noise = noiseOf(9);
    const redo = (open) => clearUp(noise, { words: { thing: 'tower' }, strength: 3, keep: { picture, noise, isOpen: open } }).at(-1);
    const open = isOpen(13, 27, 9, 26);
    const result = redo(open);
    assert.ok(shows(closest(result), { thing: 'tower', sky: 'night', disc: 5 }));
    assert.ok(result.every((value, i) => open[Math.floor(i / 3)] || value === picture[i]), 'not one pixel outside has changed');
    assert.ok(shows(closest(redo(isOpen(13, 27, 18, 26))), { thing: 'cat' }), 'half a cat is completed to a cat');
  });

  test('frames that see each other agree, and two given frames decide the way between', () => {
    const { FRAMES, advanceClip, film } = pictures;
    const play = (groups, given) => {
      let frames = Array.from({ length: FRAMES }, (_, frame) => noiseOf(3200 + frame));
      for (let done = 0; done < STEPS; done += 1) frames = advanceClip(frames, done, groups, given);
      return frames.map((frame) => closest(frame, film()).item);
    };
    const all = [Array.from({ length: FRAMES }, (_, i) => i)];
    const looks = (items) => new Set(items.map(({ sky, tone, disc }) => `${sky} ${tone} ${disc}`)).size;
    assert.ok(looks(play(all[0].map((frame) => [frame]))) > 3);
    assert.equal(looks(play(all)), 1);
    const at = (x) => drawing({ thing: 'boat', tone: 0, sky: 'sunset', disc: 16, x });
    assert.deepEqual(play(all, { 0: at(26), 7: at(5) }).map(({ x }) => x), [26, 23, 20, 17, 14, 11, 8, 5]);
  });
});

describe('The voice and the ear behind the lab on speech', () => {
  const { MOST_GAP, PEGS, RATE, ROWS, VOWELS } = voice;
  const likeliest = (shares) => Object.entries(shares).sort((a, b) => b[1] - a[1])[0];
  const heard = ({ gap = 0, loud = 0, often, ...as }) => likeliest(voice.hearWord(voice.picture(voice.addNoise(voice.sayWord(gap, as), loud)), often));
  const WITH_US = { say: 0.04, stay: 0.96, 's, day': 0.001 };
  const WHAT = { say: 0.97, stay: 0.03, 's, day': 0.001 };

  test('a second has as many numbers and columns as the lesson says', () => {
    assert.equal(RATE, 16000);
    const columns = voice.picture(new Float32Array(RATE));
    assert.deepEqual([columns.length, columns[0].length], [100, ROWS]);
  });

  test('the ear knows each vowel, also from voices that it has never heard', () => {
    for (const [name, { bands }] of Object.entries(VOWELS)) {
      for (const pitch of [88, 130, 176, 195]) {
        for (const size of [0.92, 1.08, 1.22]) assert.equal(voice.hearVowel(voice.vowelColumn(bands, { pitch, size })).name, name, `${name} at ${pitch}, ${size}`);
      }
    }
  });

  test('a mouth that is open, wide, or nearly closed makes “ah”, “ee”, and “oo”', () => {
    const from = (open, wide) => voice.hearVowel(voice.vowelColumn(voice.shapeOf(open, wide), { pitch: 176, size: 0.95 })).name;
    assert.deepEqual([from(0.9, 0.12), from(0.05, 0.95), from(0.05, 0.05)], ['ah', 'ee', 'oo']);
  });

  test('silence after the “s” makes a “t”, unless it gets too long', () => {
    assert.equal(heard({ gap: 0 })[0], 'say');
    for (const gap of [0.06, 0.1, 0.16]) assert.equal(heard({ gap })[0], 'stay', `${gap}`);
    assert.equal(heard({ gap: MOST_GAP })[0], 's, day');
    assert.equal(heard({ gap: 0.1, pitch: 170, size: 0.95 })[0], 'stay', 'another voice');
    const gap = voice.sayWord(0.1).slice((voice.HISS_ENDS + 0.03) * RATE, (voice.HISS_ENDS + 0.09) * RATE);
    assert.ok(gap.every((value) => Math.abs(value) < 0.002), 'there really is no sound in the gap');
  });

  test('a clear sound wins against the sentence, and the sentence wins under loud noise', () => {
    for (const often of [WITH_US, WHAT]) assert.equal(heard({ often })[0], 'say');
    assert.equal(heard({ gap: 0.1, often: WHAT })[0], 'stay');
    const [word, share] = heard({ loud: 0.9, often: WITH_US });
    assert.ok(word === 'stay' && share > 0.8, `${word}, ${share}`);
    assert.equal(heard({ loud: 0.9, often: WHAT })[0], 'say');
    assert.ok(heard({ loud: 1 })[1] < 0.7, 'without a sentence, it can only toss a coin');
  });

  test('the tune is in the sound, and it says what the letters don’t', () => {
    const tunes = { flat: [110, 110, 110, 110, 110], plain: [124, 128, 118, 108, 86], question: [115, 112, 110, 125, 190], you: [190, 185, 105, 98, 84], stay: [108, 108, 180, 165, 90] };
    for (const [name, pitches] of Object.entries(tunes)) {
      assert.equal(voice.hearTune(pitches), name);
      const sound = voice.sayTune(pitches);
      for (const i of [1, 3]) {
        const at = voice.pitchAt(sound, PEGS[i]);
        assert.ok(Math.abs(at / pitches[i] - 1) < 0.08, `${name}: ${at} instead of ${pitches[i]}`);
      }
    }
  });

  test('by silence it always waits as long, and by the words only where a sentence can’t be over', () => {
    const words = 'I’d like a room with a window to the yard'.split(' ');
    const after = (count, options) => voice.waitFor(words.slice(0, count), options);
    assert.deepEqual([after(5, { wait: 0.4 }), after(10, { wait: 0.4 })], [0.4, 0.4]);
    assert.deepEqual([4, 5, 6, 7, 9, 10].map((count) => after(count, { wait: 0.4, isReading: true })), [0.3, 3, 3, 0.3, 3, 0.3]);
  });
});

describe('The models behind the lab on generated code', () => {
  const { NAME_PAGE, NEARLY, PRICE_LIST, PROGRAMS, RIGHT, RULE_PAGE, SURE } = code;
  /** What a model writes when it sees the lines that hold these words. */
  const from = (page, guess) => {
    const lines = code.linesOf(page);
    const gap = lines.findIndex(({ text }) => text === null);
    return (...parts) => guess(parts.map((part) => {
      const at = lines.findIndex(({ text }) => text?.includes(part));
      assert.ok(at >= 0, part);
      return { text: lines[at].text, side: at < gap ? 'above' : 'below' };
    }));
  };

  test('the gap needs a line from above and one from below, and no other pair will do', () => {
    const fill = from(RULE_PAGE, code.guessRule);
    const texts = code.linesOf(RULE_PAGE).map(({ text }) => text).filter(Boolean);
    const sure = texts.flatMap((a, i) => texts.slice(i).filter((b) => {
      const [best] = fill(...new Set([a, b]));
      return best.text === RULE_PAGE.right && best.share >= SURE;
    }).map((b) => [a, b]));
    assert.deepEqual(sure, [['// Every fifth mug is free.', '  return (mugs - free) * MUG;']]);
  });

  test('with the rule alone, a count and a yes or no are equally likely, and without the rule, the number is a guess', () => {
    const fill = from(RULE_PAGE, code.guessRule);
    const [first, second] = fill('Every fifth');
    assert.deepEqual([first.text, second.text], ['Math.floor(mugs / 5)', 'mugs % 5 === 0']);
    assert.ok(Math.abs(first.share - second.share) < 0.01);
    assert.equal(fill('mugs - free')[0].text, 'Math.floor(mugs / 10)');
    for (const guesses of [fill('SOUP'), fill('Every fifth', 'mugs - free')]) assert.ok(Math.abs(guesses.reduce((sum, { share }) => sum + share, 0) - 1) < 1e-9);
  });

  test('it makes up a package unless it sees the line with the real one', () => {
    const name = from(NAME_PAGE, code.guessName);
    const real = ['mug-counter', 'bill-parts', 'lantern-log'];
    for (const line of ['mug-counter', 'lantern-log', 'Split the bill', 'const share', 'print']) assert.ok(!real.includes(name(line)[0].text), line);
    assert.equal(name('Split the bill')[0].text, 'bill-split');
    const [best] = name('bill-parts');
    assert.ok(best.text === NAME_PAGE.right && best.share >= SURE);
  });

  test('an edit fits once only if its lines are there once, letter by letter', () => {
    const places = (from, to) => code.placesOf(PRICE_LIST, from, to);
    assert.deepEqual(places(5, 5), [1, 5, 9]);
    assert.deepEqual(places(5, 7), [1, 5, 9], 'the lines below are the same everywhere');
    assert.deepEqual(places(4, 5), [4]);
    assert.deepEqual(places(0, 11), [0]);
  });

  test('every program does what its code says', () => {
    assert.equal(PROGRAMS.length, 420);
    for (const { run, code: lines } of PROGRAMS) {
      assert.ok(lines.every((text) => text.length <= 31), lines.join('\n'));
      const price = new Function(`${lines.join('\n')}\nreturn price;`)();
      for (let mugs = 1; mugs <= code.MOST_MUGS; mugs += 1) assert.equal(run(mugs), price(mugs), `${lines.join('\n')} for ${mugs}`);
    }
  });

  test('the program with green tests is wrong from the second free mug on', () => {
    assert.deepEqual([1, 4, 5, 7, 9].map((mugs) => PROGRAMS[NEARLY].run(mugs)), [1, 4, 5, 7, 9].map(code.rightPrice));
    assert.equal(code.wrongFor(NEARLY), 10);
    assert.equal(code.wrongFor(RIGHT), undefined);
  });

  test('tests at the edges leave one program of 420, and tests in the middle leave a cheat', () => {
    assert.deepEqual(code.passing([4, 5, 10]), [RIGHT]);
    assert.equal(code.passing([]).length, 420);
    assert.equal(PROGRAMS[code.passing([1, 4, 5])[0]].onlyFor, 5);
    assert.ok(code.passing([1, 2, 3]).length > 40);
    assert.ok(code.passing([1, 2, 3, 4, 5, 6, 7, 8, 9]).includes(NEARLY));
  });
});
