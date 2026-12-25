# 📍 Lesson 6 of 10 — Asymmetric (Public-Key) Encryption

**Recap:** Last lesson we covered one-way cryptographic hashes, salted password hashing (`scrypt`/`Argon2id`), and keyed tamper-detection (`HMAC`). Now we return to encryption to solve the biggest riddle left open in Lesson 3: **how can two strangers on the internet share a secret if they have never met?**

## Definition & Framing

**Asymmetric encryption** (also called **public-key cryptography**) uses a mathematically linked **key pair**: a **public key** that you can broadcast to the entire world, and a **private key** that never leaves your device. Anything encrypted with your **public key** can *only* be decrypted by your **private key**—not even the person who encrypted it can undo it!

It exists to solve the **key distribution problem**. Before public-key cryptography was invented in the 1970s (Diffie, Hellman, Rivest, Shamir, Adleman), banks and governments literally had to fly couriers with locked briefcases around the world to deliver symmetric keys before communicating.

## Deep Explanation

### The Physical Analogy: The Open Padlock Mailbox

Imagine you want anyone on Earth to mail you secret letters without ever meeting you first:
1. You manufacture thousands of identical **open padlocks** (your **public key**) and hand them out freely—post them on GitHub, put them on your website.
2. You keep the **single metal key** that unlocks those padlocks locked in your safe (your **private key**).
3. When Alice wants to send you a secret, she drops her letter in a box and snaps one of your **open padlocks** shut. Once it clicks shut, *even Alice can't open it again*—only your **private key** can unlock it!

![Public-key encryption flow: sender locks with recipient's public key, only recipient's private key unlocks (Wikimedia Commons, Public Domain)](assets/wikimedia/Public_key_encryption.svg)

> **How to read this diagram:** Follow the message from left to right. Alice encrypts plaintext (`"Hello Bob!"`) using **Bob's public key** (green key—freely shared). Once encrypted into ciphertext, even Alice's copy of the green key cannot reverse it; only **Bob's private key** (red key—kept strictly on Bob's device) decrypts it back into readable text.

```diagram-compare
CARD: Public Key (Open Padlock) | Shared freely (GitHub, DNS, HTTPS certs) | Locks (encrypts) messages OR verifies signatures | Safe if everyone on Earth has a copy
GOOD: Private Key (Master Key) | Never leaves your device or HSM | Unlocks (decrypts) messages OR creates signatures | Compromising it breaks your identity
caption: Asymmetric key pairs split locking and unlocking into two separate mathematical keys
```

### How Does the Math Work? (Trapdoor One-Way Functions)

Asymmetric algorithms rely on mathematical operations that are **effortless in one direction** and **astronomically hard to reverse without a secret shortcut (the trapdoor)**:

1. **RSA (Integer Factorization):**
   - Easy direction: Pick two massive 1,024-bit prime numbers `p` and `q`, and multiply them (`n = p × q`). A laptop does this in milliseconds.
   - Hard direction: Given *only* the 2,048-bit product `n`, find `p` and `q`. The fastest supercomputers on Earth would take billions of years.
   - Your **public key** contains `n` (and an exponent `e`); your **private key** is computed using the secret factors `p` and `q`.

2. **ECC (Elliptic Curve Cryptography — e.g., X25519, P-256):**
   - Instead of multiplying giant primes, ECC bounces a point around a finite elliptic curve `k` times (`Public = k × G`).
   - Finding `Public` from `k` is fast; recovering `k` from `Public` (the **Elliptic Curve Discrete Logarithm Problem**) is practically impossible.
   - **Why ECC dominates modern systems:** A **256-bit ECC key** provides roughly the same security as a **3,072-bit RSA key**—meaning keys are 12× smaller, mobile handshakes are far faster, and battery drain is dramatically lower!

### Symmetric vs. Asymmetric Tradeoffs

| Dimension | Symmetric (AES-256-GCM) | Asymmetric (RSA-2048 / ECC P-256) |
|---|---|---|
| **Keys** | 1 shared secret key | 2 keys: Public (shared) + Private (secret) |
| **Speed** | ~1,000×–10,000× faster (GB/sec) | Slow (heavy big-integer / curve math) |
| **Max Message Size** | Unlimited (gigabytes/streams) | Tiny (RSA-2048 encrypts <= ~190 bytes directly!) |
| **Main Superpower** | Bulk data encryption | Key exchange & digital signatures between strangers |

Because asymmetric encryption is slow and size-limited, real systems almost **never** encrypt large files directly with RSA—instead, they use asymmetric crypto to safely exchange a tiny 32-byte AES key (**Hybrid Encryption**, Lesson 8!).

## Interactive Sandbox Lab

```sandbox
type: crypto-diffie-hellman
title: Live Lab — Diffie-Hellman Paint Mixing & Modular Math
prompt: Adjust Alice's secret (a) and Bob's secret (b) — or randomize them — to watch both sides independently derive the exact same shared secret S over a public wire while Eve only sees p, g, A, and B.
```

## Real-World Code Snippet

Here is real **RSA-OAEP** (Optimal Asymmetric Encryption Padding—the modern safe RSA encryption padding) in Node.js `node:crypto`, showing key pair generation, encrypting a small secret (like a 32-byte AES session key!) with the **public key**, and decrypting it with the **private key**:

```ts
import crypto from 'node:crypto';

// 1. Recipient generates a 2048-bit RSA key pair once
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

// 2. Sender wants to share a 32-byte AES session key over an untrusted network
const aesSessionKey = crypto.randomBytes(32);

const encryptedKey = crypto.publicEncrypt(
  {
    key: publicKey,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256',
  },
  aesSessionKey
);

// 3. Only the holder of privateKey can recover the AES session key
const recoveredKey = crypto.privateDecrypt(
  {
    key: privateKey,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256',
  },
  encryptedKey
);

console.log('Session key matched:', aesSessionKey.equals(recoveredKey)); // true
```

*(Real-world examples you already use: SSH login keys `~/.ssh/id_ed25519`, GitHub commit signing, PGP email encryption, and TLS website handshakes.)*

## Gotchas / Common Misconceptions

- **"Encrypting a 50 MB file directly with RSA."** Not only is it painfully slow, RSA literally *cannot* encrypt payloads larger than its key modulus minus padding (~190 bytes for RSA-2048). Always encrypt the file with AES-GCM and encrypt only the 32-byte AES key with RSA/ECC.
- **"Textbook RSA without OAEP padding is fine."** Raw RSA (`m^e mod n`) is deterministic (same plaintext → same ciphertext) and mathematically malleable! Always specify `RSA_PKCS1_OAEP_PADDING` with `sha256`.
- **"Public keys prove who owns them by themselves."** Careful! If an attacker intercepts your connection and hands you *their* public key pretending to be `bank.com`, you will happily lock your secrets with the attacker's padlock! That is the **Man-in-the-Middle (MITM)** problem—solved by **Digital Signatures & Certificates** in Lesson 7.

## Active Recall Check

1. Why can a developer safely upload their `~/.ssh/id_ed25519.pub` file to a public GitHub profile without compromising their account, while leaking `~/.ssh/id_ed25519` is an immediate emergency?
2. Why does modern TLS prefer **256-bit ECC** over **3072-bit RSA** for mobile browsers?

## Model Answer

1. The `.pub` file is the **public key**, which is made to be shared. GitHub uses it to check that you hold the matching private key, and nobody can work backward from it to that private key. The other file **is** the private key. Anyone who has it can sign in as you until you remove the key from your account.
2. A 256-bit ECC key gives roughly the same security as a 3,072-bit RSA key and is 12 times smaller. The handshake sends less data and needs less computation, so pages connect faster and use less battery.
