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

/* ---------- Block modes ---------- */

/** ECB: every block is encrypted by itself, so equal blocks stay equal. */
export function encryptEcb(bytes, roundKeys) {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 16) out.set(aesBlock(bytes.slice(i, i + 16), roundKeys), i);
  return out;
}

/** CBC: every block is XORed with the encrypted block before it, and the first one with the IV. */
export function encryptCbc(bytes, roundKeys, iv) {
  const out = new Uint8Array(bytes.length);
  let last = iv;
  for (let i = 0; i < bytes.length; i += 16) {
    last = aesBlock(bytes.slice(i, i + 16).map((byte, j) => byte ^ last[j]), roundKeys);
    out.set(last, i);
  }
  return out;
}

/** Counter mode, the part of AES-GCM that hides the data. Running it twice gives the data back. */
export function encryptCtr(bytes, roundKeys, nonce) {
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

/* ---------- The parts of a TLS handshake ---------- */

/**
 * Which attack gets through when a connection is made with these parts.
 * shares: both sides send a key share made for this connection. rsa: the browser encrypts a key with the server's permanent key instead.
 * certificate: says whose public key it is. signature: made over this connection's messages, with the private key.
 */
export function judgeHandshake(parts) {
  const has = (part) => parts.includes(part);
  if (!has('shares') && !has('rsa')) return { kind: 'read', broken: true };
  // Anyone can copy a certificate. A signature over this connection's key shares proves who holds the private key.
  if (!has('certificate') || (has('shares') && !has('signature'))) return { kind: 'impostor', broken: true };
  if (!has('shares')) return { kind: 'later', broken: true };
  return { kind: 'safe', broken: false };
}

/* ---------- The ratchet ---------- */

/**
 * Which messages open for an attacker who takes the chain key at `stolenAt`.
 * `mixes` are the places where both sides mixed in a new Diffie–Hellman secret. `isRatchet` false means one key for everything.
 */
export function openedBy({ sent, stolenAt, mixes = [], isRatchet = true }) {
  const all = Array.from({ length: sent }, (_, i) => i);
  if (!isRatchet) return all;
  const healedAt = mixes.find((place) => place > stolenAt) ?? Infinity;
  return all.filter((i) => i >= stolenAt && i < healedAt);
}

/* ---------- Envelope encryption ---------- */

export const RECORDS = 9;

/** Nine records. Each has the number of the data key that encrypts it, and the version of the KEK that wraps that key. */
export const newDatabase = ({ isShared = false } = {}) => Array.from({ length: RECORDS }, (_, i) => ({ number: i + 1, dek: isShared ? 1 : i + 1, kek: 1 }));

/** The numbers of the records that one leaked data key opens. */
export const openedByKey = (records, dek) => records.filter((record) => record.dek === dek).map((record) => record.number);

/** A new KEK wraps the data keys again. The data keys stay the same, and so does everything they encrypt. */
export function rotateKek(records, version) {
  for (const record of records) record.kek = version;
}

/** Encrypt one record again with a data key that has never been used. */
export function replaceKey(records, number, version) {
  const unused = Math.max(RECORDS, ...records.map((record) => record.dek)) + 1;
  Object.assign(records[number - 1], { dek: unused, kek: version });
}

/* ---------- Ten attacks on one app ---------- */

/** What can be set for each part of the app, from weakest to strongest. */
export const SETTINGS = {
  files: { name: 'Stored files', options: { base64: 'Base64', caesar: 'Caesar cipher', ecb: 'AES-ECB', gcm: 'AES-GCM' } },
  passwords: { name: 'Passwords', options: { plain: 'Plaintext', sha: 'SHA-256', slow: 'Salt + bcrypt' } },
  connections: { name: 'Connections', options: { http: 'HTTP', shares: 'Key shares only', tls: 'TLS 1.3' } },
  messages: { name: 'Messages', options: { one: 'One key', ratchet: 'Ratchet' } },
  updates: { name: 'App updates', options: { hash: 'SHA-256 hash', signature: 'Signature' } },
  keys: { name: 'Keys', options: { code: 'In the code', kms: 'In a KMS' } },
};

/** One attack per lesson. `works` says why it gets past each setting that doesn't stop it. */
export const ATTACKS = [
  {
    name: 'Reading the files', lesson: 1, part: 'files',
    plan: 'Someone has copied your stored files, and opens one.',
    works: { base64: 'Base64 is an encoding. It has no key, so anyone can decode it.' },
    fails: 'The files are encrypted, so without the key they can’t simply be read.',
  },
  {
    name: 'Frequency analysis', lesson: 2, part: 'files',
    plan: 'Someone counts the letters in your stored files to find the key.',
    works: {
      base64: 'There was no key to find. Base64 can be decoded by anyone.',
      caesar: 'Each letter always became the same other letter, so the most common one gave the key away.',
    },
    fails: 'AES encrypts blocks of 16 bytes, and no letter frequencies survive that.',
  },
  {
    name: 'Brute force', lesson: 3, part: 'files',
    plan: 'Someone tries every possible key on your stored files.',
    works: {
      base64: 'There was no key to try. Base64 can be decoded by anyone.',
      caesar: 'A Caesar cipher has 25 useful keys. Trying them all took less than a second.',
    },
    fails: 'AES has at least 3 × 10³⁸ keys. Trying them all would take far longer than the age of the universe.',
  },
  {
    name: 'Tampering', lesson: 4, part: 'files',
    plan: 'Someone who can’t read your files changes a few bytes in one of them.',
    works: {
      base64: 'Anyone can decode Base64, change it, and encode it again. Nothing noticed.',
      caesar: 'The changed letters decrypted to other letters. Nothing noticed.',
      ecb: 'ECB has no authentication tag, so the changed file decrypted without an error.',
    },
    fails: 'The GCM tag no longer matched, so the changed file was refused.',
  },
  {
    name: 'Password cracking', lesson: 5, part: 'passwords',
    plan: 'Your user table was stolen, and someone runs a dictionary attack on it.',
    works: {
      plain: 'The passwords were stored as plaintext. There was nothing to crack.',
      sha: 'SHA-256 is fast, and there was no salt. One graphics card tried every common password on all users in under a second.',
    },
    fails: 'Each user has a salt, and each guess is slow. Only the most common passwords are still at risk.',
  },
  {
    name: 'Eavesdropping', lesson: 6, part: 'connections',
    plan: 'Someone on the same Wi-Fi records everything your app sends.',
    works: { http: 'HTTP isn’t encrypted. Every password that was sent could be read.' },
    fails: 'Both public keys went past, but the shared secret can’t be calculated from them.',
  },
  {
    name: 'A fake update', lesson: 7, part: 'updates',
    plan: 'Someone replaces your app’s update on the download server, and the hash beside it.',
    works: { hash: 'Anyone can calculate a hash. The fake update came with a new one, and they matched.' },
    fails: 'A valid signature needs your private key. The fake update didn’t have one, so it was refused.',
  },
  {
    name: 'Man in the middle', lesson: 8, part: 'connections',
    plan: 'Someone sits between your users and your server, and answers for both.',
    works: {
      http: 'HTTP doesn’t check who is on the other end. Everything could be read and changed.',
      shares: 'Both sides agreed on a key, but each of them with the attacker. Nothing said whose key share it was.',
    },
    fails: 'The attacker has no certificate for your name and can’t make the signature, so the browser ended the connection.',
  },
  {
    name: 'A key stolen later', lesson: 9, part: 'messages',
    plan: 'Someone has recorded encrypted messages for a year, and now steals the key from a phone.',
    works: { one: 'One key encrypted every message, so the whole year opened at once.' },
    fails: 'The keys of the older messages were deleted long ago. The stolen key doesn’t open them.',
  },
  {
    name: 'A key in the code', lesson: 10, part: 'keys',
    plan: 'A copy of your source code leaks.',
    works: { code: 'The encryption key was in the code, so everything it protected is open.' },
    fails: 'The code contains only the name of a key. The KMS doesn’t let strangers use it.',
  },
];

/** Whether an attack gets past a setup, and why. */
export function runAttack(attack, setup) {
  const why = attack.works[setup[attack.part]];
  return { ...attack, isStopped: !why, why: why || attack.fails };
}
