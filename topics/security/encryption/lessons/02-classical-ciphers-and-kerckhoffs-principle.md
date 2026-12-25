# 📍 Lesson 2 of 10 — Classical Ciphers & Kerckhoffs's Principle

**Recap:** Last lesson we separated **encoding** (reversible, no key), **hashing** (one-way fingerprint), and **encryption** (reversible only with a secret key).

## Definition & Framing

A **classical cipher** is a pre-computer encryption method that operates on individual letters or words—such as shifting letters forward in the alphabet (**substitution**) or rearranging their positions (**transposition**). **Kerckhoffs's Principle** (1883) states that a cryptosystem must remain secure even if everything about the system—except the **secret key**—is completely public knowledge.

Studying classical ciphers is not a history detour; it is the fastest way to understand *how attackers actually break encryption* and why modern cryptography rejects "security through obscurity."

## Deep Explanation

### 1. Substitution: The Caesar Cipher & Frequency Analysis

Julius Caesar shifted every letter by `3` places (`A → D`, `B → E`, `C → F`). Here, the **algorithm** is "shift by `k`," and the **key** is `k = 3`.

![Caesar Cipher alphabet left-shift-of-3 diagram (Wikimedia Commons, Public Domain)](assets/wikimedia/Caesar_cipher_left_shift_of_3.svg)

> **How to read this diagram:** Trace any plaintext letter on the top row (like `E`) straight down the arrow to its shifted ciphertext letter (`B` for a left shift of 3). Because the entire alphabet shifts by one fixed offset, every single occurrence of `E` maps to the exact same output letter.

![English letter frequency fingerprint showing why monoalphabetic substitution ciphers break](assets/frequency-analysis.svg)

Why does Caesar fail in under a second?
- **Tiny keyspace:** There are only `25` non-trivial shifts. An attacker tries all 25 (**brute-force attack**) and reads the one that looks like English.
- Even if you upgrade to a **monoalphabetic substitution cipher** (mapping each of the 26 letters to any permutation—`26! ≈ 4 × 10^26` possible keys!), it *still* collapses in minutes using **frequency analysis**. In English, `E`, `T`, `A`, `O`, `I`, `N` appear far more often than `Q`, `Z`, `X`. Because the same plaintext letter always turns into the same ciphertext letter, the statistical fingerprint of the language leaks straight through the ciphertext.

### 2. Polyalphabetic Ciphers: The Vigenère Idea

The **Vigenère cipher** tried to hide letter frequencies by using a repeating keyword (e.g., `KEY`) so the first letter shifts by `K`, the second by `E`, the third by `Y`, then repeats. Now the same plaintext letter `E` encrypts to different letters depending on its position.

Yet Vigenère still breaks: once an attacker discovers the keyword's length (by measuring distances between repeated ciphertext chunks), they split the ciphertext into `L` separate Caesar ciphers and run frequency analysis on each slice!

### 3. The Unbreakable Extreme: The One-Time Pad (OTP)

What if the key is:
1. **Truly random**,
2. **At least as long as the message**, and
3. **Never reused**?

That is a **One-Time Pad**—mathematically proven by Claude Shannon (1949) to have **perfect secrecy**. Every possible plaintext of the same length is equally likely given the ciphertext.

Why don't we use OTP for HTTPS? Because securely sharing a 10 GB truly random key before downloading a 10 GB movie is impractical! Modern encryption (AES, ChaCha20) is engineered to *approximate* a one-time pad using a short 128- or 256-bit key.

```diagram-flow
Secret Algorithm (Obscurity) -> Leaks or Reverse-Engineered -> Total Collapse | Public Algorithm (AES) + Secret Key -> Rotate Key If Leaked -> System Survives
caption: Kerckhoffs's Principle: assume the attacker has your source code; put all secrecy in the key
```

### 4. Kerckhoffs's Principle in Modern Engineering

When companies try to invent a "secret proprietary scramble function" and hide the code (**security through obscurity**), they violate Kerckhoffs's Principle:
- Code leaks through decompilers, mobile app bundles, disgruntled employees, or side-channel analysis.
- Changing a broken algorithm deployed across millions of devices takes years; rotating a leaked key takes seconds.
- That is why **AES**, **SHA-256**, and **TLS 1.3** are 100% open, peer-reviewed specifications attacked by mathematicians worldwide for decades.

| Cipher Era | Keyspace | Main Weakness | Lesson for Modern Crypto |
|---|---|---|---|
| **Caesar Cipher** | 25 keys | Instant brute force | Keys need massive entropy (`>= 128` bits) |
| **Simple Substitution** | `4 × 10^26` keys | Letter frequency leaks | Ciphertext must destroy statistical patterns (**confusion & diffusion**) |
| **Vigenère** | Keyword-dependent | Repeating key period | Never reuse a keystream across positions |
| **One-Time Pad** | Message length | Key distribution & zero reuse | Inspired modern stream ciphers & nonces |

## Interactive Sandbox Lab

```sandbox
type: crypto-classical-breaker
title: Live Lab — Caesar Cipher & Frequency Analysis Breaker
prompt: Drag the shift slider to scramble the message, watch the ciphertext letter-frequency spikes mirror English letter distribution, then click Auto-Crack Without Key to break it statistically in milliseconds.
```

## Real-World Code Snippet

Below is a small TypeScript demonstration of **XOR-based One-Time Pad** encryption—and what catastrophically happens if you reuse the same key twice (the **two-time pad** bug, which actually broke real-world systems like WEP Wi-Fi):

```ts
import crypto from 'node:crypto';

function xorBuffers(a: Buffer, b: Buffer): Buffer {
  const out = Buffer.alloc(Math.min(a.length, b.length));
  for (let i = 0; i < out.length; i++) {
    out[i] = a[i] ^ b[i];
  }
  return out;
}

const msg1 = Buffer.from('PAY ALICE $1000', 'utf8');
const msg2 = Buffer.from('PAY CAROL $9999', 'utf8');
const pad = crypto.randomBytes(msg1.length);

// Encrypting two messages with the SAME pad (never do this!)
const c1 = xorBuffers(msg1, pad);
const c2 = xorBuffers(msg2, pad);

// An attacker who intercepts c1 and c2 XORs them together:
// (msg1 ^ pad) ^ (msg2 ^ pad) === msg1 ^ msg2  (the key cancels out!)
const leakedXor = xorBuffers(c1, c2);

// Notice the first 4 bytes ("PAY ") are identical, so leakedXor starts with 0x00 0x00 0x00 0x00!
console.log('First 4 XOR bytes (all zeros reveal matching prefix):', leakedXor.subarray(0, 4));
```

Look closely at `(msg1 ^ pad) ^ (msg2 ^ pad)`: because `pad ^ pad === 0`, the secret key **completely vanishes**! Anywhere both messages share text (`"PAY "`), the attacker immediately sees zeros and can peel apart both plaintexts using crib-dragging.

## Gotchas / Common Misconceptions

- **"If I keep my encryption algorithm secret on my backend, hackers can't break it."** Reverse-engineering, leaked repos, and cryptanalysis repeatedly shatter homemade secret ciphers. Use standard, battle-tested algorithms (`AES-GCM`, `ChaCha20-Poly1305`) and protect the **key**.
- **"A huge keyspace guarantees security."** Monoalphabetic substitution has `4 × 10^26` keys—far too many to brute force—yet breaks in minutes via frequency analysis. Structure and statistical randomness matter just as much as key size.

## Active Recall Check

Suppose a startup invents a custom byte-shuffling algorithm for their mobile game's saved-data files, hardcodes the algorithm in the app, and argues: *"Nobody knows how our custom scrambler works, so it's safer than AES."*

Using **Kerckhoffs's Principle** and what you learned about **frequency analysis / key rotation**, give two concrete reasons why this approach is weaker than using a public standard like AES.

## Model Answer

1. **The algorithm won't stay secret, and there is no key to fall back on.** It ships inside the app, so anyone can decompile it. Kerckhoffs's Principle says a system must stay secure when everything except the key is public. A leaked AES key can be rotated in seconds, but replacing a broken algorithm means updating every installed copy of the game.
2. **Shuffling bytes leaves patterns behind.** Moving bytes around doesn't change how often each one appears, so an attacker can study those frequencies the way they would break a substitution cipher. AES is built to destroy such patterns, and experts have attacked it in public for decades. Nobody outside the startup has tested the scrambler.
