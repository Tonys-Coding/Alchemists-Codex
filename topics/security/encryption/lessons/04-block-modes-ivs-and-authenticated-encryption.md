# 📍 Lesson 4 of 10 — Block Modes, IVs & Authenticated Encryption

AES encrypts exactly 16 bytes. A message is almost never exactly 16 bytes, so something has to say how the blocks fit together. That something is the **mode of operation**, and choosing the wrong one makes perfectly good AES useless.

A good mode has to do two jobs. It must hide patterns, and it must notice changes.

## Four modes, side by side

Here `E` means "encrypt one block with AES and the key", `P1` is the first plaintext block, `C1` the first ciphertext block, and `⊕` is XOR.

```text
ECB  C1 = E(P1)
     C2 = E(P2)

CBC  C1 = E(P1 ⊕ IV)
     C2 = E(P2 ⊕ C1)

CTR  C1 = P1 ⊕ E(nonce, 1)
     C2 = P2 ⊕ E(nonce, 2)

GCM  like CTR, plus a tag
```

**ECB** (Electronic Codebook) encrypts every block by itself. Equal plaintext blocks give equal ciphertext blocks, so repeated data stays visible as repeated data. Encrypt a picture this way and you can still see what's in it. Never use ECB for messages.

**CBC** (Cipher Block Chaining) mixes each block with the previous ciphertext block before encrypting. Equal blocks now come out different. The first block has no previous one, so it uses a random starting value, the **IV** (initialization vector).

**CTR** (counter mode) never encrypts your data with AES directly. It encrypts a counter, 1, 2, 3 and so on, together with a value called a **nonce**. The results form a stream of random-looking bytes, the **keystream**, which is XORed with the plaintext. That turns a block cipher into a stream cipher.

**GCM** (Galois/Counter Mode) is CTR with a built-in check for changes. It's the one to use, and the rest of this lesson explains why.

## The nonce: public, but never repeated

A nonce is a "number used once". For AES-GCM it is 12 bytes long. People often get its rules backwards:

- **It isn't secret.** You store it or send it next to the ciphertext, because the receiver needs it.
- **It must be new for every message** encrypted with the same key.

The second rule has no exceptions. The same key and the same nonce give the same keystream. That is the one-time pad used twice, from lesson 2: XOR the two ciphertexts, the keystream cancels out, and two plaintexts are left mixed together. In GCM it's even worse, because an attacker can also work out how to forge messages.

The simplest way to follow the rule is 12 fresh random bytes for each message. With random nonces, change the key before you reach about 4 billion messages. After that, the chance that two of them are equal is no longer small enough.

## Hidden doesn't mean unchanged

Encryption by itself doesn't stop anyone from *editing* the ciphertext. In CTR mode, flipping one bit of the ciphertext flips exactly the same bit of the plaintext:

```text
before   amount=100
         flip one bit of the
         ciphertext, without the key
after    amount=900
```

The attacker can't read the message, but they often know its layout, and that's enough. This is **bit flipping**. CBC has a similar weakness. There, a server that reports whether the decrypted padding was valid can be tricked into revealing the whole message, one byte at a time. That is a **padding oracle** attack.

So the second job is as important as the first. Data being unchanged is called **integrity**.

## Authenticated encryption: the tag

**Authenticated encryption** hides the data and detects changes in one step. You'll see it called AEAD in documentation. AES-GCM and ChaCha20-Poly1305 are the two common choices.

While encrypting, GCM calculates a 16-byte **tag** from the key and every byte of the ciphertext. When decrypting, it calculates the tag again. If they differ by a single bit, it refuses, and you get an error instead of data.

You can also hand it **additional authenticated data**, or AAD. This part isn't encrypted, but it is covered by the tag. A good use is the ID of the user or record that the ciphertext belongs to. Then nobody can move one user's encrypted data into another user's row without the check failing.

The lab encrypts a picture that you draw. You can switch between modes, reuse a nonce, and change the ciphertext with and without a tag.

```sandbox
type: crypto-ecb-vs-gcm
```

## AES-256-GCM in Node

```js
import {
  createCipheriv, createDecipheriv,
  randomBytes,
} from 'node:crypto';

function encrypt(text, key, userId) {
  const nonce = randomBytes(12);
  const c = createCipheriv(
    'aes-256-gcm', key, nonce);
  c.setAAD(Buffer.from(userId));
  const data = Buffer.concat([
    c.update(text, 'utf8'), c.final(),
  ]);
  const tag = c.getAuthTag();
  return { nonce, data, tag };
}

function decrypt(box, key, userId) {
  const d = createDecipheriv(
    'aes-256-gcm', key, box.nonce,
    { authTagLength: 16 });
  d.setAAD(Buffer.from(userId));
  d.setAuthTag(box.tag);
  return Buffer.concat([
    d.update(box.data), d.final(),
  ]).toString('utf8');
}
```

You store three things together: the nonce, the ciphertext, and the tag. None of them is secret. `d.final()` is where the tag gets checked, and it throws an error if anything was changed. Don't use what `d.update()` returned before that check has passed.

| Mode | Hides patterns | Detects changes | Use it? |
|---|---|---|---|
| ECB | No | No | Never for messages |
| CBC | Yes | No | Only in old systems, with an HMAC added |
| CTR | Yes | No | Not on its own |
| **GCM** | Yes | Yes | Yes, this is the default |

```quiz
title: Modes, nonces, and tags

# pick
A database column is encrypted with AES in ECB mode. What can someone learn without the key?
- Nothing, because AES is unbroken | AES is, but ECB uses it in a way that shows repetition.
* Which rows contain the same value | Equal blocks give equal ciphertext. In a column of diagnoses or salaries, that says a lot.
- The first 16 bytes of every value | ECB doesn't show any plaintext directly.

# line
This function encrypts messages with AES-256-GCM. Which line has to change?
| const key = loadKey();
> const nonce = Buffer.alloc(12);
| const c = createCipheriv('aes-256-gcm', key, nonce);
| const data = c.update(text);
| c.final();
= `Buffer.alloc(12)` is 12 zeros, the same nonce for every message. Use `randomBytes(12)`.

# pick
You send the nonce next to the ciphertext, without encrypting it. Is that a problem?
- Yes, it's half of the key | The nonce is not part of the key, and the key alone keeps the secret.
- Yes, unless the connection uses HTTPS | It's safe to show the nonce to anyone, over any connection.
* No, as long as each one is used once | The receiver needs it to decrypt. It has to be unique, not secret.

# pick
One bit of a stored AES-GCM ciphertext gets changed. What does decryption return?
- The text with one wrong character | That is what CTR would do, because it has no tag.
- 16 bytes of nonsense, and the rest intact | That is closer to how CBC behaves.
* An error, and no text at all | The tag no longer matches, so GCM refuses.

# pick
back: 2
Which mistake from lesson 2 is repeated when a nonce is used twice with the same key?
- A keyspace that is too small | The key is as long as ever. Nobody has to guess it.
* Using a one-time pad for two messages | Same key and nonce, same keystream. XOR the two ciphertexts and it cancels out.
- Keeping the method secret | AES-GCM is completely public, and that's fine.
```
