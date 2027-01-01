/**
 * A very small browser engine for the Chromium course: it parses, styles, lays out, and paints one little page,
 * and it knows how much of that work a change repeats. The times are made up, but their proportions are typical.
 */

/** The page in the lab. */
export const PAGE = `<body>
  <header>
    <h1>The Kettle</h1>
  </header>
  <img src="soup.webp">
  <p>Onion soup, $6</p>
  <p class="late">Sold out</p>
  <button>Order</button>
</body>`;

export const RULES = [
  { selector: '.late', property: 'display', value: 'none' },
  { selector: 'button', property: 'will-change', value: 'transform' },
];

/* ---------- Parse: text becomes a tree ---------- */

const ALONE = new Set(['img', 'br', 'input']); // elements without a closing tag

/** The elements of `html` in order. Each knows its parent, how deep it is nested, and which line it came from. */
export function parse(html) {
  const elements = [];
  const open = [];
  html.split('\n').forEach((text, line) => {
    for (const [, slash, tag, rest, words] of text.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>([^<]*)/g)) {
      if (slash) {
        while (open.length && elements[open.pop()].tag !== tag);
        continue;
      }
      const parent = open.at(-1) ?? null;
      const element = {
        id: elements.length,
        tag,
        className: rest.match(/class="([^"]*)"/)?.[1] || '',
        words: words.trim(),
        parent,
        depth: open.length,
        line,
        source: text.trim(),
        indent: text.length - text.trimStart().length,
      };
      elements.push(element);
      if (!ALONE.has(tag)) open.push(element.id);
    }
  });
  return elements;
}

/* ---------- Style: rules find their elements ---------- */

const matches = ({ tag, className }, selector) => (selector.startsWith('.') ? className.split(' ').includes(selector.slice(1)) : tag === selector);

export const styleOf = (element, rules = RULES) =>
  Object.fromEntries(rules.filter(({ selector }) => matches(element, selector)).map(({ property, value }) => [property, value]));

/* ---------- Layout: a place and a size for everything that will be seen ---------- */

const SIZES = { header: { pad: 10 }, h1: { height: 26 }, img: { height: 84, side: 12 }, p: { height: 20, side: 12 }, button: { height: 34, side: 12 } };
const GAP = 10;

/** The box of every element, or null for one that isn't shown, and for everything inside it. */
export function layout(elements, { width = 180, rules = RULES } = {}) {
  const boxes = elements.map(() => null);
  const place = (element, x, y, room) => {
    if (styleOf(element, rules).display === 'none') return 0;
    const { pad = 0, height, side = 0 } = SIZES[element.tag] || {};
    const box = { x: x + side, y, w: room - side * 2, h: height };
    boxes[element.id] = box;
    if (height) return height;
    let top = y + pad;
    for (const child of elements.filter(({ parent }) => parent === element.id)) {
      const used = place(child, x + pad, top, room - pad * 2);
      if (used) top += used + (pad ? 0 : GAP);
    }
    box.h = top + pad - y;
    return box.h;
  };
  place(elements[0], 0, 0, width);
  return boxes;
}

/* ---------- Paint: what to draw, and on which sheet ---------- */

/** The drawing commands in order. An element whose transform may change gets a sheet of its own. */
export function paint(elements, boxes, rules = RULES) {
  let sheets = 1;
  return elements
    .filter(({ id }) => boxes[id])
    .map((element) => ({ id: element.id, box: boxes[element.id], sheet: styleOf(element, rules)['will-change'] === 'transform' ? sheets++ : 0 }));
}

/* ---------- A change, and what it repeats ---------- */

export const STEPS = ['style', 'layout', 'paint', 'composite'];
const BEGINS = {
  width: 'layout',
  top: 'layout',
  left: 'layout',
  'font-size': 'layout',
  color: 'paint',
  background: 'paint',
  'box-shadow': 'paint',
  transform: 'composite',
  opacity: 'composite',
};
export const beginsAt = (property) => BEGINS[property];

/** The steps to repeat for every picture while `property` keeps changing. */
export function stepsFor(property) {
  const from = beginsAt(property);
  return from === 'composite' ? ['composite'] : ['style', ...STEPS.slice(STEPS.indexOf(from))];
}

export const REFRESH = 1000 / 60; // how long a screen shows one picture, in milliseconds
const COSTS = { style: (n) => n * 0.001, layout: (n) => n * 0.006, paint: (n) => n * 0.003, composite: () => 2 };

/** Milliseconds for each step of one picture, on a page with `elements` elements. */
export const costOf = (property, elements) => Object.fromEntries(stepsFor(property).map((step) => [step, COSTS[step](elements)]));
export const frameTime = (property, elements) => Object.values(costOf(property, elements)).reduce((sum, ms) => sum + ms, 0);

/** How many refreshes of the screen one picture takes. With 1, none is missed. */
export const refreshesFor = (property, elements) => Math.max(1, Math.ceil(frameTime(property, elements) / REFRESH));
export const picturesPerSecond = (property, elements) => Math.round(60 / refreshesFor(property, elements));

/** JavaScript runs on the main thread, and so does every step but the last. */
export const movesWhileBusy = (property) => stepsFor(property).every((step) => step === 'composite');

/* ---------- While JavaScript is busy ---------- */

/** How long a tap waits when `work` milliseconds of JavaScript run in pieces of `piece`. The piece in progress is always finished first. */
export const waitFor = (tap, { work, piece }) => (tap >= work ? 0 : Math.min(work, (Math.floor(tap / piece) + 1) * piece) - tap);

/** How many new pictures a moving thing gets during that time. What needs the main thread gets one between two pieces. */
export const picturesWhileBusy = (property, { work, piece }) => (movesWhileBusy(property) ? Math.floor(work / REFRESH) : Math.ceil(work / piece) - 1);
