# 🎓 Capstone Self-Test: Encryption & Applied Cryptography

Answer these 5 synthesis questions front-to-back without peeking at your scrolls to confirm the entire mental model stuck:

1. **Primitive Selection (Lessons 1, 4, 5):** You're building an Express + PostgreSQL SaaS app. Choose the exact cryptographic primitive for each of these four items and justify why:
   - (a) User login passwords
   - (b) Incoming Stripe webhook verification
   - (c) Stored user Google Calendar OAuth refresh tokens
   - (d) Content-addressed file deduplication IDs

2. **Nonce Reuse & AAD (Lessons 2, 4):** Why does reusing a `(key, nonce)` pair in **AES-256-GCM** cause a catastrophic failure similar to the **two-time pad**, and what attack does passing `userId` as **AAD** prevent?

3. **TLS 1.3 End-to-End Trace (Lessons 6, 7, 8):** Trace what happens in a single TLS 1.3 handshake to `https://api.bank.com`—specifically explaining the separate jobs of **X25519**, the **X.509 Certificate**, **HKDF**, and **AES-256-GCM**.

4. **Forward Secrecy vs. Static Keys (Lesson 9):** An attacker records encrypted traffic for 2 years ("Harvest Now, Decrypt Later") and then compromises the server's long-term TLS private key. Why can they decrypt traffic from an old static-RSA TLS 1.2 server, yet **cannot** decrypt traffic from a TLS 1.3 server?

5. **Zero-Downtime Key Rotation (Lesson 10):** How does **Envelope Encryption** (`KEK` in KMS + per-record `DEK` + `kekVersion`) let you rotate a compromised master key across millions of database rows without taking your API offline?
