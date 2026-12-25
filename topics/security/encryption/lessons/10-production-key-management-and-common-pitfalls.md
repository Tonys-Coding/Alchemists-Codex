# 📍 Lesson 10 of 10 — Production Key Management & Common Pitfalls

**Recap:** Over Lessons 1–9 we mastered the core cryptographic primitives, TLS 1.3, and End-to-End Encryption. In this final lesson, we tackle the hardest part of applied cryptography in real engineering teams: **managing keys safely in production without shooting yourself in the foot.**

## Definition & Framing

**Key Management** is the lifecycle of generating, storing, accessing, rotating, and revoking cryptographic keys—typically delegated to a dedicated **KMS (Key Management Service)** such as AWS KMS, Google Cloud KMS, or HashiCorp Vault. **Envelope Encryption** is the industry-standard architecture where a unique **Data Encryption Key (DEK)** encrypts each record/file, and a master **Key Encryption Key (KEK)** inside KMS encrypts only the DEK.

In real-world breaches, attackers almost **never** break AES-256 math. They steal hardcoded keys from GitHub, read `.env` files off compromised containers, exploit nonce reuse, or abuse broken custom crypto.

## Deep Explanation

### 1. Why Envelope Encryption Exists (DEK + KEK)

Suppose your PostgreSQL database has 5 million encrypted customer records, and compliance requires you to **rotate your master encryption key every 90 days**.
- **Naive approach:** Encrypt all 5 million rows directly with one master key `K1`. Rotating to `K2` means decrypting and re-encrypting all 5 million rows (huge downtime, lock contention, risk of partial failure!). Plus, every app server has to hold the raw master key in memory.
- **Envelope Encryption (KMS):**
  1. Your master key (**KEK**) **never leaves the KMS hardware security module (HSM)**.
  2. When saving a sensitive record (or tenant dataset), your backend asks KMS to generate a fresh random 32-byte **DEK** (returning both `plaintextDEK` for immediate use and `encryptedDEK` wrapped by the KEK).
  3. Your app encrypts the record locally with `plaintextDEK` (fast AES-256-GCM!), wipes `plaintextDEK` from memory, and stores `(encryptedDEK, keyVersion, nonce, tag, ciphertext)` in PostgreSQL!
  4. Rotating the master key only re-wraps the tiny 32-byte `encryptedDEK`s—and every KMS decrypt call is centrally audit-logged and IAM-restricted!

```diagram-flow
App Requests DEK From KMS -> Encrypt Data Locally (AES-256-GCM + Plaintext DEK) -> Wipe Plaintext DEK -> Store [Encrypted DEK + Nonce + Tag + Ciphertext]
caption: Envelope encryption keeps the master KEK locked inside KMS hardware while keeping bulk encryption fast
```

```diagram-compare
BAD: Single Static Master Key in .env | Every app server holds raw master key in RAM | Rotating key requires re-encrypting millions of rows | Leaking .env exposes every record ever written
GOOD: KMS Envelope Encryption (KEK + DEK) | Master KEK never leaves KMS hardware (HSM) | Unique DEK per record + kekVersion tag | Zero-downtime rotation + full IAM audit logs
caption: Why production systems separate the Master Key (KEK in KMS) from per-record Data Keys (DEK)
```

### 2. Zero-Downtime Key Rotation (Key Versioning)

Always prefix or store a **`keyVersion` (e.g., `v1`, `v2`)** alongside every ciphertext!
- **Write path:** Always encrypt new records using the *latest* active key (`v2`).
- **Read path:** Inspect `record.keyVersion` (`v1` or `v2`) and fetch the matching key to decrypt—then optionally re-encrypt lazily under `v2`.
- Once a background migration finishes re-encrypting all `v1` rows, you can safely retire `v1` with **zero downtime**.

### 3. The Top 6 Production Cryptography Pitfalls

| Pitfall | What Goes Wrong | Production Fix |
|---|---|---|
| **1. Rolling your own crypto** | Subtle math, padding, or side-channel flaws | Use battle-tested libraries (`node:crypto`, `libsodium`, Tink, WebCrypto) |
| **2. Hardcoding secrets in Git / `.env` commits** | Bots scrape public GitHub repos in seconds | Use KMS / Secret Manager, `.gitignore`, and pre-commit secret scanning |
| **3. Nonce / IV reuse in AES-GCM** | Breaks confidentiality *and* allows forged tags | Always use `crypto.randomBytes(12)` + rotate keys before `2^32` encryptions (or use XChaCha20-Poly1305 with 24B nonces) |
| **4. Non-constant-time secret comparison** | `===` leaks secret bytes via timing differences | Always use `crypto.timingSafeEqual(bufA, bufB)` |
| **5. Weak randomness (`Math.random()`)** | Predictable PRNG — attackers predict future tokens/keys | Always use CSPRNG (`crypto.randomBytes` / `crypto.randomUUID`) |
| **6. Missing Key Versioning** | Impossible to rotate keys without breaking existing data | Store `v1:` / `keyId` metadata next to every ciphertext |

## Interactive Sandbox Lab

```sandbox
type: crypto-envelope-kms
title: Live Lab — Envelope Encryption (KMS KEK Rotation) & Timing Attack Demo
prompt: Encrypt a customer record locally with a per-record DEK wrapped by a KMS master KEK, rotate the KEK (v1 → v2) without re-encrypting the record, and compare early-exit === against constant-time XOR comparison.
```

## Real-World Code Snippet

Here is a clean, version-aware **Envelope Encryption** wrapper in TypeScript showing key-version tagging, local AES-256-GCM encryption with a DEK, and seamless multi-version decryption during key rotation:

```ts
import crypto from 'node:crypto';

interface EnvelopePayload {
  kekVersion: string;
  encryptedDek: string; // DEK wrapped by KMS/KEK
  nonce: string;
  tag: string;
  ciphertext: string;
}

// Simulated KMS wrap/unwrap (in production: AWS KMS / GCP KMS / Vault API)
function wrapDekWithKek(dek: Buffer, kek: Buffer): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kek, iv);
  const ct = Buffer.concat([c.update(dek), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}

function unwrapDekWithKek(wrappedB64: string, kek: Buffer): Buffer {
  const raw = Buffer.from(wrappedB64, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', kek, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]);
}

export function envelopeEncrypt(
  plaintext: string,
  activeVersion: string,
  keks: Record<string, Buffer>
): EnvelopePayload {
  const dek = crypto.randomBytes(32); // Fresh per-record Data Encryption Key
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  const encryptedDek = wrapDekWithKek(dek, keks[activeVersion]);
  dek.fill(0); // Clear plaintext DEK from memory immediately

  return {
    kekVersion: activeVersion,
    encryptedDek,
    nonce: nonce.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

export function envelopeDecrypt(payload: EnvelopePayload, keks: Record<string, Buffer>): string {
  const kek = keks[payload.kekVersion];
  if (!kek) throw new Error(`Unknown KEK version: ${payload.kekVersion}`);

  const dek = unwrapDekWithKek(payload.encryptedDek, kek);
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, Buffer.from(payload.nonce, 'base64'));
    decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(payload.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } finally {
    dek.fill(0); // Guarantee DEK is wiped even if decryption throws
  }
}
```

## Gotchas / Common Misconceptions

- **"Calling `crypto.randomBytes` with `Math.random()` as a fallback."** Never fall back to `Math.random()`—it is a fast simulation PRNG, not cryptographically secure. If the OS CSPRNG isn't available, fail closed (throw an error).
- **"Encrypting sensitive logs or error messages? No—just never log secrets in the first place."** The best-encrypted key in KMS still leaks if an Express error middleware prints `req.headers.authorization` or `process.env` into Datadog/CloudWatch!
- **"Quantum computers already broke AES-256 today."** False! Grover's quantum algorithm only halves symmetric effective key strength (making AES-256 roughly as strong as AES-128—still astronomically secure). Quantum computers *do* threaten RSA/ECC (Shor's algorithm), which is why browsers and TLS are already deploying **Post-Quantum Hybrid Key Exchange (ML-KEM / Kyber + X25519)** today.

## Active Recall Check

Your team discovers that an old CI log accidentally printed `APP_MASTER_KEY_V1` used to encrypt 200,000 user OAuth tokens in PostgreSQL.

1. If the app was built with **versioned Envelope Encryption** (`kekVersion` + per-record `encryptedDek`), what exact sequence of steps lets you rotate away from `V1` with **zero downtime**?
2. What two things would make that incident far worse if the team had skipped `kekVersion` or used `Math.random()` for nonces?

## Model Answer

1. Add `V2` and make it the active key for all new writes, while keeping `V1` available for reads. Each read uses the record's `kekVersion` to pick the right key, so nothing goes offline. In the background, unwrap each `encryptedDek` with `V1`, wrap it again with `V2`, and update `kekVersion`. Once no record uses `V1`, destroy it. Because `V1` leaked, anyone who already copied the table could still open those DEKs, so replace the OAuth tokens as well.
2. Without `kekVersion`, you can't tell which key a record needs, so rotating means re-encrypting everything at once or breaking old records. With `Math.random()`, nonces are predictable and more likely to repeat, and reusing a nonce under the same key exposes data and lets attackers forge authentication tags.
