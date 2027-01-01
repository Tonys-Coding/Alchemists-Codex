/** Chalk drawings for the short courses. Every line wavers a little and is drawn twice, as by hand, and looks the same each time. */
import { escapeHtml } from './lab-log.mjs?v=2';

const fixed = (n) => n.toFixed(1);

/** Numbers between -1 and 1 that seem random. The same place on the board always gives the same ones. */
function unsteady(...place) {
  let state = place.reduce((sum, n, i) => sum + Math.round(Math.abs(n) * 7 + 13) * (i * 31 + 17), 1) % 2147483647;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

/** Straight lines through `points`, each bent a little. */
function strokes(points, shake) {
  return points
    .slice(1)
    .map(([x, y], i) => {
      const [fromX, fromY] = points[i];
      const bend = 0.6 + Math.hypot(x - fromX, y - fromY) * 0.008;
      const near = (n, by) => fixed(n + shake() * by);
      return `M${near(fromX, 0.9)} ${near(fromY, 0.9)}Q${near((fromX + x) / 2, bend)} ${near((fromY + y) / 2, bend)} ${near(x, 0.9)} ${near(y, 0.9)}`;
    })
    .join('');
}

const twice = (look, draw) => `<g class="ck ${look}"><path pathLength="1" d="${draw()}"/><path class="ck-again" pathLength="1" d="${draw()}"/></g>`;

export function line(points, look = '') {
  const shake = unsteady(...points.flat());
  return twice(look, () => strokes(points, shake));
}

export const box = (x, y, w, h, look = '') => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], look);

export function ring(x, y, r, look = '') {
  const shake = unsteady(x, y, r);
  return twice(look, () => {
    const start = shake() * 0.6 - 1.6;
    const points = Array.from({ length: 12 }, (_, i) => {
      const angle = start + (i / 11) * Math.PI * 2.08;
      const reach = r + shake() * r * 0.035 + i * 0.05;
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
    });
    const middle = ([ax, ay], [bx, by]) => `${fixed((ax + bx) / 2)} ${fixed((ay + by) / 2)}`;
    return `M${points[0].map(fixed).join(' ')}${points.slice(1, -1).map((point, i) => `Q${point.map(fixed).join(' ')} ${middle(point, points[i + 2])}`).join('')}`;
  });
}

export function arrow(from, to, look = '') {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const barb = (turn) => [to[0] - Math.cos(angle + turn) * 8, to[1] - Math.sin(angle + turn) * 8];
  return line([from, to], look) + line([barb(0.5), to, barb(-0.5)], look);
}

export const tick = (x, y, size = 10, look = 'is-green') => line([[x - size, y], [x - size * 0.25, y + size * 0.8], [x + size * 1.1, y - size * 0.9]], look);

/** Words on the board. `look` is a color, a size, or both. */
export const words = (x, y, text, look = '') => `<text class="ck-words ${look}" x="${x}" y="${y}">${escapeHtml(text)}</text>`;

const board = (width, height, label, parts) =>
  `<svg class="chalk-drawing" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">${parts.join('')}</svg>`;

/* ---------- Small signs, in a box of 50 by 50 around the middle ---------- */

const SIGNS = {
  parts: () => [box(-20, -20, 40, 40, 'is-blue'), box(-14, -10, 28, 24), box(-9, -3, 8, 11, 'is-yellow'), box(3, -3, 7, 11, 'is-yellow')],
  sheets: () => [0, 1, 2].map((i) => line([[-20, 8 - i * 9], [0, 17 - i * 9], [20, 8 - i * 9], [0, -1 - i * 9], [-20, 8 - i * 9]], i === 2 ? 'is-yellow' : '')),
  fences: () => [
    box(-20, -19, 40, 12, 'is-blue'),
    ...[-20, -5, 10].map((x, i) => box(x, 2, 11, 16, i === 1 ? 'is-pink' : '')),
    ...[-14, 0, 15].map((x) => line([[x, -6], [x, 1]])),
  ],
  board: () => [box(-19, -15, 38, 28), line([[-11, -5], [9, -5]], 'is-yellow'), line([[-11, 3], [2, 3]])],
};
const signParts = (name) => (SIGNS[name] || SIGNS.board)().join('');

export const sign = (name) => `<svg class="chalk-sign" viewBox="-25 -25 50 50" aria-hidden="true">${signParts(name)}</svg>`;

/** The circle in front of a lesson: its number, or a tick once it is done. */
export const mark = (number, isDone) => `
  <svg class="chalk-mark" viewBox="-25 -25 50 50" aria-hidden="true">
    ${ring(0, 0, 18, isDone ? 'is-green' : '')}${isDone ? tick(0, 0, 9) : words(0, 7, String(number), 'is-number')}
  </svg>`;

/** A slate on which a tick is being drawn, for the moment a lesson is finished. */
export const slateTicked = (art) => `
  <svg class="slate-ticked" viewBox="0 0 220 130" aria-hidden="true">
    <path class="slate-wood" d="M24 6h172v106H24z"/><path class="slate-stone" d="M34 16h152v86H34z"/>
    <g transform="translate(76 59) scale(1.25)">${signParts(art)}</g>
    ${tick(146, 60, 17, 'is-green is-big')}
    <path class="slate-ledge" d="M14 112h192v8H14z"/><path class="slate-stick" d="M60 107h26v5H60z"/><path class="slate-stick is-yellow" d="M94 107h17v5H94z"/>
  </svg>`;

/* ---------- Drawings in the courses ---------- */

function everywhere() {
  const apps = [['Chrome', 50, 27], ['Edge', 165, 18], ['Comet', 280, 27], ['Slack', 50, 141], ['VS Code', 165, 150], ['Node.js', 280, 141]];
  const spokes = [[[85, 42], [112, 60]], [[165, 33], [165, 58]], [[245, 42], [218, 60]], [[85, 126], [112, 108]], [[165, 135], [165, 110]], [[245, 126], [218, 108]]];
  return board(330, 168, 'Chromium in the middle, and products that are made from it, or from a part of it: Chrome, Edge, Comet, Slack, VS Code, and Node.js.', [
    box(92, 60, 146, 48, 'is-yellow'),
    words(165, 92, 'Chromium', 'is-yellow is-big'),
    ...spokes.map((ends) => line(ends)),
    ...apps.flatMap(([name, x, y]) => [box(x - 41, y - 15, 82, 30, 'is-blue'), words(x, y + 5, name)]),
  ]);
}

function layers() {
  return board(330, 356, 'Three boxes, one inside the other. The outer one is the whole browser, and Edge, Brave, and Comet take it all. Inside it is the content layer, where Slack and VS Code start. Inside that are Blink and V8. Node.js takes only V8.', [
    box(5, 6, 320, 343, 'is-blue'),
    words(20, 32, 'The browser', 'is-start is-title is-blue'),
    words(20, 51, 'tabs, bookmarks, extensions', 'is-start is-soft'),
    words(20, 337, 'Edge, Brave, and Comet take it all', 'is-start is-yellow'),
    box(19, 65, 292, 250, 'is-green'),
    words(34, 91, 'Content layer', 'is-start is-title is-green'),
    words(34, 110, 'processes, sandbox, loading pages', 'is-start is-soft'),
    words(34, 301, 'Slack and VS Code start here', 'is-start is-yellow'),
    box(33, 125, 126, 152),
    words(96, 154, 'Blink', 'is-title'),
    words(96, 174, 'HTML and CSS', 'is-soft'),
    line([[62, 196], [130, 196]]),
    line([[62, 207], [118, 207]]),
    line([[62, 218], [126, 218]]),
    box(62, 230, 40, 30),
    box(171, 125, 126, 152),
    words(234, 154, 'V8', 'is-title'),
    words(234, 174, 'JavaScript', 'is-soft'),
    words(234, 213, '{ … }', 'is-big'),
    words(234, 246, 'Node.js takes', 'is-yellow'),
    words(234, 264, 'only this', 'is-yellow'),
  ]);
}

function steps() {
  const at = (i) => 34 + i * 65.5;
  const tree = (x, look) => [ring(x, 26, 6, look), ring(x - 12, 58, 6), ring(x + 12, 58, 6, look), line([[x - 2, 33], [x - 10, 51]]), line([[x + 2, 33], [x + 10, 51]])];
  const sheet = (x, y, look) => line([[x - 20, y], [x, y + 12], [x + 20, y], [x, y - 12], [x - 20, y]], look);
  return board(330, 106, 'Five steps in a row. Parse makes a tree, style gives it colors, layout gives every element a box, paint draws on sheets, and composite puts the sheets together as one picture.', [
    ...tree(at(0), ''),
    ...tree(at(1), 'is-pink'),
    box(at(2) - 20, 16, 40, 52),
    box(at(2) - 14, 23, 28, 10, 'is-pink'),
    box(at(2) - 14, 39, 28, 22),
    sheet(at(3), 54),
    sheet(at(3), 34, 'is-pink'),
    box(at(4) - 15, 14, 30, 56, 'is-yellow'),
    line([[at(4) - 8, 25], [at(4) + 8, 25]], 'is-pink'),
    box(at(4) - 8, 33, 16, 14),
    line([[at(4) - 8, 57], [at(4) + 6, 57]]),
    ...[0, 1, 2, 3].map((i) => arrow([at(i) + 27, 42], [at(i) + 39, 42], 'is-soft')),
    ...['Parse', 'Style', 'Layout', 'Paint', 'Composite'].map((name, i) => words(at(i), 98, name, i === 4 ? 'is-yellow' : '')),
  ]);
}

function processes() {
  const sites = [['mail.com', 57, ''], ['shop.com', 165, ''], ['ads.com', 273, 'is-pink']];
  return board(330, 262, 'The browser process is at the top. Below it are three renderer processes, each behind a fence of its own: one for mail.com, one for shop.com, and one for ads.com, which is an ad on the page of shop.com. Each has to ask the browser process for files, the network, or the camera.', [
    box(8, 8, 314, 62, 'is-blue'),
    words(165, 34, 'Browser process', 'is-title is-blue'),
    words(165, 55, 'files, network, camera', 'is-soft'),
    ...sites.map(([, x]) => arrow([x, 124], [x, 77], 'is-yellow')),
    words(175, 106, 'May I?', 'is-start is-yellow'),
    ...sites.flatMap(([name, x, look]) => [
      box(x - 50, 130, 100, 88, `is-fence ${look}`),
      words(x, 158, name, `is-bold ${look}`),
      words(x, 180, 'Blink + V8', 'is-soft'),
      words(x, 201, 'renderer', 'is-soft'),
    ]),
    line([[165, 224], [165, 234], [273, 234], [273, 224]], 'is-pink'),
    words(219, 254, 'an ad on the same page', 'is-pink'),
  ]);
}

const DRAWINGS = { 'chromium-everywhere': everywhere, 'chromium-layers': layers, 'chromium-steps': steps, 'chromium-processes': processes };
export const DRAWING_NAMES = Object.keys(DRAWINGS);

/** A drawing by name, or nothing if there is none. */
export const drawing = (name) => DRAWINGS[name]?.() || '';
