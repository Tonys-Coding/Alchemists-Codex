# 📍 Lesson 3 of 10 — Symmetric Encryption & AES

**Recap:** Last lesson we saw why classical ciphers leak statistical patterns and why Kerckhoffs's Principle puts all secrecy into a high-entropy **key** rather than a hidden algorithm.

## Definition & Framing

**Symmetric encryption** is encryption where the **exact same secret key** is used to both encrypt plaintext into ciphertext and decrypt ciphertext back into plaintext. **AES (Advanced Encryption Standard)** is the global gold-standard symmetric block cipher standardized by NIST in 2001 and accelerated directly in modern CPU hardware (AES-NI on Intel/AMD, ARMv8 Crypto Extensions on Apple Silicon).

Symmetric encryption exists because it is **blazingly fast**—a single laptop CPU core can encrypt multiple gigabytes per second—making it the workhorse for encrypting disk drives, database backups, video streams, and every HTTPS web page once a session key is established.

## Deep Explanation

### The Physical Analogy: A Deadbolt with Two Copies of the Same Key

Imagine you and a coworker share identical copies of a high-security deadbolt key. You lock a briefcase with your key, ship it across the country, and your coworker unlocks it with their identical copy.
- **Super fast and simple** once both sides have the key.
- **The catch:** How do you hand your coworker the key in the first place if you've never met in person? (That is the **key distribution problem**, which Asymmetric Encryption solves in Lesson 6!)

### Block Ciphers vs. Stream Ciphers

Modern symmetric ciphers come in two primary flavors:
1. **Block Ciphers (e.g., AES):** Slice your data into fixed-size chunks called **blocks** (AES always uses **128-bit = 16-byte blocks**, regardless of whether your key is 128, 192, or 256 bits) and scramble each block through multiple mathematical rounds.
2. **Stream Ciphers (e.g., ChaCha20):** Use the secret key + a nonce to generate a pseudo-random **keystream** of bytes and XOR it with your plaintext byte-by-byte—just like a practical, computer-generated One-Time Pad!

### Inside AES: Confusion & Diffusion

You don't need to memorize AES's finite-field math to hold a rock-solid mental model. Claude Shannon defined two properties every strong cipher must achieve:
- **Confusion:** Make the relationship between the **key** and the **ciphertext** as tangled as possible (changing 1 bit of the key completely scrambles the output).
- **Diffusion:** Spread the influence of every **plaintext bit** across the entire ciphertext block (the **avalanche effect**—changing a single character in `"hello"` to `"hellp"` flips roughly 50% of all output bits!).

AES achieves both by arranging each 16-byte block into a `4 × 4` grid of bytes and running **10 rounds** (AES-128) or **14 rounds** (AES-256) of four tiny, reversible operations:
1. **SubBytes (Confusion):** Replaces every byte using a fixed lookup table (the S-Box) that breaks linear math.
2. **ShiftRows (Diffusion):** Cyclically shifts rows of the `4 × 4` grid left so bytes migrate across columns.
3. **MixColumns (Diffusion):** Blends all four bytes in each column together mathematically.
4. **AddRoundKey:** XORs the grid with a unique **round key** derived from your master key.

```diagram-flow
16-Byte Block (4x4 Grid) -> SubBytes (Confusion) -> ShiftRows + MixColumns (Diffusion) -> AddRoundKey (XOR) -> Repeat 14 Rounds (AES-256)
caption: Each AES round mixes every input bit with the key so a 1-bit change flips ~50% of ciphertext bits
```

![AES SubBytes step: each byte in the 4x4 state grid is replaced via the non-linear S-Box lookup table (Wikimedia Commons, Public Domain)](assets/wikimedia/AES-SubBytes.svg)

> **How to read this diagram:** Each cell `a_{i,j}` in the `4 × 4` input block (16 bytes total) is fed independently through AES's **S-Box** lookup table to produce a completely scrambled byte `b_{i,j}`. This non-linear swap is what creates **confusion** before `ShiftRows` and `MixColumns` diffuse bytes across the whole grid.

![Inside one AES round: 16-byte 4x4 state matrix undergoing SubBytes, ShiftRows, MixColumns, and AddRoundKey](assets/aes-state-grid.svg)

### Real-World Applications of Symmetric Encryption

- **Full-Disk Encryption:** macOS FileVault, Windows BitLocker, and Linux LUKS encrypt every sector of your SSD using AES.
- **Cloud Storage at Rest:** AWS S3, Google Cloud Storage, and PostgreSQL Transparent Data Encryption encrypt stored files with AES-256.
- **Mobile & Web Traffic:** Once HTTPS finishes its handshake, 99.9% of the actual data (HTML, JSON, video) is encrypted symmetrically using **AES-GCM** or **ChaCha20-Poly1305** (especially on mobile phones without hardware AES instructions).

| Algorithm | Type | Key Size | Block Size | Where It Shines |
|---|---|---|---|---|
| **AES-128** | Block cipher | 128-bit | 128-bit (16 B) | Fast, secure, hardware-accelerated everywhere |
| **AES-256** | Block cipher | 256-bit | 128-bit (16 B) | Compliance standard, extra margin against quantum Grover's search |
| **ChaCha20** | Stream cipher | 256-bit | Stream (64 B state) | Fast in pure software on mobile/IoT CPUs without AES-NI |
| **DES / 3DES** | Legacy block | 56 / 112-bit | 64-bit | **Deprecated / broken** — never use in new systems |

## Interactive Sandbox Lab

```sandbox
type: crypto-aes-avalanche
title: Live Lab — AES-256 Bit-Level Avalanche Effect
prompt: Encrypt two nearly identical strings ($100 vs. $101) — or flip a single bit of the 256-bit AES key — using real WebCrypto AES-256 and inspect how ~50% of ciphertext bits cascade completely unpredictably.
```

## Real-World Code Snippet

Notice the **avalanche effect** in action: changing just one character (`"$500"` → `"$501"`) under AES-256 produces a completely unrecognizable ciphertext:

```ts
import crypto from 'node:crypto';

function encryptDemo(plaintext: string, key: Buffer, iv: Buffer): string {
  const cipher = crypto.createCipheriv('aes-256-ctr', key, iv);
  return Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]).toString('hex');
}

const key = crypto.randomBytes(32); // 32 bytes = 256 bits
const iv = crypto.randomBytes(16);  // 16 bytes = 128-bit counter block

const ctA = encryptDemo('Transfer $500 to Alice', key, iv);
const ctB = encryptDemo('Transfer $501 to Alice', key, iv);

// Even with identical key & IV, let's check AES-256-CBC (block diffusion) too:
const cbcA = crypto.createCipheriv('aes-256-cbc', key, iv).update('Transfer $500 to', 'utf8', 'hex');
const cbcB = crypto.createCipheriv('aes-256-cbc', key, iv).update('Transfer $501 to', 'utf8', 'hex');

console.log('CBC Block A:', cbcA);
console.log('CBC Block B:', cbcB); // Completely different across all 32 hex chars!
```

*(Note: Never reuse the same `iv` in real production encryption—we used the same `iv` here solely to prove that a 1-character plaintext change scrambles the entire AES block. Lesson 4 dives deep into IVs and modes!)*

## Gotchas / Common Misconceptions

- **"AES-256 uses a bigger block size than AES-128."** False! Both AES-128 and AES-256 operate on **128-bit (16-byte) blocks**; the `256` refers to the **key length** (and increases the round count from 10 to 14).
- **"AES alone tells me if someone tampered with the ciphertext."** Raw AES only scrambles bytes—it does *not* automatically detect if an attacker flipped bits in transit! That is why Lesson 4 introduces **Authenticated Encryption (AES-GCM)**.
- **"I can pass a user's password string directly as an AES key."** Never! A password like `"summer2026"` has low entropy and the wrong byte length. Keys must be generated from a CSPRNG (`crypto.randomBytes(32)`) or derived through a KDF like **Argon2** / **scrypt**.

## Active Recall Check

1. Why do modern web servers switch to **symmetric encryption** (like AES-256 or ChaCha20) for streaming video or sending large JSON API responses instead of using slow math?
2. If you encrypt a 16-byte message with AES-256 and then change **only the very last letter** of the message, what happens to the 16-byte output block—and what is the cryptographic name for that property?

## Model Answer

1. Symmetric encryption is far faster. AES runs directly in CPU hardware at gigabytes per second and handles data of any length. The slow public-key math is only used at the start, to agree on the shared key.
2. The whole block changes: about half of its 128 output bits flip, and the result looks unrelated to the first one. This is the **avalanche effect**, and it comes from **diffusion**, which spreads every input bit across the entire block.
