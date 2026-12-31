import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { describe, test } from 'node:test';
import {
  ALPHABET, ATTACKS, DH_BASE, DH_PRIME, RECORDS, SETTINGS, aesBlock, countBits, crackSeconds, encryptCbc, encryptCtr, encryptEcb, expandKey, fitToEnglish,
  judgeHandshake, letterShares, newDatabase, openedBy, openedByKey, powMod, replaceKey, rotateKek, runAttack, shiftText,
} from '../public/js/cipher-core.mjs';
import { KEYWORDS, MESSAGES } from '../public/js/lab-letters.mjs';

/** The labs of the Encryption course are only worth playing if what they show is true. */
describe('What the Encryption labs teach', () => {
  const key = randomBytes(16);
  const roundKeys = expandKey(key);

  /** The key that makes a ciphertext look most like English. */
  const likeliest = (text, part) => {
    const fits = Array.from(ALPHABET, (_, shift) => fitToEnglish(letterShares(text, part), shift));
    return fits.indexOf(Math.max(...fits));
  };

  test('letter frequencies give away every key in the lab, also the letters of a repeated key', () => {
    const [, , counted, repeated] = MESSAGES;
    for (let key = 1; key < 26; key += 1) {
      const ciphertext = shiftText(counted, [key]);
      assert.equal(shiftText(ciphertext, [-key]), counted);
      assert.equal(likeliest(ciphertext), key, `key ${key}`);
    }
    for (const word of KEYWORDS) {
      const keys = [...word].map((letter) => ALPHABET.indexOf(letter));
      const ciphertext = shiftText(repeated, keys);
      assert.deepEqual(keys.map((_, from) => likeliest(ciphertext, { every: keys.length, from })), keys, word);
    }
  });

  test('the AES in the labs is real AES', () => {
    const block = randomBytes(16);
    const node = createCipheriv('aes-128-ecb', key, null).setAutoPadding(false);
    assert.deepEqual(Buffer.from(aesBlock(block, roundKeys)), node.update(block));
    const flipped = Uint8Array.from(block);
    flipped[0] ^= 1;
    const changed = countBits(aesBlock(block, roundKeys), aesBlock(flipped, roundKeys));
    assert.ok(changed > 30 && changed < 98, `one bit changed ${changed} of 128`);
  });

  test('the block modes give the same bytes as Node, and only ECB repeats itself', () => {
    const picture = new Uint8Array(64);
    const iv = randomBytes(16);
    const nonce = randomBytes(12);
    const node = (name, start) => createCipheriv(name, key, start).setAutoPadding(false).update(picture);
    const ecb = Buffer.from(encryptEcb(picture, roundKeys));
    const cbc = Buffer.from(encryptCbc(picture, roundKeys, iv));
    const ctr = Buffer.from(encryptCtr(picture, roundKeys, nonce));
    assert.deepEqual(ecb, node('aes-128-ecb', null));
    assert.deepEqual(cbc, node('aes-128-cbc', iv));
    assert.deepEqual(ctr, createCipheriv('aes-128-gcm', key, nonce).update(picture));
    const different = (bytes) => new Set([0, 16, 32, 48].map((at) => bytes.toString('hex', at, at + 16))).size;
    assert.deepEqual([ecb, cbc, ctr].map(different), [1, 4, 4]);
  });

  test('Diffie–Hellman gives both sides the same secret, and neither public value is it', () => {
    const [mine, theirs] = [1234n, 56_789n];
    const [said, heard] = [mine, theirs].map((secret) => powMod(DH_BASE, secret, DH_PRIME));
    assert.equal(powMod(heard, mine, DH_PRIME), powMod(said, theirs, DH_PRIME));
    assert.ok(![said, heard].includes(powMod(heard, mine, DH_PRIME)));
  });

  test('a salt makes every user a job of their own, and a slow hash makes each guess cost more', () => {
    const table = { guesses: 1e6, rows: 1000, cost: 0 };
    assert.equal(Math.round(crackSeconds({ ...table, isSalted: true }) / crackSeconds({ ...table, isSalted: false })), 1000);
    assert.ok(crackSeconds({ ...table, isSalted: true, cost: 12 }) > 1e4 * crackSeconds({ ...table, isSalted: true }));
  });

  test('a handshake is safe with key shares, a certificate, and a signature, and with nothing less', () => {
    const outcomes = {
      read: [[], ['certificate'], ['certificate', 'signature']],
      impostor: [['rsa'], ['shares'], ['shares', 'certificate'], ['shares', 'signature'], ['rsa', 'shares', 'certificate']],
      later: [['rsa', 'certificate'], ['rsa', 'certificate', 'signature']],
      safe: [['shares', 'certificate', 'signature']],
    };
    for (const [kind, sets] of Object.entries(outcomes)) {
      for (const parts of sets) assert.deepEqual(judgeHandshake(parts), { kind, broken: kind !== 'safe' }, parts.join(' '));
    }
  });

  test('a stolen chain key opens nothing old, and nothing new after new Diffie–Hellman keys', () => {
    assert.deepEqual(openedBy({ sent: 6, stolenAt: 2 }), [2, 3, 4, 5]);
    assert.deepEqual(openedBy({ sent: 6, stolenAt: 2, mixes: [4] }), [2, 3]);
    assert.deepEqual(openedBy({ sent: 3, stolenAt: 2, isRatchet: false }), [0, 1, 2]);
  });

  test('one key per record keeps a leak small, and rotating the KEK doesn’t undo one', () => {
    assert.equal(openedByKey(newDatabase({ isShared: true }), 1).length, RECORDS);
    const records = newDatabase();
    assert.deepEqual(openedByKey(records, 4), [4]);
    rotateKek(records, 2);
    assert.ok(records.every((record) => record.kek === 2));
    assert.deepEqual(openedByKey(records, 4), [4]);
    replaceKey(records, 4, 2);
    assert.deepEqual(openedByKey(records, 4), []);
    assert.equal(new Set(records.map((record) => record.dek)).size, RECORDS);
  });

  test('the final challenge has one attack for each lesson, and one setup stops them all', () => {
    assert.deepEqual(ATTACKS.map((attack) => attack.lesson), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const choose = (at) => Object.fromEntries(Object.entries(SETTINGS).map(([part, { options }]) => [part, Object.keys(options).at(at)]));
    for (const attack of ATTACKS) {
      const options = Object.keys(SETTINGS[attack.part].options);
      assert.ok(Object.keys(attack.works).every((option) => options.includes(option)), attack.name);
      assert.equal(runAttack(attack, choose(0)).isStopped, false, attack.name);
      assert.equal(runAttack(attack, choose(-1)).isStopped, true, attack.name);
    }
  });

  test('the hashes printed in lesson 1 are real', () => {
    const start = (word) => createHash('sha256').update(word).digest('hex').slice(0, 8);
    assert.deepEqual([start('hello'), start('hellp')], ['2cf24dba', 'fdd7585e']);
  });
});
