/**
 * Lab screens for the "How Databases Work" course.
 * The simulations live in database-engine.mjs. This file only draws them.
 */
import { escapeHtml, finishExperiment } from './ai-sandboxes.mjs?v=9';
import { pxIcon } from './pixel-icons.mjs';
import {
  BPlusTree,
  CheckoutMachine,
  GROWTH_ROUNDS,
  LEVELS,
  LsmStore,
  PAGE_COLUMNS,
  PageCache,
  ReplicaPair,
  StoreRace,
  TOMBSTONE,
  buildQuery,
  createDesign,
  familyWork,
  pagesNeeded,
  planQuery,
  playIsolation,
  runAccident,
  splitOrders,
} from './database-engine.mjs?v=1';

const count = (n) => Math.round(n).toLocaleString('en-US');
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;

/* ---------- Shared pieces ---------- */

/** A row of buttons where one is always chosen. The framework keeps aria-pressed up to date. */
function choice(name, label, options) {
  return `
    <div class="sb-choice" role="group" aria-label="${escapeHtml(label)}">
      <span class="sb-choice-label">${escapeHtml(label)}</span>
      <div class="sb-choice-options">
        ${options
          .map(([value, text]) => `<button type="button" class="sb-subtab" data-set="${name}" data-value="${value}">${escapeHtml(text)}</button>`)
          .join('')}
      </div>
    </div>`;
}

const toggle = (name, label) =>
  `<label class="sb-toggle-label"><input type="checkbox" data-toggle="${name}"> ${escapeHtml(label)}</label>`;

const button = (action, label, look = 'btn-parchment') =>
  `<button type="button" class="btn sb-mini-btn ${look}" data-do="${action}">${escapeHtml(label)}</button>`;

const buttons = (...items) => `<div class="sb-btn-group">${items.join('')}</div>`;

function table(columns, rows, { caption, isMarked = () => false } = {}) {
  return `
    <div class="sb-table-wrap" tabindex="0" role="region" aria-label="${escapeHtml(caption)}">
      <table class="atelier-table sb-table">
        <caption>${escapeHtml(caption)}</caption>
        <thead><tr>${columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows
            .map((row) => `<tr${isMarked(row) ? ' class="is-marked"' : ''}>${columns.map((c) => `<td>${escapeHtml(String(row[c] ?? 'NULL'))}</td>`).join('')}</tr>`)
            .join('') || `<tr><td colspan="${columns.length}">No rows</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

const panel = (title, html, extra = '') =>
  `<div class="sb-panel ${extra}"><div class="sb-panel-head"><strong>${escapeHtml(title)}</strong></div>${html}</div>`;

const stepList = (steps) =>
  `<ol class="sb-story">${steps.map(({ text, kind = 'ok' }) => `<li class="is-${kind}">${escapeHtml(text)}</li>`).join('')}</ol>`;

/**
 * Runs one lab. Controls are drawn once so keyboard focus is never lost,
 * and everything below them is redrawn after each action.
 *
 * goals:    sentences for the "Your task" list
 * state:    the lab's data
 * controls: HTML using choice(), toggle(), button(), or inputs with data-input
 * actions:  what each button does; onSet runs after a choice, toggle, or input changes
 * enabled:  optional rules for when a button can be used
 * message:  the current result as { kind, text }, read aloud by screen readers
 * view:     HTML for everything under the result
 */
function startLab(card, hooks, { goals, state, controls, actions = {}, onSet, enabled = {}, message, view, after }) {
  const body = card.querySelector('.sandbox-body');
  const reached = new Set();
  body.innerHTML = `
    <div class="sb-goals">
      <strong>Your task</strong>
      <ul>${goals.map((text) => `<li><span class="sb-goal-mark" aria-hidden="true"></span><span class="visually-hidden sb-goal-state">Not done: </span><span>${escapeHtml(text)}</span></li>`).join('')}</ul>
    </div>
    <div class="sb-controls">${controls}</div>
    <div class="sb-result" role="status"></div>
    <div class="sb-view"></div>`;
  const result = body.querySelector('.sb-result');
  const viewEl = body.querySelector('.sb-view');

  const goal = (index) => {
    if (reached.has(index)) return;
    reached.add(index);
    const item = body.querySelectorAll('.sb-goals li')[index];
    item.classList.add('is-done');
    item.querySelector('.sb-goal-mark').innerHTML = pxIcon('seal-done');
    item.querySelector('.sb-goal-state').textContent = 'Done: ';
    if (reached.size === goals.length) finishExperiment(card, card.dataset.sandboxType, hooks);
  };

  const draw = () => {
    for (const el of body.querySelectorAll('[data-set]')) {
      el.setAttribute('aria-pressed', String(String(state[el.dataset.set]) === el.dataset.value));
    }
    for (const el of body.querySelectorAll('[data-toggle]')) el.checked = Boolean(state[el.dataset.toggle]);
    for (const [action, rule] of Object.entries(enabled)) {
      for (const el of body.querySelectorAll(`[data-do="${action}"]`)) el.disabled = !rule(state);
    }
    const { kind = 'info', text = '' } = message(state) || {};
    result.className = `sb-result sb-res-${kind}`;
    if (result.textContent !== text) result.textContent = text;
    viewEl.innerHTML = view(state);
    after?.(state, body);
  };

  body.addEventListener('click', (event) => {
    const el = event.target.closest('[data-set], [data-do]');
    if (!el || el.disabled) return;
    hooks?.playSfx?.('select');
    if (el.dataset.set) {
      state[el.dataset.set] = el.dataset.value;
      onSet?.(state, goal, el.dataset.set);
    } else {
      actions[el.dataset.do](state, goal, el);
    }
    draw();
  });
  body.addEventListener('input', (event) => {
    const { toggle: flag, input } = event.target.dataset;
    if (!flag && !input) return;
    state[flag || input] = flag ? event.target.checked : event.target.value;
    onSet?.(state, goal, flag || input);
    draw();
  });
  draw();
}

/* ---------- Lesson 1 ---------- */

const ACCIDENTS = [
  ['race', 'Two orders at once'],
  ['crash', 'Power cut while saving'],
  ['bad', 'Nonsense data'],
];

function mountFileVsDatabase(card, hooks) {
  const broken = new Set();
  startLab(card, hooks, {
    goals: [
      'Run an accident on the plain file and see what is lost.',
      'Run the same accident on the database.',
      'See what all three accidents do to the file.',
    ],
    state: { accident: 'race', storage: 'file', result: null },
    controls: `
      ${choice('accident', 'Accident', ACCIDENTS)}
      ${choice('storage', 'Orders are kept in', [['file', 'A plain file'], ['database', 'A database']])}
      ${buttons(button('run', 'Run the accident', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      run(s, goal) {
        s.result = runAccident(s.storage, s.accident);
        if (s.storage === 'file') {
          broken.add(s.accident);
          goal(0);
          if (broken.size === ACCIDENTS.length) goal(2);
        } else if (broken.has(s.accident)) goal(1);
      },
    },
    message: ({ result }) =>
      result
        ? { kind: result.ok ? 'good' : 'bad', text: result.verdict }
        : { text: 'The store starts with two orders: 1001 from Ana and 1002 from Ben. Press “Run the accident”.' },
    view: ({ result }) => {
      if (!result) return '';
      const left = result.orders
        ? table(['id', 'customer', 'total'], result.orders, { caption: 'Orders left afterwards' })
        : `<p class="sb-hint">What is in the file now:</p><div class="sb-code-out">${escapeHtml(result.raw)}</div>`;
      return `<div class="sb-grid-2">
        ${panel('What happened', stepList(result.steps.map((text) => ({ text }))))}
        ${panel('What is left', left)}
      </div>`;
    },
  });
}

/* ---------- Lesson 2 ---------- */

const FAMILIES = [
  ['relational', 'Relational'],
  ['key-value', 'Key-value'],
  ['document', 'Document'],
  ['wide-column', 'Wide-column'],
  ['graph', 'Graph'],
];
const FAMILY_QUESTIONS = [
  ['page', 'Show order 1001'],
  ['history', 'Ana’s orders, newest first'],
  ['totals', 'Units sold per product'],
  ['similar', 'What did similar shoppers buy?'],
];
const FAMILY_SHAPES = {
  relational: 'orders(id, customer_id)   order_items(order_id, product_id, quantity)   products(id, name)',
  'key-value': '"order:1001" → { everything about the order }',
  document: '{ _id: 1001, customer: { id: 1, name: "Ana" }, items: [ … ], total: 64 }',
  'wide-column': 'customer 1 → [ 1003 | 1001 ]   customer 2 → [ 1004 | 1002 ]   customer 4 → [ 1005 ]',
  graph: '(Ana) –PLACED→ (1001) –CONTAINS→ (Lamp) ←CONTAINS– (1005) ←PLACED– (Dev)',
};

function mountFamilyMatch(card, hooks) {
  startLab(card, hooks, {
    goals: [
      'Find a family that shows order 1001 by reading just one record.',
      'Find a question that a family can’t answer alone, so your code does the work.',
      'Find the family that suits “What did similar shoppers buy?” best.',
    ],
    state: { family: 'relational', question: 'page' },
    controls: `
      ${choice('family', 'Database family', FAMILIES)}
      ${choice('question', 'Question', FAMILY_QUESTIONS)}`,
    onSet(s, goal) {
      const work = familyWork(s.family, s.question);
      if (s.question === 'page' && work.count === 1) goal(0);
      if (work.who === 'Your code') goal(1);
      if (s.question === 'similar' && work.fit === 'good') goal(2);
    },
    message(s) {
      const work = familyWork(s.family, s.question);
      const look = { good: ['good', 'A natural fit.'], okay: ['warn', 'It can do this.'], poor: ['bad', 'A poor fit.'] }[work.fit];
      return { kind: look[0], text: `${look[1]} ${work.note}` };
    },
    view(s) {
      const work = familyWork(s.family, s.question);
      return `
        <p class="sb-hint">How this family stores the orders:</p>
        <div class="sb-code-out">${escapeHtml(FAMILY_SHAPES[s.family])}</div>
        <dl class="sb-facts">
          <div><dt>Answer</dt><dd>${escapeHtml(work.answer)}</dd></div>
          <div><dt>Records read</dt><dd>${work.count}</dd></div>
          <div><dt>With a million orders</dt><dd>${escapeHtml(work.scale)}</dd></div>
          <div><dt>Who does the work</dt><dd>${escapeHtml(work.who)}</dd></div>
        </dl>
        <div class="sb-chips" role="list" aria-label="Records read">${work.read.map((name) => `<span role="listitem">${escapeHtml(name)}</span>`).join('')}</div>
        <p class="sb-hint">“item 1001/2” means the line for product 2 in order 1001. The answer is the same in every family. What changes is how much had to be read, and who did the work.</p>`;
    },
  });
}

/* ---------- Lesson 3 ---------- */

function mountNormalize(card, hooks) {
  const designs = { flat: createDesign('flat'), separate: createDesign('separate') };
  const did = { flat: new Set(), separate: new Set() };
  const intro = {
    flat: 'Everything about an order sits in one table. Ana’s email is stored three times.',
    separate: 'Each fact is stored once. Orders point to a customer by ID.',
  };
  const run = (name, change) => (s, goal) => {
    const design = designs[s.kind];
    s.note = change(design, s.kind);
    did[s.kind].add(name);
    if (designs.flat.emailsOf('Ana').length > 1) goal(0);
    if (!designs.flat.emailsOf('Ben').length) goal(1);
    if (did.separate.has('email') && did.separate.has('cancel')) goal(2);
  };
  startLab(card, hooks, {
    goals: [
      'Make the big table hold two different emails for Ana.',
      'Make the big table forget that Ben exists.',
      'Make both changes in the separate tables, with nothing lost.',
    ],
    state: { kind: 'flat', note: null },
    controls: `
      ${choice('kind', 'Design', [['flat', 'One big table'], ['separate', 'Separate tables']])}
      ${buttons(
        button('email', 'Change Ana’s email'),
        button('cancel', 'Cancel Ben’s only order'),
        button('chloe', 'Add Chloe, who has no orders'),
        button('reset', 'Start over')
      )}`,
    onSet: (s) => { s.note = null; },
    actions: {
      email: run('email', (d, kind) => {
        d.changeEmail();
        return kind === 'flat'
          ? { kind: 'bad', text: 'The code only updated Ana’s newest order. The table now holds two emails for her, and nothing says which one is right.' }
          : { kind: 'good', text: 'One row changed. Both of Ana’s orders point to that row, so they can’t disagree.' };
      }),
      cancel: run('cancel', (d, kind) => {
        d.cancelBensOrder();
        return kind === 'flat'
          ? { kind: 'bad', text: 'That row was the only place Ben’s name and email were stored. Cancelling an order deleted a customer.' }
          : { kind: 'good', text: 'The order is gone, and Ben is still a customer.' };
      }),
      chloe: run('chloe', (d) =>
        d.addChloe()
          ? { kind: 'good', text: 'Chloe has her own row. She doesn’t need an order to exist.' }
          : { kind: 'bad', text: 'There is nowhere to put her. Every row in this table needs an order and a product, and she has neither.' }),
      reset(s) {
        designs[s.kind] = createDesign(s.kind);
        s.note = null;
      },
    },
    message: (s) => s.note || { text: intro[s.kind] },
    view(s) {
      const d = designs[s.kind];
      if (s.kind === 'flat') {
        const disagree = d.emailsOf('Ana').length > 1;
        return table(['order', 'customer', 'email', 'product', 'qty'], d.lines, {
          caption: 'orders (one big table)',
          isMarked: (row) => disagree && row.customer === 'Ana',
        });
      }
      return `<div class="sb-grid-2">
        ${table(['id', 'name', 'email'], d.customers, { caption: 'customers' })}
        ${table(['id', 'customer_id'], d.orders, { caption: 'orders' })}
      </div>
      <p class="sb-hint">The products and order lines have their own tables too. They are left out here to keep things small.</p>`;
    },
  });
}

/* ---------- Lesson 4 ---------- */

function mountQueryBuilder(card, hooks) {
  startLab(card, hooks, {
    goals: [
      'Show one row per Lisbon customer with their total.',
      'Make Chloe appear, even though she has no orders.',
      'Put the biggest spender in Lisbon at the top, with Chloe still in the list.',
    ],
    state: { join: 'inner', lisbon: false, group: false, sort: false },
    controls: `
      ${choice('join', 'Match customers with orders', [['inner', 'JOIN'], ['left', 'LEFT JOIN']])}
      <div class="sb-control-row">
        ${toggle('lisbon', 'Only Lisbon')}
        ${toggle('group', 'One row per customer')}
        ${toggle('sort', 'Highest total first')}
      </div>`,
    onSet(s, goal) {
      if (s.lisbon && s.group) goal(0);
      if (s.join === 'left') goal(1);
      if (s.lisbon && s.group && s.sort && s.join === 'left') goal(2);
    },
    message(s) {
      const { rows } = buildQuery(s);
      const chloe = rows.some((row) => row.name === 'Chloe');
      return {
        kind: 'info',
        text: `${plural(rows.length, 'row')}. ${chloe
          ? 'LEFT JOIN keeps every customer, so Chloe is here with nothing beside her name.'
          : 'Chloe is missing: a plain JOIN only keeps customers who have a matching order.'}`,
      };
    },
    view(s) {
      const { columns, rows, sql, mongo } = buildQuery(s);
      return `
        ${table(columns, rows, { caption: 'Result', isMarked: (row) => row.name === 'Chloe' })}
        <div class="sb-grid-2">
          ${panel('SQL', `<div class="sb-code-out">${escapeHtml(sql)}</div>`)}
          ${panel('The same in MongoDB', `<div class="sb-code-out">${escapeHtml(mongo)}</div>`)}
        </div>
        <p class="sb-hint">To keep the query short, each order in this lab already stores its total.</p>`;
    },
  });
}

/* ---------- Lesson 5 ---------- */

const PAGE_QUESTIONS = [
  ['one', 'Show one whole order'],
  ['average', 'Average order total'],
  ['status', 'Count orders by status'],
  ['add', 'Add a new order'],
];

function mountPageReader(card, hooks) {
  let cache = new PageCache(8);
  const tried = {};
  startLab(card, hooks, {
    goals: [
      'Answer a question without touching the disk at all.',
      'Run one question in both layouts where the column layout reads fewer pages.',
      'Run one question in both layouts where the row layout reads fewer pages.',
    ],
    state: { layout: 'row', question: 'one', size: '8', last: null },
    controls: `
      ${choice('layout', 'Layout', [['row', 'Row by row'], ['column', 'Column by column']])}
      ${choice('question', 'Question', PAGE_QUESTIONS)}
      ${choice('size', 'Pages that fit in the cache', [['8', '8'], ['24', '24'], ['64', '64']])}
      ${buttons(button('run', 'Run the question', 'btn-crimson'), button('clear', 'Empty the cache'))}`,
    onSet(s, goal, name) {
      if (name === 'size') cache = new PageCache(Number(s.size));
      s.last = null;
    },
    actions: {
      run(s, goal) {
        s.last = cache.run(s.layout, s.question);
        if (s.last.reads === 0) goal(0);
        tried[s.question] = { ...tried[s.question], [s.layout]: s.last.pages.length };
        const { row, column } = tried[s.question];
        if (column < row) goal(1);
        if (row < column) goal(2);
      },
      clear(s) {
        cache.clear();
        s.last = null;
      },
    },
    message({ last, layout, question }) {
      if (!last) {
        return { text: `480 orders with 8 columns each, stored in 48 pages. This question needs ${plural(pagesNeeded(layout, question).length, 'page')} in this layout.` };
      }
      const { reads, hits } = last;
      if (!reads) return { kind: 'good', text: `0 pages from disk, ${hits} from memory. This is what a warm cache feels like.` };
      return { kind: 'warn', text: `${plural(reads, 'page')} from disk, ${hits} from memory.${hits ? '' : ' Run it again and see what the cache kept.'}` };
    },
    view({ last, layout }) {
      const state = new Map((last?.pages || []).map(({ page, hit }) => [page, hit ? 'memory' : 'disk']));
      const label = (page) => (layout === 'row' ? `orders ${page * 10 + 1} to ${page * 10 + 10}` : PAGE_COLUMNS[Math.floor(page / 6)]);
      const mark = { disk: 'D', memory: 'M' };
      return `
        <div class="sb-pages" role="img" aria-label="48 pages. ${last ? `${last.reads} read from disk and ${last.hits} from memory` : 'None read yet'}.">
          ${Array.from({ length: 48 }, (_, page) => `<span class="${state.has(page) ? `is-${state.get(page)}` : ''}" title="Page ${page + 1}: ${label(page)}">${mark[state.get(page)] || ''}</span>`).join('')}
        </div>
        <p class="sb-hint"><b>D</b> = read from disk, <b>M</b> = already in memory. ${layout === 'row'
          ? 'Each page holds 10 whole orders.'
          : `Each page holds 80 values from one column. Every six pages in reading order are one column: ${PAGE_COLUMNS.join(', ')}.`}</p>`;
    },
  });
}

/* ---------- Lesson 6 ---------- */

const FIRST_KEYS = [742, 120, 385, 910, 55, 610, 275, 480, 830, 190, 560, 340, 700, 95, 430, 660, 790, 220, 520, 875, 310, 150, 630, 410, 960, 590];
const ROWS_IN_PAGE = 4;

function mountBTreeWalk(card, hooks) {
  const tree = new BPlusTree(4);
  const keys = [...FIRST_KEYS];
  keys.forEach((key) => tree.insert(key));
  const found = { scan: new Set(), index: new Set() };
  const wanted = (s) => {
    const key = Number(s.key);
    if (Number.isInteger(key) && key > 0 && key < 1000) return key;
    s.note = { kind: 'warn', text: 'Type a whole number from 1 to 999.' };
    s.visited = [];
    return null;
  };
  const compare = (goal, how, key) => {
    found[how].add(key);
    if (found.scan.has(key) && found.index.has(key)) goal(0);
  };
  startLab(card, hooks, {
    goals: [
      'Find the same order with a full scan and with the index.',
      'Read five orders in a row by following the links between leaves.',
      'Add orders until a page splits.',
    ],
    state: { key: '742', visited: [], split: [], hits: [], note: null },
    controls: `
      <div class="sb-control-row">
        <div class="sb-field"><label for="db-tree-key">Order number (1–999)</label>
          <input id="db-tree-key" type="number" min="1" max="999" step="1" value="742" data-input="key"></div>
      </div>
      ${buttons(
        button('scan', 'Full scan'),
        button('index', 'Use the index', 'btn-crimson'),
        button('range', 'Next 5 from here'),
        button('add', 'Add this order')
      )}`,
    actions: {
      scan(s, goal) {
        const key = wanted(s);
        if (key === null) return;
        const exists = keys.includes(key);
        Object.assign(s, { visited: [], split: [], hits: [] });
        s.note = {
          kind: 'warn',
          text: `Full scan: checked all ${keys.length} orders, ${plural(Math.ceil(keys.length / ROWS_IN_PAGE), 'page')}. ${exists ? 'Found it.' : 'It isn’t there.'} With a million orders, this would be 8,334 pages.`,
        };
        compare(goal, 'scan', key);
      },
      index(s, goal) {
        const key = wanted(s);
        if (key === null) return;
        const { path, found: exists } = tree.find(key);
        Object.assign(s, { visited: path, split: [], hits: exists ? [key] : [] });
        s.note = {
          kind: 'good',
          text: `Index: ${plural(path.length, 'page')} on the way down${exists ? ', plus one to fetch the order' : ', and it isn’t there'}. With a million orders, it is still about 3 pages down.`,
        };
        compare(goal, 'index', key);
      },
      range(s, goal) {
        const key = wanted(s);
        if (key === null) return;
        const { keys: hits, pages } = tree.range(key, 5);
        Object.assign(s, { visited: pages, split: [], hits });
        s.note = {
          kind: 'good',
          text: hits.length
            ? `Orders ${hits.join(', ')}. One walk down, then along the bottom row: ${plural(pages.length, 'page')} in total.`
            : 'There are no orders from here on. Try a smaller number.',
        };
        if (hits.length === 5) goal(1);
      },
      add(s, goal) {
        const key = wanted(s);
        if (key === null) return;
        const { added, splits } = tree.insert(key);
        Object.assign(s, { visited: [], split: splits, hits: added ? [key] : [] });
        if (!added) {
          s.note = { kind: 'warn', text: `Order ${key} already exists. Try another number.` };
          return;
        }
        keys.push(key);
        const next = tree.find(key).leaf;
        s.note = splits.length
          ? { kind: 'good', text: `That page was full, so it split in two and passed a signpost up to its parent. The tree is still balanced.` }
          : { kind: 'info', text: `Order ${key} went into its place. That page now holds ${next.keys.length} of 4. Add another number close to it.` };
        if (splits.length) goal(2);
      },
    },
    message: (s) => s.note || { text: `${keys.length} orders in the index. Each page holds up to 4 numbers. Real ones hold hundreds.` },
    view(s) {
      const step = (id) => s.visited.indexOf(id) + 1;
      const node = (n) => {
        const looks = [step(n.id) && 'is-visited', s.split.includes(n.id) && 'is-split'].filter(Boolean).join(' ');
        return `<span class="sb-node ${looks}">${step(n.id) ? `<b class="sb-node-step">${step(n.id)}</b>` : ''}${n.keys
          .map((k) => (n.leaf && s.hits.includes(k) ? `<mark>${k}</mark>` : k))
          .join(' · ')}</span>`;
      };
      const levels = tree.levels();
      const names = levels.map((_, i) => (i === levels.length - 1 ? 'Leaves (real entries, linked left to right)' : i === 0 ? 'Root (signposts)' : 'Middle (signposts)'));
      return levels
        .map((row, i) => `<div class="sb-tree-level"><span class="sb-choice-label">${names[i]}</span><div class="sb-tree-row">${row.map(node).join(i === levels.length - 1 ? '<i aria-hidden="true">→</i>' : '')}</div></div>`)
        .join('');
    },
  });
}

/* ---------- Lesson 7 ---------- */

function mountLsmLab(card, hooks) {
  const store = new LsmStore(3);
  const longest = {};
  let merged = false;
  const reset = (s) => { s.checked = []; };
  startLab(card, hooks, {
    goals: [
      'Fill the memtable (3 orders) so it flushes to a file.',
      'Look up an order that takes three or more checks to find.',
      'Merge the files, then find that same order with fewer checks.',
    ],
    state: { order: '1001', status: 'packed', checked: [], note: null },
    controls: `
      ${choice('order', 'Order', ['1001', '1002', '1003', '1004', '1005', '1006'].map((id) => [id, id]))}
      ${choice('status', 'New status', [['packed', 'packed'], ['shipped', 'shipped'], ['delivered', 'delivered']])}
      ${buttons(
        button('save', 'Save', 'btn-crimson'),
        button('find', 'Look up'),
        button('remove', 'Delete'),
        button('merge', 'Merge the files')
      )}`,
    onSet: reset,
    enabled: { merge: () => store.files.length > 0 },
    actions: {
      save(s, goal) {
        reset(s);
        const flushed = store.set(Number(s.order), s.status);
        s.note = flushed
          ? { kind: 'good', text: `The memtable was full, so all 3 entries were written to ${store.files[0].name} in one sweep, in order. The memtable is empty again.` }
          : { kind: 'info', text: `Order ${s.order} is in the memtable. No file was touched, so this was quick.` };
        if (flushed) goal(0);
      },
      remove(s, goal) {
        reset(s);
        const flushed = store.delete(Number(s.order));
        s.note = { kind: 'info', text: `Nothing was erased. A “deleted” marker for order ${s.order} was added on top${flushed ? ', and the full memtable was flushed to a file' : ''}.` };
        if (flushed) goal(0);
      },
      find(s, goal) {
        const { found, deleted, value, checked } = store.get(Number(s.order));
        s.checked = checked;
        const where = `${plural(checked.length, 'check')}: ${checked.join(', then ')}.`;
        s.note = found
          ? { kind: 'good', text: `Order ${s.order} is “${value}”. ${where} The newest entry wins.` }
          : { kind: 'warn', text: `${deleted ? `Order ${s.order} was deleted, and the marker says so.` : `Order ${s.order} isn’t here, and it had to check everywhere to be sure.`} ${where}` };
        if (!found) return;
        if (checked.length >= 3) {
          longest[s.order] = checked.length;
          goal(1);
        }
        if (merged && longest[s.order] > checked.length) goal(2);
      },
      merge(s) {
        reset(s);
        const { before, after } = store.compact();
        merged = true;
        s.note = { kind: 'good', text: `${before === 1 ? '1 entry' : `${before} entries`} became ${after}. Old versions and deleted orders are gone for good.` };
      },
    },
    message: (s) => s.note || { text: 'The memtable is empty and there are no files yet. Choose an order and press Save.' },
    view(s) {
      const entries = (list) =>
        list.length
          ? `<ul class="sb-entries">${list.map(([key, value]) => `<li><span>${key}</span><span>${value === TOMBSTONE ? 'deleted' : escapeHtml(value)}</span></li>`).join('')}</ul>`
          : '<p class="sb-hint">Empty</p>';
      const place = (name, title, list) => {
        const at = s.checked.indexOf(name);
        return panel(`${title}${at >= 0 ? ` · check ${at + 1}` : ''}`, entries(list), at >= 0 ? 'is-checked' : '');
      };
      return `
        ${place('Memtable', `Memtable, in memory (${store.memtable.size} of 3)`, [...store.memtable].sort(([a], [b]) => a - b))}
        <div class="sb-grid-3">${store.files.map((file, i) => place(file.name, `${file.name}${store.files.length > 1 && i === 0 ? ', newest' : ''}`, file.entries)).join('')}</div>
        <p class="sb-hint">Files are never edited after they are written. Every change is a new entry, and the newest one counts.</p>`;
    },
  });
}

/* ---------- Lesson 8 ---------- */

const pctFromSlider = (value) => 10 ** (Number(value) / 20 - 3);
const pctText = (pct) => `${pct < 0.1 ? pct.toFixed(3) : pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;

function mountQueryPlanner(card, hooks) {
  const rows = 1_000_000;
  let tricked = false;
  const plan = (s) => planQuery({ rows, actualPct: pctFromSlider(s.match), statsPct: pctFromSlider(s.stats), hasIndex: s.hasIndex });
  const check = (s, goal) => {
    const p = plan(s);
    const fresh = s.match === s.stats;
    if (fresh && p.useIndex) goal(0);
    if (fresh && s.hasIndex && !p.useIndex) goal(1);
    if (!fresh && s.hasIndex && !p.rightChoice) tricked = true;
    if (tricked && fresh && p.rightChoice) goal(2);
  };
  startLab(card, hooks, {
    goals: [
      'With fresh statistics, get the planner to use the index.',
      'With fresh statistics, get it to ignore the index.',
      'Trick it into a bad plan with old statistics, then refresh them to fix it.',
    ],
    state: { match: '30', stats: '30', hasIndex: false },
    controls: `
      <div class="sb-field"><label for="db-plan-match">How many of the 1,000,000 orders match</label>
        <input id="db-plan-match" type="range" min="0" max="100" step="5" value="30" data-input="match"></div>
      <div class="sb-control-row">${toggle('hasIndex', 'There is an index on this column')}</div>
      ${buttons(button('refresh', 'Refresh the statistics', 'btn-crimson'))}`,
    onSet: check,
    enabled: { refresh: (s) => s.match !== s.stats },
    actions: {
      refresh(s, goal) {
        s.stats = s.match;
        check(s, goal);
      },
    },
    message(s) {
      const p = plan(s);
      const chosen = p.useIndex ? 'the index' : 'a full scan';
      if (p.rightChoice) {
        if (!s.hasIndex) return { kind: 'info', text: 'Without an index, a full scan is the only choice.' };
        return {
          kind: 'good',
          text: `The planner picks ${chosen}, and it is right. ${p.useIndex ? 'Only a few pages are needed.' : 'So many rows match that jumping around would cost more than reading everything in order.'}`,
        };
      }
      return { kind: 'bad', text: `The planner picks ${chosen}, because it still expects ${plural(p.expected, 'row')}. There are really ${count(p.actual)}. This costs ${(p.realCost / p.bestCost).toFixed(1)} times more than the best plan.` };
    },
    view(s) {
      const p = plan(s);
      const routes = [
        ['Full scan', p.scanCost, p.scanCost, !p.useIndex],
        ...(s.hasIndex ? [['Index', p.indexGuess, p.indexReal, p.useIndex]] : []),
      ];
      const most = Math.max(...routes.flatMap(([, guess, real]) => [guess, real]));
      const bar = (label, value, look) => `
        <div class="sb-cost"><span>${label}</span><span class="sb-freq-track"><span class="sb-freq-fill ${look}" style="inline-size:${Math.max(1, (value / most) * 100)}%"></span></span><span>${count(value)}</span></div>`;
      return `
        <dl class="sb-facts">
          <div><dt>Rows that really match</dt><dd>${count(p.actual)} (${pctText(pctFromSlider(s.match))})</dd></div>
          <div><dt>Rows the planner expects</dt><dd>${count(p.expected)} (${pctText(pctFromSlider(s.stats))})</dd></div>
        </dl>
        <div class="sb-grid-2">
          ${routes
            .map(([name, guess, real, chosen]) => panel(`${name}${chosen ? ' · chosen' : ''}`, bar('Planner’s guess', guess, 'is-guess') + bar('Real cost', real, ''), chosen ? 'is-checked' : ''))
            .join('')}
        </div>
        <p class="sb-hint">Cost is a score, not a time. Lower is better. The planner only ever sees its own guess.</p>`;
    },
    after(s, body) {
      body.querySelector('#db-plan-match').setAttribute('aria-valuetext', `${pctText(pctFromSlider(s.match))} of the orders`);
    },
  });
}

/* ---------- Lesson 9 ---------- */

function mountWalCrash(card, hooks) {
  let machine = new CheckoutMachine({ log: true });
  const fresh = (s) => {
    machine = new CheckoutMachine({ log: s.log === 'on' });
    s.note = null;
    s.ended = false;
  };
  startLab(card, hooks, {
    goals: [
      'Log on: cut the power before COMMIT and restart. The order should vanish cleanly.',
      'Log on: cut the power after COMMIT, before both pages are written. The order should come back.',
      'Log off: leave the store broken after a restart.',
    ],
    state: { log: 'on', note: null, ended: false },
    controls: `
      ${choice('log', 'Write-ahead log', [['on', 'On'], ['off', 'Off']])}
      ${buttons(
        button('step', 'Next step', 'btn-crimson'),
        button('cut', 'Cut the power'),
        button('restart', 'Restart the database'),
        button('reset', 'Start over')
      )}`,
    onSet: fresh,
    enabled: {
      step: (s) => machine.power && !s.ended && machine.position < machine.steps.length,
      cut: (s) => machine.power && !s.ended && machine.position > 0,
      restart: () => !machine.power,
    },
    actions: {
      step(s) {
        machine.step();
        s.note = machine.position === machine.steps.length
          ? { kind: 'good', text: 'Everything reached the disk. Start over and try cutting the power earlier.' }
          : { kind: 'info', text: `Done: ${machine.steps[machine.position - 1][0]}.` };
      },
      cut(s) {
        machine.cutPower();
        s.note = { kind: 'warn', text: `The power is off. Everything in memory is gone. Ana ${machine.confirmed ? 'was already told “confirmed”' : 'was never told “confirmed”'}.` };
      },
      restart(s, goal) {
        const { position, confirmed } = machine;
        const { replayed, makesSense, promiseKept } = machine.restart();
        s.ended = true; // a restart ends this checkout, so there is nothing left to step through
        if (!makesSense || !promiseKept) {
          s.note = { kind: 'bad', text: !promiseKept
            ? `Ana was told “confirmed”, but there is no order.${makesSense ? '' : ' The lamp is gone from stock as well.'} Nothing on the disk says what went wrong.`
            : 'The lamp and the order don’t agree.' };
          if (!machine.log) goal(2);
        } else if (replayed) {
          s.note = { kind: 'good', text: 'The log on disk has a COMMIT, so the database repeated those changes. The lamp is sold and Ana’s order is there.' };
          if (machine.log && position < machine.steps.length) goal(1);
        } else if (!confirmed) {
          s.note = { kind: machine.log ? 'good' : 'warn', text: `${machine.log ? 'The log has no COMMIT, so nothing is repeated.' : 'Nothing had reached the disk yet.'} One lamp in stock and no order, as if the checkout never started. Ana was never told “confirmed”.` };
          if (machine.log) goal(0);
        } else {
          s.note = { kind: 'warn', text: 'Both pages had already reached the disk, so there was nothing to repair. Try cutting the power a little earlier.' };
        }
      },
      reset: fresh,
    },
    message: (s) => s.note || { text: 'One lamp is in stock. Ana is checking out. Press “Next step”, and cut the power whenever you like.' },
    view() {
      const lamp = (data) => `<ul class="sb-entries"><li><span>Lamps in stock</span><span>${data.stock}</span></li><li><span>Ana’s order</span><span>${data.order ? 'saved' : 'none'}</span></li></ul>`;
      const log = (list) => (list.length ? `<ul class="sb-entries">${list.map((e) => `<li><span>${escapeHtml(e)}</span></li>`).join('')}</ul>` : '<p class="sb-hint">Empty</p>');
      return `
        <ol class="sb-story">${machine.steps.map(([text], i) => `<li class="${i < machine.position ? 'is-ok' : 'is-next'}">${escapeHtml(text)}</li>`).join('')}</ol>
        <div class="sb-grid-3">
          ${panel('Memory', machine.memory ? lamp(machine.memory) : '<p class="sb-hint">No power</p>')}
          ${panel('Log on disk', machine.log ? log(machine.logOnDisk) : '<p class="sb-hint">Switched off</p>')}
          ${panel('Pages on disk', lamp(machine.disk))}
        </div>`;
    },
  });
}

/* ---------- Lesson 10 ---------- */

const RACE_LABELS = {
  read: 'read the stock',
  write: 'save the new stock',
  order: 'save the order',
  'lock-read': 'lock the row and read',
  commit: 'commit',
  take: 'take one if any are left',
  'lock-lamp': 'lock the lamp row',
  'lock-mug': 'lock the mug row',
};

function mountLastItem(card, hooks) {
  let race = new StoreRace('read-write');
  const fresh = (s) => {
    race = new StoreRace(s.strategy);
    s.story = [];
  };
  const move = (who) => (s, goal) => {
    const text = race.step(who);
    if (!text) return;
    s.story.push({ text, kind: race.shoppers[who].state === 'waiting' ? 'stopped' : race.shoppers[who].state === 'cancelled' ? 'bad' : 'ok' });
    if (race.oversold) goal(0);
    if (race.finished && race.orders.length === 1 && (s.strategy === 'lock' || s.strategy === 'atomic')) goal(1);
    if (race.deadlocked) goal(2);
  };
  startLab(card, hooks, {
    goals: [
      'Sell the last lamp twice.',
      'Use a safer version and finish with exactly one sale.',
      'Cause a deadlock.',
    ],
    state: { strategy: 'read-write', story: [] },
    controls: `
      ${choice('strategy', 'How the checkout works', [
        ['read-write', 'Read, then write'],
        ['lock', 'Lock the row first'],
        ['atomic', 'One safe statement'],
        ['deadlock', 'Two items, opposite order'],
      ])}
      ${buttons(button('ana', 'Ana: next step', 'btn-crimson'), button('ben', 'Ben: next step', 'btn-crimson'), button('reset', 'Start over'))}`,
    onSet: fresh,
    enabled: {
      ana: () => ['ready', 'waiting'].includes(race.shoppers.ana.state),
      ben: () => ['ready', 'waiting'].includes(race.shoppers.ben.state),
    },
    actions: { ana: move('ana'), ben: move('ben'), reset: fresh },
    message(s) {
      if (race.oversold) return { kind: 'bad', text: 'Two orders, one lamp. Both shoppers acted on the same old number.' };
      if (race.deadlocked) {
        return race.finished
          ? { kind: 'warn', text: 'One checkout went through and the other was cancelled. The app should run the cancelled one again.' }
          : { kind: 'bad', text: 'Deadlock. Each was holding what the other needed, so the database cancelled one. The other can now continue.' };
      }
      if (race.finished) {
        return s.strategy === 'deadlock'
          ? { kind: 'good', text: 'Both finished, because one was done before the other started. Try overlapping them.' }
          : { kind: 'good', text: `One lamp, ${plural(race.orders.length, 'order')}. ${s.strategy === 'read-write' ? 'It worked this time, but only because they didn’t overlap. Start over and mix the steps.' : 'It works whatever order you choose. Start over and try to break it.'}` };
      }
      const last = s.story.at(-1);
      if (last) return { kind: last.kind === 'ok' ? 'info' : 'warn', text: last.text };
      return { text: s.strategy === 'deadlock' ? 'Ana’s cart is a lamp, then a mug. Ben’s is a mug, then a lamp. Each item is locked as it is added.' : 'One lamp is left. Choose who moves next.' };
    },
    view(s) {
      const shopper = (who) => {
        const me = race.shoppers[who];
        const next = me.steps[me.at];
        const text = {
          ready: `Next: ${RACE_LABELS[next]}`,
          waiting: `Waiting for the ${me.waitingFor} row`,
          done: 'Finished',
          cancelled: 'Cancelled by the database',
        }[me.state];
        const held = Object.keys(race.locks).filter((row) => race.locks[row] === who);
        return panel(me.name, `<p class="sb-hint">${text}</p>${held.length ? `<span class="sb-tag sb-tag-warn">Holds: ${held.join(' and ')}</span>` : ''}`);
      };
      const facts = s.strategy === 'deadlock' ? '' : `
        <dl class="sb-facts">
          <div><dt>Lamps in stock</dt><dd>${race.stock}</dd></div>
          <div><dt>Orders for a lamp</dt><dd>${race.orders.length ? race.orders.join(', ') : 'none'}</dd></div>
        </dl>`;
      return `<div class="sb-grid-2">${shopper('ana')}${shopper('ben')}</div>${facts}${s.story.length ? stepList(s.story) : ''}`;
    },
  });
}

/* ---------- Lesson 11 ---------- */

const SITUATIONS = [
  ['twice', 'A report reads twice'],
  ['lost', 'Two sales at once'],
  ['skew', 'Two people leave their shift'],
];

function mountIsolationLevels(card, hooks) {
  const board = {};
  const lowest = { twice: 'Repeatable Read', lost: 'Repeatable Read', skew: 'Serializable' };
  startLab(card, hooks, {
    goals: [
      'See all three situations go wrong.',
      'Find the lowest level that fixes the report and the two sales.',
      'Find the level that keeps someone on shift.',
    ],
    state: { situation: 'twice', level: LEVELS[0], play: null },
    controls: `
      ${choice('situation', 'Situation', SITUATIONS)}
      ${choice('level', 'Isolation level', LEVELS.map((l) => [l, l]))}
      ${buttons(button('play', 'Play it through', 'btn-crimson'))}`,
    onSet: (s) => { s.play = null; },
    actions: {
      play(s, goal) {
        s.play = playIsolation(s.situation, s.level);
        board[`${s.situation}/${s.level}`] = s.play.problem;
        const wentWrong = SITUATIONS.every(([id]) => LEVELS.some((l) => board[`${id}/${l}`]));
        const fixed = (id) => board[`${id}/${lowest[id]}`] === false;
        if (wentWrong) goal(0);
        if (fixed('twice') && fixed('lost')) goal(1);
        if (fixed('skew')) goal(2);
      },
    },
    message: ({ play }) => (play ? { kind: play.problem ? 'bad' : 'good', text: play.summary } : { text: 'Press “Play it through” to run the two transactions side by side.' }),
    view({ play }) {
      const cell = (id, level) => {
        const result = board[`${id}/${level}`];
        return result === undefined ? '–' : result ? 'Goes wrong' : 'Safe';
      };
      const results = SITUATIONS.map(([id, name]) => ({ Situation: name, ...Object.fromEntries(LEVELS.map((l) => [l, cell(id, l)])) }));
      return `
        ${play ? stepList(play.steps.map(({ who, text, kind }) => ({ text: `${who}: ${text}`, kind }))) : ''}
        ${table(['Situation', ...LEVELS], results, { caption: 'What you have found so far' })}`;
    },
  });
}

/* ---------- Lesson 12 ---------- */

function mountReplicasShards(card, hooks) {
  const pair = new ReplicaPair();
  const splitSeen = new Set();
  const policies = new Set();
  startLab(card, hooks, {
    goals: [
      'Copies: read an order list that is missing a new order.',
      'Copies: cut the network, then try both ways of handling a read.',
      'Splits: find a key that sends every new order to one machine, and one that is even and keeps each customer together.',
    ],
    state: { tab: 'copies', policy: 'refuse', key: 'date', note: null },
    controls: `
      ${choice('tab', 'Part', [['copies', 'Copies (replicas)'], ['splits', 'Splits (shards)']])}
      <div data-part="copies" class="sb-controls">
        ${choice('policy', 'While the network is cut, a follower should', [['refuse', 'Refuse to answer'], ['answer', 'Answer with what it has']])}
        ${buttons(
          button('place', 'Place an order', 'btn-crimson'),
          button('read', 'Read from the follower'),
          button('sync', 'Let the follower catch up'),
          button('network', 'Cut or repair the network')
        )}
      </div>
      <div data-part="splits" class="sb-controls" hidden>
        ${choice('key', 'Shard key', [['date', 'Order date'], ['country', 'Country'], ['order', 'Hash of order ID'], ['customer', 'Hash of customer ID']])}
      </div>`,
    onSet(s, goal, name) {
      if (name === 'policy' || name === 'tab') s.note = null;
      if (s.tab !== 'splits') return;
      splitSeen.add(s.key);
      if (splitSeen.has('date') && splitSeen.has('customer')) goal(2);
    },
    enabled: { sync: () => pair.connected && pair.lag > 0 },
    actions: {
      place(s) {
        const id = pair.place();
        s.note = { kind: 'info', text: `The leader saved order ${id} and told Ana “confirmed”. The follower hasn’t heard about it yet.` };
      },
      read(s, goal) {
        const { refused, stale, orders } = pair.readFollower(s.policy);
        if (!pair.connected) {
          policies.add(s.policy);
          if (policies.size === 2) goal(1);
        }
        if (stale) goal(0);
        if (refused) s.note = { kind: 'warn', text: 'The follower says: “I can’t reach the leader, so I won’t guess.” Ana sees an error, but never a wrong answer. This is choosing consistency.' };
        else if (stale) s.note = { kind: 'bad', text: `The follower answers: ${orders.join(', ')}. The newest order is missing.${pair.connected ? ' Ana may think it was lost.' : ' Ana gets an answer, but an old one. This is choosing availability.'}` };
        else s.note = { kind: 'good', text: `The follower answers: ${orders.join(', ')}. It is up to date.${pair.connected ? '' : ' That is luck: it can’t know what it has missed.'}` };
      },
      sync(s) {
        const sent = pair.catchUp();
        s.note = { kind: 'good', text: `The leader sent ${sent.join(', ')}. Both copies match again.` };
      },
      network(s) {
        pair.connected = !pair.connected;
        s.note = pair.connected
          ? { kind: 'good', text: 'The network works again. The follower can catch up now.' }
          : { kind: 'warn', text: 'The two machines can’t talk to each other. Place an order, then read from the follower.' };
      },
    },
    message(s) {
      if (s.tab === 'copies') return s.note || { text: 'The leader takes every write. The follower gets a copy a little later.' };
      const split = splitOrders(s.key);
      const history = split.historyShards === 1 ? 'Each customer’s orders sit together on one machine.' : `One customer’s orders can be spread over ${split.historyShards} machines.`;
      const spread = split.busiestPct === 100 ? 'Every one of today’s orders lands on the same machine, while the others wait.'
        : split.even ? 'Today’s orders are spread evenly.' : `One machine gets ${split.busiestPct}% of today’s orders.`;
      return { kind: split.even && split.historyShards === 1 ? 'good' : split.even ? 'warn' : 'bad', text: `${spread} ${history}` };
    },
    view(s) {
      if (s.tab === 'copies') {
        const list = (orders) => `<div class="sb-chips">${orders.map((id) => `<span${pair.follower.includes(id) ? '' : ' class="is-new"'}>${id}</span>`).join('')}</div>`;
        return `
          <p class="sb-hint">Network: <strong>${pair.connected ? 'connected' : 'cut'}</strong>. The follower is ${pair.lag ? `${plural(pair.lag, 'order')} behind` : 'up to date'}.</p>
          <div class="sb-grid-2">${panel('Leader', list(pair.leader))}${panel('Follower', list(pair.follower))}</div>`;
      }
      const split = splitOrders(s.key);
      return `
        <div class="sb-cost-list">
          ${split.today.map((n, i) => `<div class="sb-cost"><span>Machine ${i + 1}</span><span class="sb-freq-track"><span class="sb-freq-fill" style="inline-size:${(n / split.placed) * 100}%"></span></span><span>${n}</span></div>`).join('')}
        </div>
        <dl class="sb-facts">
          <div><dt>Orders placed today</dt><dd>${split.placed}</dd></div>
          <div><dt>Machines to ask for one customer’s history</dt><dd>${split.historyShards === 1 ? '1' : `up to ${split.historyShards}`}</dd></div>
        </dl>
        <p class="sb-hint">These are 2,400 made-up orders from 30 days. Six in ten customers live in the same country.</p>`;
    },
    after(s, body) {
      for (const el of body.querySelectorAll('[data-part]')) el.hidden = el.dataset.part !== s.tab;
    },
  });
}

/* ---------- Lesson 13 ---------- */

function mountChoose(card, hooks) {
  startLab(card, hooks, {
    goals: ['Solve the first three problems.', 'Solve all six.'],
    state: { round: 0, picked: [], firstTries: 0 },
    controls: '',
    actions: {
      pick(s, goal, el) {
        const index = Number(el.dataset.option);
        if (s.picked.includes(index)) return;
        s.picked.push(index);
        if (!GROWTH_ROUNDS[s.round].options[index].best) return;
        if (s.picked.length === 1) s.firstTries += 1;
        if (s.round === 2) goal(0);
        if (s.round === GROWTH_ROUNDS.length - 1) goal(1);
      },
      next(s) {
        s.round += 1;
        s.picked = [];
        s.moved = true;
      },
      again(s) {
        Object.assign(s, { round: 0, picked: [], firstTries: 0, moved: true });
      },
    },
    message(s) {
      if (!s.picked.length) return { text: `Problem ${s.round + 1} of ${GROWTH_ROUNDS.length}. Pick the simplest fix that solves it.` };
      const option = GROWTH_ROUNDS[s.round].options[s.picked.at(-1)];
      return { kind: option.best ? 'good' : 'bad', text: `${option.best ? 'Yes.' : 'Not this one.'} ${option.reply}` };
    },
    view(s) {
      const round = GROWTH_ROUNDS[s.round];
      const solved = s.picked.some((i) => round.options[i].best);
      const last = s.round === GROWTH_ROUNDS.length - 1;
      return `
        <div class="sb-panel">
          <div class="sb-panel-head"><strong tabindex="-1" data-round-title>${s.round + 1}. ${escapeHtml(round.title)}</strong></div>
          <p class="sb-round-text">${escapeHtml(round.problem)}</p>
          <div class="sb-options">
            ${round.options
              .map((option, i) => {
                const tried = s.picked.includes(i);
                const look = tried ? (option.best ? 'is-right' : 'is-wrong') : '';
                return `<button type="button" class="sb-option ${look}" data-do="pick" data-option="${i}"${tried || solved ? ' disabled' : ''}>${tried ? pxIcon(option.best ? 'seal-done' : 'close') : ''}<span>${escapeHtml(option.text)}</span></button>`;
              })
              .join('')}
          </div>
        </div>
        ${solved && !last ? buttons(button('next', 'Next problem', 'btn-crimson')) : ''}
        ${solved && last ? `<p class="sb-hint">You got ${s.firstTries} of ${GROWTH_ROUNDS.length} on the first try. The store grew from 50 orders a day to a very busy shop, and the orders never left the relational database.</p>${buttons(button('again', 'Play again'))}` : ''}`;
    },
    after(s, body) {
      // The options are redrawn on every pick, so put keyboard focus back where it helps.
      if (s.moved) {
        s.moved = false;
        body.querySelector('[data-round-title]').focus({ preventScroll: true });
      } else if (s.picked.length) {
        body.querySelector('[data-do="next"], [data-do="again"], .sb-option:not(:disabled)')?.focus({ preventScroll: true });
      }
    },
  });
}

export const DATABASE_SANDBOX_REGISTRY = {
  'db-file-vs-database': mountFileVsDatabase,
  'db-family-match': mountFamilyMatch,
  'db-normalize': mountNormalize,
  'db-query-builder': mountQueryBuilder,
  'db-page-reader': mountPageReader,
  'db-btree-walk': mountBTreeWalk,
  'db-lsm-lab': mountLsmLab,
  'db-query-planner': mountQueryPlanner,
  'db-wal-crash': mountWalCrash,
  'db-last-item': mountLastItem,
  'db-isolation-levels': mountIsolationLevels,
  'db-replicas-shards': mountReplicasShards,
  'db-choose': mountChoose,
};
