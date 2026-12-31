# 📍 Lesson 3 of 10 — Symmetric Encryption & AES

**Symmetric encryption** uses the same key to encrypt and to decrypt. It's fast, and it does nearly all of the real work: files on your phone, rows in a database, and every page you load over HTTPS.

```text
encrypt:  plaintext  + key → ciphertext
decrypt:  ciphertext + key → plaintext
```

It's the same key both times, so whoever has it can read everything.

The most widely used symmetric cipher is **AES**, the Advanced Encryption Standard. It is public, it has been a standard since 2001, and nobody has found a practical way to break it.

## Block ciphers and stream ciphers

Symmetric ciphers come in two kinds.

- A **block cipher** encrypts a fixed number of bytes at a time. AES always takes 16 bytes (128 bits) and returns 16 bytes.
- A **stream cipher** makes a long run of random-looking bytes from the key and XORs it with the data, one byte after another. **ChaCha20** is the common one.

AES is the usual choice where the processor has special instructions for it, which covers nearly all laptops, servers, and phones. ChaCha20 is a good alternative on small devices without them.

## Inside one AES block

AES writes the 16 bytes into a grid of 4 × 4, called the **state**. Then it repeats the same four steps in **rounds**: 10 rounds for a 128-bit key, 14 for a 256-bit key.

| Step | What it does | What it's for |
|---|---|---|
| **SubBytes** | Replaces each byte using a fixed table, the S-box | Breaks any simple relation between input and output |
| **ShiftRows** | Moves row 2 by one place, row 3 by two, row 4 by three | Spreads bytes across the columns |
| **MixColumns** | Blends the four bytes of each column | Spreads each byte down its column |
| **AddRoundKey** | XORs the state with part of the key | Makes the result depend on the secret |

Each round uses its own **round key**, which AES calculates from your key. The last round leaves out MixColumns.

Only AddRoundKey involves a secret. The other three steps are completely public, just as Kerckhoffs's principle asks. To decrypt, AES runs the opposite steps in the opposite order.

The lab runs real AES on one block. Change a letter, step through the rounds, and take a step out to see what it was doing.

```sandbox
type: crypto-aes-avalanche
```

## Confusion, diffusion, and the avalanche effect

Those four steps give a cipher two properties it can't do without:

- **Confusion** hides how the ciphertext relates to the key. SubBytes does this.
- **Diffusion** spreads each input byte over the whole output. ShiftRows and MixColumns do this together.

After two rounds, one changed byte has reached all 16. After ten, about half of the 128 output bits are different, and it looks random which ones. This is the **avalanche effect**. It means that two almost identical messages give two ciphertexts with nothing in common, so the letter counting from lesson 2 has nothing to work with.

## How long should a key be?

Every extra bit doubles the number of keys. That is why the numbers get out of reach so quickly.

| Key | Possible keys | Verdict |
|---|---|---|
| DES, 56 bits | 7 × 10¹⁶ | Broken. Can be searched in about a day. |
| AES-128 | 3 × 10³⁸ | Safe |
| AES-256 | 1 × 10⁷⁷ | Safe, with room to spare |

The 128 and 256 are the length of the *key*. The block is 16 bytes in both.

Those numbers count only if the key is random. A key made from the text `summer2026` can be found in seconds, because attackers try words and years first. So let the computer make it:

```js
import {
  randomBytes, scryptSync,
} from 'node:crypto';

// A new random key
const key = randomBytes(32);

// A key from a password, made slowly
const salt = randomBytes(16);
const fromPassword =
  scryptSync(password, salt, 32);
```

`scrypt` turns a password into a proper 32-byte key, and takes its time over it so that guessing is expensive. Lesson 5 explains how.

## What AES leaves to you

AES solves one problem: turning 16 bytes into 16 unreadable bytes. Three others remain, and the next lessons take them one by one.

- **Longer messages.** Real data is longer than 16 bytes, and how you handle the blocks matters as much as the cipher. That is lesson 4.
- **Changes.** AES alone doesn't notice if someone altered the ciphertext. That is lesson 4 too.
- **Sharing the key.** Both sides need the same key before they can start. That is lesson 6.

```quiz
title: How AES works

# pick
Which step of AES makes the result depend on your key?
- SubBytes | Its table is public and the same for everybody.
- MixColumns | It's a fixed calculation, with nothing secret in it.
* AddRoundKey | It XORs the state with key material. Without it, anyone could run AES backwards.

# pick
Someone builds a version of AES without ShiftRows and MixColumns. What goes wrong?
- The key shows up in the ciphertext | The key is still XORed in and mixed by the S-box.
* Each output byte depends on only one input byte | So an attacker can work on 16 tiny ciphers of one byte each, instead of one large one.
- Decryption no longer works | Every step that's left can still be reversed.

# guess
A computer tries a trillion AES-128 keys every second. To try them all, how many times the age of the universe would it need?
scale: 1 to 1000000000000000 log
unit: times
answer: 780000000
within: 1000
= About 780 million times. Attackers don't search for AES keys. They look for keys that were badly made or badly stored.

# pick
What is twice as long in AES-256 as in AES-128?
- The block | It's 16 bytes in both.
* The key | 256 bits instead of 128. The rounds go from 10 to 14.
- The ciphertext | It depends on the message, not on the key.

# line
This code runs without errors. Which line makes the encryption weak?
| const nonce = randomBytes(12);
> const key = Buffer.from('summer2026summer2026summer2026ab');
| const c = createCipheriv('aes-256-gcm', key, nonce);
| const out = c.update(message);
= It has the right length, 32 bytes, but it's a word and a year written three times. Use `randomBytes(32)`, or put a password through scrypt.
```
