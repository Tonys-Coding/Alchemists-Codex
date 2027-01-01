/**
 * A small voice, and a small ear. The voice makes sound as a throat does: a buzz goes through a few resonances, and hiss
 * makes the "s". The ear turns sound into a picture of pitches over time, and compares it with sounds it knows. No page code.
 */

export const RATE = 16000;
const HOP = 160; // a new column every 10 milliseconds
const WINDOW = 400; // and 25 milliseconds of sound in each
const FFT = 512;
export const ROWS = 40;
const TOP = 7600;
const FLOOR = -9; // as quiet as silence gets in a picture

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from + (to - from) * t;

/** Chance that comes out the same each time. */
function dice(seed) {
  let state = seed % 2147483647 || 1;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

/** The value of a line through [time, value] points at `time`. */
export function along(points, time) {
  const next = points.findIndex(([at]) => at >= time);
  if (next === -1) return points.at(-1)[1];
  if (next === 0) return points[0][1];
  const [[from, a], [to, b]] = [points[next - 1], points[next]];
  const t = (time - from) / (to - from || 1);
  return mix(a, b, t * t * (3 - 2 * t));
}

/* ---------- The voice ---------- */

const WIDTHS = [70, 90, 140, 220];
const HIGH = 3500;

/** The third resonance follows the second one. */
export const thirdOf = (second) => 2240 + 0.54 * Math.max(0, second - 870);

/** What a mouth does to the sound. `open` and `wide` go from 0 to 1. Returns the two lowest resonances, in hertz. */
export const shapeOf = (open, wide) => [mix(265, 760, open), mix(mix(820, 1010, open), mix(2340, 1620, open), wide)];

function resonance(rate) {
  let [a, b, c, one, two] = [1, 0, 0, 0, 0];
  return {
    tune(pitch, width) {
      const r = Math.exp((-Math.PI * width) / rate);
      c = -r * r;
      b = 2 * r * Math.cos((2 * Math.PI * Math.min(pitch, rate * 0.48)) / rate);
      a = 1 - b - c;
    },
    pass(x) {
      const y = a * x + b * one + c * two;
      two = one;
      one = y;
      return y;
    },
  };
}

/**
 * Make sound. All of these are lines through [seconds, value] points: `pitch` in hertz, `first` and `second` are the two
 * lowest resonances, `voiced` and `hiss` say how loud each source is. `size` is 1 for an ordinary throat, and more for a longer one.
 */
export function sing({ seconds, pitch, first, second, voiced, hiss = [[0, 0]], size = 1 }) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const throat = WIDTHS.map(() => resonance(RATE));
  const teeth = [resonance(RATE), resonance(RATE)];
  teeth[0].tune(5200 / Math.sqrt(size), 1100);
  teeth[1].tune(6600 / Math.sqrt(size), 1300);
  const chance = dice(7);
  let [phase, before] = [0, 0];
  let [buzzes, hisses, step] = [0, 0, 0];
  for (let i = 0; i < out.length; i += 1) {
    const time = i / RATE;
    if (i % 32 === 0) {
      const [one, two] = [along(first, time) / size, along(second, time) / size];
      [one, two, thirdOf(two * size) / size, HIGH / size].forEach((at, k) => throat[k].tune(at, WIDTHS[k] * (k ? 1 : 0.8 + one / 1500)));
      [buzzes, hisses] = [along(voiced, time), along(hiss, time)];
      step = (along(pitch, time) * (1 + 0.008 * Math.sin(time * 31))) / RATE;
    }
    // A sawtooth with its corner rounded off, so that it doesn't rattle.
    phase = (phase + step) % 1;
    let saw = 1 - 2 * phase;
    if (phase < step) saw -= (1 - phase / step) ** 2;
    else if (phase > 1 - step) saw += (1 - (1 - phase) / step) ** 2;
    let voice = saw * buzzes;
    for (const part of throat) voice = part.pass(voice);
    const noise = (chance() * 2 - 1) * hisses;
    const s = teeth[1].pass(teeth[0].pass(noise));
    out[i] = voice * 0.3 + (s - before) * 0.0022;
    before = s;
  }
  return out;
}

/* ---------- The ear ---------- */

const melOf = (pitch) => 2595 * Math.log10(1 + pitch / 700);
const pitchOf = (mel) => 700 * (10 ** (mel / 2595) - 1);
/** The pitch in the middle of each row: fine steps at the bottom, and coarse ones at the top. */
export const ROW_PITCHES = Array.from({ length: ROWS }, (_, row) => pitchOf((melOf(TOP) * (row + 1)) / (ROWS + 1)));
export const rowOf = (pitch) => (melOf(pitch) / melOf(TOP)) * (ROWS + 1) - 1;

const filters = ROW_PITCHES.map((middle, row) => {
  const [low, high] = [row ? ROW_PITCHES[row - 1] : 0, ROW_PITCHES[row + 1] ?? TOP];
  const parts = [];
  for (let bin = 1; bin < FFT / 2; bin += 1) {
    const at = (bin * RATE) / FFT;
    const weight = at < middle ? (at - low) / (middle - low) : (high - at) / (high - middle);
    if (weight > 0) parts.push([bin, weight]);
  }
  const sum = parts.reduce((total, [, weight]) => total + weight, 0);
  return parts.map(([bin, weight]) => [bin, weight / sum]);
});
const fade = Float32Array.from({ length: WINDOW }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WINDOW));
const COS = Float32Array.from({ length: FFT / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / FFT));
const SIN = Float32Array.from({ length: FFT / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / FFT));

/** How strong each pitch is in `real`, by a fast Fourier transform. */
function strengths(real) {
  const imag = new Float32Array(FFT);
  for (let i = 1, j = 0; i < FFT; i += 1) {
    let bit = FFT >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const held = real[i];
      real[i] = real[j];
      real[j] = held;
    }
  }
  for (let size = 2; size <= FFT; size *= 2) {
    for (let from = 0; from < FFT; from += size) {
      for (let k = 0; k < size / 2; k += 1) {
        const turn = (k * FFT) / size;
        const a = from + k;
        const b = a + size / 2;
        const x = real[b] * COS[turn] - imag[b] * SIN[turn];
        const y = real[b] * SIN[turn] + imag[b] * COS[turn];
        real[b] = real[a] - x;
        imag[b] = imag[a] - y;
        real[a] += x;
        imag[a] += y;
      }
    }
  }
  return (bin) => real[bin] ** 2 + imag[bin] ** 2;
}

/** One column of the picture: how loud each row is, as a logarithm, from the sound around `middle`. */
function column(sound, middle) {
  const real = new Float32Array(FFT);
  for (let i = 0; i < WINDOW; i += 1) real[i] = (sound[middle - WINDOW / 2 + i] || 0) * fade[i];
  const power = strengths(real);
  return Float32Array.from(filters, (parts) => Math.max(FLOOR, Math.log(parts.reduce((sum, [bin, weight]) => sum + power(bin) * weight, 1e-9))));
}

/** The picture of a sound: a column every 10 milliseconds, each with its rows from low to high. */
export const picture = (sound) => Array.from({ length: Math.floor(sound.length / HOP) }, (_, i) => column(sound, i * HOP + HOP / 2));

/* ---------- Vowels ---------- */

/** Where the two bands are for an ordinary man's voice, as measured by Peterson and Barney. */
export const VOWELS = {
  ee: { bands: [270, 2290], as: 'see' },
  eh: { bands: [530, 1840], as: 'bed' },
  a: { bands: [660, 1720], as: 'hat' },
  ah: { bands: [730, 1090], as: 'hot' },
  aw: { bands: [570, 840], as: 'law' },
  oo: { bands: [300, 870], as: 'food' },
};

/** One column of a vowel that's being held. */
export function vowelColumn([one, two], { pitch = 120, size = 1 } = {}) {
  const sound = sing({ seconds: 0.09, pitch: [[0, pitch]], first: [[0, one]], second: [[0, two]], voiced: [[0, 1]], size });
  return column(sound, Math.round(0.06 * RATE));
}

/** Only the shape counts for what is said, and not how loud it is. Neighboring rows are taken together, so the pitch of a voice counts less. */
function outline(rows) {
  const smooth = rows.map((_, i) => {
    let [sum, weights] = [0, 0];
    for (let k = -3; k <= 3; k += 1) {
      if (rows[i + k] === undefined) continue;
      const weight = Math.exp(-(k * k) / 4.5);
      sum += rows[i + k] * weight;
      weights += weight;
    }
    return sum / weights;
  });
  const used = smooth.slice(0, 32);
  const middle = used.reduce((sum, value) => sum + value, 0) / used.length;
  return used.map((value) => value - middle);
}
const apart = (a, b) => a.reduce((sum, value, i) => sum + (value - b[i]) ** 2, 0) / a.length;

let known = null;
/** Each vowel in many voices, so that the ear gets used to high and low ones, and to long and short throats. */
function knownVowels() {
  known ||= Object.entries(VOWELS).flatMap(([name, { bands }]) =>
    [0.85, 1, 1.15, 1.3].flatMap((size) => [80, 110, 150, 210].map((pitch) => ({ name, size, rows: outline(vowelColumn(bands, { pitch, size })) })))
  );
  return known;
}

/** Which vowel a column sounds most like, and how far off it is. */
export function hearVowel(rows) {
  const mine = outline(rows);
  const best = {};
  for (const { name, rows: theirs } of knownVowels()) best[name] = Math.min(best[name] ?? Infinity, apart(mine, theirs));
  const [[name, off]] = Object.entries(best).sort((a, b) => a[1] - b[1]);
  return { name, off };
}

/** How much two voices differ that hold the same vowel: 0 if they are the same. */
export const voicesApart = (a, b) => Math.sqrt(apart([...a], [...b]));

/* ---------- A word in a noisy room ---------- */

export const WORD_SECONDS = 1.1;
const START = 0.14;
const HISS = 0.17;
export const HISS_ENDS = START + HISS;
export const VOWEL_SECONDS = 0.38;
export const MOST_GAP = 0.4;

/** An "s", `gap` seconds of silence, and an "ay". Nothing else is in it, however long the gap is. */
export function sayWord(gap = 0, { pitch = 118, size = 1 } = {}) {
  const from = HISS_ENDS + gap;
  const to = from + VOWEL_SECONDS;
  return sing({
    seconds: WORD_SECONDS,
    pitch: [[from, pitch * 1.06], [to, pitch * 0.82]],
    first: [[from, 290], [from + 0.05, 500], [from + 0.14, 480], [to, 310]],
    second: [[from, 1780], [from + 0.06, 1900], [to - 0.08, 2230], [to, 2250]],
    voiced: [[from, 0], [from + 0.015, 1], [to - 0.1, 0.85], [to, 0]],
    hiss: [[START, 0], [START + 0.05, 1], [HISS_ENDS - 0.02, 0.9], [HISS_ENDS, 0]],
    size,
  });
}

/** The noise of a full tavern: mostly low, with some hiss on top. `loud` goes from 0 to 1. */
export function addNoise(sound, loud, seed = 5) {
  if (!loud) return sound;
  const chance = dice(seed * 7919);
  const strength = 0.003 * 1300 ** loud;
  let low = 0;
  return sound.map((value) => {
    const noise = chance() * 2 - 1;
    low = low * 0.86 + noise * 0.14;
    return value + (low * 1.6 + noise * 0.55) * strength;
  });
}

const GAPS = { say: [0, 0.01, 0.02, 0.03], stay: [0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.19], 's, day': [0.24, 0.27, 0.3, 0.33, 0.36, 0.4] };
/** Columns beside each other say nearly the same, so the sum of their evidence counts far less than it seems to. */
const CAUTION = 90;
let words = null;
const knownWords = () =>
  (words ||= Object.entries(GAPS).flatMap(([name, gaps]) => gaps.map((gap) => ({ name, powers: picture(sayWord(gap)).map((rows) => rows.map(Math.exp)) }))));

/**
 * What an ear hears that knows these words: how likely each of them is, from the sound, and from the words around it.
 * `before` says how often each word stands in such a sentence. The ear measures the noise before the word begins. Where the
 * noise is louder than the word should be, it can't tell the words apart, and there only `before` counts.
 */
export function hearWord(columns, before = { say: 1, stay: 1, 's, day': 0.05 }) {
  const quiet = columns.slice(1, 11);
  const noise = Float32Array.from({ length: ROWS }, (_, row) => quiet.reduce((sum, rows) => sum + Math.exp(rows[row]), 0) / quiet.length);
  const fits = {};
  for (const { name, powers } of knownWords()) {
    let off = 0;
    powers.forEach((rows, i) => {
      for (let row = 0; row < ROWS; row += 1) off += Math.min(9, (columns[i][row] - Math.log(rows[row] + noise[row])) ** 2);
    });
    fits[name] = Math.min(fits[name] ?? Infinity, off);
  }
  const least = Math.min(...Object.values(fits));
  const scores = Object.entries(fits).map(([name, off]) => [name, Math.exp((least - off) / CAUTION) * (before[name] ?? 0)]);
  const sum = scores.reduce((total, [, score]) => total + score, 0);
  return Object.fromEntries(scores.map(([name, score]) => [name, score / sum]));
}

/* ---------- The same words, in another tune ---------- */

export const TUNE_SECONDS = 1.2;
/** Where the pegs of the tune stand, in seconds. */
export const PEGS = [0.1, 0.27, 0.68, 0.84, 1.02];

/** "You stay", with the pitches of its tune, one for each peg. */
export function sayTune(pitches, { size = 1 } = {}) {
  return sing({
    seconds: TUNE_SECONDS,
    pitch: PEGS.map((time, i) => [time, pitches[i]]),
    first: [[0.08, 280], [0.3, 310], [0.35, 300], [0.62, 290], [0.68, 500], [0.8, 480], [1.06, 310]],
    second: [[0.08, 2240], [0.14, 2150], [0.27, 980], [0.36, 1300], [0.62, 1780], [0.7, 1900], [0.98, 2230], [1.06, 2250]],
    voiced: [[0.06, 0], [0.09, 0.8], [0.16, 1], [0.3, 0.9], [0.36, 0], [0.615, 0], [0.63, 1], [0.98, 0.85], [1.08, 0]],
    hiss: [[0.34, 0], [0.39, 1], [0.51, 0.9], [0.53, 0]],
    size,
  });
}

/** What a tune says, by its pitches: where it goes up at the end, and which word stands out. */
export function hearTune(pitches) {
  const steps = pitches.map((pitch) => 12 * Math.log2(pitch / 110)); // in half tones, as on a piano
  const [you, youEnds, stay, middle, end] = steps;
  const range = Math.max(...steps) - Math.min(...steps);
  if (range < 1.5) return 'flat';
  if (end - Math.min(stay, middle) > 3 && end - middle > 1.5) return 'question';
  if (Math.max(you, youEnds) - Math.max(stay, middle) > 3.5) return 'you';
  if (Math.max(stay, middle) - Math.max(you, youEnds) > 3.5) return 'stay';
  return 'plain';
}

/** The pitch of a voice at `time`, in hertz, or 0 where there's none. It looks for the distance after which the sound repeats. */
export function pitchAt(sound, time) {
  const from = Math.round(time * RATE) - 320;
  const at = (i) => sound[from + i] || 0;
  let energy = 0;
  for (let i = 0; i < 640; i += 1) energy += at(i) ** 2;
  if (energy < 0.02) return 0;
  const match = (gap) => {
    let [both, other] = [0, 0];
    for (let i = 0; i < 400; i += 1) {
      both += at(i) * at(i + gap);
      other += at(i + gap) ** 2;
    }
    return both / Math.sqrt(energy * other + 1e-9);
  };
  let best = [0, 0];
  for (let gap = Math.floor(RATE / 320); gap <= RATE / 60; gap += 1) {
    const fit = match(gap);
    if (fit > best[1] + 0.02) best = [gap, fit];
  }
  return best[1] > 0.35 ? RATE / best[0] : 0;
}

/* ---------- Whose turn it is ---------- */

/** Words after which nobody stops for good. */
const GOES_ON = new Set(['i’d', 'like', 'a', 'an', 'the', 'with', 'to', 'and', 'for', 'of', 'my', 'that']);
/** Whether a sentence could be over after these words. */
export const soundsDone = (said) => said.length > 2 && !GOES_ON.has(said.at(-1).toLowerCase());
/** How long to wait, in seconds, before it's the machine's turn: a fixed time, or one that depends on the words so far. */
export const waitFor = (said, { wait, isReading }) => (isReading ? (soundsDone(said) ? 0.3 : 3) : wait);

/** A voice for somebody in the room that says no real words. One syllable for each word. */
export function mumble(index, { pitch = 150, size = 0.95 } = {}) {
  const names = Object.keys(VOWELS);
  const pick = (k) => VOWELS[names[(index * 5 + k * 2) % names.length]].bands;
  const [[one, two], [three, four]] = [pick(0), pick(1)];
  const high = pitch * (1 + 0.12 * Math.sin(index * 2.1));
  return sing({
    seconds: 0.26,
    pitch: [[0, high], [0.24, high * 0.92]],
    first: [[0, 300], [0.05, one], [0.2, three]],
    second: [[0, 1400], [0.06, two], [0.2, four]],
    voiced: [[0, 0], [0.03, 0.8], [0.18, 0.7], [0.25, 0]],
    size,
  });
}
