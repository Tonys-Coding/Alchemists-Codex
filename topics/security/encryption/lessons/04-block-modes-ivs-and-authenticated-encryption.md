# 📍 Lesson 4 of 10 — Block Modes, IVs & Authenticated Encryption

**Quick Recall (from Lessons 1–2):**
1. *Why is Base64 not encryption?* → It uses no secret key; anyone can reverse it immediately.
2. *What does Kerckhoffs's Principle say?* → A cryptosystem must stay secure even if the algorithm is public; only the key must stay secret.

**Recap:** Last lesson we learned how AES scrambles a single 16-byte block using confusion and diffusion. Today we solve a huge practical question: **how do you safely encrypt a message longer than 16 bytes—and prove nobody tampered with it?**

## Definition & Framing

A **block cipher mode of operation** is the rulebook for chaining a fixed 16-byte block cipher (like AES) across arbitrarily long messages. An **Initialization Vector (IV)**—or **nonce** ("number used once")—is a random or unique public value mixed into encryption so that encrypting the *exact same plaintext twice* with the same key produces *two completely different ciphertexts*. **Authenticated Encryption with Associated Data (AEAD)**—specifically **AES-256-GCM**—combines encryption (confidentiality) and tamper-detection (integrity) in one atomic step.

## Deep Explanation

### 1. The Disaster of ECB Mode (Electronic Codebook)

The naive way to encrypt a 1 MB file with AES is to chop it into 16-byte slices and encrypt each slice independently with the same key. That is **ECB mode**.

Why is ECB famous for breaking security? Because **identical 16-byte plaintext blocks produce identical 16-byte ciphertext blocks**! If you encrypt a bitmap image of the Linux penguin (Tux) in ECB mode, every white background block turns into the same ciphertext block—so you can literally *still see the outline of the penguin* in the encrypted image! Even in databases, encrypting `"YES"` and `"NO"` in ECB lets an attacker immediately see which rows have the same value.

![The famous Linux Tux Penguin encrypted in AES-ECB mode — identical blocks preserve the full penguin outline (Wikimedia Commons, Attribution)](assets/wikimedia/Tux_ecb.jpg)

![The exact same Tux Penguin encrypted with a secure mode using a random IV — indistinguishable from random noise (Wikimedia Commons, Attribution)](assets/wikimedia/Tux_secure.jpg)

> **How to read these two images:** Both pictures contain the exact same source image encrypted with the exact same AES key! In the **ECB image (top)**, every identical white or black 16-byte tile encrypts to the exact same ciphertext bytes, leaking the entire penguin silhouette. In the **secure mode image (bottom)**, mixing a fresh random **IV/nonce** into every block destroys all visual correlation—turning the output into uniform static.

### 2. Adding Randomness: CBC & CTR Modes with IVs

To destroy repeated patterns, we introduce a fresh random **IV / Nonce** for every single message:
- **CBC (Cipher Block Chaining):** XORs each plaintext block with the *previous ciphertext block* before encrypting (and XORs the first block with a random 16-byte **IV**). Now two identical `"YES"` records produce completely unrelated ciphertexts!
- **CTR (Counter Mode):** Turns AES into a stream cipher by encrypting `Nonce + Counter (0, 1, 2, ...)` to generate a keystream, then XORing it with the plaintext. Fast and parallelizable!

**Important:** The IV/nonce is **not secret**—you safely store or send it right alongside the ciphertext (e.g., `iv + ciphertext`). Its job is uniqueness, not secrecy.

### 3. The Missing Piece: Tampering & AEAD (AES-256-GCM)

Plain CBC and CTR only guarantee **secrecy**, *not* **integrity**. In CTR mode, if an attacker knows byte 10 of your plaintext is `"1"` (as in `"$100"`), they can flip bits in byte 10 of the ciphertext to turn it into `"$900"` without knowing your key! And CBC is vulnerable to subtle **padding oracle attacks** if error messages leak decryption failures.

**AES-256-GCM (Galois/Counter Mode)** solves both problems at once:
1. Encrypts the data rapidly using CTR mode (confidentiality).
2. Computes a 16-byte **Authentication Tag** over both the ciphertext and optional **Associated Data (AAD)**—metadata like a `userId` or `rowId` that stays readable for routing/queries but *cannot be modified* without invalidating decryption.
3. If even **one single bit** of the IV, ciphertext, AAD, or auth tag is altered, decryption **throws an error and refuses to return plaintext**.

```diagram-flow
Plaintext + Secret Key + Unique 12B Nonce + AAD -> AES-256-GCM -> [Nonce | Ciphertext | 16B Auth Tag] -> Verify Tag & Decrypt
caption: Store the public 12-byte nonce and 16-byte auth tag right next to the ciphertext in your database
```

| Mode | Hides Patterns? | Detects Tampering? | Parallelizable? | Verdict |
|---|---|---|---|---|
| **AES-ECB** | No (leaks identical blocks) | No | Yes | **Never use** |
| **AES-CBC** | Yes (with random IV) | No (needs separate HMAC) | Decrypt only | Legacy / error-prone |
| **AES-CTR** | Yes (with unique nonce) | No (bit-flipping trivial!) | Yes | Only with a MAC |
| **AES-256-GCM (AEAD)** | Yes (with unique 12B nonce) | **Yes (built-in 16B Auth Tag)** | Yes | **Modern production default** |

## Interactive Sandbox Lab

```sandbox
type: crypto-ecb-vs-gcm
title: Live Lab — AES-256-GCM Tamper Detection & Visual ECB Grid
prompt: Encrypt a real payload with AES-256-GCM and Associated Data (AAD), then flip 1 ciphertext bit or tamper the AAD header to watch WebCrypto reject the forged packet. Switch to Tab B to paint your own pixel grid and compare ECB vs. GCM leakage live.
```

## Real-World Code Snippet

Here is a production-grade TypeScript helper for encrypting and decrypting sensitive database columns (like OAuth refresh tokens in PostgreSQL) using **AES-256-GCM** with **AAD** binding the ciphertext to a specific `userId`:

```ts
import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';
const NONCE_BYTES = 12; // 96-bit nonce recommended by NIST for GCM
const TAG_BYTES = 16;   // 128-bit authentication tag

export function encryptField(plaintext: string, key: Buffer, userId: string): string {
  const nonce = crypto.randomBytes(NONCE_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, nonce);

  // Bind ciphertext to userId so an attacker can't copy-paste it into another user's row!
  cipher.setAAD(Buffer.from(userId, 'utf8'));

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Pack [nonce (12B) | authTag (16B) | ciphertext] into one storable base64 string
  return Buffer.concat([nonce, authTag, ciphertext]).toString('base64');
}

export function decryptField(packedBase64: string, key: Buffer, userId: string): string {
  const raw = Buffer.from(packedBase64, 'base64');
  const nonce = raw.subarray(0, NONCE_BYTES);
  const authTag = raw.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES);
  const ciphertext = raw.subarray(NONCE_BYTES + TAG_BYTES);

  const decipher = crypto.createDecipheriv(ALGO, key, nonce);
  decipher.setAAD(Buffer.from(userId, 'utf8'));
  decipher.setAuthTag(authTag);

  // Throws immediately if key, nonce, AAD, tag, or any ciphertext byte was tampered with
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
```

## Gotchas / Common Misconceptions

- **Catastrophic Nonce Reuse in GCM:** Reusing the *same* `(key, nonce)` pair even **once** in AES-GCM completely destroys confidentiality (like the two-time pad from Lesson 2) AND lets an attacker forge authentication tags! Always generate a fresh 12-byte random nonce per encryption (and rotate keys well before `2^32` messages under one key).
- **Thinking the IV/Nonce must be kept secret:** You do *not* need to hide the nonce—storing it prepended to the ciphertext is standard and safe, as long as it is unique per encryption.
- **Forgetting AAD ("confused deputy" / row-swapping):** Without `setAAD(userId)`, an attacker with DB write access could copy Alice's encrypted token blob into Bob's row and trick the app into decrypting Alice's token for Bob.

## Active Recall Check

Suppose you are storing encrypted credit-card tokens in PostgreSQL using `encryptField` above:
1. Why is it safe to store the `nonce` in plaintext right next to the `ciphertext` in the same database column?
2. What breaks if a developer "optimizes" `encryptField` by hardcoding `const nonce = Buffer.alloc(12, 0)` instead of calling `crypto.randomBytes(12)`?

## Model Answer

1. A nonce has to be **unique**, not secret. Knowing it doesn't help an attacker who lacks the key, and `decryptField` needs the same nonce to decrypt, so storing it beside the ciphertext is normal.
2. Every record would then use the same key and nonce, so every record gets the same **keystream**. XOR two ciphertexts and the keystream cancels out, which exposes how the two plaintexts relate. That is the two-time pad from Lesson 2. In GCM, nonce reuse also lets an attacker **forge authentication tags**, so you lose tamper detection as well as secrecy.
