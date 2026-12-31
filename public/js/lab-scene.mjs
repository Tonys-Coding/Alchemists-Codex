/** Pieces for drawing a lab: shapes, the room behind them, dragging, and movement. */

const SVG = 'http://www.w3.org/2000/svg';
// Outside a browser, where the tests read these files, there is nothing to ask.
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: true };

/** Make a shape. `attrs` are its attributes, and `inside` is text or more shapes. */
export function shape(tag, attrs = {}, ...inside) {
  const el = document.createElementNS(SVG, tag);
  set(el, attrs);
  el.append(...inside.filter((item) => item !== null && item !== undefined));
  return el;
}

export function set(el, attrs) {
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null) el.removeAttribute(name);
    else el.setAttribute(name, value);
  }
  return el;
}

export const group = (attrs, ...inside) => shape('g', attrs, ...inside);
export const label = (text, x, y, attrs = {}) => shape('text', { x, y, class: 's-label', 'text-anchor': 'middle', ...attrs }, String(text));
export const rgb = ([r, g, b]) => `rgb(${r} ${g} ${b})`;

let ids = 0;
export const newId = (word) => `${word}-${(ids += 1)}`;

/** The picture area of a lab, `width` by `height` in its own units, however large it is on the screen. */
export function makeStage({ width = 360, height = 320, name }) {
  return shape('svg', { class: 'stage', viewBox: `0 0 ${width} ${height}`, role: 'group', 'aria-label': name });
}

/** The tavern's back room: boards, lantern light, and a counter to put things on. */
export function backRoom({ width = 360, height = 320, counter = 0, light = [180, 90, 190] } = {}) {
  const glow = newId('glow');
  const [x, y, r] = light;
  const boards = [];
  for (let top = 0; top < height; top += 40) {
    const joint = (top * 7 + 60) % width;
    boards.push(shape('path', { d: `M0 ${top + 39.5}H${width}M${joint} ${top}v40`, class: 's-seam' }));
    boards.push(shape('path', { d: `M${(joint + 40) % width} ${top + 14}h54M${(joint + 150) % width} ${top + 26}h38`, class: 's-grain' }));
  }
  return group(
    { 'aria-hidden': 'true' },
    shape('radialGradient', { id: glow, gradientUnits: 'userSpaceOnUse', cx: x, cy: y, r }, shape('stop', { offset: 0, class: 's-glow-in' }), shape('stop', { offset: 1, class: 's-glow-out' })),
    shape('rect', { width, height, class: 's-wall' }),
    ...boards,
    shape('rect', { width, height, fill: `url(#${glow})`, class: 's-glow' }),
    counter
      ? group(
          {},
          shape('rect', { y: counter, width, height: height - counter, class: 's-counter' }),
          shape('rect', { y: counter, width, height: 5, class: 's-counter-edge' }),
          shape('path', { d: `M0 ${counter + 5.5}H${width}`, class: 's-seam' })
        )
      : null
  );
}

/** Where a finger or mouse is, in the stage's own units. */
function pointIn(stage, event) {
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(stage.getScreenCTM().inverse());
  return { x, y };
}

/**
 * Follow a finger that starts on `handle`. `start` may return false to leave the press alone.
 * `end` hears whether the finger moved, so a tap can mean something of its own.
 */
export function onDrag(stage, handle, { start, move, end } = {}) {
  handle.classList.add('s-handle');
  // Browsers ignore touch-action on a part of a picture, so this is what keeps the page from scrolling under the finger.
  handle.addEventListener('touchstart', (event) => handle.classList.contains('is-held') && event.preventDefault(), { passive: false });
  handle.addEventListener('pointerdown', (event) => {
    if (event.button || handle.getAttribute('aria-disabled') === 'true') return;
    const from = pointIn(stage, event);
    if (start?.(from, event) === false) return;
    event.preventDefault();
    handle.focus?.({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    handle.classList.add('is-held');
    let last = from;
    let hasMoved = false;
    const listening = new AbortController();
    const { signal } = listening;
    handle.addEventListener(
      'pointermove',
      (moved) => {
        const at = pointIn(stage, moved);
        hasMoved ||= Math.hypot(at.x - from.x, at.y - from.y) > 5;
        move?.(at, { from, last });
        last = at;
      },
      { signal }
    );
    const finish = () => {
      listening.abort();
      handle.classList.remove('is-held');
      end?.(last, { from, hasMoved });
    };
    for (const type of ['pointerup', 'pointercancel']) handle.addEventListener(type, finish, { signal });
  });
}

/** Let the keyboard, and screen readers, move a drawn part between two ends. Returns a function that says where it is now. */
export function asSlider(el, { name, min, max, step = 1, big = step * 5, read, change }) {
  set(el, { tabindex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': min, 'aria-valuemax': max });
  const steps = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big };
  el.addEventListener('keydown', (event) => {
    const by = event.key === 'Home' ? -Infinity : event.key === 'End' ? Infinity : steps[event.key];
    if (!by) return;
    event.preventDefault();
    change(Math.min(max, Math.max(min, Number(el.getAttribute('aria-valuenow')) + by)));
  });
  return (value) => set(el, { 'aria-valuenow': value, 'aria-valuetext': read(value) });
}

/** Make a drawn part work as a button, for taps, keys, and screen readers. */
export function asButton(el, name, press) {
  set(el, { tabindex: 0, role: 'button', 'aria-label': name });
  el.classList.add('s-press');
  el.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (el.getAttribute('aria-disabled') !== 'true') press(event);
  });
  return el;
}

/** The same, for a part that is only ever tapped. */
export function onTap(el, name, press) {
  asButton(el, name, press);
  el.addEventListener('click', (event) => {
    if (el.getAttribute('aria-disabled') !== 'true') press(event);
  });
  return el;
}

export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Move something over time: `draw` gets a number from 0 to 1. With reduced motion it goes straight to the end.
 * Resolves when it is done.
 */
export function glide(ms, draw, ease = easeOut) {
  if (calm.matches || document.hidden) {
    draw(1);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const began = performance.now();
    const frame = (now) => {
      const t = Math.min(1, Math.max(0, (now - began) / ms));
      draw(ease(t));
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

export const pause = (ms) => (calm.matches ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms)));
export const isCalm = () => calm.matches;
export const between = (from, to, t) => from + (to - from) * t;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* ---------- Things that turn up in more than one room ---------- */

/** The outline of a cogwheel around 0, 0. */
export function gearPath(reach, teeth = 8, depth = 0.22) {
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    const far = i % 4 < 2 ? reach : reach * (1 - depth);
    return `${(Math.cos(angle) * far).toFixed(1)} ${(Math.sin(angle) * far).toFixed(1)}`;
  });
  return `M${points.join('L')}z`;
}

/** A wax seal. Its pattern comes from `bytes`, so equal bytes make equal seals. */
export function waxStamp(bytes, { size = 34, tone = '' } = {}) {
  const edge = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const reach = size * (0.46 + ((bytes[i % bytes.length] % 7) / 7) * 0.08);
    return `${(Math.cos(angle) * reach).toFixed(1)} ${(Math.sin(angle) * reach).toFixed(1)}`;
  });
  const cell = size * 0.12;
  const marks = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      if (!((bytes[row] >> column) & 1)) continue;
      for (const x of column === 2 ? [2] : [column, 4 - column]) {
        marks.push(`M${((x - 2.5) * cell).toFixed(1)} ${((row - 2.5) * cell).toFixed(1)}h${cell.toFixed(1)}v${cell.toFixed(1)}h-${cell.toFixed(1)}z`);
      }
    }
  }
  return group(
    { class: `s-wax ${tone}` },
    shape('polygon', { points: edge.join(' '), class: 's-wax-edge' }),
    shape('circle', { r: (size * 0.36).toFixed(1), class: 's-wax-face' }),
    shape('path', { d: marks.join('') || 'M0 0', class: 's-wax-mark' })
  );
}

/** A key, drawn around its own middle and pointing right. */
export const keyShape = (tone = 'is-brass') =>
  group(
    { class: `s-key ${tone}` },
    shape('path', { d: 'M-6 -2.5h27v5h-4v5h-4v-5h-3v7h-4v-7h-12z' }),
    shape('path', { 'fill-rule': 'evenodd', d: 'M-13 -8.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zm0 4.5a4 4 0 1 0 0 8a4 4 0 0 0 0-8z' })
  );

/** A hooded listener, for anyone who shouldn't be there. */
export const hoodedFigure = (attrs = {}) =>
  group(
    { class: 's-hood', ...attrs },
    shape('path', { d: 'M0 -34c11 0 17 9 17 20c0 5 7 9 10 18l4 30h-62l4-30c3-9 10-13 10-18c0-11 6-20 17-20z', class: 's-hood-cloth' }),
    shape('path', { d: 'M0 -26c7 0 10 6 10 13c0 7-4 12-10 12s-10-5-10-12c0-7 3-13 10-13z', class: 's-hood-dark' }),
    shape('path', { d: 'M-6 -13h4v3h-4zM2 -13h4v3h-4z', class: 's-hood-eyes' })
  );

export const toHex = (bytes) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
export const fromText = (text) => new TextEncoder().encode(text);
export const randomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));
export const pickOne = (items) => items[Math.floor(Math.random() * items.length)];
export function shuffled(items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
