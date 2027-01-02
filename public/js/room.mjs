/**
 * The learner's room in the tavern, drawn in whole pixels on a small canvas and enlarged.
 * It only shows what was really done: the fire burns as high as the week is full, each course fills its place on
 * the shelf, every solid lesson is a book, every finished short course a slate, and levels bring the furniture.
 */
import { UNLOCKS } from './levels.mjs?v=1';
import { plural } from './panels.mjs?v=1';
import { CAT, FLASK, GUILD_MARK, SUBJECTS, stamp } from './sprites.mjs?v=1';

const HEIGHT = 112;
const FLOOR = 88;
const MOST_BOOKS = 70;
const MOST_SLATES = 8;
const FRAME_GAP = 95; // milliseconds between two pictures of the fire

/* Two ways to furnish it. `grow` says how much of any extra width goes to the left of each thing. */
const SMALL = {
  width: 179,
  places: { fire: 6, lantern: 62, window: 66, table: 60, shelf: 101, rug: 52, cat: 98, chair: 138, lamp: 72 },
  grow: { fire: 0.1, lantern: 0.45, window: 0.45, table: 0.45, shelf: 0.9, rug: 0.5, cat: 0.5, chair: 0.9, lamp: 0.5 },
  glass: [22, 28, 34],
  rugWidth: 72,
};
const WIDE = {
  width: 300,
  places: { fire: 26, lantern: 94, window: 108, table: 104, shelf: 176, rug: 86, cat: 150, chair: 216, lamp: 114, door: 262 },
  grow: { fire: 0.2, lantern: 0.4, window: 0.4, table: 0.4, shelf: 0.7, rug: 0.45, cat: 0.5, chair: 0.72, lamp: 0.45, door: 0.95 },
  glass: [18, 40, 40],
  rugWidth: 148,
};

/** Where everything stands in a room this many pixels wide. */
function furnish(width) {
  const plan = width < 260 ? SMALL : WIDE;
  const extra = width - plan.width;
  const at = Object.fromEntries(Object.entries(plan.places).map(([thing, x]) => [thing, Math.round(x + extra * plan.grow[thing])]));
  const [top, glassWidth, glassHeight] = plan.glass;
  return { ...at, glass: [at.window, top, glassWidth, glassHeight], rugWidth: plan.rugWidth };
}

/** The same scatter every time, so the planks don't change between two visits. */
const scatter = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5;
  return x - Math.floor(x);
};

const box = (g, x, y, width, height, paint) => {
  g.fillStyle = paint;
  g.fillRect(x, y, width, height);
};

const layer = (width) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height: HEIGHT });
  return { canvas, g: canvas.getContext('2d') };
};

/* ---------- The room itself. None of this moves, so it is drawn once. ---------- */

function drawWalls(g, width) {
  box(g, 0, 0, width, HEIGHT, '#4a2e1b');
  for (let y = 6, row = 0; y < FLOOR; y += 12, row += 1) {
    box(g, 0, y, width, 11, row % 2 ? '#472b19' : '#4e311d');
    box(g, 0, y + 11, width, 1, '#2b190e');
    box(g, 0, y, width, 1, '#5b3a23');
    for (let i = 0; i < width / 20; i += 1) {
      const [x, drop] = [Math.floor(scatter(row * 31 + i) * width), Math.floor(scatter(row * 7 + i) * 6)];
      box(g, x, y + 3 + drop, 5 + Math.floor(scatter(i + row) * 12), 1, '#3f2616');
    }
    for (let x = (row % 2) * 38 + 20; x < width; x += 76) box(g, x, y, 1, 11, '#2b190e');
  }
  for (let y = FLOOR, board = 4, row = 0; y < HEIGHT; y += board, board += 1, row += 1) {
    box(g, 0, y, width, board, row % 2 ? '#35200f' : '#3b2413');
    box(g, 0, y, width, 1, '#1f1209');
    for (let x = (row % 3) * 24 + 10; x < width; x += 72) box(g, x, y, 1, board, '#1f1209');
  }
  box(g, 0, 0, width, 6, '#2a180d');
  box(g, 0, 5, width, 1, '#150b05');
  box(g, 0, 0, width, 1, '#5b3a23');
  box(g, 0, FLOOR - 3, width, 3, '#2a180d');
  box(g, 0, FLOOR - 3, width, 1, '#5f3d25');
}

function drawStones(g, left, top, width, height) {
  const greys = ['#6f6961', '#7d766d', '#655f58', '#736b60'];
  box(g, left, top, width, height, '#2d2925');
  for (let y = 0, row = 0; y < height; y += 6, row += 1) {
    for (let x = row % 2 ? -5 : 0; x < width; x += 10) {
      const [from, to] = [Math.max(0, x), Math.min(width, x + 9)];
      if (to - from < 2) continue;
      box(g, left + from, top + y, to - from, 5, greys[Math.floor(scatter(x * 3 + row * 17 + left) * 4)]);
      box(g, left + from, top + y, to - from, 1, '#978f84');
    }
  }
}

function drawFireplace(g, x, hasBanner) {
  drawStones(g, x + 7, 6, 38, 34);
  drawStones(g, x, 44, 52, 44);
  box(g, x - 3, 40, 58, 4, '#8a5427'); // the mantel
  box(g, x - 3, 40, 58, 1, '#b97a3f');
  box(g, x - 3, 44, 58, 1, '#1e120a');
  box(g, x + 11, 60, 30, 28, '#120a06');
  box(g, x + 13, 58, 26, 2, '#120a06');
  box(g, x + 16, 56, 20, 2, '#120a06');
  box(g, x - 3, 86, 58, 4, '#8f877b'); // the hearth
  box(g, x - 3, 86, 58, 1, '#b5ada0');
  box(g, x - 3, 90, 58, 1, '#1e120a');
  if (!hasBanner) return;
  box(g, x + 17, 9, 18, 1, '#e5a832');
  box(g, x + 18, 10, 16, 20, '#8f2a22');
  box(g, x + 18, 10, 2, 20, '#6e1f1a');
  for (let i = 0; i < 8; i += 1) {
    const y = 30 + Math.floor(i / 2);
    box(g, x + 18 + i, y, 1, 1, '#8f2a22');
    box(g, x + 33 - i, y, 1, 1, '#8f2a22');
  }
  stamp(g, GUILD_MARK, x + 24, 15);
}

function drawWindow(g, [x, y, width, height], hour, hasGlass) {
  const isNight = hour < 6 || hour >= 18;
  box(g, x - 3, y - 3, width + 6, height + 6, '#1e120a');
  box(g, x - 2, y - 2, width + 4, height + 4, '#8a5427');
  const sky = isNight ? ['#101c38', '#172749', '#22365c', '#34486a'] : ['#6fb1d6', '#8cc4dd', '#b3d9e2', '#dcebdc'];
  const band = Math.ceil(height / 4);
  sky.forEach((paint, i) => box(g, x, y + i * band, width, Math.min(band, height - i * band), paint));
  if (isNight) {
    for (let i = 0; i < 9; i += 1) {
      const [right, down] = [Math.floor(scatter(i * 3.3) * (width - 16)), Math.floor(scatter(i * 7.7) * height * 0.55)];
      box(g, x + 2 + right, y + 2 + down, 1, 1, i % 3 ? '#8fa3c4' : '#f3e6c8');
    }
    box(g, x + width - 11, y + 4, 5, 7, '#f3e6c8');
    box(g, x + width - 12, y + 5, 7, 5, '#f3e6c8');
    box(g, x + width - 12, y + 5, 3, 3, '#172749');
  } else {
    box(g, x + 4, y + 6, 10, 3, '#f8f6ea');
    box(g, x + 6, y + 4, 5, 2, '#f8f6ea');
  }
  for (let i = 0; i < width; i += 1) {
    const hill = Math.floor(Math.sin((i + 4) / 6) * 3 + 7);
    box(g, x + i, y + height - hill, 1, hill, isNight ? '#0b1424' : '#4c7f55');
  }
  box(g, x + 5, y + height - 9, 6, 5, isNight ? '#05090f' : '#8a5427'); // a house with its light on
  box(g, x + 7, y + height - 7, 2, 2, '#ffcf5a');
  if (hasGlass) {
    g.globalAlpha = 0.5;
    ['#b8382e', '#e5a832', '#3f8f6b', '#3b6f9f'].forEach((paint, i) => box(g, x + (i % 2) * (width / 2), y + Math.floor(i / 2) * (height / 2), width / 2, height / 2, paint));
    g.globalAlpha = 1;
  }
  box(g, x + width / 2 - 1, y, 2, height, '#8a5427');
  box(g, x, y + height / 2 - 1, width, 2, '#8a5427');
  box(g, x - 4, y + height + 2, width + 8, 3, '#a8652f');
  box(g, x - 4, y + height + 5, width + 8, 1, '#1e120a');
}

/** Each course stands on the top board and takes on its colors from the bottom up as its lessons are finished. */
function drawCourse(g, { category, share }, x, y) {
  const rows = SUBJECTS[category] || SUBJECTS['short-courses'];
  const dark = rows.map((row, j) => (share > 0 && j >= 16 * (1 - share) ? '.'.repeat(row.length) : row));
  const lit = rows.map((row, j) => (dark[j] === row ? '.'.repeat(row.length) : row));
  stamp(g, dark, x, y, Object.fromEntries([...new Set(rows.join(''))].map((letter) => [letter, '#3a2415'])));
  stamp(g, lit, x, y);
}

function drawShelf(g, x, { courses, slates, books }) {
  for (let i = 0; i < MOST_SLATES; i += 1) {
    const [left, isChalked] = [x + 1 + i * 9, i < slates];
    box(g, left + 3, 6, 1, 4, '#8a5a10');
    box(g, left, 10, 8, 8, '#a8652f');
    box(g, left + 1, 11, 6, 6, isChalked ? '#26403f' : '#1a1411');
    if (isChalked) for (const [right, down] of [[2, 14], [3, 15], [4, 14], [5, 13]]) box(g, left + right, down, 1, 1, '#9ff2be');
  }
  box(g, x - 1, 21, 76, 67, '#1e120a');
  box(g, x, 22, 74, 66, '#6b3d1c');
  box(g, x + 2, 24, 70, 62, '#20120a');
  for (const y of [43, 64, 85]) {
    box(g, x + 1, y, 72, 3, '#a8652f');
    box(g, x + 1, y, 72, 1, '#c98a4a');
  }
  courses.slice(0, 4).forEach((course, i) => drawCourse(g, course, Math.floor(x + 3 + i * 17.5), 27));
  const cloth = ['#8f2a22', '#3d6b4a', '#35597d', '#a8752a', '#6b4a7a', '#8f6a45'];
  for (let i = 0; i < Math.min(books, MOST_BOOKS); i += 1) {
    const board = i < MOST_BOOKS / 2 ? 64 : 85;
    const tall = 11 + Math.floor(scatter(i * 5.3) * 5);
    const [left, top] = [x + 2 + (i % (MOST_BOOKS / 2)) * 2, board - tall];
    box(g, left, top, 2, tall, cloth[Math.floor(scatter(i * 9.1) * 6)]);
    box(g, left, top, 1, tall, '#ffffff22');
    box(g, left, top + 3, 2, 1, '#e5a832');
  }
}

/* ---------- What the levels bring ---------- */

const FURNITURE = {
  3: (g, { lantern: x }) => {
    box(g, x + 3, 6, 1, 6, '#8a5a10');
    box(g, x, 12, 7, 2, '#e5a832');
    box(g, x + 1, 14, 5, 7, '#ffcf5a');
    box(g, x, 14, 1, 7, '#8a5a10');
    box(g, x + 6, 14, 1, 7, '#8a5a10');
    box(g, x, 21, 7, 2, '#e5a832');
  },
  5: (g, { rug: x, rugWidth }) => {
    for (let i = 0; i < 12; i += 1) {
      const slant = Math.floor((11 - i) * 0.8);
      box(g, x + slant, 97 + i, rugWidth - 2 * slant, 1, i < 1 || i > 10 ? '#e5a832' : i < 3 || i > 8 ? '#6e1f1a' : '#9a3027');
      if (i < 4 || i > 7) continue;
      const half = i === 5 || i === 6 ? 2 : 1;
      for (let mark = x + 15; mark < x + rugWidth - 14; mark += 12) box(g, mark + 2 - half, 97 + i, half * 2, 1, '#e5a832');
    }
  },
  8: (g, { table: x }) => {
    box(g, x + 3, 74, 3, 24, '#4a2a12');
    box(g, x + 31, 74, 3, 24, '#4a2a12');
    box(g, x + 6, 84, 25, 2, '#3a200d');
    box(g, x, 71, 38, 4, '#a8652f');
    box(g, x, 71, 38, 1, '#d69a5a');
    box(g, x, 75, 38, 1, '#1e120a');
    box(g, x + 9, 68, 8, 3, '#f3e6c8'); // an open book
    box(g, x + 18, 68, 8, 3, '#e6d3a8');
    box(g, x + 17, 69, 1, 2, '#8f2a22');
    box(g, x + 10, 69, 5, 1, '#a08a66');
    box(g, x + 20, 69, 5, 1, '#a08a66');
    box(g, x + 4, 65, 2, 6, '#f3e6c8'); // and a candle
    box(g, x + 2, 70, 6, 1, '#e5a832');
  },
  20: (g, { table: x }) => stamp(g, FLASK, x + 28, 62),
  17: (g, { chair: x }) => {
    box(g, x, 68, 24, 20, '#1e120a');
    box(g, x + 1, 69, 22, 20, '#8f2a22');
    box(g, x + 3, 71, 18, 12, '#a93a30');
    for (const button of [6, 11, 16]) box(g, x + button, 75, 1, 1, '#e5a832');
    for (const arm of [x - 2, x + 20]) {
      box(g, arm, 80, 6, 16, '#7d231d');
      box(g, arm, 80, 6, 1, '#b8483c');
    }
    box(g, x + 4, 86, 16, 8, '#b8483c');
    box(g, x + 4, 86, 16, 1, '#d4695b');
    box(g, x - 1, 96, 3, 4, '#3a200d');
    box(g, x + 22, 96, 3, 4, '#3a200d');
  },
  14: (g, { cat: x }) => stamp(g, CAT, x, 92),
  30: (g, { lamp: x }) => {
    box(g, x + 11, 6, 2, 6, '#8a5a10');
    box(g, x, 12, 24, 2, '#e5a832');
    box(g, x + 2, 14, 20, 1, '#8a5a10');
    for (let i = 0; i < 5; i += 1) box(g, x + 1 + i * 5, 9, 2, 3, '#f3e6c8');
  },
};
/** From the back of the room to the front. */
const ORDER = [5, 8, 20, 17, 14, 3, 30];

function drawDoor(g, x) {
  box(g, x - 3, 30, 34, 58, '#1e120a');
  box(g, x - 2, 31, 32, 57, '#7d766d');
  box(g, x, 34, 28, 54, '#6b3d1c');
  for (let i = 7; i < 28; i += 7) box(g, x + i, 34, 1, 54, '#3a200d');
  box(g, x, 44, 20, 3, '#3a3631');
  box(g, x, 74, 20, 3, '#3a3631');
  box(g, x + 22, 60, 3, 4, '#e5a832');
}

/** How full the week is, from 0 to 1. The fire and its light follow it. */
const warmth = ({ days, goal }) => Math.min(1, days / goal);

/** The light of the fire on everything else, in steps, with a checker pattern between them. */
function drawGlow(g, width, fireX, state) {
  const picture = g.createImageData(width, HEIGHT);
  const strong = 0.24 + 0.26 * warmth(state);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const far = Math.hypot(x - fireX - 26, (y - 74) * 1.15) / 120;
      const light = Math.floor(Math.max(0, 1 - far) ** 1.7 * strong * 14 + ((x + y) % 2) * 0.5) / 14;
      picture.data.set([255, 148, 58, light * 255], (y * width + x) * 4);
    }
  }
  g.putImageData(picture, 0, 0);
}

/* ---------- What moves ---------- */

const FIRE = 26; // the fire is a square of this many pixels
const EMBERS = [[0.72, '#fff0a8'], [0.52, '#ffcf5a'], [0.34, '#f0882c'], [0.2, '#c43d1e'], [0.12, '#6e1f1a']];

/** Heat starts at the bottom, and every pixel takes a little less than what was under it. */
function burn(heat, power) {
  for (let x = 4; x < FIRE - 4; x += 1) heat[(FIRE - 1) * FIRE + x] = power * (0.7 + Math.random() * 0.45);
  for (let y = 0; y < FIRE - 1; y += 1) {
    for (let x = 0; x < FIRE; x += 1) {
      const under = Math.min(FIRE - 1, Math.max(0, x + Math.floor(Math.random() * 3) - 1));
      heat[y * FIRE + x] = Math.max(0, heat[(y + 1) * FIRE + under] - Math.random() * 0.085);
    }
  }
}

function drawFire(g, heat, x) {
  for (let i = 0; i < heat.length; i += 1) {
    const ember = EMBERS.find(([least]) => heat[i] > least);
    if (ember) box(g, x + 13 + (i % FIRE), 60 + Math.floor(i / FIRE), 1, 1, ember[1]);
  }
  box(g, x + 15, 83, 22, 3, '#3a200d');
  box(g, x + 18, 80, 16, 3, '#5a3216');
  for (let i = 0; i < 6; i += 1) box(g, x + 16 + Math.floor(i * 3.6), 84 - (i % 2) * 3, 2, 1, '#f0882c');
}

function drawFlame(g, x, y, time) {
  box(g, x, y - 3, 1, 3, '#ffcf5a');
  box(g, x + (Math.sin(time / 130 + x) > 0 ? 0 : 1), y - 4, 1, 1, '#f0882c');
}

/* ---------- Putting it on the page ---------- */

const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

/** Everything in the room that stands still, and the light on it. */
function paintRoom(width, state) {
  const at = furnish(width);
  const has = (level) => state.level >= level;
  const still = layer(width);
  const glow = layer(width);
  drawWalls(still.g, width);
  drawFireplace(still.g, at.fire, has(12));
  drawWindow(still.g, at.glass, state.hour, has(25));
  if (at.door !== undefined) drawDoor(still.g, at.door);
  drawShelf(still.g, at.shelf, state);
  for (const level of ORDER) if (has(level)) FURNITURE[level](still.g, at);
  drawGlow(glow.g, width, at.fire, state);
  return { at, still, glow };
}

/** One moment of the room: the fire, the candles, the cat's tail, and the light of it all. */
function drawLife(g, { at, still, glow }, state, { heat, power, time }) {
  const has = (level) => state.level >= level;
  g.drawImage(still.canvas, 0, 0);
  burn(heat, power);
  drawFire(g, heat, at.fire);
  for (let i = 0; i < state.goal; i += 1) {
    const x = at.fire + 3 + Math.round((i * 44) / Math.max(1, state.goal - 1));
    box(g, x - 1, 39, 5, 1, '#8a5a10');
    box(g, x, 33, 3, 6, '#f3e6c8');
    box(g, x, 33, 1, 6, '#fffaf0');
    if (i < state.days) drawFlame(g, x + 1, 33, time + i * 300);
  }
  if (has(8)) drawFlame(g, at.table + 4, 65, time);
  if (has(30)) for (let i = 0; i < 5; i += 1) drawFlame(g, at.lamp + 1 + i * 5, 9, time + i * 170);
  if (has(14)) {
    const isUp = Math.sin(time / 900) > 0.2; // the cat's tail
    box(g, at.cat + 15, isUp ? 94 : 97, 2, isUp ? 4 : 2, '#c9772e');
    box(g, at.cat + 16, isUp ? 93 : 98, 2, 2, '#8f4d18');
  }
  if (has(20)) {
    for (let i = 0; i < 3; i += 1) {
      const rise = (time / 60 + i * 9) % 26;
      if (rise < 18) box(g, at.table + 31 + Math.round(Math.sin(rise + i)), 61 - Math.round(rise), 1, 1, '#d9bdf0');
    }
  }
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = calm?.matches ? 0.92 : 0.86 + Math.random() * 0.1;
  g.drawImage(glow.canvas, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

const powerOf = (state) => (state.days ? 0.52 + 0.48 * warmth(state) : 0.3);

/** The room as one still picture, on a canvas of its own. */
export function stillRoom(width, state) {
  const { canvas, g } = layer(width);
  const heat = new Float32Array(FIRE * FIRE);
  const power = powerOf(state);
  for (let i = 0; i < 40; i += 1) burn(heat, power);
  drawLife(g, paintRoom(width, state), state, { heat, power, time: 0 });
  return canvas;
}

/** The size of one pixel of the picture on the page. It always covers whole pixels of the screen, so none looks wider than the next. */
function pixelSize(wide) {
  const wanted = wide < 560 ? Math.min(2, wide / (SMALL.width - 9)) : Math.max(2, Math.round(wide / WIDE.width));
  const sharpness = window.devicePixelRatio || 1;
  return Math.max(1, Math.floor(wanted * sharpness)) / sharpness;
}

/**
 * Draw the room on a canvas and keep its fire going while it is on the page. Returns a function that shows a new state.
 * `state` is { level, days, goal, courses: [{ category, title, share }], slates, books, hour }.
 */
export function mountRoom(canvas, state) {
  const heat = new Float32Array(FIRE * FIRE);
  let power = powerOf(state);
  let g = null;
  let at = null;
  let still = null;
  let glow = null;
  let isSeen = true;
  let last = 0;

  function build() {
    const wide = canvas.parentElement.clientWidth;
    if (!wide) return;
    const size = pixelSize(wide);
    const width = Math.ceil(wide / size);
    if (canvas.width !== width || canvas.height !== HEIGHT || !still) Object.assign(canvas, { width, height: HEIGHT });
    canvas.style.inlineSize = `${width * size}px`;
    g = canvas.getContext('2d');
    ({ at, still, glow } = paintRoom(width, state));
    for (let i = 0; i < 40; i += 1) burn(heat, power);
    draw(last);
  }

  const draw = (time) => drawLife(g, { at, still, glow }, state, { heat, power, time });

  function step(time) {
    if (!canvas.isConnected) {
      seen.disconnect();
      sized.disconnect();
      return;
    }
    if (isSeen && still && !calm?.matches && time - last > FRAME_GAP) {
      last = time;
      draw(time);
    }
    requestAnimationFrame(step);
  }

  const seen = new IntersectionObserver(([entry]) => (isSeen = entry.isIntersecting));
  let widthBefore = 0;
  const sized = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === widthBefore) return;
    widthBefore = entry.contentRect.width;
    build();
  });
  build();
  widthBefore = canvas.parentElement.clientWidth;
  seen.observe(canvas);
  sized.observe(canvas.parentElement);
  requestAnimationFrame(step);
  return (next) => {
    state = next;
    power = powerOf(state);
    build();
  };
}

/* A look at one thing up close: the middle of it, in the small room. */
const CLOSE = { 3: [66, 20], 5: [88, 92], 8: [79, 78], 12: [32, 24], 14: [106, 90], 17: [149, 84], 20: [91, 68], 25: [80, 40], 30: [84, 22] };
const VIEW = [56, 44];

/** The part of the room where something new stands. */
export function drawCloseUp(canvas, state, level) {
  const [width, height] = VIEW;
  const [x, y] = [[SMALL.width, width], [HEIGHT, height]].map(([all, part], i) => Math.min(all - part, Math.max(0, CLOSE[level][i] - part / 2)));
  const { still, glow } = paintRoom(SMALL.width, { ...state, level: Math.max(level, state.level) });
  const g = Object.assign(canvas, { width, height }).getContext('2d');
  g.drawImage(still.canvas, -x, -y);
  g.globalCompositeOperation = 'screen';
  g.drawImage(glow.canvas, -x, -y);
}

/** The room in words, for someone who can't see it. */
export function roomWords({ level, days, goal, courses, slates, books }) {
  const things = Object.entries(UNLOCKS).filter(([at]) => level >= at).map(([, { thing }]) => thing);
  const begun = courses.filter(({ share }) => share > 0).map(({ title, share }) => `${title}, ${Math.round(share * 100)}% finished`);
  return [
    `Your room. ${days >= goal ? 'The fire burns high' : days ? 'The fire is lit' : 'The fire is low'}, with ${days} of ${goal} candles burning.`,
    begun.length ? `On the shelf: ${begun.join('; ')}.` : 'The shelf is waiting for its first course.',
    books ? `${plural(books, 'book')} for lessons you know well.` : '',
    slates ? `${plural(slates, 'slate')} for finished short courses.` : '',
    things.length ? `You also have ${things.join(', ')}.` : '',
  ].filter(Boolean).join(' ');
}
