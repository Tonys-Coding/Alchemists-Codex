/**
 * The working parts behind the Encryption labs: real ciphers, real key agreement, and the rules
 * that decide whether a lock holds. Nothing here touches the page, so all of it can be tested alone.
 */

/* ---------- Letters ---------- */

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** How often each letter turns up in ordinary English text, in percent, from A to Z. */
export const ENGLISH = [8.2, 1.5, 2.8, 4.3, 12.7, 2.2, 2.0, 6.1, 7.0, 0.15, 0.77, 4.0, 2.4, 6.7, 7.5, 1.9, 0.095, 6.0, 6.3, 9.1, 2.8, 0.98, 2.4, 0.15, 2.0, 0.074];

const turn = (index, by) => (((index + by) % 26) + 26) % 26;

/** Move every letter along the alphabet. `shifts` are used in turn, one per letter, and spaces are left alone. */
export function shiftText(text, shifts) {
  let at = 0;
  return [...text]
    .map((char) => {
      const index = ALPHABET.indexOf(char);
      return index < 0 ? char : ALPHABET[turn(index, shifts[at++ % shifts.length])];
    })
    .join('');
}

/** The share of each letter in a text, in percent. `every` and `from` pick out one wheel's letters. */
export function letterShares(text, { every = 1, from = 0 } = {}) {
  const letters = [...text].filter((char) => ALPHABET.includes(char)).filter((_, i) => i % every === from);
  const shares = Array(26).fill(0);
  for (const char of letters) shares[ALPHABET.indexOf(char)] += 100 / letters.length;
  return shares;
}

/** How closely letter shares match English once they are turned back by `shift`. 1 is a perfect match. */
export function fitToEnglish(shares, shift) {
  const turned = shares.map((_, i) => shares[turn(i, shift)]);
  const mean = 100 / 26;
  let both = 0;
  let theirs = 0;
  let ours = 0;
  for (let i = 0; i < 26; i += 1) {
    both += (turned[i] - mean) * (ENGLISH[i] - mean);
    theirs += (turned[i] - mean) ** 2;
    ours += (ENGLISH[i] - mean) ** 2;
  }
  return both / Math.sqrt(theirs * ours || 1);
}

/* ---------- AES-128 ---------- */

/** Multiply by 2 in the field AES works in. */
const double = (byte) => ((byte << 1) ^ (byte & 0x80 ? 0x1b : 0)) & 0xff;

const SBOX = (() => {
  const box = new Uint8Array(256);
  let p = 1;
  let q = 1;
  do {
    p ^= double(p); // p goes through every byte by multiplying by 3, and q is always its inverse.
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 0xff;
    if (q & 0x80) q ^= 0x09;
    const rotated = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
    box[p] = (rotated & 0xff) ^ 0x63;
  } while (p !== 1);
  box[0] = 0x63;
  return box;
})();

/** Stretch a 16-byte key into the eleven round keys. */
export function expandKey(key) {
  const words = Array.from({ length: 4 }, (_, i) => [...key.slice(i * 4, i * 4 + 4)]);
  let marker = 1;
  for (let i = 4; i < 44; i += 1) {
    let word = [...words[i - 1]];
    if (i % 4 === 0) {
      word = [...word.slice(1), word[0]].map((byte) => SBOX[byte]);
      word[0] ^= marker;
      marker = double(marker);
    }
    words.push(word.map((byte, j) => byte ^ words[i - 4][j]));
  }
  return Array.from({ length: 11 }, (_, round) => Uint8Array.from(words.slice(round * 4, round * 4 + 4).flat()));
}

const swapBytes = (state) => state.map((byte) => SBOX[byte]);
/** Bytes run down the columns, so row r is every byte whose place leaves r when divided by 4. */
const slideRows = (state) => state.map((_, i) => state[(i + 4 * (i % 4)) % 16]);
const mixColumns = (state) =>
  state.map((byte, i) => {
    const column = state.slice(i - (i % 4), i - (i % 4) + 4);
    const all = column[0] ^ column[1] ^ column[2] ^ column[3];
    return byte ^ all ^ double(byte ^ column[(i % 4 + 1) % 4]);
  });
const addKey = (state, key) => state.map((byte, i) => byte ^ key[i]);

export const AES_STEPS = ['swap', 'slide', 'mix', 'key'];

/**
 * Encrypt one 16-byte block and keep every stage of it: the start, then four steps for each of ten rounds.
 * `without` leaves out steps by name, to show what each one is for.
 */
export function aesStages(block, roundKeys, without = []) {
  const run = { swap: swapBytes, slide: slideRows, mix: mixColumns };
  const stages = [addKey(Uint8Array.from(block), roundKeys[0])];
  for (let round = 1; round <= 10; round += 1) {
    for (const step of AES_STEPS) {
      const state = stages.at(-1);
      const isLeftOut = without.includes(step) || (step === 'mix' && round === 10);
      if (step === 'key') stages.push(addKey(state, roundKeys[round]));
      else stages.push(isLeftOut ? state : run[step](state));
    }
  }
  return stages;
}

export const aesBlock = (block, roundKeys) => aesStages(block, roundKeys).at(-1);

export function countBits(a, b) {
  let bits = 0;
  for (let i = 0; i < a.length; i += 1) {
    for (let left = a[i] ^ b[i]; left; left >>= 1) bits += left & 1;
  }
  return bits;
}

/* ---------- Pictures, one 16-byte tile at a time ---------- */

/** Every tile is locked with the same key and nothing else, so equal tiles stay equal. */
export function lockTiles(bytes, roundKeys) {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 16) out.set(aesBlock(bytes.slice(i, i + 16), roundKeys), i);
  return out;
}

/** Counter mode, the part of AES-GCM that hides the data. Running it twice gives the data back. */
export function lockCounted(bytes, roundKeys, nonce) {
  const out = new Uint8Array(bytes.length);
  const counter = new Uint8Array(16);
  counter.set(nonce.slice(0, 12));
  for (let i = 0; i < bytes.length; i += 16) {
    new DataView(counter.buffer).setUint32(12, i / 16 + 2);
    const pad = aesBlock(counter, roundKeys);
    for (let j = 0; j < 16 && i + j < bytes.length; j += 1) out[i + j] = bytes[i + j] ^ pad[j];
  }
  return out;
}

/** Turn a weak-lock tile back. Only the lab's own "open it again" needs this direction. */
export function openTile(block, roundKeys) {
  const undoSwap = new Uint8Array(256);
  SBOX.forEach((to, from) => {
    undoSwap[to] = from;
  });
  let state = Uint8Array.from(block);
  for (let round = 10; round >= 1; round -= 1) {
    state = addKey(state, roundKeys[round]);
    // Mixing four times over gives back what you started with, so three more undo it.
    if (round < 10) state = mixColumns(mixColumns(mixColumns(state)));
    const slid = state;
    state = new Uint8Array(16);
    for (let i = 0; i < 16; i += 1) state[(i + 4 * (i % 4)) % 16] = slid[i];
    state = state.map((byte) => undoSwap[byte]);
  }
  return addKey(state, roundKeys[0]);
}

/* ---------- Guessing passwords ---------- */

/** What one graphics card (an RTX 4090) manages, from public hashcat benchmarks. */
const SHA256_PER_SECOND = 2.2e10;
const BCRYPT_COST_5_PER_SECOND = 1.84e5;
/** About how long bcrypt at cost 12 takes on an ordinary server. Each step up doubles it. */
const COST_12_SECONDS = 0.25;
export const COMMON_PASSWORDS = 14_300_000;

/** `cost` 0 is plain SHA-256. Anything above it is a bcrypt cost. */
export const guessesPerSecond = (cost) => (cost ? BCRYPT_COST_5_PER_SECOND / 2 ** (cost - 5) : SHA256_PER_SECOND);
export const loginSeconds = (cost) => (cost ? COST_12_SECONDS * 2 ** (cost - 12) : 1e-6);

/** Seconds to try a list of guesses against a whole table. Salt makes every row its own job. */
export function crackSeconds({ guesses = COMMON_PASSWORDS, rows, isSalted, cost }) {
  return (guesses * (isSalted ? rows : 1)) / guessesPerSecond(cost);
}

const SPANS = [
  [31_557_600, 'year'],
  [86_400, 'day'],
  [3600, 'hour'],
  [60, 'minute'],
  [1, 'second'],
];

/** A length of time as a person would say it: "3 hours", "under a second", "2 million years". */
export function describeTime(seconds) {
  if (seconds < 0.001) return 'no time at all';
  if (seconds < 1) return `${Number((seconds * 1000).toPrecision(2))} thousandths of a second`;
  const [size, word] = SPANS.find(([length]) => seconds >= length);
  const amount = seconds / size;
  const shown = amount < 10 ? Math.round(amount * 10) / 10 : Math.round(amount);
  return `${bigNumber(shown)} ${word}${shown === 1 ? '' : 's'}`;
}

/** 14300000 becomes "14 million". */
export function bigNumber(value) {
  for (const [size, word] of [[1e18, 'billion billion'], [1e15, 'million billion'], [1e12, 'thousand billion'], [1e9, 'billion'], [1e6, 'million']]) {
    if (value >= size) return `${Number((value / size).toPrecision(2)).toLocaleString('en-US')} ${word}`;
  }
  return value.toLocaleString('en-US');
}

/* ---------- Agreeing on a secret in public ---------- */

export const DH_PRIME = 99_991n;
export const DH_BASE = 6n;

export function powMod(base, exponent, modulus) {
  let result = 1n;
  let square = base % modulus;
  for (let left = exponent; left > 0n; left >>= 1n) {
    if (left & 1n) result = (result * square) % modulus;
    square = (square * square) % modulus;
  }
  return result;
}

/**
 * Mix paints given as amounts of each. Light passes through every pigment in turn, so it doesn't matter
 * which was poured first. That is the property the whole trick rests on.
 */
export function mixPaint(parts) {
  const total = parts.reduce((sum, [, amount]) => sum + amount, 0);
  return [0, 1, 2].map((channel) => {
    const log = parts.reduce((sum, [color, amount]) => sum + (amount / total) * Math.log(Math.max(color[channel], 4) / 255), 0);
    return Math.round(Math.exp(log) * 255);
  });
}

export const paintGap = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));

/* ---------- Building the front door ---------- */

/**
 * What happens when a connection is made with these pieces in place.
 * share: both sides send half of a fresh key. letter: the certificate. seal: a signature over everything said so far.
 * oldkey: the browser locks the key with the server's long-lived key instead of agreeing on a fresh one.
 */
export function judgeHandshake(pieces) {
  const has = (piece) => pieces.includes(piece);
  if (!has('share') && !has('oldkey')) return { kind: 'read', broken: true };
  // Anyone can copy a certificate. A seal over this visit's fresh keys shows who holds the key it names.
  if (!has('letter') || (has('share') && !has('seal'))) return { kind: 'impostor', broken: true };
  if (!has('share')) return { kind: 'later', broken: true };
  return { kind: 'safe', broken: false, spare: has('oldkey') };
}

/* ---------- The ratchet ---------- */

/**
 * Which messages open for a thief who takes the key at `stolenAt`.
 * `mixes` are the places where both sides mixed in something fresh. `isRatchet` false means one key for everything.
 */
export function openedBy({ sent, stolenAt, mixes = [], isRatchet = true }) {
  const all = Array.from({ length: sent }, (_, i) => i);
  if (!isRatchet) return all;
  const healedAt = mixes.find((place) => place > stolenAt) ?? Infinity;
  return all.filter((i) => i >= stolenAt && i < healedAt);
}

/* ---------- A week at the vault ---------- */

export const CHESTS = 9;
export const HOURS_A_DAY = 4;

export const WEEK = [
  { day: 'Monday', id: 'plans', news: 'A copy of the shop’s own plans is going round town. It shows everything kept at the counter.' },
  { day: 'Tuesday', id: 'dropped', news: 'A helper dropped the key to chest 4 in the street.' },
  { day: 'Wednesday', id: 'leaver', news: 'Rosa has left to work for a rival. Rosa is still on the vault’s list.' },
  { day: 'Thursday', id: 'ledger', news: 'Monday’s ledger was stolen. It holds every chest key as it was on Monday, wrapped with the master key.' },
  { day: 'Friday', id: 'two', news: 'The keys to chests 2 and 7 are both missing.' },
  { day: 'Saturday', id: 'master', news: 'Someone was seen with a copy of the master key.' },
];

export function newVault({ masterIn = 'counter', keys = 'one' } = {}) {
  return {
    masterIn,
    keys,
    day: 0,
    hours: HOURS_A_DAY,
    master: 1,
    chests: Array.from({ length: CHESTS }, (_, i) => ({ number: i + 1, key: keys === 'one' ? 1 : i + 1, sinceMonday: true, isEmpty: false })),
    nextKey: CHESTS + 1,
    rosaOnList: true,
    thieves: { keys: [], masters: [], hasLedger: false, hasRosa: false },
  };
}

/** The morning's news puts something in the thieves' hands. */
export function startDay(vault) {
  const { thieves } = vault;
  const { id } = WEEK[vault.day];
  const keyOf = (number) => vault.chests[number - 1].key;
  if (id === 'plans' && vault.masterIn === 'counter') thieves.masters.push(vault.master);
  if (id === 'dropped') thieves.keys.push(keyOf(4));
  if (id === 'leaver') thieves.hasRosa = true;
  if (id === 'ledger') thieves.hasLedger = true;
  if (id === 'two') thieves.keys.push(keyOf(2), keyOf(7));
  if (id === 'master') thieves.masters.push(vault.master);
  vault.hours = HOURS_A_DAY;
}

/** Whether the thieves could open this chest tonight, and how. */
export function wayIn(vault, chest) {
  const { thieves } = vault;
  if (chest.isEmpty) return null;
  if (thieves.keys.includes(chest.key)) return 'its key';
  if (thieves.masters.includes(vault.master)) return 'the master key';
  if (thieves.hasRosa && vault.rosaOnList) return 'Rosa';
  // The old master still opens the old ledger, and a chest that kept its Monday key is in there.
  if (thieves.hasLedger && thieves.masters.includes(1) && chest.sinceMonday) return 'Monday’s ledger';
  return null;
}

export const VAULT_COSTS = { reseal: 1, resealAll: 3, master: 2, list: 1 };

export function reseal(vault, number) {
  const chest = vault.chests[number - 1];
  // With one key for everything, everything has to be locked again at once.
  const [cost, chests] = vault.keys === 'one' ? [VAULT_COSTS.resealAll, vault.chests] : [VAULT_COSTS.reseal, [chest]];
  if (vault.hours < cost || chest.isEmpty) return false;
  vault.hours -= cost;
  for (const item of chests) Object.assign(item, { key: vault.nextKey, sinceMonday: false });
  vault.nextKey += 1;
  return true;
}

export function turnMaster(vault) {
  if (vault.hours < VAULT_COSTS.master) return false;
  vault.hours -= VAULT_COSTS.master;
  vault.master += 1;
  // A master key left at the counter is on the plans that are already going round.
  if (vault.masterIn === 'counter' && vault.thieves.masters.length) vault.thieves.masters.push(vault.master);
  return true;
}

export function removeRosa(vault) {
  if (vault.hours < VAULT_COSTS.list || !vault.rosaOnList) return false;
  vault.hours -= VAULT_COSTS.list;
  vault.rosaOnList = false;
  return true;
}

/** Night falls: every chest with a way in is emptied. Returns the ones lost tonight. */
export function nightfall(vault) {
  const lost = vault.chests.map((chest) => ({ chest, by: wayIn(vault, chest) })).filter((item) => item.by);
  for (const { chest } of lost) chest.isEmpty = true;
  vault.day += 1;
  return lost.map(({ chest, by }) => ({ number: chest.number, by }));
}

/* ---------- Ten thieves ---------- */

/** What the learner chooses for each part of the tavern, from weakest to strongest. */
export const DEFENCES = {
  files: {
    name: 'Cellar files',
    options: { base64: 'Base64', wheel: 'Letter wheel', ecb: 'AES in tiles', gcm: 'AES-GCM' },
  },
  passwords: {
    name: 'Passwords',
    options: { plain: 'As written', sha: 'SHA-256', slow: 'Salted and slow' },
  },
  line: {
    name: 'The front door',
    options: { open: 'Plain HTTP', shares: 'Fresh keys only', tls: 'TLS 1.3' },
  },
  messages: {
    name: 'Private notes',
    options: { one: 'One key for all', ratchet: 'A ratchet' },
  },
  updates: {
    name: 'New recipes',
    options: { sum: 'Hash beside it', seal: 'A signature' },
  },
  keys: {
    name: 'Where keys live',
    options: { code: 'In the code', vault: 'In a vault' },
  },
};

export const THIEVES = [
  { name: 'The Reader', plan: 'I’ll read your files. I hear there isn’t even a key.', lesson: 1, part: 'files', stops: ['wheel', 'ecb', 'gcm'], wins: 'Base64 has no key. They read every file aloud.', loses: 'Without the key the files are noise.' },
  { name: 'The Counter', plan: 'Give me one of your files and an hour. I count letters.', lesson: 2, part: 'files', stops: ['ecb', 'gcm'], wins: 'They counted letters and had the setting before the soup was cold.', loses: 'AES leaves no letters to count.' },
  { name: 'The Guesser', plan: 'I’ll try every key your files could have. How many can there be?', lesson: 3, part: 'files', stops: ['ecb', 'gcm'], wins: 'There were hardly any keys to try, so they tried them all.', loses: 'They are still trying AES keys. The stars will burn out first.' },
  { name: 'The Meddler', plan: 'I can’t read your files, so I’ll change a few bytes in one. Would you notice?', lesson: 4, part: 'files', stops: ['gcm'], wins: 'They changed a locked file, and nothing noticed when it was opened.', loses: 'The tag no longer matched, so the changed file was refused.' },
  { name: 'The Table Thief', plan: 'I’m taking your password table home, where I keep a very fast machine.', lesson: 5, part: 'passwords', stops: ['slow'], wins: 'They took the password table and had most of it open within the hour.', loses: 'Each guess is slow and works on one guest only. They gave up on all but the worst passwords.' },
  { name: 'The Listener', plan: 'I’ll sit by the line and write down what goes past. I only listen.', lesson: 6, part: 'line', stops: ['shares', 'tls'], wins: 'They sat on the line and wrote down every password that went by.', loses: 'They heard both halves of the key agreement and still can’t work out the key.' },
  { name: 'The Forger', plan: 'I’ll swap tonight’s recipe for one of mine, and fix whatever is printed beside it.', lesson: 7, part: 'updates', stops: ['seal'], wins: 'They swapped the recipe and the hash beside it. Both matched.', loses: 'They can’t make the brewer’s signature, so the false recipe was thrown out.' },
  { name: 'The Go-between', plan: 'I’ll stand between you and your guests, and play each of you to the other.', lesson: 8, part: 'line', stops: ['tls'], wins: 'They stood in the doorway, pretended to be each side to the other, and read it all.', loses: 'They have no certificate for this name, so the browser refused them.' },
  { name: 'The Patient One', plan: 'I’ve kept every locked note you ever sent. Tonight I steal the key.', lesson: 9, part: 'messages', stops: ['ratchet'], wins: 'They saved every locked note for a year, then stole the one key.', loses: 'They stole today’s key. Every older one was already destroyed.' },
  { name: 'The Code Finder', plan: 'I bought an old laptop. There’s a copy of your program on it.', lesson: 10, part: 'keys', stops: ['vault'], wins: 'The key was in the code, and the code was on an old laptop.', loses: 'The code only says which vault to ask, and the vault said no.' },
];

/** Send all ten at a setup. Each result says who came, whether they got in, and why. */
export function sendThieves(setup) {
  return THIEVES.map((thief) => {
    const isStopped = thief.stops.includes(setup[thief.part]);
    return { ...thief, gotIn: !isStopped, why: isStopped ? thief.loses : thief.wins };
  });
}
