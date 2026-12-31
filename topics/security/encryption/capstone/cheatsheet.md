# Cheat Sheet

The ten lessons in one place: what the terms mean, what to use, and what to look out for.

## The main idea of each lesson

1. **Encoding, hashing, encryption.** Only encryption has a key, so only encryption keeps a secret.
2. **Classical ciphers.** A cipher needs many keys, no visible patterns, and no key used twice. Only the key is secret, never the method.
3. **AES.** It encrypts 16 bytes at a time with a shared key. It's safe if the key is random.
4. **Modes.** Use AES-GCM with a new nonce for every message. The tag detects changes.
5. **Hashing.** Passwords need a salt and a slow hash. Messages need an HMAC.
6. **Public keys.** Encrypt with the receiver's public key. Diffie–Hellman gives two sides a shared secret in public.
7. **Signatures.** Sign with your private key, verify with the public one. A certificate says whose key it is.
8. **TLS 1.3.** Fresh key shares, a certificate, a signature, then AES-GCM. It protects data on the way, not on the server.
9. **End-to-end encryption.** Only the devices have the keys, and ratchets keep changing them.
10. **Key management.** A KMS keeps the main key. Each record gets its own data key, stored wrapped.

## What to use

| You want to | Use |
|---|---|
| Encrypt data and read it later | AES-256-GCM |
| Store passwords | Argon2id, with a salt per user |
| Check whether a file has changed | SHA-256 |
| Check a message from someone who shares a key with you | HMAC-SHA256 |
| Prove to everyone who made something | Ed25519 signature |
| Agree on a key with a stranger | X25519, plus a certificate |
| Keep keys | A KMS, with one data key per record |

## Terms that are easy to mix up

| Term | Meaning |
|---|---|
| **Nonce** or **IV** | A value used once per message. Public. |
| **Salt** | A random value per password. Public. |
| **Tag** | Proof that a ciphertext is unchanged. Made by GCM. |
| **HMAC** | Proof that a message is unchanged. Made with a shared key. |
| **Signature** | The same proof, but anyone can check it. |
| **Confidentiality** | Nobody else can read it. |
| **Integrity** | Nobody changed it. |
| **Authenticity** | It comes from who it says. |
| **Forward secrecy** | A key stolen today doesn't open yesterday's messages. |

## Sizes

- **16 bytes:** an AES block, and the tag of AES-GCM
- **12 bytes:** the nonce for AES-GCM
- **32 bytes:** a SHA-256 hash, an AES-256 key, an X25519 key
- **190 bytes:** the most that RSA-2048 with OAEP can encrypt
- **4 billion:** the most messages per key with random GCM nonces

## Warning signs in code

| You see | The problem |
|---|---|
| Text that ends in `==`, called "encrypted" | It's probably Base64. There is no key. |
| `aes-256-ecb` | Repeated blocks stay visible |
| A nonce that is fixed or made from an ID | The keystream repeats |
| `sha256(password)` | Too fast, and no salt |
| `===` on an HMAC or token | The response time leaks how much was right |
| `Math.random()` for a token or key | It can be predicted |
| `rejectUnauthorized: false` | Any server is accepted |
| A key in the source code | Everyone with the code has it |
