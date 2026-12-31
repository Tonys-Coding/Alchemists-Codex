/** Databases, lesson 5: load pages from disk, in two layouts, and see what a cache is worth. */
import { COLUMNS, PAGE_ROWS, PageCache, PAGES, pagesFor, placeOf, valuesFor } from './database-engine.mjs?v=2';
import { showIf, sprite } from './lab-pieces.mjs?v=1';
import { backRoom, group, label, makeStage, onTap, pause, set, shape } from './lab-scene.mjs?v=1';

const pageAt = (page) => [48 + (page % 4) * 88, 172 + Math.floor(page / 4) * 102];
const slotAt = (slot) => [27 + slot * 43.7, 64];
const cellAt = (slot) => [slot < 4 ? -19 : 19, -35 + (slot % 4) * 19];
const LAYOUTS = { rows: 'Rows together', columns: 'Columns together' };
const QUESTIONS = { one: 'All of order 1006', all: 'The average total' };

function build(room) {
  const stage = makeStage({ height: 330, name: 'Eight pages on disk, and the memory above them' });
  const counts = label('', 348, 24, { class: 's-small', 'text-anchor': 'end' });
  const slots = Array.from({ length: PAGES }, (_, i) => shape('rect', { x: slotAt(i)[0] - 18, y: 42, width: 36, height: 44, class: 'memory-slot' }));
  const pagesLayer = group({});
  const cellsLayer = group({ 'pointer-events': 'none' });
  const copies = group({});
  stage.append(
    backRoom({ height: 330, counter: 101, light: [180, 60, 200] }),
    label('Memory', 12, 24, { class: 's-label', 'text-anchor': 'start' }),
    counts,
    ...slots,
    label('Disk', 12, 118, { class: 's-label', 'text-anchor': 'start' }),
    pagesLayer,
    cellsLayer,
    copies
  );
  room.stage.append(stage);

  let layout = 'rows';
  let question = 'one';
  let cache = new PageCache(PAGES);
  let slotOf = {}; // page -> its place in memory
  let size = PAGES;
  let isBusy = false;
  const read = { disk: 0, memory: 0 };
  const answers = {}; // layout and question -> pages read

  const pages = Array.from({ length: PAGES }, (_, page) => {
    const [x, y] = pageAt(page);
    const sheet = shape('rect', { x: -41, y: -47, width: 82, height: 97, class: 'page-sheet' });
    const el = group({ transform: `translate(${x} ${y})` }, sheet, label(`page ${page}`, 0, 43, { class: 's-code', 'text-anchor': 'middle' }));
    onTap(el, `Page ${page}`, () => tap(page));
    pagesLayer.append(el);
    return { el, sheet };
  });
  const cells = PAGE_ROWS.flatMap((row, r) =>
    COLUMNS.map((column, c) => {
      const el = group({}, shape('rect', { x: -18, y: -8.5, width: 36, height: 17, class: `s-value is-${column}` }), label(row[column], 0, 4, { class: 's-ink is-small' }));
      cellsLayer.append(el);
      return { r, c, el, ...sprite(el) };
    })
  );
  const isNeeded = (r, c) => valuesFor(question).some(([row, column]) => row === r && column === c);

  function arrange(ms = 420) {
    for (const cell of cells) {
      const { page, slot } = placeOf(layout, cell.r, cell.c);
      const [x, y] = [pageAt(page)[0] + cellAt(slot)[0], pageAt(page)[1] + cellAt(slot)[1]];
      if (ms) cell.to(x, y, ms);
      else cell.jump(x, y);
    }
  }

  function show() {
    for (const cell of cells) cell.el.classList.toggle('is-needed', isNeeded(cell.r, cell.c));
    pages.forEach(({ el }, page) => {
      el.classList.toggle('is-loaded', page in slotOf);
      el.setAttribute('aria-label', `Page ${page}${page in slotOf ? ', in memory' : ''}${pagesFor(layout, question).includes(page) ? ', has values you need' : ''}`);
    });
    slots.forEach((slot, i) => showIf(slot, i < size));
    counts.textContent = `From disk ${read.disk}, from memory ${read.memory}`;
  }

  /** A small copy of a page, as it lies in memory. */
  function copyOf(page) {
    const marks = Array.from({ length: 8 }, (_, slot) => {
      const cell = cells.find((item) => {
        const place = placeOf(layout, item.r, item.c);
        return place.page === page && place.slot === slot;
      });
      return shape('rect', { x: slot < 4 ? -13 : 1, y: -16 + (slot % 4) * 8, width: 12, height: 6, class: `s-value is-${COLUMNS[cell.c]} ${isNeeded(cell.r, cell.c) ? 'is-needed' : ''}` });
    });
    const el = group({}, shape('rect', { x: -16, y: -20, width: 32, height: 40, class: 'page-sheet' }), ...marks, label(page, 0, 34, { class: 's-tiny' }));
    onTap(el, `Page ${page} in memory`, () => tap(page));
    copies.append(el);
    return { el, ...sprite(el) };
  }

  async function fetch(page, ms = 340) {
    const { isHit, dropped } = cache.fetch(page);
    if (isHit) {
      read.memory += 1;
      room.sound('tick');
      slotOf[page].el.classList.add('is-hit');
      show();
      await pause(ms / 2);
      slotOf[page]?.el.classList.remove('is-hit');
      return true;
    }
    read.disk += 1;
    let slot = Object.keys(slotOf).length;
    if (dropped !== null) {
      slot = slotOf[dropped].slot;
      slotOf[dropped].el.remove();
      delete slotOf[dropped];
    }
    const copy = { slot, ...copyOf(page) };
    copy.jump(...pageAt(page));
    slotOf[page] = copy;
    room.sound('scroll');
    show();
    await copy.to(...slotAt(slot), ms);
    return false;
  }

  function empty() {
    copies.replaceChildren();
    slotOf = {};
    cache = new PageCache(size);
    Object.assign(read, { disk: 0, memory: 0 });
    show();
  }

  async function tap(page) {
    if (isBusy || room.task() === 2) return;
    isBusy = true;
    const isHit = await fetch(page);
    isBusy = false;
    if (room.task() === 0) {
      const isRight = pagesFor(layout, question).includes(page);
      if (isRight && isHit) {
        room.reach(0);
        room.say('A cache hit. The page was in memory already, so it took about 100 nanoseconds. From disk it was 100 microseconds, a thousand times as long.', 'is-good');
      } else if (isRight) room.say('Page 2 came from disk with everything on it, order 1005 as well. Now ask for the same page again.');
      else room.say(`Order 1006 isn’t on page ${page}. The database read the whole page anyway. Its values are marked, so look for those.`);
      return;
    }
    const needed = pagesFor(layout, question);
    const open = needed.filter((item) => !(item in slotOf));
    if (!needed.includes(page)) {
      room.say(`Nothing on page ${page} helps with this question.`);
      return;
    }
    if (open.length) {
      room.say(`${needed.length - open.length} of ${needed.length} pages loaded. The marked values are the ones you need.`);
      loadRest.parentElement.hidden = needed.length - open.length < 2;
      return;
    }
    settle();
  }

  function settle() {
    loadRest.parentElement.hidden = true;
    const needed = pagesFor(layout, question).length;
    answers[`${layout} ${question}`] = needed;
    showBoard();
    const words = `${needed} ${needed === 1 ? 'page' : 'pages'} for ${valuesFor(question).length} values.`;
    if (Object.keys(answers).length === 4) {
      room.reach(1);
      room.say(`${words} Now you have all four. For one whole order, keep rows together: 1 page instead of 4. For one column of every order, keep columns together: 2 instead of 8.`, 'is-good');
    } else room.say(`${words} ${question === 'all' && layout === 'rows' ? 'Each page brought six values you didn’t need.' : 'Now try another layout or question.'}`);
  }

  const questionChoice = room.bench.choice({ name: 'You need', options: Object.entries(QUESTIONS), value: question, pick: (value) => turnTo(layout, value) });
  const layoutChoice = room.bench.choice({ name: 'On each page', options: Object.entries(LAYOUTS), value: layout, pick: (value) => turnTo(value, question) });
  const [loadRest] = room.bench.buttons([['Load the rest', async () => {
    if (isBusy) return;
    isBusy = true;
    for (const page of pagesFor(layout, question).filter((item) => !(item in slotOf))) await fetch(page, 170);
    isBusy = false;
    settle();
  }]]);
  const board = room.bench.part('page-board');

  function showBoard() {
    board.innerHTML = `<table><thead><tr><th></th>${['Rows', 'Columns'].map((text) => `<th scope="col">${text}</th>`).join('')}</tr></thead><tbody>${[['one', 'Order 1006'], ['all', 'Average']]
      .map(([id, text]) => `<tr><th scope="row">${text}</th>${Object.keys(LAYOUTS).map((way) => `<td>${answers[`${way} ${id}`] ? `${answers[`${way} ${id}`]} ${answers[`${way} ${id}`] === 1 ? 'page' : 'pages'}` : '?'}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
  }

  function turnTo(nextLayout, nextQuestion) {
    if (isBusy) {
      layoutChoice.show(layout);
      questionChoice.show(question);
      return;
    }
    const isMoved = nextLayout !== layout;
    layout = nextLayout;
    question = nextQuestion;
    empty();
    loadRest.parentElement.hidden = true;
    if (isMoved) arrange();
    room.say(`${layout === 'rows' ? 'Each page holds two whole orders.' : 'Each page holds one column of eight orders.'} Load the pages with the marked values, and no others.`);
  }

  /* ---------- Task 3: how large the cache has to be ---------- */

  const sizeSlide = room.bench.slide({
    name: 'Room in memory',
    min: 3,
    max: PAGES,
    value: 5,
    read: (value) => `${value} pages`,
    change: (value) => {
      if (isBusy) return;
      size = value;
      empty();
      room.say(`Memory has room for ${size} pages, and the query needs all 8. Run it twice.`);
    },
  });
  const [runButton] = room.bench.buttons([['Run the query', run, 'is-main']]);

  async function run() {
    if (isBusy) return;
    isBusy = true;
    runButton.disabled = true;
    sizeSlide.input.disabled = true;
    const isFirst = !Object.keys(slotOf).length;
    Object.assign(read, { disk: 0, memory: 0 });
    for (let page = 0; page < PAGES; page += 1) await fetch(page, 150);
    isBusy = false;
    runButton.disabled = false;
    sizeSlide.input.disabled = false;
    if (!read.disk) {
      room.reach(2);
      room.say('Not one trip to the disk. All 8 pages fit into memory, so every run after the first is fast.', 'is-good');
    } else if (isFirst) room.say(`The first run read all ${read.disk} pages from disk. Memory was empty. Run it again.`);
    else room.say(`${read.disk} from disk again, though ${size} pages fit. The page that is dropped is always the one that will be needed next. Give the cache more room.`, 'is-bad');
  }

  room.onTask = (task) => {
    const isBoard = task === 1;
    questionChoice.el.hidden = !isBoard;
    layoutChoice.el.hidden = !isBoard;
    board.hidden = !isBoard;
    loadRest.parentElement.hidden = true;
    sizeSlide.el.hidden = task !== 2;
    runButton.parentElement.hidden = task !== 2;
    layout = 'rows';
    question = task === 2 ? 'all' : 'one';
    size = task === 2 ? 5 : PAGES;
    layoutChoice.show(layout);
    questionChoice.show(question);
    arrange(task ? 420 : 0);
    empty();
    if (task === 0) room.say('Sixteen orders on eight pages. You need everything about order 1006. Tap the page that has it.');
    if (task === 1) {
      showBoard();
      room.say('Now there are two layouts and two questions. Load only the pages you need, and compare.');
    }
    if (task === 2) room.say('The average total again, with rows together: all 8 pages are needed. Memory has room for 5. Run the query twice.');
  };
  set(cellsLayer, { 'aria-hidden': 'true' });
  room.onTask(0);
}

const emblem = () =>
  group(
    { transform: 'translate(0 4)' },
    ...[[-14, -10], [0, 0], [14, 10]].map(([x, y]) =>
      group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -28, y: -32, width: 56, height: 62, class: 'page-sheet' }), ...['id', 'name', 'status', 'total'].map((column, i) => shape('rect', { x: -22, y: -26 + i * 13, width: 44, height: 9, class: `s-value is-${column}` })))
    )
  );

export const pagesLab = {
  title: 'Pages and the cache',
  invite: 'Fetch pages from disk. Find out which layout suits which question, and how much memory a query really needs.',
  emblem,
  goals: ['Get order 1006 from disk, then once more from memory', 'Answer both questions in both layouts', 'Run the query without a single trip to the disk'],
  build,
};
