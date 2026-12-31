# 📍 Lesson 5 of 10 — Cryptographic Hashing, Salts & HMAC

Lesson 1 introduced hashing: any input goes in, and a short fingerprint of fixed size comes out. This lesson covers what makes a hash function safe to rely on, and the two jobs where people use it wrongly most often: storing passwords and checking messages.

## What a cryptographic hash guarantees

| Property | Meaning |
|---|---|
| **Deterministic** | The same input always gives the same hash. |
| **One-way** | From a hash, you can't work out an input. |
| **Avalanche effect** | Change one bit of input, and about half the output bits change. |
| **Collision resistant** | Nobody can find two different inputs with the same hash. |

The last one needs a closer look. A **collision** is two inputs with the same hash. Collisions must exist, because there are endless inputs and only so many 32-byte results. What counts is that nobody can *find* one.

For two older functions, people can. **MD5** and **SHA-1** are both broken in this way: someone can prepare a harmless file and a harmful one with the same hash. Use **SHA-256**, SHA-3, or BLAKE3.

## Why passwords need something else

Suppose you store `sha256(password)` for each user, and the table is stolen. Hashes can't be reversed, so are the passwords safe?

No, because the attacker doesn't reverse anything. They hash a list of common passwords and look for matches. That is a **dictionary attack**. SHA-256 was designed to be fast, and one graphics card calculates about 22 billion of these hashes per second. A list of 14 million common passwords takes less than a thousandth of a second.

Two changes fix this, and you need both.

**A salt** is a random value, different for every user, that is mixed into the password before hashing. You store it next to the hash, because it isn't secret. It has two effects:

- Two users with the same password get different hashes.
- Every guess has to be calculated again for each user. Lists of hashes prepared in advance, called **rainbow tables**, become useless.

**A slow hash** makes each guess expensive. Password hash functions repeat their work many thousands of times, and the good ones also need a lot of memory, which graphics cards can't supply for thousands of guesses at once. You set the amount of work, called the **cost**, so that one login takes about a quarter of a second. Your users don't notice. Someone with billions of guesses to make certainly does.

## Storing a password correctly

Use a function made for the job. **Argon2id** is the first choice today, and **scrypt** and **bcrypt** are fine too. Scrypt comes with Node:

```js
import {
  randomBytes, scryptSync,
  timingSafeEqual,
} from 'node:crypto';

const cost = {
  N: 2 ** 17, r: 8, p: 1,
  maxmem: 2 ** 28,
};

function save(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(
    password, salt, 32, cost);
  return { salt, hash };
}

function check(password, saved) {
  const hash = scryptSync(
    password, saved.salt, 32, cost);
  return timingSafeEqual(
    hash, saved.hash);
}
```

To check a login, you hash what the user typed with the stored salt, and compare. The password itself is never saved anywhere.

A slow hash buys time, but it can't rescue `password123`. That one falls within the first few guesses at any speed.

## HMAC: a hash that needs a key

A plain hash tells you that data has changed *by accident*. It can't tell you that someone changed it on purpose, because whoever changes the message can simply calculate a new hash to go with it.

**HMAC** mixes a secret key into the hash. Only someone with the key can calculate the right value, so a matching HMAC proves two things: the message is unchanged, and it came from someone who has the key.

```text
SHA-256(message)    anyone can
HMAC(key, message)  only with the key
```

You'll meet it in **webhooks**. A payment service sends your server a message saying "order 42 is paid". Anyone could send that. So the service adds an HMAC made with a secret you share, and your server calculates it again before believing the message.

```js
import {
  createHmac, timingSafeEqual,
} from 'node:crypto';

function isGenuine(body, mac, secret) {
  const ours =
    createHmac('sha256', secret)
      .update(body).digest();
  const theirs =
    Buffer.from(mac, 'hex');
  return theirs.length === ours.length
    && timingSafeEqual(theirs, ours);
}
```

Two details in there are easy to get wrong:

- **Use HMAC, not `sha256(secret + message)`.** SHA-256 works through its input in order, so someone who knows that hash can continue it and add text to the end, without knowing the secret. This is a **length-extension attack**, and HMAC is built to prevent it.
- **Use `timingSafeEqual`, not `===`.** An ordinary comparison stops at the first difference. An attacker who measures the response times can learn how many bytes were right. `timingSafeEqual` always takes the same time.

## Try both attacks

In the lab, you run a dictionary attack on a stolen password table, then add the salt and the cost and watch the numbers change. After that you forge a message that is protected by a plain hash, and try the same against an HMAC.

```sandbox
type: crypto-hash-salt-hmac
```

## Which function for which job

| Job | Use | Not |
|---|---|---|
| Check that a file is intact | SHA-256 | MD5, SHA-1 |
| Store passwords | Argon2id, scrypt, bcrypt | SHA-256, even with a salt |
| Check a message from someone who shares a key with you | HMAC-SHA256 | `sha256(key + message)` |
| Turn a password into an encryption key | Argon2id, scrypt | One round of any fast hash |

```quiz
title: Hashes under attack

# pick
A site stores `sha256(salt + password)` with a random salt for each user. What is still missing?
- The salt should be kept secret | A salt works even when the attacker can see it.
* The hash is too fast | The salt means attacking one user at a time, but at 22 billion guesses a second, each one still takes very little time.
- SHA-256 should be replaced by SHA-512 | That is fast as well. A longer result doesn't slow down guessing.

# pick
In a stolen table, two users have exactly the same password hash. What does that tell you?
* Same password, and no salt per user | With a salt for each user, equal passwords would give different hashes.
- The hash function has a collision | Finding one by accident is practically impossible with a modern hash.
- The two accounts belong to one person | Maybe, but many people simply choose the same password.

# guess
A 10-letter password of random lowercase letters is stored as plain SHA-256. How many hours does one graphics card need to try them all?
scale: 1 to 1000000 log
unit: hours
answer: 1.8
within: 5
= Under two hours: 141 trillion passwords at 22 billion a second. With a slow hash at 1,000 guesses a second, it would take about 4,500 years.

# pick
A server checks downloads by comparing them with a SHA-256 hash stored in the same folder. An attacker gets into the folder and swaps a file. Does the check catch it?
- Yes, the hash no longer fits the file | It would, if the attacker left the hash alone.
* No, they can replace the hash too | A plain hash has no secret in it, so anyone can calculate one for the new file.
- Yes, because SHA-256 has no known collisions | True, but no collision is needed here.

# line
This webhook check works, but it leaks information. Which line?
| const mac = createHmac('sha256', secret);
| const expected = mac.update(body).digest('hex');
> if (received === expected) {
|   await markAsPaid(order);
| }
= `===` stops at the first character that differs, and the time it takes gives away how much was right. Compare with `timingSafeEqual`.
```
