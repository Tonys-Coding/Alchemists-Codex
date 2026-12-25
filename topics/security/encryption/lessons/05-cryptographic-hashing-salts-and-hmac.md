# 📍 Lesson 5 of 10 — Cryptographic Hashing, Salts & HMAC

**Recap:** Last lesson we combined confidentiality and tamper-detection using **AES-256-GCM** with unique nonces and Associated Data. Today we zoom in on **cryptographic hashing**—how we verify integrity, store passwords safely, and authenticate webhooks without needing encryption.

## Definition & Framing

A **cryptographic hash function** (such as **SHA-256**) is a deterministic mathematical function that maps any arbitrary-sized input to a fixed-size output called a **digest** (256 bits = 32 bytes for SHA-256). A **salt** is a unique random string mixed into each password before hashing so identical passwords produce different hashes. An **HMAC (Hash-based Message Authentication Code)** combines a cryptographic hash with a **secret key** to prove that a message was neither altered nor forged.

## Deep Explanation

### 1. Four Guarantees of a Cryptographic Hash

Not every hash function (like JavaScript's internal hash-map hash) is *cryptographic*. A cryptographic hash like **SHA-256** must satisfy four strict rules:
1. **Deterministic:** The exact same input *always* produces the exact same 64-character hex digest.
2. **Pre-image resistance (One-Way):** Given a digest `H`, it is computationally infeasible to find the original input `x` where `hash(x) == H`.
3. **Avalanche effect:** Changing a single bit (`"cat"` → `"bat"`) completely randomizes the digest.
4. **Collision resistance:** It is practically impossible to find *two different inputs* `x != y` that produce the same digest (`hash(x) == hash(y)`). *(This is why **MD5** and **SHA-1** are broken—researchers can manufacture collisions cheaply!)*

### 2. Why Plain SHA-256 Fails for Password Storage

If SHA-256 is one-way and collision-resistant, why is `SHA256(password)` **terrible** for storing user passwords in PostgreSQL?
- **Problem 1 — Rainbow Tables & Duplicate Passwords:** If Alice and Bob both choose `"P@ssword1"`, `SHA256("P@ssword1")` is identical for both rows. Attackers precompute billions of common passwords into lookup tables (**rainbow tables**) and crack them instantaneously.
- **Problem 2 — SHA-256 is Too Fast!** A modern GPU can compute **tens of billions of SHA-256 hashes per second**. Even with a unique **salt** per user, an attacker who steals your database can brute-force 8-character passwords in hours.

**The Solution — Slow, Memory-Hard Password Hashers (`Argon2id` / `scrypt` / `bcrypt`):**
Instead of running in nanoseconds, **Argon2id** and **scrypt** deliberately burn CPU cycles *and* RAM (e.g., 64 MB per hash) so verifying one login takes ~100 milliseconds (imperceptible to a human) while slowing an attacker's GPU rig down by a factor of a million!

```diagram-flow
User Password + Unique 16B Random Salt -> Argon2id / scrypt (Slow + Memory-Hard) -> Store "salt:derivedHash" in Postgres
caption: Salting defeats rainbow tables and duplicate detection; memory-hardness defeats GPU brute force
```

### 3. Tamper-Proofing Messages & Webhooks with HMAC

Suppose Stripe or GitHub sends an HTTP `POST /webhooks/stripe` to your Express server saying `"user_42 paid $99"`. The JSON body doesn't need to be *secret* (it's already over HTTPS), but you MUST prove:
1. The webhook really came from Stripe (not a random hacker calling your public endpoint), and
2. Nobody modified `$99` to `$9999`.

**HMAC-SHA256** solves this: both your server and Stripe share a secret webhook signing key. Stripe computes `sig = HMAC(secret, rawBody)` and attaches it in a header. Your server recomputes `HMAC(secret, rawBody)` and compares them using **constant-time comparison** (`crypto.timingSafeEqual`).

```diagram-sequence
Stripe Server -> Express API: POST /webhooks (rawBody + Stripe-Signature HMAC)
Express API -> Express API: Compute HMAC-SHA256(webhookSecret, rawBody)
Express API -> Express API: timingSafeEqual(computed, headerSig)
Express API -> Stripe Server: 200 OK (verified) or 401 Rejected (tampered)
caption: HMAC-SHA256 webhook verification proves authenticity and integrity using a shared secret
```

| Tool | Speed | Uses Secret Key? | Primary Use Case |
|---|---|---|---|
| **SHA-256** | Blazing fast | No | File checksums, Git commits, Merkle trees, deduplication |
| **Argon2id / scrypt / bcrypt** | Intentionally slow | No (uses unique **salt**) | User password storage |
| **HMAC-SHA256** | Blazing fast | **Yes** | Webhook signatures (Stripe/GitHub), API request signing, HS256 JWTs |
| **MD5 / SHA-1** | Fast | No | **Legacy / broken** — never use for security |

## Interactive Sandbox Lab

```sandbox
type: crypto-hash-salt-hmac
title: Live Lab — Password Salting (PBKDF2) & Webhook HMAC-SHA256
prompt: Hash the exact same password for Alice and Bob to compare identical unsalted SHA-256 digests against unique salted PBKDF2 digests (and see the real millisecond slowdown), then sign and tamper an API webhook payload using live WebCrypto HMAC-SHA256.
```

## Real-World Code Snippet

Here are both production patterns in Node.js (`node:crypto`)—salted **scrypt** password hashing and **HMAC-SHA256** webhook verification using `timingSafeEqual`:

```ts
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

// 1. PASSWORD HASHING: Unique 16B salt + memory-hard scrypt
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, keyHex] = stored.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = (await scryptAsync(password, salt, 64)) as Buffer;
  // Constant-time compare prevents leaking matching prefix bytes via response latency
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// 2. WEBHOOK AUTHENTICATION: HMAC-SHA256
export function verifyWebhookSignature(rawBody: Buffer, secret: string, headerHex: string): boolean {
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const provided = Buffer.from(headerHex, 'hex');
  return computed.length === provided.length && crypto.timingSafeEqual(computed, provided);
}
```

## Gotchas / Common Misconceptions

- **Using `===` instead of `crypto.timingSafeEqual`:** Standard string equality stops at the *first mismatched character*. Over thousands of requests, an attacker can measure nanosecond timing differences to guess an HMAC byte-by-byte (**timing side-channel attack**).
- **Naive `SHA256(secret + message)` instead of HMAC:** Concatenating a secret prefix into raw SHA-256 is vulnerable to **length-extension attacks** (an attacker can append data to `message` and compute a valid hash without knowing `secret`!). Always use `crypto.createHmac(...)`.
- **Reusing one global "pepper" instead of per-user salts:** A single app-wide salt still lets attackers spot when two users share the exact same password. Every password row needs its own random salt.

## Active Recall Check

Your team is building a file-sharing app and needs two features:
1. Checking whether a 500 MB uploaded video already exists on the server (deduplication).
2. Storing user account passwords in PostgreSQL.

Which hashing algorithm belongs in **(1)** and which belongs in **(2)**—and what breaks if you swap them?

## Model Answer

1. Deduplication: **SHA-256**. It is fast, and the same file always gives the same digest, so matching digests mean matching videos.
2. Passwords: **Argon2id**, **scrypt**, or **bcrypt**, with a unique salt per user. They are slow on purpose, which makes guessing expensive.
3. If you swap them, both features break. With SHA-256 on passwords, a GPU can try billions of guesses per second, and without salts, users with the same password share the same hash. With a salted password hasher on videos, each upload gets a different hash, so duplicates never match, and every check wastes CPU and memory.
