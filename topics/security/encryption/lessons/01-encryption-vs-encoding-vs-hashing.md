# 📍 Lesson 1 of 10 — Encryption vs. Encoding vs. Hashing

## Definition & Framing

**Encryption** is the reversible process of scrambling readable data—called **plaintext**—into unreadable output—called **ciphertext**—using a secret **key**, so that only someone holding the matching key can reverse it back (**decryption**).

It exists to provide **confidentiality**: ensuring that if an attacker intercepts your Wi-Fi traffic, steals a database backup, or reads a lost laptop's hard drive, the bytes they see are mathematically indistinguishable from random noise.

Before learning how ciphers work, every engineer has to untangle the single most common beginner mistake in software security: confusing **encryption** with **encoding** and **hashing**. All three transform readable strings into gibberish-looking text, so they look identical at a glance—but they solve three completely different problems.

## Deep Explanation

Think of three everyday physical tools to build the right mental model:

1. **Encoding is like translating English into Morse code.**
   - Anyone who knows Morse code can read it immediately. There is **no secret key**.
   - Its job is **usability and transport**—making binary data (like an image or JSON payload) safe to send through URLs, HTTP headers, or text-only protocols.
   - Common examples: **Base64**, **URL encoding (`%20`)**, **UTF-8**, **Hex**.
   - If you Base64-encode a user's API key, you have added **zero security**. Any developer can decode it in one line.

2. **Hashing is like putting a document through a shredder and weighing the confetti down to the microgram.**
   - A **cryptographic hash function** takes any input (a 6-character password or a 4 GB ISO file) and produces a fixed-length fingerprint called a **digest**.
   - It is **one-way**: you cannot un-shred the digest back into the original input.
   - Its job is **integrity and verification**—checking whether two inputs match (like verifying a downloaded file wasn't corrupted, or checking a user's password at login without storing the real password in PostgreSQL).
   - Common examples: **SHA-256**, **SHA-3**, and slow password hashers like **Argon2** and **bcrypt**.

3. **Encryption is like locking a letter inside a steel safe.**
   - It is **two-way (reversible)**, *but only if you have the secret key*.
   - Without the key, even knowing the exact make and model of the safe (the algorithm) does not help you open it.
   - Its job is **confidentiality**—keeping data secret while it travels across the internet (**data in transit**) or sits on a disk/database (**data at rest**).
   - Common examples: **AES-256-GCM**, **ChaCha20-Poly1305**, **RSA-OAEP**.

```diagram-flow
Plaintext ("meet at 9") -> Encrypt + Secret Key -> Ciphertext (random bytes) -> Decrypt + Key -> Plaintext ("meet at 9")
caption: Encryption is reversible ONLY with the secret key—unlike encoding (no key) or hashing (one-way)
```

```diagram-compare
CARD: Encoding (Base64 / URL) | Reversible by anyone | Zero secret key | Goal: safe text transport
CARD: Hashing (SHA-256 / Argon2) | One-way fingerprint | Cannot be reversed | Goal: integrity & passwords
GOOD: Encryption (AES-256-GCM) | Reversible ONLY with key | Hides plaintext bytes | Goal: confidentiality
caption: Quick mental-model split: ask "Is there a key?" and "Should it be reversible?"
```

### Side-by-Side Comparison

| Property | Encoding (e.g., Base64) | Hashing (e.g., SHA-256) | Encryption (e.g., AES-256-GCM) |
|---|---|---|---|
| **Primary Goal** | Safe data format / transport | Integrity & password verification | Confidentiality (secrecy) |
| **Uses a Secret Key?** | No | No (except keyed MACs like HMAC) | Yes |
| **Reversible?** | Yes, by anyone | No (one-way by design) | Yes, only with the key |
| **Output Size** | Grows proportionally (~33% larger) | Fixed length (e.g., 32 bytes for SHA-256) | Same size as input (+ small nonce/tag) |
| **Real-World Example** | JWT header/payload, email attachments | Git commit IDs, password storage, file checksums | HTTPS traffic, Apple FileVault, encrypted DB columns |

### Where You Already See All Three in Real Apps

Imagine a standard **React + Express + PostgreSQL** web app:
- **Encoding:** Your JWT (`eyJhbGciOi...`) is Base64URL-encoded JSON so it fits cleanly in an `Authorization: Bearer` HTTP header. Anyone can decode the payload—never put secrets inside a standard JWT!
- **Hashing:** When a user signs up, Express hashes their password with **Argon2** or **bcrypt** before inserting into PostgreSQL. Even if an attacker dumps your `users` table, they never see the plaintext passwords.
- **Encryption:** Your browser connects over **HTTPS (TLS)** so coffee-shop Wi-Fi cannot read your session cookie, and your backend encrypts sensitive fields (like third-party OAuth refresh tokens or SSNs) with **AES-256-GCM** before saving them to disk.

## Interactive Sandbox Lab

```sandbox
type: crypto-three-pillars
title: Live Lab — Base64 vs. SHA-256 vs. AES-256-GCM
prompt: Type any message below and compare real Base64 encoding, WebCrypto SHA-256 hashing, and WebCrypto AES-256-GCM encryption side-by-side. Notice Base64 decodes with zero key, SHA-256 cannot be reversed, and AES-GCM rejects any wrong key!
```

## Real-World Code Snippet

Here is a runnable Node.js / TypeScript example using Node's built-in `node:crypto` module showing all three transformations on the exact same string so you can see the structural difference:

```ts
import crypto from 'node:crypto';

const secretMessage = 'Transfer $500 to account 4821';

// 1. ENCODING (Base64) — No key, instantly reversible by anyone
const encoded = Buffer.from(secretMessage, 'utf8').toString('base64');
const decoded = Buffer.from(encoded, 'base64').toString('utf8');

// 2. HASHING (SHA-256) — One-way fixed 64-hex-char fingerprint, cannot be reversed
const digest = crypto.createHash('sha256').update(secretMessage).digest('hex');

// 3. ENCRYPTION (AES-256-GCM) — Reversible ONLY with the 32-byte secret key
const key = crypto.randomBytes(32); // 256-bit secret key
const iv = crypto.randomBytes(12);  // 96-bit unique nonce (covered in Lesson 4)

const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const ciphertext = Buffer.concat([cipher.update(secretMessage, 'utf8'), cipher.final()]);
const authTag = cipher.getAuthTag(); // Proves ciphertext wasn't tampered with

// Decryption requires the exact same key, iv, and authTag
const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
decipher.setAuthTag(authTag);
const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');

console.log({ encoded, decoded, digest, ciphertextHex: ciphertext.toString('hex'), plaintext });
```

Notice what happens in the code above:
- `encoded` requires **zero secrets** to reverse (`Buffer.from(encoded, 'base64')`).
- `digest` has **no reverse function**—`node:crypto` does not have an `unhash()` method because information was permanently folded into 256 bits.
- `ciphertext` can only be turned back into `plaintext` by someone holding `key`.

## Gotchas / Common Misconceptions

- **"JWTs are encrypted because they look like random letters."** False! Standard JWTs are only *Base64URL-encoded* and *digitally signed* (so they can't be forged), meaning anyone who intercepts a JWT can read every field inside it.
- **"We should encrypt user passwords in PostgreSQL so we can decrypt them later."** Almost always wrong! Passwords should be **hashed** (with Argon2/bcrypt), not encrypted—if your app can decrypt passwords, then an attacker who steals your encryption key can decrypt every user's password at once.
- **"Hiding the Base64 string in a cookie makes it safe."** Encoding is never a security layer. Always ask: *"Where is the secret key, and who holds it?"*

## Active Recall Check

A junior teammate builds an Express endpoint that stores a user's **login password** using Base64 and stores a user's **GitHub OAuth access token** (which your backend must later send to GitHub's API) using SHA-256.

1. Which two concepts did they mix up?
2. What should they use for the **password**, and what should they use for the **GitHub OAuth token**—and *why*?

## Model Answer

1. They used **encoding** where they needed **hashing**, and **hashing** where they needed **encryption**.
2. The password should be **hashed** with a slow password hasher such as **Argon2** or **bcrypt**. The app only has to check whether a login matches, so nobody should ever be able to turn the stored value back into the password. Base64 has no key, so anyone who reads the table can decode it. The GitHub token should be **encrypted** with **AES-256-GCM**. The backend has to send the real token to GitHub later, so it must be able to get it back with a key. A SHA-256 digest is one-way, so the original token would be lost for good.
