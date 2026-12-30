import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { describe, test } from 'node:test';
import {
  ALPHABET, DEFENCES, DH_BASE, DH_PRIME, THIEVES, aesBlock, countBits, crackSeconds, expandKey, fitToEnglish, judgeHandshake,
  letterShares, lockCounted, lockTiles, openTile, openedBy, powMod, sendThieves, shiftText,
} from '../public/js/cipher-core.mjs';

/** The labs of the Encryption course are only worth playing if what they show is true. */
describe('What the Encryption labs teach', () => {
  const key = randomBytes(16);
  const roundKeys = expandKey(key);

  test('the letter wheel turns there and back, and the letter counts give its setting away', () => {
    const text = 'THE KEEPER HIDES THE SILVER UNDER THE THIRD STONE BEHIND THE STABLE BEFORE THE EVENING BELL';
    const locked = shiftText(text, [7]);
    assert.notEqual(locked, text);
    assert.equal(shiftText(locked, [-7]), text);
    const fits = Array.from(ALPHABET, (_, shift) => fitToEnglish(letterShares(locked), shift));
    assert.equal(fits.indexOf(Math.max(...fits)), 7);
  });

  test('the ink machine is real AES', () => {
    const block = randomBytes(16);
    const node = createCipheriv('aes-128-ecb', key, null).setAutoPadding(false);
    assert.deepEqual(Buffer.from(aesBlock(block, roundKeys)), node.update(block));
    assert.deepEqual(Buffer.from(openTile(aesBlock(block, roundKeys), roundKeys)), block);
    const flipped = Uint8Array.from(block);
    flipped[0] ^= 1;
    const changed = countBits(aesBlock(block, roundKeys), aesBlock(flipped, roundKeys));
    assert.ok(changed > 30 && changed < 98, `one bit changed ${changed} of 128`);
  });

  test('locking tile by tile repeats itself, and numbering the tiles stops that', () => {
    const picture = new Uint8Array(64);
    const tiles = (bytes) => new Set([0, 16, 32, 48].map((at) => Buffer.from(bytes.slice(at, at + 16)).toString('hex'))).size;
    assert.equal(tiles(lockTiles(picture, roundKeys)), 1);
    assert.equal(tiles(lockCounted(picture, roundKeys, randomBytes(12))), 4);
  });

  test('two strangers reach the same number, and the numbers said out loud are different', () => {
    const [mine, theirs] = [1234n, 56_789n];
    const [said, heard] = [mine, theirs].map((secret) => powMod(DH_BASE, secret, DH_PRIME));
    assert.equal(powMod(heard, mine, DH_PRIME), powMod(said, theirs, DH_PRIME));
    assert.notEqual(said, heard);
  });

  test('salt makes every guest a job of their own, and a slow hash makes each guess cost more', () => {
    const table = { guesses: 1e6, rows: 1000, cost: 0 };
    assert.equal(Math.round(crackSeconds({ ...table, isSalted: true }) / crackSeconds({ ...table, isSalted: false })), 1000);
    assert.ok(crackSeconds({ ...table, isSalted: true, cost: 12 }) > 1e4 * crackSeconds({ ...table, isSalted: true }));
  });

  test('a secure line needs fresh shares and a seal, and nothing less', () => {
    for (const pieces of [[], ['oldkey'], ['share'], ['share', 'homemade'], ['share', 'letter']]) assert.ok(judgeHandshake(pieces).broken, pieces.join(' '));
    assert.ok(!judgeHandshake(['share', 'letter', 'seal']).broken);
  });

  test('a stolen ratchet opens nothing old, and nothing new once fresh paint is mixed in', () => {
    assert.deepEqual(openedBy({ sent: 6, stolenAt: 2 }), [2, 3, 4, 5]);
    assert.deepEqual(openedBy({ sent: 6, stolenAt: 2, mixes: [4] }), [2, 3]);
    assert.deepEqual(openedBy({ sent: 3, stolenAt: 2, isRatchet: false }), [0, 1, 2]);
  });

  test('every thief can be stopped, no thief is stopped by everything, and one setup stops all ten', () => {
    const best = {};
    for (const [part, { options }] of Object.entries(DEFENCES)) {
      const wins = (option) => THIEVES.filter((thief) => thief.part === part && thief.stops.includes(option)).length;
      const names = Object.keys(options);
      best[part] = names.reduce((a, b) => (wins(b) > wins(a) ? b : a));
      for (const thief of THIEVES.filter((item) => item.part === part)) {
        assert.ok(thief.stops.length > 0 && thief.stops.length < names.length, thief.name);
        assert.ok(thief.stops.every((option) => names.includes(option)), thief.name);
      }
    }
    assert.equal(THIEVES.length, 10);
    assert.deepEqual(sendThieves(best).filter((thief) => thief.gotIn).map((thief) => thief.name), []);
  });

  test('the hashes printed in lesson 1 are real', () => {
    const start = (word) => createHash('sha256').update(word).digest('hex').slice(0, 8);
    assert.deepEqual([start('cat'), start('car')], ['77af778b', '2b2961a4']);
  });
});
