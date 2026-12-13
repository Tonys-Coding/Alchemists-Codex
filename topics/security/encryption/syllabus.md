# Encryption & Applied Cryptography
Familiarity: 🟢 New
Scope: Full floor-to-ceiling 10-lesson arc for beginners—starting from what encryption actually is (vs. encoding and hashing), progressing through symmetric ciphers, integrity, public-key math, TLS 1.3, end-to-end messaging, and production key management.

| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | Encryption vs. Encoding vs. Hashing | Plaintext, ciphertext, keys, and why Base64 and SHA-256 are not encryption | 🟢 | ⬜ |
| 2 | Classical Ciphers & Kerckhoffs's Principle | Caesar/Vigenère intuition, frequency analysis, and why security lives in the key, not secrecy | 🟢 | ⬜ |
| 3 | Symmetric Encryption & AES | Shared secret keys, block vs. stream ciphers, and how AES scrambles data | 🟢 | ⬜ |
| 4 | Block Modes, IVs & Authenticated Encryption | Why ECB leaks patterns, how nonces/IVs work, and why AES-256-GCM is the modern default | 🟡 | ⬜ |
| 5 | Cryptographic Hashing, Salts & HMAC | One-way fingerprints, password storage (Argon2/bcrypt), and tamper detection with HMAC | 🟡 | ⬜ |
| 6 | Asymmetric (Public-Key) Encryption | Key pairs, trapdoor one-way functions, and solving the key-distribution problem (RSA & ECC) | 🟡 | ⬜ |
| 7 | Digital Signatures & Trust Certificates | Proving who sent a message, X.509 certificates, and how Certificate Authorities work | 🟡 | ⬜ |
| 8 | Hybrid Encryption & How HTTPS (TLS 1.3) Works | Combining Diffie-Hellman key exchange, certificates, and AES-GCM in a real browser request | 🔴 | ⬜ |
| 9 | End-to-End Encryption & Forward Secrecy | Zero-knowledge messaging (WhatsApp/Signal), ephemeral keys, and double-ratchet intuition | 🔴 | ⬜ |
| 10 | Production Key Management & Common Pitfalls | KMS/envelope encryption, key rotation, timing attacks, and why you never roll your own crypto | 🔴 | ⬜ |
