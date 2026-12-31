/** Databases, lesson 7: be an LSM engine. Write, flush, look things up, delete, and merge. */
import { LsmStore, TOMBSTONE } from './database-engine.mjs?v=2';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=2';
import { backRoom, group, label, makeStage, onTap, pause, shape } from './lab-scene.mjs?v=2';

const SCRIPT = [[1003, 'paid'], [1001, 'paid'], [1002, 'paid'], [1002, 'sent'], [1005, 'paid'], [1004, 'paid'], [1001, 'sent']];
const ROW = 24;
const TRAY = [92, 70];
const LOG = [270, 70];
const FILE_TOP = 184;
const fileAt = (i) => [63 + i * 117, FILE_TOP + 6 + ROW * 1.5];
const rowIn = (row) => FILE_TOP + 6 + ROW * (row + 0.5);
const word = (value) => (value === TOMBSTONE ? 'deleted' : value);

function build(room) {
  const stage = makeStage({ height: 326, name: 'The memtable and the log on top, and sorted files on disk below' });
  const above = group({});
  const files = group({});
  const flying = group({ 'pointer-events': 'none' });
  stage.append(backRoom({ height: 326, counter: 134, light: [92, 60, 170] }), above, files, flying);
  room.stage.append(stage);

  let store;
  let at; // the next line of the script
  let log;
  let isBusy = false;
  const marks = {}; // place -> how it looks

  const slip = ([key, value], x, y, look = '') =>
    group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -48, y: -ROW / 2 + 1, width: 96, height: ROW - 2, class: `t-cell ${value === TOMBSTONE ? 'is-gone' : ''} ${look}` }), label(`${key}  ${word(value)}`, 0, 4, { class: 's-ink' }));

  function place(id, name, x, top, entries, { rows, look = '', filter = '' }) {
    const height = rows * ROW + 12;
    const el = group(
      { class: `lsm-place ${marks[id] || ''}` },
      shape('rect', { x: x - 54, y: top, width: 108, height, class: look }),
      label(name, x, top - 8, { class: 's-small' }),
      ...entries.map((entry, i) => slip(entry, x, top + 6 + ROW / 2 + i * ROW, room.task() === 1 && marks[id] && entry[0] === wanted ? 'is-lit' : '')),
      filter ? label(filter, x, top + height + 14, { class: `s-tiny ${filter === 'maybe' ? 'is-lit' : ''}` }) : null
    );
    onTap(el, `${name}, ${entries.length ? entries.map(([key, value]) => `${key} ${word(value)}`).join(', ') : 'empty'}${filter ? `. Bloom filter: ${filter}` : ''}`, () => lookIn(id));
    el.dataset.key = id;
    return el;
  }

  function show() {
    const isLookup = room.task() === 1 && wanted === MISSING;
    redraw(
      above,
      place('memtable', 'Memtable, in memory', TRAY[0], 28, [...store.memtable].sort(([a], [b]) => a - b), { rows: 3, look: 'lsm-tray' }),
      group(
        {},
        label('Log, on disk', LOG[0], 20, { class: 's-small' }),
        shape('path', { d: 'M196 28h148v84h-148z', class: 'tool-page' }),
        ...log.map((line, i) => label(line, LOG[0], 48 + i * 18, { class: 's-code', 'text-anchor': 'middle' }))
      )
    );
    redraw(
      files,
      label('Disk', 12, 156, { class: 's-label', 'text-anchor': 'start' }),
      label(store.files.length > 1 ? 'newest first' : '', 348, 156, { class: 's-tiny', 'text-anchor': 'end' }),
      ...store.files.map((file, i) => place(file.name, file.name, fileAt(i)[0], FILE_TOP, file.entries, { rows: Math.max(3, file.entries.length), look: 'tool-wood', filter: isLookup ? (file.name === 'File 1' ? 'maybe' : 'definitely not') : '' }))
    );
  }

  /* ---------- Task 1: writing ---------- */

  async function write(entry, isQuick = false) {
    isBusy = true;
    const [key, value] = entry;
    const paper = slip(entry, 0, 0);
    const wrap = group({}, paper);
    flying.append(wrap);
    const move = sprite(wrap, 180, 330);
    await move.to(...LOG, isQuick ? 160 : 300);
    log.push(`${key} ${word(value)}`);
    show();
    room.sound('tick');
    await pause(isQuick ? 0 : 120);
    await move.to(...TRAY, isQuick ? 160 : 260);
    wrap.remove();
    const isFull = store.memtable.size + (store.memtable.has(key) ? 0 : 1) === store.limit;
    if (!isFull) {
      store.set(key, value);
      show();
      isBusy = false;
      return false;
    }
    // Show the full memtable for a moment, and then the file it becomes.
    const full = [...store.memtable, entry].sort(([a], [b]) => a - b);
    store.set(key, value);
    const bundle = group({}, ...full.map((item, i) => slip(item, 0, i * ROW - ROW)));
    flying.append(bundle);
    const drop = sprite(bundle, TRAY[0], TRAY[1]);
    const file = store.files.shift();
    show();
    room.sound('scroll');
    await pause(260);
    await drop.to(...fileAt(0), isQuick ? 200 : 420);
    bundle.remove();
    store.files.unshift(file);
    log = [];
    show();
    isBusy = false;
    return true;
  }

  async function writeNext() {
    if (isBusy) return;
    const entry = SCRIPT[at];
    at += 1;
    buttons();
    const isFlushed = await write(entry);
    if (isFlushed) {
      room.reach(0);
      room.say('The memtable was full, so it went to disk in one piece, sorted. That file will never change again. The log isn’t needed for it anymore, so it starts over.', 'is-good');
    } else room.say(`Order ${entry[0]} is in the log and in the memtable, so the write is done. ${store.limit - store.memtable.size} more ${store.limit - store.memtable.size === 1 ? 'fits' : 'fit'}.`);
    buttons();
  }

  /* ---------- Task 2: looking up ---------- */

  const MISSING = 1009;
  let wanted = 1002;

  function lookIn(id) {
    if (isBusy) return;
    if (room.task() !== 1) {
      room.say(id === 'memtable' ? 'The memtable is the newest place. It’s the only one that changes.' : `${id} is sorted by order number, and it never changes.`);
      return;
    }
    if (room.isMet(1)) return;
    const order = ['memtable', ...store.files.map((file) => file.name)];
    const i = order.indexOf(id);
    const open = order.slice(0, i).filter((name) => !marks[name] && !(wanted === MISSING && name === 'File 2'));
    const entries = i ? store.files[i - 1].entries : [...store.memtable];
    const hit = entries.find(([key]) => key === wanted);
    if (open.length) {
      room.sound('crack');
      room.say(hit ? `${id} says “${hit[1]}”. But a newer place could have a newer value. Start with ${open[0] === 'memtable' ? 'the memtable' : open[0]}.` : `Look in newer places first. Start with ${open[0] === 'memtable' ? 'the memtable' : open[0]}.`, 'is-bad');
      return;
    }
    if (wanted === MISSING && id === 'File 2') {
      room.say('Its Bloom filter said “definitely not”. You can save yourself that trip.');
      return;
    }
    marks[id] = hit ? 'is-hit' : 'is-miss';
    room.sound(hit ? 'seal' : 'tick');
    show();
    if (hit) {
      room.say(`Order 1002 is “${hit[1]}”. You can stop here. File 1 has it too, with the old value “paid”, but nobody needs to look. Now find order ${MISSING}. The files have Bloom filters to help.`, 'is-good');
      wanted = MISSING;
      for (const name of Object.keys(marks)) delete marks[name];
      show();
      return;
    }
    if (wanted === MISSING && id === 'File 1') {
      room.reach(1);
      room.say(`Order ${MISSING} doesn’t exist. “Maybe” was a false alarm, which happens now and then. Without filters, you would have opened every file to find out.`, 'is-good');
      return;
    }
    room.say(`Not in ${id === 'memtable' ? 'the memtable' : id}. ${wanted === MISSING ? 'Which file is worth opening?' : 'On to the next newest place.'}`);
  }

  /* ---------- Task 3: deleting and merging ---------- */

  let deleted;

  async function remove() {
    if (isBusy) return;
    deleted = true;
    buttons();
    await write([1003, TOMBSTONE]);
    room.say('Order 1003 is still in File 1. The marker in the memtable is newer, so for every reader the order is gone. One more write will fill the memtable.');
    buttons();
  }

  async function fill() {
    if (isBusy) return;
    await write([1006, 'paid']);
    buttons();
    room.say('Three files with nine entries, but only five orders exist. The rest are old values and a tombstone. Merge the files.');
  }

  async function merge() {
    if (isBusy) return;
    isBusy = true;
    buttons();
    const old = store.files.flatMap((file, i) => file.entries.map((entry, row) => ({ entry, i, row })));
    store.compact();
    const [merged] = store.files;
    store.files = [];
    show();
    const papers = old.map((item) => {
      const el = group({}, slip(item.entry, 0, 0));
      flying.append(el);
      const line = merged.entries.findIndex(([key, value]) => key === item.entry[0] && value === item.entry[1]);
      // The newest value of each order stays.
      const isNewest = !old.some((other) => other.entry[0] === item.entry[0] && other.i < item.i);
      return { ...sprite(el, fileAt(item.i)[0], rowIn(item.row)), row: isNewest ? line : -1 };
    });
    room.sound('scroll');
    await Promise.all(papers.filter(({ row }) => row < 0).map((paper) => paper.to(paper.x, 350, 520)));
    await Promise.all(papers.filter(({ row }) => row >= 0).map((paper) => paper.to(fileAt(0)[0], rowIn(paper.row), 520)));
    flying.replaceChildren();
    store.files = [merged];
    show();
    buttons();
    isBusy = false;
    room.reach(2);
    room.say('One sorted file with five entries. Old values are gone, and so are order 1003 and its tombstone. Reading is quick again, until the next flush.', 'is-good');
  }

  const [writeButton] = room.bench.buttons([['', writeNext, 'is-main']]);
  const [deleteButton, fillButton, mergeButton] = room.bench.buttons([
    ['Delete order 1003', remove, 'is-main'],
    ['Write 1006 = paid', fill, 'is-main'],
    ['Merge the files', merge, 'is-main'],
  ]);

  function buttons() {
    const task = room.task();
    const next = SCRIPT[at];
    writeButton.parentElement.hidden = task !== 0 || at > 2;
    if (next) writeButton.textContent = `Write ${next[0]} = ${next[1]}`;
    deleteButton.parentElement.hidden = task !== 2;
    deleteButton.hidden = deleted;
    fillButton.hidden = !deleted || store.files.length !== 2;
    mergeButton.hidden = store.files.length !== 3;
  }

  /** The engine after the first `count` lines of the script. */
  function restore(count) {
    store = new LsmStore(3);
    log = [];
    for (const [key, value] of SCRIPT.slice(0, count)) {
      log.push(`${key} ${value}`);
      if (store.set(key, value)) log = [];
    }
    at = count;
  }

  room.onTask = (task) => {
    restore(task ? SCRIPT.length : 0);
    deleted = false;
    wanted = 1002;
    for (const name of Object.keys(marks)) delete marks[name];
    show();
    buttons();
    showIf(flying, true);
    if (task === 0) room.say('The memtable is empty, and it holds three orders. Write the first one and see where it goes.');
    if (task === 1) room.say('A few writes later. Is order 1002 paid or sent? Tap the places in the order in which the engine has to look.');
    if (task === 2) room.say('Files never change. So how do you get rid of order 1003? Delete it and see what is written.');
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    { transform: 'translate(0 2)' },
    ...[-34, 0, 34].map((x) => group({ transform: `translate(${x} -20)` }, shape('rect', { x: -14, y: -14, width: 28, height: 28, class: 'tag-paper' }), shape('path', { d: 'M-9 -6h18M-9 1h18M-9 8h18', class: 'tool-lines' }))),
    shape('path', { d: 'M-34 0L-6 16M0 0V14M34 0L6 16', class: 'tree-line is-taken' }),
    shape('rect', { x: -30, y: 16, width: 60, height: 30, class: 'tag-paper' }),
    shape('path', { d: 'M-24 23h48M-24 31h48M-24 39h48', class: 'tool-lines' })
  );

export const mergeLab = {
  title: 'Write, flush, merge',
  invite: 'Do the work of an LSM engine: take in writes, find the newest value, and clean up after a delete.',
  emblem,
  goals: ['Write until the memtable goes to disk', 'Look up two orders, newest place first', 'Delete an order, then merge the files'],
  build,
};
