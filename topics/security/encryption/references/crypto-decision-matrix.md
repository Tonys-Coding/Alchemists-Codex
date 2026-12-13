# Applied Cryptography Quick Decision Matrix

Use this reference whenever choosing a cryptographic primitive in Node.js, TypeScript, Python, or Go:

| Need | Recommended Standard | Avoid / Legacy |
|---|---|---|
| **Encrypt data at rest / in transit** | `AES-256-GCM` or `ChaCha20-Poly1305` (with unique 12B nonce + AAD) | `AES-ECB`, raw `AES-CBC` without MAC, `DES` / `3DES`, `RC4` |
| **Hash user passwords** | `Argon2id` (first choice) or `scrypt` / `bcrypt` with unique 16B salt | Plain `SHA-256`, `MD5`, `SHA-1`, unsalted hashes |
| **Verify webhooks / API signatures (shared secret)** | `HMAC-SHA256` + `crypto.timingSafeEqual` | `SHA256(secret + msg)`, `===` string compare |
| **Digital signatures (public verification)** | `Ed25519` (first choice) or `ECDSA P-256` / `RSA-PSS` | `RSA PKCS#1 v1.5` (for new systems), `DSA` |
| **Key exchange between strangers** | `X25519` (ECDHE) + `HKDF-SHA256` | Static RSA key transport (no forward secrecy) |
| **Random keys, nonces, tokens** | `crypto.randomBytes()` / `crypto.randomUUID()` | `Math.random()`, timestamps, sequential IDs |
| **Production key storage & rotation** | KMS **Envelope Encryption** (`KEK` wraps per-record `DEK`, versioned) | Hardcoded `.env` keys in Git, unversioned ciphertexts |
