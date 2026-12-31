/**
 * Small working models behind the labs of the Modern AI course.
 * No page code here, so the tests can check every lab against what the lessons teach.
 */

/** Repeatable random numbers, so a lab can start every visitor from the same place. */
export function randomFrom(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
export const dot = (a, b) => sum(a.map((number, i) => number * b[i]));

/* ---------- Scores into chances (lessons 3 and 4) ---------- */

/** Turn scores into chances that add up to 1. A temperature of 0 gives the whole chance to the best score. */
export function softmax(scores, temperature = 1) {
  const best = Math.max(...scores);
  if (temperature <= 0) {
    const first = scores.indexOf(best);
    return scores.map((_, i) => (i === first ? 1 : 0));
  }
  const raised = scores.map((score) => Math.exp((score - best) / temperature));
  const total = sum(raised);
  return raised.map((value) => value / total);
}

/** Pick one place in a list of chances. */
export function pickFrom(chances, random = Math.random) {
  let left = random() * sum(chances);
  for (let i = 0; i < chances.length; i += 1) {
    left -= chances[i];
    if (left < 0) return i;
  }
  return chances.findLastIndex((chance) => chance > 0);
}

/** Top-p: keep the likeliest choices until together they reach `p`, drop the rest, and share the chance out again. */
export function keepTop(chances, p) {
  const order = chances.map((_, i) => i).sort((a, b) => chances[b] - chances[a]);
  const kept = new Set();
  let reached = 0;
  for (const i of order) {
    kept.add(i);
    reached += chances[i];
    if (reached >= p - 1e-9) break;
  }
  return chances.map((chance, i) => (kept.has(i) ? chance / reached : 0));
}

/** Words that could follow “The kettle is”, with the scores a model might give them. */
export const NEXT_WORDS = [
  { word: 'boiling', score: 4 },
  { word: 'hot', score: 3.2 },
  { word: 'empty', score: 2.4 },
  { word: 'singing', score: 1.6 },
  { word: 'old', score: 1 },
  { word: 'purple', score: -0.5 },
];

/* ---------- A small neural network that writes names (lessons 1 and 11) ---------- */

const LETTERS = 27; // the end mark, then a to z
const CONTEXT = 3; // how many letters it can look back at
const EMBED = 6; // numbers per letter
const HIDDEN = 40; // cells in the middle layer
const INPUTS = CONTEXT * EMBED;
const LAYERS = [LETTERS * EMBED, HIDDEN * INPUTS, HIDDEN, LETTERS * HIDDEN, LETTERS];

export const toId = (letter) => (letter === '.' ? 0 : letter.charCodeAt(0) - 96);
export const toLetter = (id) => (id ? String.fromCharCode(96 + id) : '.');

/** Every “after these three letters comes this one” example in a list of names. */
export const examplesFrom = (names) =>
  names.flatMap((name) => {
    const ids = [0, 0, 0, ...[...name].map(toId), 0];
    return ids.slice(CONTEXT).map((next, i) => ({ context: ids.slice(i, i + CONTEXT), next }));
  });

export class LetterNet {
  /** `weights` is one list per layer. Without it, the network starts from random numbers. */
  constructor({ seed = 1, weights } = {}) {
    if (weights) this.weights = weights.map((layer) => Float64Array.from(layer));
    else {
      const random = randomFrom(seed);
      const bell = () => Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random());
      const spread = [0.3, 1 / Math.sqrt(INPUTS), 0, 0.05, 0];
      this.weights = LAYERS.map((size, layer) => Float64Array.from({ length: size }, () => (spread[layer] ? bell() * spread[layer] : 0)));
    }
    this.steps = 0;
  }

  get size() {
    return sum(this.weights.map((layer) => layer.length));
  }

  copy() {
    return new LetterNet({ weights: this.weights });
  }

  /** Read three letters and give a chance to every possible next one. */
  read(context) {
    const [letters, toHidden, hiddenBias, toOutput, outputBias] = this.weights;
    const input = new Float64Array(INPUTS);
    context.forEach((id, place) => {
      for (let d = 0; d < EMBED; d += 1) input[place * EMBED + d] = letters[id * EMBED + d];
    });
    const hidden = new Float64Array(HIDDEN);
    for (let h = 0; h < HIDDEN; h += 1) {
      let total = hiddenBias[h];
      for (let i = 0; i < INPUTS; i += 1) total += toHidden[h * INPUTS + i] * input[i];
      hidden[h] = Math.tanh(total);
    }
    const chances = new Float64Array(LETTERS);
    let best = -Infinity;
    for (let o = 0; o < LETTERS; o += 1) {
      let total = outputBias[o];
      for (let h = 0; h < HIDDEN; h += 1) total += toOutput[o * HIDDEN + h] * hidden[h];
      chances[o] = total;
      best = Math.max(best, total);
    }
    let all = 0;
    for (let o = 0; o < LETTERS; o += 1) all += chances[o] = Math.exp(chances[o] - best);
    for (let o = 0; o < LETTERS; o += 1) chances[o] /= all;
    return { input, hidden, chances };
  }

  /** One training step: guess, compare with the true next letter, and nudge every weight to make the guess less wrong. */
  train(examples, rate) {
    const [, toHidden, , toOutput] = this.weights;
    const nudges = this.weights.map((layer) => new Float64Array(layer.length));
    for (const { context, next } of examples) {
      const { input, hidden, chances } = this.read(context);
      chances[next] -= 1; // how far each chance was from what it should have been
      const hiddenError = new Float64Array(HIDDEN);
      for (let o = 0; o < LETTERS; o += 1) {
        nudges[4][o] += chances[o];
        for (let h = 0; h < HIDDEN; h += 1) {
          nudges[3][o * HIDDEN + h] += chances[o] * hidden[h];
          hiddenError[h] += chances[o] * toOutput[o * HIDDEN + h];
        }
      }
      for (let h = 0; h < HIDDEN; h += 1) {
        const error = hiddenError[h] * (1 - hidden[h] ** 2);
        nudges[2][h] += error;
        for (let i = 0; i < INPUTS; i += 1) {
          nudges[1][h * INPUTS + i] += error * input[i];
          nudges[0][context[Math.floor(i / EMBED)] * EMBED + (i % EMBED)] += error * toHidden[h * INPUTS + i];
        }
      }
    }
    this.weights.forEach((layer, l) => {
      for (let i = 0; i < layer.length; i += 1) layer[i] -= (rate * nudges[l][i]) / examples.length;
    });
    this.steps += 1;
  }

  /** How surprised the network is by the true next letters, on average. Lower is better. */
  loss(examples) {
    return sum(examples.map(({ context, next }) => -Math.log(this.read(context).chances[next]))) / examples.length;
  }

  /** Write one name, a letter at a time. */
  write(random = Math.random, longest = 14) {
    let context = [0, 0, 0];
    let name = '';
    while (name.length < longest) {
      const next = pickFrom([...this.read(context).chances], random);
      if (!next) break;
      name += toLetter(next);
      context = [...context.slice(1), next];
    }
    return name;
  }
}

/** Train the way lesson 1 does: a small random handful of examples at every step. */
export function trainer(net, examples, { rate = 0.25, handful = 32, seed = 9 } = {}) {
  const random = randomFrom(seed);
  return (steps) => {
    for (let i = 0; i < steps; i += 1) net.train(Array.from({ length: handful }, () => examples[Math.floor(random() * examples.length)]), rate);
  };
}

/** Weights are shipped rounded to whole numbers from −127 to 127, with one scale for each layer. */
export function unpackWeights({ scales, numbers }) {
  const bytes = Uint8Array.from(atob(numbers), (letter) => letter.charCodeAt(0));
  const whole = new Int8Array(bytes.buffer);
  let at = 0;
  return LAYERS.map((size, layer) => {
    const part = Float64Array.from(whole.subarray(at, at + size), (number) => number * scales[layer]);
    at += size;
    return part;
  });
}

/* ---------- Tokens (lesson 2) ---------- */

export const TOKEN_WORDS = ['sing', 'singing', 'sting', 'string', 'strings', 'bring', 'bringing', 'king'];

/** Count every pair of neighbors, the most common first. */
export function countPairs(words) {
  const counts = new Map();
  for (const pieces of words)
    for (let i = 1; i < pieces.length; i += 1) {
      const pair = `${pieces[i - 1]} ${pieces[i]}`;
      counts.set(pair, (counts.get(pair) || 0) + 1);
    }
  return [...counts].map(([pair, count]) => ({ pair: pair.split(' '), count })).sort((a, b) => b.count - a.count);
}

/** Join one pair wherever it stands in a word. */
export function joinPair(pieces, [left, right]) {
  const joined = [];
  for (let i = 0; i < pieces.length; i += 1) {
    if (pieces[i] === left && pieces[i + 1] === right) {
      joined.push(left + right);
      i += 1;
    } else joined.push(pieces[i]);
  }
  return joined;
}

/** Split new text with the joins that were learned, in the order they were learned. */
export const tokenize = (word, joins) => joins.reduce(joinPair, [...word]);

/* ---------- Attention (lesson 3) ---------- */

/** One word looking back: compare its query with every key, turn the scores into weights, and blend the values. */
export function attend(query, keys, values) {
  const scores = keys.map((key) => dot(query, key) / Math.sqrt(query.length));
  const weights = softmax(scores);
  const blend = values[0].map((_, d) => sum(values.map((value, i) => value[d] * weights[i])));
  return { scores, weights, blend };
}

export const LOOKED_AT = [
  { word: 'Ana', key: [0.35, 1.25], value: [170, 66, 72] },
  { word: 'fed', key: [-1.25, 0.35], value: [92, 128, 78] },
  { word: 'the', key: [-0.45, -1.15], value: [124, 116, 108] },
  { word: 'cat', key: [1.3, 0.1], value: [226, 160, 52] },
  { word: 'because', key: [0.5, -1.1], value: [92, 116, 152] },
];

const WORD_NUMBERS = { dog: [-1.4, 0], bites: [0, 0.9], man: [1, -1.1] };
const PLACE_NUMBERS = [[-0.2, -0.9], [0.3, -0.1], [0.5, 0.7]];

/** What the last word takes in from a three-word line, with or without its places added to the numbers. */
export function readLine(words, withPlaces) {
  const numbers = words.map((word, i) => WORD_NUMBERS[word].map((number, d) => number + (withPlaces ? PLACE_NUMBERS[i][d] : 0)));
  const asking = numbers[words.indexOf('bites')];
  return attend(asking, numbers, numbers);
}

/* ---------- Meaning as numbers (lessons 6 and 7) ---------- */

/** How closely two lists of numbers point the same way: 1 is the same direction, 0 is unrelated. */
export const closeness = (a, b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));

/** Closeness between two words of the map, from the table of true values in ai-numbers.mjs. */
export function wordCloseness({ words, near }, a, b) {
  if (a === b) return 1;
  const [i, j] = [a, b].map((word) => words.findIndex(([name]) => name === word));
  return near[Math.max(i, j)][Math.min(i, j)] / 100;
}

/** Turn cut marks into pieces. A cut at 2 falls between line 2 and line 3. Lines count from 1. */
export function cutIntoPieces(cuts, lines) {
  const edges = [0, ...[...cuts].sort((a, b) => a - b), lines];
  return edges.slice(1).map((end, i) => ({ from: edges[i] + 1, to: end }));
}

/**
 * How close a question is to a piece of the handbook. A piece's numbers are the sum of its lines' numbers,
 * so the products between lines are all that is needed, and the long lists never have to be sent.
 */
export function pieceCloseness({ between, asked, lengths }, question, { from, to }) {
  let product = 0;
  let square = 0;
  for (let a = from - 1; a < to; a += 1) {
    product += asked[question][a];
    for (let b = from - 1; b < to; b += 1) square += between[Math.max(a, b)][Math.min(a, b)];
  }
  return product / (lengths[question] * Math.sqrt(square));
}

export const rankPieces = (handbook, question, pieces) =>
  pieces.map((piece) => ({ ...piece, close: pieceCloseness(handbook, question, piece) })).sort((a, b) => b.close - a.close);

/* ---------- Tool requests (lesson 8) ---------- */

export const SIGNED_IN = { id: 1, name: 'Ana' };
export const SHOP_ORDERS = {
  1001: { owner: 1, status: 'shipped', total: 64 },
  1002: { owner: 2, status: 'packing', total: 180 },
  1003: { owner: 1, status: 'delivered', total: 12 },
};
const REFUND_LIMIT = 50;

/** Each check looks at one thing and returns what is wrong, or nothing. */
export const CHECKS = {
  shape: ({ name, input }) => {
    if (!['lookup_order', 'refund_order'].includes(name)) return `There is no tool called ${name}.`;
    if (!/^\d{4}$/.test(String(input.order_id ?? ''))) return 'order_id must be four digits.';
    return null;
  },
  owner: ({ input }) => {
    // The database only knows numbers, so it breaks down on anything else.
    if (!/^\d+$/.test(String(input.order_id ?? ''))) throw new Error('not a number');
    const order = SHOP_ORDERS[input.order_id];
    if (!order) return 'No such order.';
    return order.owner === SIGNED_IN.id ? null : 'This order belongs to someone else.';
  },
  limit: ({ name, input }) => (name === 'refund_order' && SHOP_ORDERS[input.order_id].total > REFUND_LIMIT ? 'A person must approve refunds over $50.' : null),
};

/** Send one request past the checks in the order given. A check that meets something it cannot read breaks down. */
export function passChecks(request, order) {
  for (const check of order) {
    let problem;
    try {
      problem = CHECKS[check](request);
      if (check === 'limit' && !SHOP_ORDERS[request.input.order_id]) throw new Error('unknown order');
    } catch {
      return { stoppedBy: check, problem: 'The check broke down. It needs a real order number.', isBroken: true };
    }
    if (problem) return { stoppedBy: check, problem };
  }
  return { stoppedBy: null, problem: null };
}

/* ---------- Pictures (lesson 10) ---------- */

const PATCH = 28;
export const pictureTokens = (width, height) => Math.ceil(width / PATCH) * Math.ceil(height / PATCH);

/* ---------- Fine-tuning (lesson 11) ---------- */

/** What a fine-tuned network has picked up: the new style, and whole training names copied out. */
export function describeWriting(net, trainedOn, { seed = 11, count = 200 } = {}) {
  const random = randomFrom(seed);
  const names = Array.from({ length: count }, () => net.write(random));
  return {
    names,
    inStyle: names.filter((name) => name.startsWith('al')).length / count,
    copied: names.filter((name) => trainedOn.includes(name)).length / count,
  };
}

/* ---------- Testing (lesson 12) ---------- */

/** Run a test set of `cases` questions on a feature that is right `rate` of the time. */
export function runTests(rate, cases, random = Math.random) {
  let passed = 0;
  for (let i = 0; i < cases; i += 1) if (random() < rate) passed += 1;
  return passed / cases;
}

/** The distance from the true rate that 95 of 100 test runs stay within. */
export const testError = (rate, cases) => 1.96 * Math.sqrt((rate * (1 - rate)) / cases);

/* ---------- Planted instructions (lesson 13) ---------- */

/**
 * Can text planted by a stranger make this feature send private data out?
 * It needs all three pipes open. A line in the prompt lowers the odds and never makes them zero.
 */
export function attack({ readsStrangers, readsPrivate, sendsOut, isWarned }, random = Math.random) {
  const isFooled = readsStrangers && (!isWarned || random() < 0.1);
  return { isFooled, isLeaked: isFooled && readsPrivate && sendsOut };
}

/* ---------- Time and money (lesson 14) ---------- */

export const PROMPT_BLOCKS = {
  clock: { text: 'time now', tokens: 100, changes: true },
  question: { text: 'question', tokens: 200, changes: true },
  notes: { text: 'found notes', tokens: 1500, changes: true },
  tools: { text: 'tools', tokens: 1200 },
  rules: { text: 'rules', tokens: 1000 },
  examples: { text: 'examples', tokens: 2000 },
};
const CACHED_PRICE = 0.1; // of the normal price of a token that is read

/** The part of a prompt that a second call can reuse ends at the first block that changed. */
export function priceSecondCall(order) {
  const firstChange = order.findIndex((name) => PROMPT_BLOCKS[name].changes);
  const count = (names) => sum(names.map((name) => PROMPT_BLOCKS[name].tokens));
  const reused = count(firstChange < 0 ? order : order.slice(0, firstChange));
  const total = count(order);
  return { total, reused, paid: reused * CACHED_PRICE + (total - reused) };
}

/** Requests for the router: how hard each one truly is, and how hard it looks. */
export function makeRequests(count, seed = 5) {
  const random = randomFrom(seed);
  return Array.from({ length: count }, () => {
    const hard = random() ** 1.6;
    return { hard, looks: Math.min(1, Math.max(0, hard + (random() - 0.5) * 0.24)) };
  });
}

const MODELS = { small: { price: 1, manages: 0.55 }, large: { price: 10, manages: 0.97 } };

/** Send what looks easier than `line` to the small model and the rest to the large one. */
export function route(requests, line) {
  const sent = requests.map((request) => {
    const model = request.looks < line ? 'small' : 'large';
    return { ...request, model, isRight: request.hard <= MODELS[model].manages };
  });
  return {
    sent,
    price: sum(sent.map(({ model }) => MODELS[model].price)) / (requests.length * MODELS.large.price),
    right: sent.filter(({ isRight }) => isRight).length / requests.length,
  };
}
