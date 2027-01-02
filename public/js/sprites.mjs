/** Pictures made of square pixels: the subjects, and what lives in the learner's room. Each is rows of letters, one letter for each square. */
import { pxIcon } from './pixel-icons.mjs';

export const PAINT = {
  '#': 'currentColor',
  n: '#26403f', c: '#f0eee2', // slate and chalk
  k: '#1e120a',
  w: '#6b3d1c', W: '#a8652f', l: '#c98a4a', // wood
  i: '#57524b', I: '#8f8a82', h: '#d0cbc0', // iron
  g: '#8a5a10', G: '#e5a832', y: '#fff0a8', // brass
  b: '#2b6377', B: '#4f9fb5', s: '#d3f3f7', // glass
  o: '#c9772e', d: '#8f4d18', m: '#f3e6c8', // ginger fur and cream
  r: '#8f2a22', R: '#5f1c19', // red cloth
  u: '#7a4e28', v: '#a9743f', // brown feathers
  f: '#e0b088', F: '#b97f55', // skin
  e: '#2f5a3a', E: '#5f9a55', // green
  x: '#35323c', X: '#5a5663', // black fur
  j: '#232a3d', J: '#3d4866', // black feathers
  a: '#d9a66b', // light fur
  t: '#a9d8d6', p: '#8a5fb0', P: '#d9bdf0', // a flask and what is in it
};

/** Draw a picture from rows of letters. Each letter is one square of paint, and a dot is empty. */
export function paint(rows, className = '') {
  const squares = rows.flatMap((row, y) =>
    [...row.matchAll(/([^.])\1*/g)].map(
      ({ 0: run, 1: letter, index }) => `<rect x="${index}" y="${y}" width="${run.length}" height="1" fill="${PAINT[letter]}"/>`
    )
  );
  return `<svg class="px-icon ${className}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${squares.join('')}</svg>`;
}

/** The same picture on a canvas, with its corner at x, y. `inks` swaps some of the paints. */
export function stamp(g, rows, x, y, inks = {}) {
  rows.forEach((row, j) =>
    [...row].forEach((letter, i) => {
      if (letter === '.') return;
      g.fillStyle = inks[letter] || PAINT[letter];
      g.fillRect(x + i, y + j, 1, 1);
    })
  );
}

/* ---------- Subjects ---------- */

export const SUBJECTS = {
  'short-courses': [
    '................',
    '.wwwwwwwwwwwwww.',
    '.wlWWWWWWWWWWlw.',
    '.wWnnnnnnnnnnWw.',
    '.wWnnnnnnnncnWw.',
    '.wWnnnnnnncnnWw.',
    '.wWncnnnncnnnWw.',
    '.wWnncnncnnnnWw.',
    '.wWnnnccnnnnnWw.',
    '.wWnnnnnnnnnnWw.',
    '.wWnnnnnnnnnnWw.',
    '.wlWWWWWWWWWWlw.',
    '.wwwwwwwwwwwwww.',
    '...ccccc..yyy...',
    'wllllllllllllllw',
    'wwwwwwwwwwwwwwww',
  ],
  databases: [
    '....wwwwwwww....',
    '...wWWwWWwWWw...',
    '...hhIIIIIIIi...',
    '..wWWWwWWwWWWw..',
    '..wlWWwWWwWWWw..',
    '..hhIIIIIIIIIi..',
    '.wlWWWwWWwWWWWw.',
    '.wlWWWwWWwWWWWw.',
    '.wlWWWwWWwWWWWw.',
    '.wlWWWwWWwWWWWw.',
    '..hhIIIIIIIIIi..',
    '..wlWWwWWwWWWw..',
    '..wWWWwWWwWWWw..',
    '...hhIIIIIIIi...',
    '...wWWwWWwWWw...',
    '....wwwwwwww....',
  ],
  'artificial-intelligence': [
    '.....bbbbbb.....',
    '...bbBBBBBBbb...',
    '..bBBssBBBBBBb..',
    '..bBssBBBBBBBb..',
    '.bBBsBBBBBBBBBb.',
    '.bBBBBBBBByBBBb.',
    '.bBBBBBBByyyBBb.',
    '.bBBBBBBBByBBBb.',
    '.bBBBByBBBBBBBb.',
    '..bBBBBBBBBBBb..',
    '..bBBBBBBBBBBb..',
    '...bbBBBBBBbb...',
    '...ggbbbbbbgg...',
    '..gyGGGGGGGGGg..',
    '..gGGGGGGGGGGg..',
    '.gggggggggggggg.',
  ],
  'software-engineering': [
    '.....y....y.....',
    '..y.....y....y..',
    '................',
    'hhhhhhhhhhhhhh..',
    'IIIIIIIIIIIIIIhh',
    '.IIIIIIIIIIIIII.',
    '...iIIIIIIIIi...',
    '.....iIIIIi.....',
    '......iIIi......',
    '......iIIi......',
    '.....iIIIIi.....',
    '...iIIIIIIIIi...',
    '...iiiiiiiiii...',
    '..wllWWWWWWWWw..',
    '..wWWWWWWWWWWw..',
    '..wwwwwwwwwwww..',
  ],
  security: [
    '................',
    '.....hhhhhh.....',
    '....hIIIIIIi....',
    '....hI....Ii....',
    '....hI....Ii....',
    '....hI....Ii....',
    '..gggggggggggg..',
    '..gyyGGGGGGGGg..',
    '..gyGGGkkGGGGg..',
    '..gGGGkkkkGGGg..',
    '..gGGGkkkkGGGg..',
    '..gGGGGkkGGGGg..',
    '..gGGGGkkGGGGg..',
    '..gGGGGGGGGGGg..',
    '..gggggggggggg..',
    '................',
  ],
};

/** The picture that stands for a course's subject. */
export const subjectIcon = (category) => (SUBJECTS[category] ? paint(SUBJECTS[category]) : pxIcon('books'));

/* ---------- In the learner's room ---------- */

/** Asleep in front of the fire. The room draws its tail, because that moves. */
export const CAT = [
  '.o...o..........',
  '.oo.oo...ooo....',
  '.ooooooodoodo...',
  '.okokoooodooodo.',
  '.ooooooooooooooo',
  '..ommmoooooooooo',
  '..ooooooooooooo.',
  '...oo.oooo.oooo.',
];

/** It bubbles on the writing table. */
export const FLASK = [
  '..ttt..',
  '...t...',
  '..t.t..',
  '..t.t..',
  '.t...t.',
  't.ppp.t',
  'tpppppt',
  'tppPppt',
  '.ttttt.',
];

/** The sign on the guild’s banner. */
export const GUILD_MARK = [
  '.GGG.',
  'G....',
  '.GG..',
  'G..G.',
  '.GG..',
  '...G.',
  'GGG..',
];

/* ---------- Portraits ---------- */

/** Who the learner can be at the guild. Each wears its robe up to the chin. */
export const PORTRAITS = {
  owl: {
    name: 'Owl',
    rows: [
      '................',
      '..r..........r..',
      '..rr.rrrrrr.rr..',
      '..rrrrrrrrrrrr..',
      '.rrruuuuuuuurrr.',
      '.rrummmuummmurr.',
      '.rrmmkmuumkmmrr.',
      '.rrmkkmGGmkkmrr.',
      '.rrummmGGmmmurr.',
      '.rruuuuGGuuuurr.',
      '.rrruuuuuuuurrr.',
      '.RrrruvuvuurrrR.',
      '.RRrrruvuvurrRR.',
      'RRRRrrrGGrrrRRRR',
      'RRRRRRrGGrRRRRRR',
      'RRRRRRRRRRRRRRRR',
    ],
  },
  fox: {
    name: 'Fox',
    rows: [
      '................',
      '.kk..........kk.',
      '.okk........kko.',
      '.omoo......oomo.',
      '.ommoooooooommo.',
      '.oooooooooooooo.',
      '.oooooooooooooo.',
      '.oookkooookkooo.',
      '.oookkooookkooo.',
      '.mmoooommoooomm.',
      '.mmmmommmmommmm.',
      '..mmmmmkkmmmmm..',
      '...mmmkkkkmmm...',
      '....mmmmmmmm....',
      '..eeeEmmmmEeee..',
      '.eeeeeEEEEeeeee.',
    ],
  },
  cat: {
    name: 'Cat',
    rows: [
      '................',
      '.xx..........xx.',
      '.xXx........xXx.',
      '.xfXx......xXfx.',
      '.xffxxxxxxxxffx.',
      '.xxxxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxx.',
      '.xxyykxxxxkyyxx.',
      '.xxyykxxxxkyyxx.',
      '.xxxxxxxxxxxxxx.',
      '.xxxxXXXXXXxxxx.',
      '..xxXXXffXXXxx..',
      '..xxXXkXXkXXxx..',
      '...xxXXkkXXxx...',
      '..bbbBxxxxBbbb..',
      '.bbbbbBBBBbbbbb.',
    ],
  },
  raven: {
    name: 'Raven',
    rows: [
      '................',
      '....jjjjjjjj....',
      '...jjjjjjjjjj...',
      '..jjJJjjjjJJjj..',
      '..jJjjjjjjjjJj..',
      '..jjhhjjjjhhjj..',
      '..jjhkjGGjkhjj..',
      '..jjjjGGGGjjjj..',
      '..jjjjGGGGjjjj..',
      '..JjjjGGGGjjjJ..',
      '..JJjjgGGgjjJJ..',
      '..jJJjjggjjJJj..',
      '...jJJjjjjJJj...',
      '..jjjJJJJJJjjj..',
      '.jjjjjJJJJjjjjj.',
      'jjjjjjjJJjjjjjjj',
    ],
  },
  bear: {
    name: 'Bear',
    rows: [
      '................',
      '.www........www.',
      '.waww......wwaw.',
      '.wwwwwwwwwwwwww.',
      '..wwwwwwwwwwww..',
      '..wWWWWWWWWWWw..',
      '..wWWWWWWWWWWw..',
      '..wWkkWWWWkkWw..',
      '..wWkkWaaWkkWw..',
      '..wWWWaaaaWWWw..',
      '..wWWaakkaaWWw..',
      '..wWWaakkaaWWw..',
      '...wWaaaaaaWw...',
      '....wwaaaaww....',
      '..rrrRwwwwRrrr..',
      '.rrrrrRRRRrrrrr.',
    ],
  },
  frog: {
    name: 'Frog',
    rows: [
      '................',
      '..EEE......EEE..',
      '.EmmmE....EmmmE.',
      '.EmkkEEEEEEkkmE.',
      '.EmkkEEEEEEkkmE.',
      '.EEEEEEEEEEEEEE.',
      '.EEEEEEeeEEEEEE.',
      'EEEEEEEEEEEEEEEE',
      'EEEEEEEEEEEEEEEE',
      'EEeEEEEEEEEEEeEE',
      'EEEeeeeeeeeeeEEE',
      '.EEmmmmmmmmmmEE.',
      '..EmmmmmmmmmmE..',
      '...EEmmmmmmEE...',
      '..uuuvEEEEvuuu..',
      '.uuuuuvvvvuuuuu.',
    ],
  },
  wizard: {
    name: 'Wizard',
    rows: [
      '......pppp......',
      '.....pppppp.....',
      '.....pPppPp.....',
      '....pppppppp....',
      '....pppppppp....',
      '...pppppppppp...',
      '...GGGGGGGGGG...',
      '.pppppppppppppp.',
      '..hhffffffffhh..',
      '..hffkffffkffh..',
      '..hffffffffffh..',
      '..hhhhhFFhhhhh..',
      '..hhhhhhhhhhhh..',
      '...hhhhhhhhhh...',
      '..pphhhhhhhhpp..',
      '.ppppphhhhppppp.',
    ],
  },
  knight: {
    name: 'Knight',
    rows: [
      '.......rr.......',
      '......rrrr......',
      '.....IrrrrI.....',
      '...IIIrRRrIII...',
      '..IIhIIIIIIhII..',
      '..IhIIIIIIIIhI..',
      '..IhIIIIIIIIhI..',
      '..iiiiiiiiiiii..',
      '..ikkkkkkkkkki..',
      '..iiiiiiiiiiii..',
      '..IIIIIhhIIIII..',
      '..IIkIkhhkIkII..',
      '..IIIIIhhIIIII..',
      '...IkIkhhkIkI...',
      '..bbIIIIIIIIbb..',
      '.bbbbBIIIIBbbbb.',
    ],
  },
};

export const portrait = (id) => paint((PORTRAITS[id] || PORTRAITS.owl).rows, 'gh-portrait');
