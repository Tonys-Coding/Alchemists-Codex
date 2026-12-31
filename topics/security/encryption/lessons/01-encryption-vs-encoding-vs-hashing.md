# 📍 Lesson 1 of 10 — Encryption vs. Encoding vs. Hashing

All three take readable data and turn it into something that looks like nonsense. They do it for different reasons, and only one of them keeps a secret.

| | Encoding | Hashing | Encryption |
|---|---|---|---|
| **Goal** | Change the format | Identify data | Keep data secret |
| **Needs a key** | No | No | Yes |
| **Can be reversed** | Yes, by anyone | No | Yes, with the key |
| **Output length** | Grows with the input | Always the same | Grows with the input |
| **Examples** | Base64, hex, URL encoding | SHA-256, Argon2id | AES-GCM, ChaCha20 |

## Encoding: a new format

**Encoding** rewrites data in a different set of characters by following a public rule. The point is to get data safely through a system that only accepts certain characters.

**Base64** is the one you'll see most. It turns any bytes into 64 harmless characters: letters, digits, `+`, and `/`. Every 3 bytes become 4 characters, so the result is about a third longer. If the last group is short, `=` fills the gap.

```js
const coded = Buffer.from('hello')
  .toString('base64');
// 'aGVsbG8='

Buffer.from(coded, 'base64')
  .toString();
// 'hello'
```

Decoding needed no password and no key. That is why Base64 gives no protection at all. It's used to put an image inside JSON, to attach a file to an email, or to carry a login token in a web address.

```bet
A login token called a JWT contains the part `eyJ1c2VyIjoiYWRhIiwiYWdlIjozMX0=`. Who can read what it says?
- Only the server that created it | Nothing was locked. The server only wrote some JSON as Base64.
* Anyone who has the token | It decodes to `{"user":"ada","age":31}`. A JWT also carries a signature, which stops people changing it, but not reading it.
- Only the user it belongs to | The text reads the same for everyone who decodes it.
```

## Hashing: a fingerprint

A **hash function** takes data of any size and calculates a short result of fixed size, called a **hash** or digest. **SHA-256** always returns 32 bytes, whether you give it one letter or a whole movie.

```js
import crypto from 'node:crypto';

const hash = (text) =>
  crypto.createHash('sha256')
    .update(text).digest('hex');

hash('hello'); // 2cf24dba5fb0…
hash('hellp'); // fdd7585e08c4…
```

Two things make it useful. The same input always gives the same hash, and a tiny change to the input gives a completely different one. So by comparing two short hashes, you know whether two large files are identical.

It is also **one-way**. The original isn't hidden inside those 32 bytes, so there is nothing to decode. All anyone can do is hash a guess and compare.

## Encryption: secret without the key

**Encryption** makes data unreadable to everyone who doesn't have the key. These four words come back in every lesson:

- **Plaintext** is the original, readable data.
- **Ciphertext** is the unreadable result.
- A **key** is a secret value, usually 16 or 32 random bytes.
- **Decryption** turns ciphertext back into plaintext, using the key.

```js
import {
  createCipheriv, randomBytes,
} from 'node:crypto';

const key = randomBytes(32);
const nonce = randomBytes(12);

const aes = createCipheriv(
  'aes-256-gcm', key, nonce);
const secret = Buffer.concat([
  aes.update('hello'), aes.final(),
]);
```

The `nonce` is an extra random value, which lesson 4 explains. For now, notice what's new compared with the two code samples above: there is a `key`, and without it `secret` can't be turned back into `hello`.

Keeping data unreadable to outsiders is called **confidentiality**. It matters in two places: **in transit**, while data crosses a network, and **at rest**, while it sits in a database or on a disk.

## See the difference

In the lab, one message goes through all three at the same time. Change a letter and compare what happens to each result, then try to get the message back.

```sandbox
type: crypto-three-pillars
```

## Choosing between them

Ask two questions. Does it have to stay secret? Do you need the original back?

| You want to | Use | Because |
|---|---|---|
| Put a photo inside JSON | Encoding | It isn't a secret. It only has to fit. |
| Check that a download is complete | Hashing | You compare fingerprints and never reverse them. |
| Store a password | Hashing | You compare it at login and never need it back. |
| Store a token for another service | Encryption | You have to send the original later. |
| Send a card number | Encryption | The receiver needs it, and nobody else may see it. |

Passwords are the case people get wrong. If you encrypt them, there is a key somewhere that turns all of them back into plaintext at once. With hashes there is no such key. Passwords do need a special, slow kind of hash, and lesson 5 covers it.

One warning about hashes: "can't be reversed" doesn't mean "can't be guessed". There are only about 10 billion ten-digit phone numbers, and a graphics card can hash all of them in under a second. A plain hash hides nothing when the list of possible inputs is short.

```quiz
title: Encoding, hashing, or encryption?

# pick
A shop stores card numbers as `NDExMSAxMTExIDExMTEgMTExMQ==`. What has it done?
- Encrypted them with a weak key | No key was involved, weak or strong.
* Encoded them | It's Base64, and any decoder turns it back into 4111 1111 1111 1111.
- Hashed them | A SHA-256 hash is always the same length, and it can't be turned back. This can.

# pick
A diary app has to show you your own entries again tomorrow, and nobody else may read them. How should it store them?
- As SHA-256 hashes | Then the entries are gone. Nothing turns a hash back into text.
- As Base64 in a private folder | Anyone who gets into that folder can decode every entry.
* Encrypted with a key | The app gets the text back with the key. Without the key, the stored data is unreadable.

# guess
How long is the SHA-256 hash of a 4 GB movie?
scale: 1 to 4000000000 log
unit: bytes
answer: 32
within: 3
= Always 32 bytes, whatever goes in. That is also why a hash can't be decoded: 4 GB of movie doesn't fit in 32 bytes.

# pick
A company replaces customers' phone numbers with their SHA-256 hashes and shares the list. Why can the numbers still be found?
- SHA-256 can be decoded with enough computing power | There is nothing to decode. The number isn't in there.
* There are few enough phone numbers to hash them all | Hash every possible number once, and look up each entry. One-way only helps when guessing is hopeless.
- Hashes of numbers are shorter than hashes of text | Every SHA-256 hash is 32 bytes long.

# line
One of these lines leaves a secret readable. Which one?
| const h = await argon2.hash(password);
> const t = Buffer.from(apiKey).toString('base64');
| const page = encrypt(diary, key);
| await db.save({ h, t, page });
= Base64 has no key, so whoever sees the table can read the API key. The password was hashed and the diary was encrypted.
```
