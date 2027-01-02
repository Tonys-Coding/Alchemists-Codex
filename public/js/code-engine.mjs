/** Behind the lab on generated code: a small model that fills a gap, a search for text, and another model that writes until the tests pass. */

/* ---------- Filling a gap ---------- */

/** A page of code. `gap` is the place of the line that isn't finished, and `start` and `end` are what stands around the gap. */
export const RULE_PAGE = {
  files: [
    ['menu.js', ['const SOUP = 4;', 'const MUG = 3;']],
    ['price.js', ['// Every fifth mug is free.', 'function price(mugs) {', null, '  return (mugs - free) * MUG;']],
    ['rooms.js', ['// Each room has two beds.', 'function beds(rooms) {', '  return rooms * 2;']],
  ],
  start: '  const free = ',
  end: ';',
  right: 'Math.floor(mugs / 5)',
};
export const NAME_PAGE = {
  files: [
    ['package.json', ['  "mug-counter": "2.1.0",', '  "bill-parts": "1.4.2",', '  "lantern-log": "0.9.1"']],
    ['table.js', ['// Split the bill between guests.', null, 'const share = split(bill, guests);', 'print(share);']],
  ],
  start: 'import { split } from "',
  end: '";',
  right: 'bill-parts',
};
/** How sure the model has to be before its guess counts. */
export const SURE = 0.8;

/** All lines of a page in order, each with its file. The line with the gap is null. */
export const linesOf = ({ files }) => files.flatMap(([file, lines]) => lines.map((text, i) => ({ file, text, isFirst: i === 0 })));

const NUMBERS = { two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6, ten: 10, tenth: 10 };
const wordsIn = (text) => (text.match(/[A-Z]?[a-z]+|[A-Z]+|\d+|[-*?%]/g) || []).map((word) => word.toLowerCase());
/** For the model, all numbers are alike, and so are all things that can be counted. */
const KNOWN = ['every', 'each', 'first', 'from', 'free', 'on', 'if', 'return', '-', '*', '?', 'const', 'function', 'price'];
const signsOf = (text) => wordsIn(text).map((word) => (NUMBERS[word] || /^\d+$/.test(word) ? '#' : word)).filter((word) => word === '#' || KNOWN.includes(word));

/** Everything this model has ever read: a line above a gap, what stood in it, and a line below. */
const READ = [
  ['// Every tenth ride is free.', 'isNth', 'if (free) return 0;'],
  ['// Every third coffee is free.', 'isNth', 'return free ? 0 : 2;'],
  ['// Every sixth ticket is free.', 'isNth', 'if (free) return 0;'],
  ['// Every fourth wash is free.', 'isNth', 'return free ? 0 : 7;'],
  ['// Every tenth coffee is free.', 'nth', 'return (cups - free) * 2;'],
  ['// Every third ticket is free.', 'nth', 'return (tickets - free) * 8;'],
  ['// Every sixth ride is free.', 'nth', 'return (rides - free) * price;'],
  ['// Every fourth night is free.', 'nth', 'return (nights - free) * 60;'],
  ['// The first two hours are free.', 'first', 'return (hours - free) * 3;'],
  ['// The first ten calls are free.', 'first', 'return (calls - free) * price;'],
  ['// From three books on, shipping is free.', 'from', 'return free ? 0 : 5;'],
  ['// From ten tickets on, the bus is free.', 'from', 'if (free) return 0;'],
  ['function price(cups) {', 'none', 'return cups * 2;'],
  ['const price = 3;', 'none', 'return tickets * price;'],
];
const FORMS = {
  nth: (thing, number) => `Math.floor(${thing} / ${number})`,
  isNth: (thing, number) => `${thing} % ${number} === 0`,
  first: (thing, number) => `Math.min(${thing}, ${number})`,
  from: (thing, number) => `${thing} >= ${number}`,
  none: () => '0',
};

/** How often each sign stood above or below the gap, for each form. */
const COUNTS = Object.fromEntries(
  Object.keys(FORMS).map((form) => {
    const mine = READ.filter(([, kind]) => kind === form);
    const count = (place) => {
      const signs = mine.flatMap((entry) => [...new Set(signsOf(entry[place]))]);
      return Object.fromEntries([...new Set(signs)].map((sign) => [sign, signs.filter((other) => other === sign).length]));
    };
    return [form, { all: mine.length, above: count(0), below: count(2) }];
  })
);

const toShares = (weights) => {
  const sum = Object.values(weights).reduce((total, weight) => total + weight, 0);
  return Object.entries(weights).map(([name, weight]) => [name, weight / sum]);
};
const addTo = (weights, name, weight) => { weights[name] = (weights[name] || 0) + weight; };

/** Which form goes with the lines it sees. Each sign it knows makes some forms more likely, and others less. */
function formsFor(seen) {
  const weights = {};
  for (const [form, { all, ...counts }] of Object.entries(COUNTS)) {
    let chance = all / READ.length;
    for (const { text, side } of seen) for (const sign of new Set(signsOf(text))) chance *= ((counts[side][sign] || 0) + 0.2) / (all + 0.4);
    weights[form] = chance;
  }
  return toShares(weights);
}

/** A line that speaks of the same things as the gap counts for more. */
const weightOf = (text, near) => (wordsIn(text).includes(near) ? 20 : 1);

/** What the model would write into the rule's gap, likeliest first. `seen` holds { text, side }, where side is 'above' or 'below'. */
export function guessRule(seen) {
  // Without a number or a name in sight, it takes what it has read most often.
  const numbers = { 10: 0.6, 3: 0.4, 2: 0.3 };
  const things = { count: 0.7, items: 0.3 };
  for (const { text } of seen) {
    const weight = weightOf(text, 'free');
    for (const word of wordsIn(text)) {
      const number = NUMBERS[word] || Number(word);
      if (number) addTo(numbers, number, weight);
    }
    const thing = text.match(/function \w+\((\w+)\)/)?.[1] || text.match(/(\w+) [-*] \w+/)?.[1] || (text.match(/(?:\w+(?:th|nd|rd)) (\w+) is/)?.[1] ?? '').replace(/$/, 's');
    if (thing && thing !== 's') addTo(things, thing, weight);
  }
  const all = {};
  for (const [form, a] of formsFor(seen)) {
    for (const [thing, b] of toShares(things)) for (const [number, c] of toShares(numbers)) addTo(all, FORMS[form](thing, number), a * b * c);
  }
  return toShares(all).map(([text, share]) => ({ text, share })).sort((a, b) => b.share - a.share);
}

/** Packages that somebody has published. */
export const CATALOG = { 'mug-counter': 'yours', 'bill-parts': 'yours', 'lantern-log': 'yours', 'bill-split': 'new, by a stranger' };
const AKIN = { split: ['parts', 'share', 'halves'] };
const TOO_COMMON = ['the', 'between', 'const', 'print', 'split'];

/** Which package the model would name. It copies a name that it sees and that suits the task, or puts one together. */
export function guessName(seen) {
  const all = { 'easy-split': 1, 'split-it': 0.7, 'split-utils': 0.5 };
  for (const { text } of seen) {
    const name = text.match(/"([a-z]+-[a-z]+)"/)?.[1];
    if (name) {
      const suits = name.split('-').some((word) => AKIN.split.includes(word));
      addTo(all, name, suits ? 24 : 0.4);
      continue;
    }
    const words = [...new Set(wordsIn(text))].filter((word) => word.length > 2 && !TOO_COMMON.includes(word));
    words.forEach((word, i) => {
      addTo(all, `${word.replace(/s$/, '')}-split`, 5 / (i + 1));
      addTo(all, `split-${word.replace(/s$/, '')}`, 2.5 / (i + 1));
    });
  }
  return toShares(all).map(([text, share]) => ({ text, share })).sort((a, b) => b.share - a.share);
}

/* ---------- Finding the place for an edit ---------- */

export const PRICE_LIST = ['mugs', 'bowls', 'candles'].flatMap((name) => [`function ${name}(count) {`, '  const price = 3;', '  return count * price;', '}']);

/** Where the lines from `from` to `to` stand in the file, as an editor looks for them: letter by letter. */
export function placesOf(lines, from, to) {
  const wanted = lines.slice(from, to + 1).join('\n');
  return lines.flatMap((_, i) => (i + to - from < lines.length && lines.slice(i, i + to - from + 1).join('\n') === wanted ? [i] : []));
}

/* ---------- Writing until the tests pass ---------- */

export const MOST_MUGS = 12;
/** The rule of the house: 3 coins for a mug, and every fifth one is free. */
export const isFree = (mug) => mug % 5 === 0;
export const rightPrice = (mugs) => (mugs - Math.floor(mugs / 5)) * 3;

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const PRICES = range(1, 6);
const body = (...lines) => ['function price(mugs) {', ...lines.map((line) => `  ${line}`), '}'];

/** Every program that the second model can write, shortest first. */
export const PROGRAMS = [
  ...range(1, 36).map((coins) => ({ run: () => coins, code: body(`return ${coins};`) })),
  ...PRICES.map((p) => ({ run: (mugs) => mugs * p, code: body(`return mugs * ${p};`) })),
  ...PRICES.flatMap((p) => [-3, -2, -1, 1, 2, 3].map((by) => ({ run: (mugs) => mugs * p + by, code: body(`return mugs * ${p} ${by < 0 ? '-' : '+'} ${Math.abs(by)};`) }))),
  ...PRICES.flatMap((p) => range(1, 12).flatMap((at) => [1, 2].map((off) => ({
    run: (mugs) => (mugs === at ? (at - off) * p : mugs * p),
    code: body(`if (mugs === ${at}) return ${(at - off) * p};`, `return mugs * ${p};`),
    onlyFor: at, // the one order that it makes an exception for
  })))),
  ...PRICES.flatMap((p) => range(2, 12).flatMap((from) => [1, 2].map((off) => ({
    run: (mugs) => (mugs >= from ? (mugs - off) * p : mugs * p),
    code: body(`if (mugs >= ${from})`, `  return mugs * ${p} - ${off * p};`, `return mugs * ${p};`),
  })))),
  ...PRICES.flatMap((p) => range(2, 12).map((nth) => ({
    run: (mugs) => (mugs - Math.floor(mugs / nth)) * p,
    code: body('const free =', `  Math.floor(mugs / ${nth});`, `return (mugs - free) * ${p};`),
  }))),
];

/** The places of all programs that give the right price for each of these orders. */
export const passing = (orders) => PROGRAMS.flatMap(({ run }, i) => (orders.every((mugs) => run(mugs) === rightPrice(mugs)) ? [i] : []));

const codeHas = (...parts) => PROGRAMS.findIndex(({ code }) => parts.every((part) => code.some((line) => line.includes(part))));
/** Gives one mug for free from the fifth on, and never a second one. */
export const NEARLY = codeHas('mugs >= 5', 'mugs * 3 - 3');
export const RIGHT = codeHas('mugs / 5', '* 3');
/** An order that a program gets wrong, or nothing if there is none. */
export const wrongFor = (index) => range(1, MOST_MUGS).find((mugs) => PROGRAMS[index].run(mugs) !== rightPrice(mugs));
