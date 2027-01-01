/**
 * A diffusion model small enough to run anywhere, for the lab on generated pictures. It knows a few hundred drawings of 32 by
 * 32 pixels, and works out the best possible guess at what is behind some noise. A real model has to learn that guess from
 * far more pictures than it could ever keep. The steps from noise to picture are the same. No page code.
 */

export const SIZE = 32;
const SPOTS = SIZE * SIZE;
export const LENGTH = SPOTS * 3;
export const THINGS = ['cat', 'tower', 'boat'];
export const SKIES = ['day', 'sunset', 'night'];
const TONES = [0, 1, 2];
const PLACES = [7, 12, 16, 20, 25];
export const DISCS = [5, 12, 20, 27];
const HORIZON = 23;

/* ---------- The drawings ---------- */

const colorOf = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 127.5 - 1);
const blend = (from, to, t) => from.map((value, i) => value + (to[i] - value) * t);

const LIGHT = {
  day: { top: '5aa0d8', low: 'cfe6ee', disc: 'fff0a0', hill: '5f9a4a', sea: '2f7fb0', dim: 0 },
  sunset: { top: '7a3f78', low: 'f49a4e', disc: 'ffe08a', hill: '6a5a34', sea: '7a4a6a', dim: 0.18 },
  night: { top: '0e1638', low: '2c3a72', disc: 'f4f2dc', hill: '1c3030', sea: '13244e', dim: 0.42 },
};
for (const light of Object.values(LIGHT)) for (const part of ['top', 'low', 'disc', 'hill', 'sea']) light[part] = colorOf(light[part]);
const STARS = [[2, 12], [9, 11], [16, 1], [23, 11], [30, 12], [18, 12], [6, 15], [26, 15], [13, 15]];

const SHAPES = {
  cat: {
    rows: ['..#......#..', '..##....##..', '..########..', '..#e####e#..', '..########..', '...######...', '....####....', '...######...', '..########..', '..########.#', '..########.#', '..########.#', '..#########.', '..########..'],
    colors: { '#': ['d9822b', '3a2f2c', 'efe3cf'], e: 'f7e36a' },
  },
  tower: {
    rows: ['.....r.....', '....rrr....', '...rrrrr...', '..rrrrrrr..', '.rrrrrrrrr.', '..#######..', '..###e###..', '..###e###..', '..#######..', '..#######..', '..#######..', '..###d###..', '..##ddd##..', '..##ddd##..'],
    colors: { '#': ['b9ad98', '9a8f86', 'c9b27c'], r: ['b53a2a', '3f5f9a', '4f7a45'], e: 'ffd76a', d: '4a2f1f' },
  },
  boat: {
    rows: ['......m.....', '.....sm.....', '....ssm.....', '...sssms....', '..ssssmss...', '.sssssmsss..', 'ssssssmssss.', '......m.....', '############', '.##########.', '..########..'],
    colors: { '#': ['8a4a26', 'a83228', '36506e'], s: ['f2e8d2', 'e0a33c', 'c9473a'], m: '4a2f1f' },
  },
};

/** One drawing, as red, green, and blue for every pixel, from -1 to 1. */
export function drawing({ thing, tone, x, sky, disc }) {
  const light = LIGHT[sky];
  const pixels = new Float32Array(LENGTH);
  const put = (column, row, color) => {
    if (column >= 0 && column < SIZE && row >= 0 && row < SIZE) pixels.set(color, (row * SIZE + column) * 3);
  };
  for (let row = 0; row < SIZE; row += 1) for (let column = 0; column < SIZE; column += 1) put(column, row, blend(light.top, light.low, Math.min(1, row / 22)));
  if (sky === 'night') for (const [column, row] of STARS) put(column, row, colorOf('e8e8ff'));
  for (let down = -3; down <= 3; down += 1) for (let right = -3; right <= 3; right += 1) if (right ** 2 + down ** 2 <= 10) put(disc + right, 5 + down, light.disc);
  for (let row = HORIZON; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const isWave = thing === 'boat' && row % 3 === 0 && (row + column) % 7 < 3;
      put(column, row, thing === 'boat' ? blend(light.sea, light.low, isWave ? 0.35 : 0) : light.hill);
    }
  }
  const { rows, colors } = SHAPES[thing];
  rows.forEach((cells, row) =>
    [...cells].forEach((cell, column) => {
      if (cell === '.') return;
      const color = colorOf([colors[cell]].flat()[tone] ?? colors[cell]);
      put(x - Math.floor(cells.length / 2) + column, HORIZON + 2 - rows.length + row, cell === 'e' ? color : blend(color, light.top, light.dim));
    })
  );
  return pixels;
}

/** A set of drawings, side by side in one list, so that all of them can be compared with a picture quickly. */
function makeSet(items) {
  const pixels = new Float32Array(items.length * LENGTH);
  const sizes = new Float64Array(items.length);
  items.forEach((item, i) => {
    const one = drawing(item);
    pixels.set(one, i * LENGTH);
    sizes[i] = one.reduce((sum, value) => sum + value * value, 0);
  });
  return { items, pixels, sizes };
}
const once = (make) => {
  let made = null;
  return () => (made ??= make());
};
const every = (parts) => Object.entries(parts).reduce((all, [name, values]) => all.flatMap((item) => values.map((value) => ({ ...item, [name]: value }))), [{}]);

/** All that the model for pictures has seen. */
export const gallery = once(() => makeSet(every({ thing: THINGS, tone: TONES, x: PLACES, sky: SKIES, disc: DISCS })));

/* ---------- Noise ---------- */

/** The same number always gives the same noise. */
export function noiseOf(seed, length = LENGTH) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const noise = new Float32Array(length);
  for (let i = 0; i < length; i += 2) {
    const [far, turn] = [Math.sqrt(-2 * Math.log(1 - next())), 2 * Math.PI * next()];
    noise[i] = far * Math.cos(turn);
    if (i + 1 < length) noise[i + 1] = far * Math.sin(turn);
  }
  return noise;
}

/** How much of a picture is noise after `done` of all steps, from 1 to 0. Most steps are spent where a lot is still open. */
export const STEPS = 24;
export const levelAt = (done) => {
  const left = 1 - done / STEPS;
  return (4 * left) / (1 + 3 * left);
};
/** A picture with that much noise over it. */
export const covered = (picture, noise, level) => picture.map((value, i) => (1 - level) * value + level * noise[i]);

/* ---------- The guess ---------- */

/** How badly each drawing fits what is behind the noise. Only differences between these numbers matter. */
function misfits({ items, pixels, sizes }, x, level) {
  const clear = 1 - level;
  const out = new Float64Array(items.length);
  for (let i = 0; i < items.length; i += 1) {
    const from = i * LENGTH;
    let same = 0;
    for (let k = 0; k < LENGTH; k += 1) same += x[k] * pixels[from + k];
    out[i] = (clear * clear * sizes[i] - 2 * clear * same) / (2 * level * level);
  }
  return out;
}

/** Turn misfits into shares that add up to 1. */
function sharesOf(misfit) {
  let least = Infinity;
  for (const value of misfit) least = Math.min(least, value);
  const shares = misfit.map((value) => Math.exp(least - value));
  const sum = shares.reduce((total, value) => total + value, 0);
  return shares.map((value) => value / sum);
}

function mixOf({ pixels }, shares, into = new Float32Array(LENGTH), times = 1) {
  shares.forEach((share, i) => {
    if (share < 1e-6) return;
    const from = i * LENGTH;
    for (let k = 0; k < LENGTH; k += 1) into[k] += times * share * pixels[from + k];
  });
  return into;
}

/** Captions from the web are often wrong, so a drawing with another caption isn't ruled out. It's only less likely. */
const DOUBT = -Math.log(0.3);
const fits = (item, { thing, sky }) => (!thing || item.thing === thing) && (!sky || item.sky === sky);

/**
 * The picture that is most likely behind the noise, all in all. With words, it's guessed twice, with them and without, and
 * the difference between the two counts `strength` times.
 */
export function guess(x, level, { words = {}, strength = 1 } = {}) {
  const set = gallery();
  const plain = misfits(set, x, level);
  const without = sharesOf(plain);
  if (!words.thing && !words.sky) return mixOf(set, without);
  const withWords = sharesOf(plain.map((value, i) => value + (fits(set.items[i], words) ? 0 : DOUBT)));
  return mixOf(set, without.map((share, i) => share + strength * (withWords[i] - share)));
}

/** From one level of noise to the next: a part of the way from here to the guess. */
export function stepOn(x, best, level, next) {
  const part = (level - next) / level;
  return x.map((value, i) => value + part * (best[i] - value));
}

/** All the pictures on the way from noise to the end. `keep` holds a picture, and where it must stay as it is. */
export function clearUp(noise, { from = 0, keep = null, ...options } = {}) {
  const states = [noise];
  for (let done = from; done < STEPS; done += 1) states.push(advance(states.at(-1), done, { ...options, keep }).next);
  return states;
}
export function advance(x, done, { keep = null, ...options } = {}) {
  const [level, after] = [levelAt(done), levelAt(done + 1)];
  const best = guess(x, level, options);
  const next = stepOn(x, best, level, after);
  if (keep) holdOn(next, keep, after);
  return { best, next };
}
/** Where nothing may change, put back the old picture, with as much noise as the rest has. */
function holdOn(x, { picture, noise, isOpen }, level) {
  for (let spot = 0; spot < SPOTS; spot += 1) {
    if (isOpen[spot]) continue;
    for (let k = spot * 3; k < spot * 3 + 3; k += 1) x[k] = (1 - level) * picture[k] + level * noise[k];
  }
}

/** Which questions about the picture are as good as answered, although there's still noise: the sky, the thing, and so on. */
export function settled(x, level) {
  const set = gallery();
  const shares = sharesOf(misfits(set, x, level));
  return ['sky', 'disc', 'thing', 'x', 'tone'].filter((part) => {
    const sums = new Map();
    shares.forEach((share, i) => sums.set(set.items[i][part], (sums.get(set.items[i][part]) || 0) + share));
    return Math.max(...sums.values()) > 0.95;
  });
}

/** The drawing that comes closest to a picture, and how far away it still is, per pixel and color. */
export function closest(picture, set = gallery()) {
  let best = { far: Infinity };
  set.items.forEach((item, i) => {
    let sum = 0;
    for (let k = 0; k < LENGTH; k += 1) sum += Math.abs(picture[k] - set.pixels[i * LENGTH + k]);
    if (sum / LENGTH < best.far) best = { item, far: sum / LENGTH };
  });
  return best;
}

/* ---------- Clips ---------- */

export const FRAMES = 8;
const ENDS = [5, 10, 16, 21, 26];
const CLIP_TONES = [0, 1];
const CLIP_DISCS = [5, 16, 27];
const placeAt = ({ start, end }, frame) => Math.round(start + ((end - start) * frame) / (FRAMES - 1));

/** All that the model for clips has seen: boats that sail at an even speed, under a sky that stays as it is. */
export const film = once(() => {
  const clips = every({ start: ENDS, end: ENDS, tone: CLIP_TONES, sky: SKIES, disc: CLIP_DISCS });
  const names = new Map();
  const items = [];
  const nameOf = ({ tone, sky, disc }, x) => [tone, sky, disc, x].join();
  const framesOf = clips.map((clip) =>
    Array.from({ length: FRAMES }, (_, frame) => {
      const x = placeAt(clip, frame);
      const name = nameOf(clip, x);
      if (!names.has(name)) {
        names.set(name, items.length);
        items.push({ thing: 'boat', tone: clip.tone, sky: clip.sky, disc: clip.disc, x });
      }
      return names.get(name);
    })
  );
  return { ...makeSet(items), clips, framesOf };
});

/** How sure a given frame is: it has no noise over it, so it counts for much more than a noisy one. */
const KNOWN = 0.1;

/**
 * A guess for every frame. Frames in the same one of the `groups` can see each other, and have to fit together. `given`
 * holds frames that are there from the start: { [frame]: picture }.
 */
export function guessClip(frames, level, groups, given = {}) {
  const set = film();
  const misfit = frames.map((x, frame) => (given[frame] ? misfits(set, given[frame], KNOWN) : misfits(set, x, level)));
  const out = [];
  for (const group of groups) {
    const shares = sharesOf(Float64Array.from(set.framesOf, (items) => group.reduce((sum, frame) => sum + misfit[frame][items[frame]], 0)));
    for (const frame of group) {
      const perItem = new Float64Array(set.items.length);
      shares.forEach((share, clip) => {
        perItem[set.framesOf[clip][frame]] += share;
      });
      out[frame] = mixOf(set, perItem);
    }
  }
  return out;
}

/** One step for a whole clip. */
export function advanceClip(frames, done, groups, given = {}) {
  const [level, after] = [levelAt(done), levelAt(done + 1)];
  const best = guessClip(frames, level, groups, given);
  return frames.map((x, frame) => given[frame] ?? stepOn(x, best[frame], level, after));
}
