# Encryption Decision Guide

For when you're writing the code. The names are the ones you'll find in the documentation.

| You need to | Use | Avoid |
|---|---|---|
| **Encrypt data** | `AES-256-GCM` or `ChaCha20-Poly1305`, with a random 12-byte nonce | `ECB`, `CBC` without an HMAC, `DES`, `3DES`, `RC4` |
| **Store passwords** | `Argon2id`. Otherwise `scrypt` or `bcrypt` | `SHA-256`, `SHA-1`, `MD5` |
| **Check a message with a shared key** | `HMAC-SHA256`, compared in constant time | `sha256(key + message)`, and `===` |
| **Sign something for everyone** | `Ed25519`. Otherwise `ECDSA P-256` or `RSA-PSS` | `DSA`, and `PKCS#1 v1.5` in new code |
| **Agree on a key** | `X25519`, then `HKDF-SHA256` | Encrypting the key with a permanent RSA key |
| **Make keys, nonces, and tokens** | `randomBytes()` from `node:crypto` | `Math.random`, the time |
| **Keep keys** | A KMS, with data keys and a version on every record | `.env` files in the repository |

## Settings to start from

| Function | Setting |
|---|---|
| Argon2id | 19 MB of memory or more, 2 passes, 1 thread |
| scrypt | N = 2^17, r = 8, p = 1 |
| bcrypt | Cost 10 or more. It ignores everything after 72 bytes. |
| Salt | 16 random bytes for each password |

Raise the cost until one login takes about a quarter of a second on your own server.

## Three details that need explaining

**Why not `sha256(key + message)`?** SHA-256 works through its input in order, so it can be continued from where it stopped. Someone who has that hash can add text to the end and calculate the new hash without knowing the key. HMAC hashes twice, which prevents this.

**Why compare in constant time?** `===` stops at the first difference, so the response time shows how many bytes were right. In Node, use `timingSafeEqual()`.

**How long can one AES-GCM key be used?** With random nonces, stay under about 4 billion messages per key. Beyond that, the chance that two nonces are equal is no longer small enough.
