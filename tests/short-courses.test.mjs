import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSyllabusMarkdown, scanWorkspace } from '../lib/curriculum.mjs';
import { DRAWING_NAMES, drawing } from '../public/js/chalk.mjs';
import * as engine from '../public/js/chromium-engine.mjs';
import * as docker from '../public/js/container-engine.mjs';
import * as cdn from '../public/js/cdn-engine.mjs';
import { ashore, isLand, projection } from '../public/js/lab-world.mjs';
import * as mcp from '../public/js/mcp-engine.mjs';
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

  test('Chromium, Containers and Docker, MCP, and CDNs are four of them', () => assert.ok(['chromium', 'containers-and-docker', 'mcp', 'cdn'].every((name) => slugs.includes(name))));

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
