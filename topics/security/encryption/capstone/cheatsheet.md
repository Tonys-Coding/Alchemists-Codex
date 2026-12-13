# 🎓 Curriculum Cheat Sheet: Encryption & Applied Cryptography

A 5-minute recap of all 10 lessons—ideal before interviews or designing a secure backend.

1. **Encoding vs. Hashing vs. Encryption:** **Encoding** (Base64) is reversible with *no key* (transport only). **Hashing** (SHA-256, Argon2) is *one-way* (integrity/passwords). **Encryption** (AES-GCM) is reversible *only with a secret key* (confidentiality).
2. **Kerckhoffs's Principle:** Assume the attacker has your source code; put 100% of your security in a high-entropy secret key—never in a secret custom algorithm.
3. **Symmetric Encryption (AES & ChaCha20):** One shared key encrypts and decrypts at GB/sec via **confusion** (hiding key relationship) and **diffusion** (avalanche effect). AES always operates on 128-bit (16-byte) blocks.
4. **Block Modes, Nonces & AEAD:** Never use **ECB** (leaks block patterns). Default to **AES-256-GCM** (or ChaCha20-Poly1305): requires a unique public 12-byte **nonce** per encryption, protects against tampering with a 16-byte **Auth Tag**, and binds context via **AAD**.
5. **Hashing, Salts & HMAC:** Use **SHA-256** for fast file/content fingerprints, **Argon2id / scrypt** with a unique per-user **salt** for passwords, and **HMAC-SHA256** + `crypto.timingSafeEqual` for webhooks and API authentication.
6. **Asymmetric (Public-Key) Encryption:** **Public key** locks (encrypts); **private key** unlocks (decrypts). Solves key distribution between strangers via trapdoor math (**RSA-OAEP**, **ECC / X25519**), but is slow and limited to tiny payloads.
7. **Digital Signatures & Certificates:** Reverse of encryption—sign a hash with the **private key** (**Ed25519** / ECDSA), verify with the **public key**. **X.509 Certificates** signed by trusted **Certificate Authorities** prove a public key truly belongs to a domain.
8. **Hybrid Encryption & TLS 1.3:** HTTPS combines **X25519 ECDHE** (key agreement in public) + **X.509 Certificate & Signature** (identity) + **HKDF** (key expansion) + **AES-256-GCM** (fast encrypted traffic) in one round trip.
9. **End-to-End Encryption & Forward Secrecy:** E2EE keeps relay servers blind by encrypting strictly between user devices; **Forward Secrecy** (ephemeral keys + ratchets) ensures stealing a key today cannot unlock yesterday's recorded traffic.
10. **Production Key Management:** Never roll your own crypto, never commit keys, never use `Math.random()`, always version ciphertexts (`kekVersion`), and use **KMS Envelope Encryption** (KEK wraps per-record DEKs) for zero-downtime key rotation.

## What's Next
- **OAuth 2.0, OIDC & JWT Security** — how identity tokens, PKCE, and refresh-token rotation build on signatures and HTTPS.
- **Zero-Knowledge Proofs & Post-Quantum Cryptography (ML-KEM)** — how TLS and modern protocols are preparing for quantum computers.
- **PostgreSQL Security & Row-Level Access Control** — pairing column-level envelope encryption with database isolation.
