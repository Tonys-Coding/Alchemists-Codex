# Which lock, by its proper name

For when you're writing the code. The names are the ones you'll find in the documentation.

| You need to | Use | Leave alone |
|---|---|---|
| **Lock data** | `AES-256-GCM` or `ChaCha20-Poly1305`, with 12 random bytes as the nonce | `ECB`, `CBC` without a seal, `DES`, `3DES`, `RC4` |
| **Store passwords** | `Argon2id`. Otherwise `scrypt` or `bcrypt` | `SHA-256`, `SHA-1`, `MD5` |
| **Check a message with a shared secret** | `HMAC-SHA256` and `timingSafeEqual` | `SHA256(secret + message)`, and `===` |
| **Sign for the whole world** | `Ed25519`. Otherwise `ECDSA P-256` or `RSA-PSS` | `DSA`, and `PKCS#1 v1.5` in anything new |
| **Agree on a key** | `X25519`, then `HKDF-SHA256` | Locking the key with a fixed RSA key |
| **Make keys, nonces, and tokens** | `crypto.randomBytes()` | `Math.random()`, the time, counters |
| **Keep keys** | A KMS, with data keys and a version on every record | `.env` files in the repository |

## Two that need explaining

**Why not `SHA256(secret + message)`?** SHA-256 can be continued from where it stopped. A thief who has the mark for your message can add words to the end and work out the new mark, without the secret. HMAC hashes twice to prevent exactly that.

**How long can one AES-GCM key be used?** With random nonces, stay under about four billion messages per key. Beyond that, two of them may turn out the same by chance.
