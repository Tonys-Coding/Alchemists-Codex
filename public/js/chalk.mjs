/** Chalk drawings for the short courses. Every line wavers a little and is drawn twice, as by hand, and looks the same each time. */
import { escapeHtml } from './lab-log.mjs?v=3';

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

/** A circle, or with a smaller `height` a circle seen from the side. */
export function ring(x, y, r, look = '', height = 1) {
  const shake = unsteady(x, y, r);
  return twice(look, () => {
    const start = shake() * 0.6 - 1.6;
    const points = Array.from({ length: 12 }, (_, i) => {
      const angle = start + (i / 11) * Math.PI * 2.08;
      const reach = r + shake() * r * 0.035 + i * 0.05;
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * height];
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

/** A barrel for data, `reach` to each side of the middle. */
const barrel = (x, y, reach, height, look = '') => {
  const bottom = Array.from({ length: 7 }, (_, i) => [x - Math.cos((i / 6) * Math.PI) * reach, y + height + Math.sin((i / 6) * Math.PI) * reach * 0.28]);
  return [ring(x, y, reach, look, 0.28), line([[x - reach, y], ...bottom, [x + reach, y]], look)];
};

/* ---------- Small signs, in a box of 50 by 50 around the middle ---------- */

const SIGNS = {
  parts: () => [box(-20, -20, 40, 40, 'is-blue'), box(-14, -10, 28, 24), box(-9, -3, 8, 11, 'is-yellow'), box(3, -3, 7, 11, 'is-yellow')],
  sheets: () => [0, 1, 2].map((i) => line([[-20, 8 - i * 9], [0, 17 - i * 9], [20, 8 - i * 9], [0, -1 - i * 9], [-20, 8 - i * 9]], i === 2 ? 'is-yellow' : '')),
  fences: () => [
    box(-20, -19, 40, 12, 'is-blue'),
    ...[-20, -5, 10].map((x, i) => box(x, 2, 11, 16, i === 1 ? 'is-pink' : '')),
    ...[-14, 0, 15].map((x) => line([[x, -6], [x, 1]])),
  ],
  walls: () => [box(-20, -17, 17, 23, 'is-blue'), box(3, -17, 17, 23, 'is-blue'), line([[-15, -8], [-8, -8]]), line([[8, -8], [15, -8]]), box(-20, 11, 40, 8, 'is-yellow')],
  glass: () => [
    ...[16, 7].map((y) => line([[-21, y - 5], [0, y + 2], [21, y - 5]])),
    line([[-21, -7], [0, 0], [21, -7], [0, -14], [-21, -7]], 'is-blue'),
    line([[0, -23], [0, -11]], 'is-yellow'),
  ],
  joined: () => [box(-21, -17, 16, 18, 'is-blue'), box(5, -17, 16, 18, 'is-pink'), line([[-4, -8], [4, -8]], 'is-yellow'), line([[13, 2], [13, 8]]), ...barrel(13, 9, 8, 10)],
  plug: () => [
    box(-9, -12, 19, 24, 'is-yellow'),
    ...[-5, 5].map((y) => line([[10, y], [19, y]])),
    line([[-9, 0], [-15, 0], [-18, 8], [-23, 8]], 'is-blue'),
  ],
  letters: () => [box(-21, -17, 26, 17, 'is-blue'), line([[-21, -17], [-8, -7], [5, -17]], 'is-blue'), box(-4, 3, 26, 16, 'is-yellow'), line([[-4, 3], [9, 12], [22, 3]], 'is-yellow')],
  taps: () => [...[[-16, 'is-pink'], [0, 'is-yellow'], [16, 'is-blue']].flatMap(([x, look]) => [line([[x - 6, -14], [x + 6, -14]], look), line([[x, -14], [x, -4]], look), line([[x, -4], [x, 3]])]), line([[-21, 9], [-16, 19], [16, 19], [21, 9]])],
  pin: () => [line([[-10, -3], [0, 18], [10, -3]], 'is-yellow'), ring(0, -9, 11, 'is-yellow'), ring(0, -9, 4), ring(0, 19, 15, 'is-blue', 0.25)],
  hourglass: () => [line([[-14, -20], [14, -20]]), line([[-14, 20], [14, 20]]), line([[-11, -20], [-11, -12], [11, 12], [11, 20]], 'is-blue'), line([[11, -20], [11, -12], [-11, 12], [-11, 20]], 'is-blue'), line([[-6, -9], [6, -9]], 'is-yellow'), line([[0, 0], [0, 11]], 'is-yellow'), line([[-8, 16], [8, 16]], 'is-yellow')],
  gate: () => [line([[-20, 19], [-20, -8], [-10, -18], [10, -18], [20, -8], [20, 19]], 'is-blue'), ...[-11, 0, 11].map((x) => line([[x, -17], [x, 19]])), line([[-20, 2], [20, 2]], 'is-yellow')],
  named: () => [line([[-20, 0], [-8, -14], [20, -14], [20, 14], [-8, 14], [-20, 0]], 'is-yellow'), ring(-9, 0, 3), line([[3, -7], [1, 8]]), line([[11, -7], [9, 8]]), line([[-1, -2], [14, -2]]), line([[-2, 4], [13, 4]])],
  branch: () => [line([[-12, -11], [-12, 11]]), line([[-12, 6], [-8, -1], [8, -3], [12, -8]], 'is-blue'), ring(-12, -16, 5), ring(-12, 16, 5), ring(12, -13, 5, 'is-blue')],
  lantern: () => [line([[-5, -15], [0, -22], [5, -15]]), line([[-10, -14], [10, -14]]), line([[-10, -14], [-13, 14], [13, 14], [10, -14]], 'is-blue'), line([[-14, 18], [14, 18]]), line([[0, 9], [-5, 3], [0, -8], [5, 3], [0, 9]], 'is-yellow')],
  static: () => [box(-20, -18, 40, 36), ...[[-14, -11], [-6, -13], [-11, -3], [-15, 6], [-4, -5], [-8, 11], [-2, 5]].map(([x, y]) => line([[x, y], [x + 2, y + 2]])), line([[2, 18], [2, -18]], 'is-blue'), ring(12, -8, 5, 'is-yellow'), line([[3, 10], [10, 3], [20, 12]], 'is-green')],
  mask: () => [box(-20, -18, 40, 36), ring(4, 2, 11, 'is-pink'), ...[[-1, -3], [5, -5], [9, 1], [1, 4], [7, 7]].map(([x, y]) => line([[x, y], [x + 2, y + 1]], 'is-pink')), line([[-20, 10], [-12, 4], [-7, 8]], 'is-green')],
  film: () => [box(-21, -14, 42, 28), line([[-7, -14], [-7, 14]]), line([[7, -14], [7, 14]]), ring(-14, 4, 3, 'is-yellow'), ring(0, 1, 3, 'is-yellow'), ring(14, -2, 3, 'is-yellow'), ...[-16, -8, 0, 8, 16].flatMap((x) => [line([[x - 1, -18], [x + 1, -18]]), line([[x - 1, 18], [x + 1, 18]])])],
  bands: () => [line([[-20, 18], [-20, -19]]), line([[-20, 18], [21, 18]]), line([[-13, 9], [-3, 5], [8, 9], [18, 8]], 'is-yellow'), line([[-13, -4], [-3, -9], [8, -14], [18, -13]], 'is-yellow'), ...[-12, -4, 4, 12].map((x) => line([[x, 1], [x + 4, 0]], 'is-blue'))],
  spoken: () => [line([[-21, 12], [-14, -12], [-7, 12]]), line([[-18, 3], [-10, 3]]), ...[[2, 5], [8, 13], [14, 8], [20, 4]].map(([x, tall], i) => line([[x, -tall], [x, tall]], i % 2 ? 'is-blue' : 'is-yellow'))],
  talk: () => [line([[-21, -18], [6, -18], [6, -3], [-9, -3], [-15, 4], [-15, -3], [-21, -3], [-21, -18]], 'is-blue'), line([[21, 0], [-3, 0], [-3, 14], [10, 14], [16, 21], [16, 14], [21, 14], [21, 0]], 'is-yellow'), line([[-15, -11], [0, -11]]), line([[3, 7], [15, 7]])],
  gap: () => [line([[-19, -14], [6, -14]]), line([[-19, -5], [-9, -5]]), box(-5, -10, 24, 10, 'is-yellow'), line([[-19, 5], [14, 5]]), line([[-19, 14], [-2, 14]])],
  patch: () => [line([[-16, -20], [9, -20], [16, -13], [16, 20], [-16, 20], [-16, -20]]), line([[-10, -9], [9, -9]]), line([[-11, 2], [-6, 2]], 'is-pink'), line([[-2, 2], [10, 2]], 'is-pink'), line([[-11, 12], [-6, 12]], 'is-green'), line([[-8.5, 9], [-8.5, 15]], 'is-green'), line([[-2, 12], [10, 12]], 'is-green')],
  trial: () => [line([[-6, -20], [-6, -7], [-17, 15], [-13, 20], [13, 20], [17, 15], [6, -7], [6, -20]], 'is-blue'), line([[-10, -20], [10, -20]], 'is-blue'), line([[-12, 7], [12, 7]], 'is-yellow'), tick(0, 13, 4)],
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

/** A sheet of glass seen from above and to the side. */
const pane = (x, y, reach, look = '') => line([[x - reach, y], [x, y + reach * 0.32], [x + reach, y], [x, y - reach * 0.32], [x - reach, y]], look);

function oneImage() {
  const places = [['Your laptop', 34], ['GitHub Actions', 90], ['The cloud', 146]];
  return board(330, 180, 'One image, drawn as a stack of layers, with arrows to three places where it runs the same way: your laptop, GitHub Actions, and the cloud.', [
    ...[118, 104, 90].map((y) => pane(66, y, 46)),
    pane(66, 76, 46, 'is-yellow'),
    words(66, 158, 'One image', 'is-title is-yellow'),
    ...places.map(([, y]) => arrow([122, 92 + (y - 90) * 0.4], [170, y], 'is-soft')),
    ...places.flatMap(([name, y]) => [box(178, y - 20, 144, 40, 'is-blue'), words(250, y + 6, name)]),
  ]);
}

function views() {
  const inside = [['server.js', 144, 'is-blue'], ['postgres', 266, 'is-green']];
  return board(330, 268, 'Three programs on one Linux kernel. The first is an ordinary program, process 901, without walls around it. The other two, server.js and postgres, are in containers. Each of them believes that it is process 1 and has the network to itself. The kernel knows them as 48213 and 48377.', [
    words(42, 70, 'sshd', 'is-bold'),
    words(42, 94, 'I’m 901', 'is-soft'),
    ...inside.flatMap(([name, x, look]) => [
      box(x - 56, 10, 112, 146, look),
      words(x, 38, name, `is-bold ${look}`),
      words(x, 66, 'I’m process 1.'),
      words(x, 90, 'I’m alone here.'),
      words(x, 124, 'own files,', 'is-soft'),
      words(x, 142, 'own network', 'is-soft'),
    ]),
    ...[[42, '901'], [144, '48213'], [266, '48377']].flatMap(([x, number]) => [line([[x, x === 42 ? 106 : 162], [x, 196]]), words(x, 222, number, 'is-yellow')]),
    box(8, 200, 314, 60, 'is-yellow'),
    words(165, 248, 'One Linux kernel for all of them', 'is-bold'),
  ]);
}

function glassStack() {
  const plates = [['FROM node:26-slim', 'node'], ['RUN npm ci', 'node_modules'], ['COPY . .', 'server.js, .env'], ['RUN rm .env', 'not here: .env']];
  const y = (i) => 250 - i * 47;
  return board(330, 282, 'Five sheets of glass on top of each other, and an eye that looks down from above. From the bottom: FROM node, with Node.js. RUN npm ci, with the packages. COPY, with server.js and .env. RUN rm .env, which only holds the note that .env is not here. On top is the layer of the container itself, still empty.', [
    line([[58, 22], [78, 11], [98, 22], [78, 33], [58, 22]], 'is-yellow'),
    ring(78, 22, 4, 'is-yellow'),
    ...[46, 78, 110].map((x) => line([[78 + (x - 78) * 0.45, 36], [x, 52]], 'is-yellow')),
    pane(78, 64, 66, 'is-green'),
    words(160, 60, 'The container’s own', 'is-start is-green is-bold'),
    words(160, 79, 'empty, to write on', 'is-start is-soft'),
    ...plates.flatMap(([text, files], i) => [pane(78, y(i), 66, i === 3 ? 'is-pink' : ''), words(160, y(i) - 4, text, 'is-start is-bold'), words(160, y(i) + 15, files, `is-start ${i === 3 ? 'is-pink' : 'is-soft'}`)]),
  ]);
}

function network() {
  return board(330, 296, 'Your browser opens localhost:3000, and that port leads to the container named app. Both containers are on the Compose network. There, app reaches the database as db:5432. The database keeps its files in a volume named orders, which lies outside of both containers.', [
    box(86, 8, 158, 44),
    words(165, 27, 'Your browser', 'is-bold'),
    words(165, 45, 'localhost:3000', 'is-soft'),
    arrow([74, 52], [74, 104], 'is-yellow'),
    line([[86, 52], [74, 52]], 'is-yellow'),
    words(86, 76, 'published port', 'is-start is-yellow'),
    box(8, 88, 314, 114, 'is-fence'),
    words(314, 80, 'Compose network', 'is-end is-soft'),
    box(22, 110, 100, 74, 'is-blue'),
    words(72, 142, 'app', 'is-title is-blue'),
    words(72, 166, 'your code', 'is-soft'),
    arrow([126, 148], [202, 148], 'is-yellow'),
    words(164, 138, 'db:5432', 'is-yellow'),
    box(208, 110, 100, 74, 'is-pink'),
    words(258, 142, 'db', 'is-title is-pink'),
    words(258, 166, 'postgres:18', 'is-soft'),
    line([[258, 188], [258, 226]]),
    ...barrel(258, 236, 44, 40, 'is-green'),
    words(258, 268, 'orders', 'is-green is-bold'),
    words(200, 254, 'a volume, which stays', 'is-end is-soft'),
    words(200, 272, 'when containers go', 'is-end is-soft'),
  ]);
}

function onePlug() {
  const apps = [['Claude', 36], ['ChatGPT', 84], ['VS Code', 132], ['Cursor', 180]];
  const servers = [['GitHub', 36], ['Notion', 84], ['Figma', 132], ['your own', 180]];
  return board(330, 206, 'Four apps on the left: Claude, ChatGPT, VS Code, and Cursor. Four servers on the right: GitHub, Notion, Figma, and one of your own. All lines meet in the middle, in one plug named MCP.', [
    ...apps.flatMap(([name, y]) => [box(6, y - 17, 92, 34, 'is-blue'), words(52, y + 6, name), line([[99, y], [136, 108 + (y - 108) * 0.3]], 'is-soft')]),
    ...servers.flatMap(([name, y]) => [box(232, y - 17, 92, 34, 'is-green'), words(278, y + 6, name), line([[231, y], [194, 108 + (y - 108) * 0.3]], 'is-soft')]),
    box(137, 74, 56, 68, 'is-yellow'),
    words(165, 115, 'MCP', 'is-title is-yellow'),
  ]);
}

function hostParts() {
  const servers = [['GitHub', 132, 'at github.com'], ['stock', 206, 'on your computer']];
  return board(330, 262, 'A big box is the host, Claude Code. It holds the conversation, and two clients. Each client has a line to one server: one to GitHub, far away, and one to stock, on your own computer. The model is above, and only talks to the host.', [
    box(66, 6, 104, 42, 'is-pink'),
    words(118, 33, 'The model', 'is-pink is-bold'),
    arrow([104, 54], [104, 76]),
    arrow([132, 76], [132, 54]),
    box(6, 82, 192, 172, 'is-blue'),
    words(20, 108, 'Host: Claude Code', 'is-start is-blue is-bold'),
    box(18, 122, 66, 118),
    ...['your', 'conver-', 'sation'].map((text, i) => words(51, 168 + i * 19, text, 'is-soft')),
    ...servers.flatMap(([name, y, place]) => [
      box(102, y - 10, 84, 40, 'is-yellow'),
      words(144, y + 16, 'client', 'is-yellow'),
      line([[187, y + 10], [221, y + 10]], 'is-yellow'),
      box(222, y - 14, 100, 48, 'is-green'),
      words(272, y + 15, name, 'is-green is-bold'),
      words(272, y + (y > 180 ? 52 : -22), place, 'is-soft'),
    ]),
  ]);
}

function oneCall() {
  const [model, app, server] = [46, 165, 284];
  const steps = [
    [app, server, 'tools/list', 'is-soft'],
    [server, app, 'find_stock', 'is-green'],
    [app, model, 'question, tools', 'is-blue'],
    [model, app, 'find_stock, tea', 'is-pink'],
    [app, server, 'tools/call', 'is-blue'],
    [server, app, 'tea: 12', 'is-green'],
    [app, model, 'tea: 12', 'is-blue'],
    [model, app, '“Yes, 12 boxes.”', 'is-pink'],
  ];
  const y = (i) => 76 + i * 32;
  return board(330, 322, 'Eight messages, from top to bottom. The app asks the server for its tools, and gets find_stock. It gives the question and the tools to the model. The model writes a call, find_stock with tea. The app sends it to the server, and gets tea: 12. It gives that to the model, which answers: yes, 12 boxes.', [
    ...[['model', model, 'is-pink'], ['app', app, 'is-blue'], ['server', server, 'is-green']].flatMap(([name, x, look]) => [box(x - 40, 8, 80, 32, look), words(x, 30, name, `is-bold ${look}`), line([[x, 42], [x, 314]], 'is-soft')]),
    ...steps.flatMap(([from, to, text, look], i) => {
      const way = Math.sign(to - from);
      return [arrow([from + way * 4, y(i)], [to - way * 5, y(i)], look), words((from + to) / 2, y(i) - 8, text, look)];
    }),
  ]);
}

function threeThings() {
  return board(330, 262, 'Three circles that overlap: strangers’ text, private data, and a way out. Where all three meet, in the middle, is a theft.', [
    ring(119, 92, 80, 'is-pink'),
    ring(211, 92, 80, 'is-yellow'),
    ring(165, 168, 80, 'is-blue'),
    words(88, 74, 'Strangers’', 'is-pink is-bold'),
    words(88, 93, 'text', 'is-pink is-bold'),
    words(242, 74, 'Private', 'is-yellow is-bold'),
    words(242, 93, 'data', 'is-yellow is-bold'),
    words(165, 206, 'A way out', 'is-blue is-bold'),
    words(165, 226, 'mail, posts', 'is-soft'),
    words(165, 124, 'theft', 'is-title'),
  ]);
}

function manyCopies() {
  const edges = [['Tokyo', 52, 40], ['London', 165, 26], ['São Paulo', 278, 40], ['Sydney', 52, 172], ['Mumbai', 165, 188], ['Lagos', 278, 172]];
  return board(330, 214, 'In the middle is your server, with the original. Around it are six places with a copy: Tokyo, London, São Paulo, Sydney, Mumbai, and Lagos.', [
    ...edges.flatMap(([name, x, y]) => [
      line([[165 + Math.sign(x - 165) * 54, 106 + Math.sign(y - 106) * (x === 165 ? 22 : 12)], [x - Math.sign(x - 165) * 22, y + (y < 106 ? 19 : -19)]], 'is-soft'),
      box(x - 46, y - 17, 92, 34, 'is-blue'),
      words(x, y + 6, name),
    ]),
    box(112, 84, 106, 44, 'is-yellow'),
    words(165, 112, 'your server', 'is-yellow is-bold'),
  ]);
}

function threeTrips() {
  const long = ['connect', 'encrypt', 'ask'];
  return board(330, 178, 'Two bars that show how long a first visit takes. From Sydney to Virginia, it is three long parts, to connect, to encrypt, and to ask: 600 milliseconds. From Sydney to a server in Sydney, the same three parts are tiny: 15 milliseconds.', [
    words(8, 22, 'From Sydney to Virginia', 'is-start is-bold'),
    ...long.flatMap((text, i) => [box(8 + i * 104, 34, 102, 36, 'is-pink'), words(59 + i * 104, 57, text, 'is-pink')]),
    words(318, 92, '600 ms', 'is-end is-pink is-bold'),
    words(8, 122, 'From Sydney to Sydney', 'is-start is-bold'),
    ...long.map((_, i) => box(8 + i * 4, 134, 3, 36, 'is-green')),
    words(30, 158, '15 ms', 'is-start is-green is-bold'),
  ]);
}

function hitAndMiss() {
  const others = [124, 158, 192];
  return board(330, 232, 'On the left are four readers, close to them the edge, and far away on the right the origin. The first reader’s request goes through the edge to the origin and back: a miss. The edge keeps a copy, and the three readers after that get it from there: hits.', [
    words(24, 26, 'readers', 'is-soft'),
    words(132, 26, 'the edge', 'is-blue is-bold'),
    words(278, 26, 'the origin', 'is-yellow is-bold'),
    ring(24, 66, 9, 'is-pink'),
    arrow([38, 62], [96, 62], 'is-pink'),
    line([[168, 62], [234, 62]], 'is-pink'),
    arrow([236, 76], [170, 76], 'is-pink'),
    words(204, 52, 'a miss', 'is-pink'),
    ...barrel(132, 58, 32, 130, 'is-blue'),
    box(112, 120, 40, 46),
    line([[120, 132], [144, 132]]),
    line([[120, 143], [144, 143]]),
    words(132, 186, 'copy', 'is-soft'),
    ...barrel(278, 58, 38, 130, 'is-yellow'),
    words(278, 118, 'original', 'is-soft'),
    ...others.flatMap((y) => [ring(24, y, 9, 'is-green'), line([[40, y - 4], [94, y - 4]], 'is-green'), arrow([94, y + 5], [40, y + 5], 'is-green')]),
    words(24, 224, 'hits, from now on', 'is-start is-green'),
  ]);
}

function freshAndStale() {
  const rows = [
    ['0 s', 'fresh', 'is-green', ['handed out', 'without asking you']],
    ['60 s', 'stale', 'is-yellow', ['handed out, while a', 'new one is fetched']],
    ['660 s', 'too old', 'is-pink', ['the reader waits', 'for a new one']],
  ];
  return board(330, 238, 'What happens to a copy over time, with max-age=60 and stale-while-revalidate=600. From 0 to 60 seconds it is fresh, and handed out without asking you. From 60 to 660 seconds it is stale, and handed out while a new one is fetched. After that it is too old, and the reader waits for a new one.', [
    ...rows.flatMap(([time, name, look, text], i) => {
      const y = 18 + i * 72;
      return [
        words(52, y + 6, time, 'is-end'),
        line([[58, y], [70, y]]),
        box(72, y, 92, 68, look),
        words(118, y + 40, name, `is-bold ${look}`),
        ...text.map((part, n) => words(178, y + 31 + n * 20, part, 'is-start')),
      ];
    }),
  ]);
}

function farFromData() {
  const ends = (y, left) => [ring(20, y, 9), box(left, y - 20, 58, 40, 'is-blue'), words(left + 29, y + 6, 'code', 'is-blue is-bold'), ...barrel(292, y - 14, 26, 30, 'is-yellow')];
  return board(330, 262, 'Two ways to run the same code for a reader in Sydney, with the database in Frankfurt. With the code in Sydney, five long lines lead to the database: 1,250 milliseconds. With the code in Frankfurt, one long line leads from the reader to the code, and five short ones from there to the database: 255 milliseconds.', [
    words(8, 22, 'Code in Sydney', 'is-start is-bold'),
    words(322, 22, '5 long trips', 'is-end is-pink is-bold'),
    ...ends(74, 42),
    ...[-20, -10, 0, 10, 20].map((by) => line([[104, 74 + by], [262, 74 + by]], 'is-pink')),
    words(292, 122, 'database', 'is-soft'),
    words(182, 122, '1,250 ms', 'is-pink'),
    words(8, 160, 'Code in Frankfurt', 'is-start is-bold'),
    words(322, 160, '1 long trip', 'is-end is-green is-bold'),
    ...ends(208, 186),
    line([[34, 208], [182, 208]], 'is-green'),
    ...[-16, -8, 0, 8, 16].map((by) => line([[247, 208 + by], [263, 208 + by]], 'is-green')),
    words(292, 256, 'database', 'is-soft'),
    words(108, 240, '255 ms', 'is-green'),
  ]);
}

/* ---------- Git ---------- */

/** Commits as circles, in the order of their places, with a line from each to the next. */
const chain = (places, look = '') => [
  ...places.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = places[i];
    const far = Math.hypot(x - fromX, y - fromY);
    const [dx, dy] = [((x - fromX) / far) * 13, ((y - fromY) / far) * 13];
    return line([[fromX + dx, fromY + dy], [x - dx, y - dy]], look);
  }),
];
const beads = (places, look = '') => places.map(([x, y]) => ring(x, y, 10, look));
/** A note with a name on it, tied to the commit above or below. */
const note = (x, y, name, look = 'is-yellow') => [box(x - 26, y - 13, 52, 24, look), words(x, y + 5, name, `is-bold ${look}`)];

function historyOfAll() {
  const main = [[38, 126], [98, 126], [158, 126], [226, 126], [290, 126]];
  const tea = [[130, 62], [190, 62]];
  return board(330, 196, 'The history of a project, as commits in a row, each tied to the one before it. Two more were made on a branch named tea, and came back into main with a commit that has two parents. A note with the name main hangs on the newest commit.', [
    ...chain(main),
    ...chain([main[1], tea[0], tea[1], main[3]], 'is-blue'),
    ...beads(main),
    ...beads(tea, 'is-blue'),
    line([[290, 139], [290, 154]], 'is-yellow'),
    ...note(290, 168, 'main'),
    line([[190, 49], [190, 38]], 'is-blue'),
    ...note(190, 24, 'tea', 'is-blue'),
  ]);
}

function threeObjects() {
  return board(330, 232, 'How the objects lead to each other. A commit leads to a tree, which is the top folder. The tree lists css and menu.txt. menu.txt leads to a blob with the text Soup $6. css leads to another tree, which lists site.css, and that leads to a blob with the text of the style sheet. The commit also leads to its parent, the commit before it.', [
    words(50, 20, 'commit', 'is-bold is-blue'),
    box(8, 30, 84, 74, 'is-blue'),
    words(20, 58, 'tree', 'is-start'),
    words(20, 86, 'parent', 'is-start'),
    words(164, 20, 'tree', 'is-bold is-yellow'),
    box(122, 30, 84, 74, 'is-yellow'),
    words(134, 58, 'menu.txt', 'is-start'),
    words(134, 86, 'css', 'is-start'),
    words(282, 20, 'blob', 'is-bold is-green'),
    box(242, 34, 80, 36, 'is-green'),
    words(282, 57, 'Soup $6'),
    words(164, 148, 'tree', 'is-bold is-yellow'),
    box(122, 158, 84, 44, 'is-yellow'),
    words(134, 185, 'site.css', 'is-start'),
    words(282, 148, 'blob', 'is-bold is-green'),
    box(242, 162, 80, 36, 'is-green'),
    words(282, 185, 'body {…}'),
    arrow([54, 53], [118, 53]),
    arrow([197, 53], [238, 53]),
    arrow([150, 92], [150, 130]),
    arrow([192, 180], [238, 180]),
    arrow([44, 94], [44, 158]),
    box(8, 164, 84, 32, 'is-blue'),
    words(50, 185, 'commit', 'is-soft'),
  ]);
}

function sharedObjects() {
  const rows = ['commit', 'top folder', 'css', 'site.css'];
  const y = (i) => 30 + i * 58;
  const column = (x, look) => rows.flatMap((name, i) => [box(x - 42, y(i), 84, 30, look), words(x, y(i) + 20, name), i ? arrow([x, y(i - 1) + 32], [x, y(i) - 3], look) : '']);
  return board(330, 262, 'Two commits in a row, after a change in css/site.css. The new commit has a new top folder, a new folder css, and a new blob for site.css: four new objects. The files menu.txt and logo.svg are not stored again. Both top folders lead to the same ones.', [
    words(50, 18, 'before', 'is-soft'),
    words(280, 18, 'after: 4 new', 'is-yellow is-bold'),
    ...column(50, ''),
    ...column(280, 'is-yellow'),
    arrow([235, 45], [96, 45]),
    words(165, 36, 'parent', 'is-soft'),
    box(123, 146, 84, 30, 'is-green'),
    words(165, 166, 'menu.txt'),
    box(123, 190, 84, 30, 'is-green'),
    words(165, 210, 'logo.svg'),
    arrow([94, 106], [136, 142], 'is-green'),
    arrow([236, 106], [194, 142], 'is-green'),
    words(165, 244, 'used again', 'is-green is-bold'),
  ]);
}

function threeMerges() {
  const row = (top, name, text) => [words(8, top, name, 'is-start is-bold'), words(8, top + 20, text, 'is-start is-soft')];
  const at = (top, ...xs) => xs.map((x) => [x, top]);
  const [one, two, three] = [70, 192, 332];
  return board(330, 380, 'Three ways to bring two commits from a branch into main. Fast-forward: main had nothing new, and its note moves along to the last commit. Merge commit: both sides had something new, and a commit with two parents ties them together. Rebase: the two commits are copied onto the end of main, and the old ones stay behind.', [
    ...row(18, 'Fast-forward', 'the note moves'),
    ...chain(at(one, 24, 78, 132, 186)),
    ...beads(at(one, 24, 78)),
    ...beads(at(one, 132, 186), 'is-blue'),
    arrow([78, one + 30], [158, one + 30], 'is-yellow'),
    ...note(190, one + 31, 'main'),
    ...row(two - 62, 'Merge commit', 'two parents'),
    ...chain(at(two, 24, 78, 160, 240)),
    ...chain([[78, two], [124, two - 36], [184, two - 36], [240, two]], 'is-blue'),
    ...beads(at(two, 24, 78, 160)),
    ...beads(at(two - 36, 124, 184), 'is-blue'),
    ring(240, two, 10, 'is-yellow'),
    ...note(292, two, 'main'),
    ...row(three - 70, 'Rebase', 'copies, with new names'),
    ...chain(at(three, 24, 78, 136, 190, 240)),
    ...chain([[78, three], [124, three - 34], [184, three - 34]], 'is-pink'),
    ...beads(at(three, 24, 78, 136)),
    ...beads(at(three - 34, 124, 184), 'is-pink'),
    words(202, three - 29, 'left behind', 'is-start is-pink'),
    ...beads(at(three, 190, 240), 'is-yellow'),
    ...note(292, three, 'main'),
  ]);
}

function leftInTheDark() {
  const y = 62;
  return board(330, 150, 'A row of four commits, after git reset HEAD~2. The note main has moved back from the last one to the second. From there, only the first two can be reached. The other two are still there, but nothing leads to them.', [
    ...chain([[34, y], [104, y]]),
    ...chain([[104, y], [196, y], [272, y]], 'is-pink'),
    ...beads([[34, y], [104, y]]),
    ...beads([[196, y], [272, y]], 'is-pink'),
    words(234, y - 28, 'nothing leads here', 'is-pink'),
    line([[104, y + 13], [104, y + 32]], 'is-yellow'),
    ...note(104, y + 46, 'main'),
    arrow([266, y + 46], [138, y + 46], 'is-yellow'),
    words(204, y + 72, 'git reset HEAD~2', 'is-soft'),
  ]);
}

/* ---------- Generated pictures and videos ---------- */

/** Short strokes all over a field, always in the same places. */
function specks(left, top, width, height, count, look = '') {
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = [left + ((i * 61.8) % width), top + ((i * 38.2 + (i % 5) * 7) % height)];
    return line([[x, y], [x + (i % 3) + 1, y + ((i * 7) % 5) - 2]], look);
  });
}
/** A cat that sits, with its feet at `x`, `y`. */
const sittingCat = (x, y, look = '', size = 1) => [
  line([[-12, 0], [-10, -18], [-7, -26], [-9, -38], [-4, -34], [4, -34], [9, -38], [7, -26], [10, -18], [12, 0], [-12, 0]].map(([right, down]) => [x + right * size, y + down * size]), look),
  line([[12, -3], [20, -6], [19, -14]].map(([right, down]) => [x + right * size, y + down * size]), look),
];

function outOfNoise() {
  const lefts = [8, 88, 168, 248];
  return board(330, 130, 'Four pictures in a row, with an arrow from each to the next. The first one is nothing but noise. Each one after that has less noise, and the last one shows a cat under a moon.', [
    ...lefts.flatMap((left, i) => [
      box(left, 26, 70, 70, i === 3 ? 'is-yellow' : ''),
      ...specks(left + 5, 32, 58, 58, [64, 38, 16, 0][i], 'is-soft'),
      ...(i > 1 ? sittingCat(left + 30, 90, 'is-yellow', 0.95) : []),
      i ? ring(left + 55, 42, 7, i === 3 ? 'is-yellow' : 'is-blue') : '',
    ]),
    words(43, 118, 'noise', 'is-soft'),
    words(283, 118, 'picture', 'is-yellow'),
    arrow([104, 113], [224, 113]),
  ]);
}

function howItLearns() {
  return board(330, 232, 'How the model learns. A picture of a cat gets noise over it. The model sees only the noisy one, and guesses what is behind it. The guess is compared with the real picture, and the model is adjusted.', [
    box(10, 30, 76, 76, 'is-yellow'),
    ...sittingCat(46, 100, 'is-yellow'),
    words(48, 20, 'picture', 'is-yellow'),
    arrow([92, 68], [124, 68]),
    words(168, 20, 'with noise', 'is-soft'),
    box(130, 30, 76, 76),
    ...sittingCat(166, 100, 'is-soft'),
    ...specks(135, 36, 64, 64, 46),
    arrow([212, 68], [240, 68]),
    box(246, 44, 76, 48, 'is-blue'),
    words(284, 73, 'model', 'is-blue is-bold'),
    arrow([284, 98], [284, 136]),
    box(246, 142, 76, 76, 'is-pink'),
    ...sittingCat(284, 212, 'is-pink', 0.8),
    words(238, 184, 'guess', 'is-end is-pink'),
    line([[240, 204], [48, 204], [48, 114]], 'is-green'),
    arrow([48, 130], [48, 112], 'is-green'),
    words(146, 224, 'compare, and adjust', 'is-green'),
  ]);
}

function pushedGuess() {
  const from = [40, 150];
  return board(330, 196, 'Guidance, as a way on a map. From the guess without words, a short arrow leads to the guess with the words. The same arrow, made three times as long, leads to the guess that is used.', [
    ring(from[0], from[1], 7),
    words(40, 178, 'without words', 'is-start is-soft'),
    arrow([50, 145], [116, 112], 'is-blue'),
    ring(124, 108, 7, 'is-blue'),
    words(136, 128, 'with words', 'is-start is-blue'),
    arrow([133, 104], [283, 29], 'is-yellow'),
    ring(292, 24, 7, 'is-yellow'),
    words(276, 22, 'the next guess', 'is-end is-yellow is-bold'),
    words(214, 84, '3 times as far', 'is-start is-soft'),
  ]);
}

function framesTogether() {
  const row = (top, places, look) =>
    places.flatMap(([x, tall], i) => {
      const left = 10 + i * 64;
      return [box(left, top, 54, 54, look), ...sittingCat(left + x, top + 49, look, tall)];
    });
  return board(330, 232, 'Two strips of five frames each. In the upper one, every frame was made by itself, and the cat is somewhere else each time, and of another size. In the lower one, the frames are tied together, and the cat walks evenly from left to right.', [
    words(10, 20, 'each by itself', 'is-start is-pink'),
    ...row(30, [[16, 0.6], [36, 1], [20, 0.9], [34, 0.5], [18, 0.8]], 'is-pink'),
    words(10, 124, 'all together', 'is-start is-green'),
    ...row(134, [[14, 0.75], [19, 0.75], [24, 0.75], [29, 0.75], [34, 0.75]], 'is-green'),
    line([[37, 204], [101, 210], [165, 212], [229, 210], [293, 204]], 'is-yellow'),
    ...[37, 101, 165, 229, 293].map((x) => line([[x, 192], [x, 206]], 'is-yellow')),
    words(165, 228, 'each frame sees the others', 'is-yellow'),
  ]);
}

/** A cloud of hiss: short strokes, evenly spread. */
const hiss = (left, top, width, height, count, look) =>
  Array.from({ length: count }, (_, i) => {
    const [x, y] = [left + ((i * 0.618 * width) % width), top + ((i + 0.5) / count) * height];
    return line([[x, y], [x + 2, y + (i % 3) - 1]], look);
  });

/** Sound as it comes from a microphone: up and down around `y`. `tall` says how far, for each stroke. */
const wave = (x, y, tall, look = '', step = 4) => line([[x, y], ...tall.map((reach, i) => [x + (i + 1) * step, y + (i % 2 ? reach : -reach)]), [x + (tall.length + 1) * step, y]], look);

function soundAndWords() {
  return board(330, 132, 'Sound waves on the left, a picture of bands in the middle, and the word hello on the right. One arrow goes from the sound through the picture to the word, and another one goes back from the word to the sound.', [
    wave(8, 56, [6, 16, 24, 14, 20, 27, 18, 24, 12, 18, 8, 12, 5], 'is-blue'),
    words(36, 106, 'sound', 'is-soft'),
    arrow([74, 46], [112, 46]),
    box(122, 20, 86, 68),
    line([[130, 72], [150, 62], [170, 66], [200, 70]], 'is-yellow'),
    line([[130, 50], [150, 44], [170, 34], [200, 30]], 'is-yellow'),
    ...hiss(126, 25, 20, 15, 12, 'is-soft'),
    arrow([216, 46], [250, 46]),
    words(292, 62, 'hello', 'is-yellow is-big'),
    words(292, 106, 'words', 'is-soft'),
    line([[292, 114], [292, 122], [36, 122], [36, 114]], 'is-pink'),
    arrow([36, 122], [36, 112], 'is-pink'),
  ]);
}

function soundPicture() {
  const parts = [[78, 's'], [136, 't'], [228, 'ay']];
  return board(330, 250, 'The word stay, first as a row of numbers, and below it as a picture. The picture has pitch from low to high, and time from left to right. The s is a cloud at the top. The t is an empty gap. The ay is two bright bands that move apart.', [
    wave(44, 30, [5, 7, 5, 8, 6, 8, 5, 7, 6, 7, 5, 8, 6, 7, 5, 4], 'is-blue'),
    line([[112, 30], [160, 30]], 'is-blue'),
    wave(160, 30, [14, 22, 17, 24, 18, 25, 20, 24, 18, 22, 18, 23, 17, 21, 16, 20, 15, 19, 13, 17, 12, 15, 10, 12, 8, 10, 6, 7, 4], 'is-blue', 4.4),
    arrow([24, 218], [24, 66]),
    words(24, 236, 'low', 'is-soft'),
    words(24, 58, 'high', 'is-soft'),
    arrow([40, 220], [318, 220]),
    words(300, 240, 'time', 'is-soft'),
    ...hiss(46, 76, 62, 48, 54, 'is-blue'),
    line([[162, 192], [184, 176], [228, 180], [290, 194]], 'is-yellow is-big'),
    line([[162, 148], [184, 142], [228, 126], [290, 116]], 'is-yellow is-big'),
    line([[166, 106], [200, 102], [284, 92]], 'is-yellow'),
    line([[118, 84], [118, 208]], 'is-soft'),
    line([[154, 84], [154, 208]], 'is-soft'),
    ...parts.map(([x, text]) => words(x, 242, text, 'is-yellow is-bold')),
  ]);
}

function soundTokens() {
  const text = [['You', 10, 46], ['stay', 62, 50], ['.', 118, 24]];
  return board(330, 214, 'A row of tokens. First come the three tokens of the text, You, stay, and a full stop. Then come tokens of sound, and the model is adding the next one. Below, a codec turns the sound tokens into a sound wave.', [
    words(76, 22, 'the text', 'is-soft'),
    ...text.flatMap(([word, x, width]) => [box(x, 34, width, 34), words(x + width / 2, 57, word)]),
    words(228, 22, 'goes on as sound', 'is-blue'),
    ...[0, 1, 2, 3].flatMap((i) => [box(158 + i * 32, 34, 26, 34, 'is-blue'), wave(162 + i * 32, 51, [[5, 9, 6], [9, 5, 8], [4, 8, 10], [8, 10, 5]][i], 'is-blue', 4.5)]),
    box(286, 34, 34, 34, 'is-yellow'),
    words(303, 58, '?', 'is-yellow is-bold'),
    ...[171, 203, 235, 267].map((x) => line([[x, 74], [x, 88]], 'is-blue')),
    line([[171, 88], [267, 88]], 'is-blue'),
    arrow([219, 88], [219, 108], 'is-blue'),
    box(172, 114, 94, 34, 'is-pink'),
    words(219, 137, 'codec', 'is-pink is-bold'),
    arrow([164, 131], [136, 131], 'is-pink'),
    wave(12, 131, [6, 14, 20, 24, 16, 22, 12, 4, 3, 10, 7, 12, 18, 25, 20, 24, 18, 22, 14, 17, 10, 12, 6, 4], '', 4.6),
    words(70, 182, 'what you hear', 'is-soft'),
  ]);
}

function chainOrOne() {
  const ear = (x, y) => wave(x, y, [7, 14, 10, 16, 8, 5], 'is-blue');
  const mouth = (x, y) => wave(x, y, [7, 14, 10, 16, 8, 5], 'is-green');
  return board(330, 244, 'Two ways to answer. In the chain, sound goes into a first model that writes text, a second one writes the answer, and a third one speaks it. Below, sound goes into one model, and sound comes out of it.', [
    words(10, 20, 'a chain', 'is-start is-soft'),
    ear(6, 66),
    ...[['hears', 52], ['answers', 142], ['speaks', 232]].flatMap(([name, x]) => [box(x, 46, 62, 40, 'is-yellow'), words(x + 31, 71, name)]),
    arrow([116, 66], [139, 66]),
    arrow([206, 66], [229, 66]),
    words(128, 106, 'text', 'is-soft'),
    words(218, 106, 'text', 'is-soft'),
    mouth(299, 66),
    line([[10, 126], [320, 126]], 'is-soft'),
    words(10, 152, 'speech-to-speech', 'is-start is-soft'),
    ear(6, 198),
    box(52, 174, 242, 48, 'is-yellow'),
    words(173, 204, 'one model for everything', 'is-yellow is-bold'),
    mouth(299, 198),
  ]);
}

/** Lines of code without any words: [indent, length] for each. */
const codeLines = (x, y, lines, look = '', step = 11) => lines.map(([indent, length], i) => line([[x + indent, y + i * step], [x + indent + length, y + i * step]], look));

function gapAndJudge() {
  return board(330, 136, 'Three steps. On the left, a page of code with a gap. In the middle, a page on which one line is changed. On the right, a test that says yes or no. From no, an arrow goes back to the change.', [
    box(8, 14, 84, 74),
    ...codeLines(18, 27, [[0, 46], [8, 40]]),
    box(26, 42, 50, 15, 'is-yellow'),
    ...codeLines(18, 67, [[8, 52], [0, 10]]),
    words(50, 110, 'a gap', 'is-yellow'),
    arrow([98, 50], [118, 50]),
    box(124, 14, 84, 74),
    ...codeLines(134, 27, [[0, 46], [8, 40]]),
    line([[142, 49], [196, 49]], 'is-pink'),
    line([[142, 60], [188, 60]], 'is-green'),
    ...codeLines(134, 72, [[8, 42]]),
    words(166, 110, 'a change', 'is-green'),
    arrow([214, 50], [234, 50]),
    ring(282, 50, 37, 'is-blue'),
    tick(270, 40, 9),
    line([[286, 54], [300, 70]], 'is-pink'),
    line([[300, 54], [286, 70]], 'is-pink'),
    words(282, 110, 'a test', 'is-blue'),
    line([[282, 116], [282, 128], [166, 128]], 'is-pink'),
    arrow([166, 128], [166, 117], 'is-pink'),
  ]);
}

function middleToTheEnd() {
  const part = (x, name, look, lines) => [box(x, 0, 92, 54, look), words(x + 46, 24, name, look || 'is-soft'), ...codeLines(x + 12, 36, lines, look, 9)];
  const before = ['before', '', [[0, 58], [8, 44]]];
  const middle = ['the middle', 'is-yellow', [[0, 62], [0, 30]]];
  const after = ['after', '', [[8, 50], [0, 24]]];
  const row = (top, parts) => `<g transform="translate(0 ${top})">${parts.flatMap((each, i) => part([14, 119, 224][i], ...each)).join('')}</g>`;
  return board(330, 210, 'A file in three parts: before, the middle, and after. Below, the same parts in another order: before, after, and the middle at the end. The model learns to write the last part.', [
    words(14, 20, 'the file', 'is-start is-soft'),
    row(30, [before, middle, after]),
    line([[165, 86], [165, 102], [270, 102]], 'is-yellow'),
    arrow([270, 102], [270, 120], 'is-yellow'),
    words(14, 112, 'the exercise', 'is-start is-soft'),
    row(124, [before, after, middle]),
    words(270, 200, 'to be written', 'is-yellow'),
  ]);
}

function fromManyToOne() {
  const files = Array.from({ length: 48 }, (_, i) => [14 + (i % 8) * 12, 24 + Math.floor(i / 8) * 17]);
  const found = [10, 21, 27, 38, 44];
  return board(330, 176, 'Many small files on the left. A few of them are found by the search, and two are read. On the right, in one file, one line is changed.', [
    ...files.map(([x, y], i) => box(x, y, 7, 11, found.includes(i) ? 'is-blue' : 'is-soft')),
    words(58, 148, 'search', 'is-blue'),
    words(58, 166, 'the whole project', 'is-soft'),
    arrow([118, 72], [142, 72]),
    ...[[150, 26], [164, 54]].flatMap(([x, y]) => [box(x, y, 42, 54, 'is-blue'), ...codeLines(x + 7, y + 12, [[0, 22], [5, 22], [5, 14]], '', 10)]),
    words(178, 148, 'read', 'is-blue'),
    words(178, 166, 'a few files', 'is-soft'),
    arrow([214, 72], [238, 72]),
    box(246, 20, 74, 100),
    ...codeLines(256, 34, [[0, 40], [7, 44]]),
    line([[263, 58], [306, 58]], 'is-pink'),
    line([[263, 71], [312, 71]], 'is-green'),
    ...codeLines(256, 85, [[7, 36], [0, 12]]),
    words(283, 148, 'edit', 'is-green'),
    words(283, 166, 'one line', 'is-soft'),
  ]);
}

function roundAndRound() {
  return board(330, 212, 'A loop. The model writes, the tests run, and if one fails, the error goes back to the model. If all tests are green, the diff goes to you.', [
    box(14, 30, 92, 46, 'is-yellow'),
    words(60, 59, 'write', 'is-yellow is-bold'),
    arrow([114, 53], [144, 53]),
    box(152, 30, 92, 46, 'is-blue'),
    words(198, 59, 'run tests', 'is-blue is-bold'),
    line([[198, 84], [198, 130]], 'is-pink'),
    line([[198, 130], [60, 130]], 'is-pink'),
    arrow([60, 130], [60, 84], 'is-pink'),
    words(129, 122, 'expected 24,', 'is-pink'),
    words(129, 150, 'got 27', 'is-pink'),
    arrow([252, 53], [276, 53], 'is-green'),
    tick(298, 53, 12),
    arrow([298, 76], [298, 158], 'is-green'),
    box(252, 166, 72, 36),
    words(288, 190, 'you', 'is-bold'),
    words(290, 24, 'green', 'is-green'),
    words(240, 190, 'the diff', 'is-end is-soft'),
  ]);
}

const DRAWINGS = {
  'chromium-everywhere': everywhere,
  'chromium-layers': layers,
  'chromium-steps': steps,
  'chromium-processes': processes,
  'containers-everywhere': oneImage,
  'containers-views': views,
  'containers-stack': glassStack,
  'containers-network': network,
  'mcp-plug': onePlug,
  'mcp-parts': hostParts,
  'mcp-call': oneCall,
  'mcp-three': threeThings,
  'cdn-world': manyCopies,
  'cdn-trips': threeTrips,
  'cdn-parts': hitAndMiss,
  'cdn-fresh': freshAndStale,
  'cdn-far': farFromData,
  'git-world': historyOfAll,
  'git-objects': threeObjects,
  'git-shared': sharedObjects,
  'git-merges': threeMerges,
  'git-light': leftInTheDark,
  'pictures-world': outOfNoise,
  'pictures-training': howItLearns,
  'pictures-guidance': pushedGuess,
  'pictures-frames': framesTogether,
  'voice-world': soundAndWords,
  'voice-picture': soundPicture,
  'voice-tokens': soundTokens,
  'voice-turns': chainOrOne,
  'code-world': gapAndJudge,
  'code-gap': middleToTheEnd,
  'code-search': fromManyToOne,
  'code-loop': roundAndRound,
};
export const DRAWING_NAMES = Object.keys(DRAWINGS);

/** A drawing by name, or nothing if there is none. */
export const drawing = (name) => DRAWINGS[name]?.() || '';
