# 📍 Lesson 8 of 10 — Hybrid Encryption & How HTTPS (TLS 1.3) Works

**Quick Recall (from Lessons 4–6):**
1. *Why do we use AES-256-GCM instead of AES-256-ECB?* → ECB leaks identical plaintext block patterns and has no tamper detection; AES-GCM hides patterns with a unique nonce and proves integrity with an auth tag.
2. *Why don't we encrypt entire HTTP responses with RSA?* → Asymmetric math is thousands of times slower than AES and can only encrypt tiny payloads directly.

**Recap:** Over the last five lessons we assembled every building block: **AES-GCM** (fast bulk encryption + integrity), **SHA-256 / HKDF** (hashing & key derivation), **ECC / Diffie-Hellman** (public-key math), and **X.509 Certificates** (proving server identity). Today we snap them all together into the most important protocol on the internet: **TLS 1.3 (HTTPS)**.

## Definition & Framing

**Hybrid encryption** combines the superpowers of **asymmetric cryptography** (safely agreeing on a secret key with a stranger and proving identity) and **symmetric cryptography** (encrypting gigabytes of data at wire speed with AES-GCM or ChaCha20-Poly1305). **TLS 1.3 (Transport Layer Security)** is the modern hybrid protocol that secures every `https://` connection between your browser and a server in **one single network round trip (1-RTT)**.

## Deep Explanation

### 1. The Magic Trick: Ephemeral Diffie-Hellman Key Exchange (ECDHE)

Before TLS 1.3 even sends your HTTP request, the browser and server need to agree on a shared symmetric AES key **in plain sight of an eavesdropper**! How?

Think of the **Paint Mixing Analogy**:
1. Browser and Server publicly agree on a common starting paint color: **Yellow** (an elliptic curve generator point `G`).
2. Browser picks a secret private color (**Red**) and mixes it with Yellow → sends **Orange** publicly.
3. Server picks a secret private color (**Blue**) and mixes it with Yellow → sends **Green** publicly.
4. Now Browser mixes Server's **Green** with its own secret **Red** → gets **Muddy Brown**.
5. Server mixes Browser's **Orange** with its own secret **Blue** → gets the **EXACT SAME Muddy Brown**!
6. An eavesdropper on Wi-Fi saw Yellow, Orange, and Green—but un-mixing paint back to Red or Blue is mathematically infeasible!

![Diffie-Hellman Key Exchange illustrated via paint mixing (Wikimedia Commons, Public Domain)](assets/wikimedia/Diffie-Hellman_Key_Exchange.svg)

> **How to read this diagram:** Follow Alice (left) and Bob (right) from top to bottom. Both start with the same public **yellow** paint, add their own secret colors (**red** vs. **blue**), and exchange the mixed **orange** and **green** buckets across the public network in the center. Adding their own secret color one more time yields the **exact same brown** on both sides—while an eavesdropper holding only yellow, orange, and green cannot recreate it.

In TLS 1.3, this happens with elliptic curves (**X25519**). Even better: both sides throw away their temporary Red/Blue keys right after the handshake (**ephemeral keys**), giving you **Perfect Forward Secrecy** (Lesson 9!).

### 2. Step-by-Step: One Real TLS 1.3 Handshake

```diagram-flow
ClientHello (+ X25519 PubKey) -> ServerHello (+ X25519 PubKey + Cert + Signature) -> Derive AES-256-GCM Keys via HKDF -> Encrypted HTTP/2 & JSON Traffic
caption: TLS 1.3 completes key agreement, identity verification, and transitions to AES-GCM in a single round trip
```

```diagram-sequence
Browser -> API Server: ClientHello + Ephemeral X25519 PubKey + SNI
API Server -> Browser: ServerHello + Ephemeral X25519 PubKey
API Server -> Browser: [Encrypted] X.509 Cert + CertificateVerify Signature
Browser -> Browser: Verify Cert chain + HKDF(sharedSecret) -> AES-256-GCM Keys
Browser -> API Server: [AES-256-GCM] GET /api/balance + Session Cookie
API Server -> Browser: [AES-256-GCM] 200 OK JSON Payload
caption: Complete 1-RTT TLS 1.3 handshake combining ECDHE, Certificates, HKDF, and AES-256-GCM
```

1. **`ClientHello` (Browser → Server):** Sends supported cipher suites (e.g., `TLS_AES_256_GCM_SHA384`), the hostname (`SNI: api.example.com`), and its fresh ephemeral **X25519 public key**.
2. **`ServerHello` (Server → Browser):** Picks the cipher suite, sends its own ephemeral **X25519 public key**, and immediately derives the handshake symmetric keys.
3. **Encrypted Identity Proof (Server → Browser):** Inside the newly encrypted tunnel, the server sends:
   - Its **X.509 Certificate** (signed by a trusted CA like Let's Encrypt).
   - A **CertificateVerify Digital Signature** signed with the server's *private key* over the entire handshake transcript—proving the server actually owns the certificate (defeating the coffee-shop certificate replay from Lesson 7!).
4. **Application Data (Both Directions):** Both sides expand the shared secret through **HKDF (HMAC-based Key Derivation Function)** into independent client-to-server and server-to-client **AES-256-GCM** (or ChaCha20-Poly1305) traffic keys. Every HTTP header, cookie, and JSON body is now encrypted and authenticated!

| TLS 1.3 Layer | Cryptographic Primitive Used | Job It Solves |
|---|---|---|
| **Key Agreement** | ECDHE (`X25519` / `P-256`) | Agree on a fresh shared secret in public with forward secrecy |
| **Server Identity** | X.509 Certificate + Ed25519/ECDSA/RSA-PSS | Prove you're talking to `github.com`, not an imposter |
| **Key Expansion** | `HKDF-SHA256` | Stretch shared secret into separate send/receive keys & IVs |
| **Bulk Traffic** | `AES-256-GCM` or `ChaCha20-Poly1305` | Fast, tamper-proof encryption of every HTTP request & response |

## Interactive Sandbox Lab

```sandbox
type: crypto-tls-handshake
title: Live Lab — Interactive TLS 1.3 (1-RTT) Handshake Stepper
prompt: Step through every phase of a modern TLS 1.3 handshake backed by live WebCrypto ECDH P-256 key derivation — then toggle Simulate MITM Forged Certificate to watch the browser abort the connection before any data leaks.
```

## Real-World Code Snippet

Here is an end-to-end **X25519 ECDHE + HKDF + AES-256-GCM** hybrid exchange in Node.js `node:crypto`—the exact mathematical core of TLS 1.3 in 25 lines:

```ts
import crypto from 'node:crypto';

// 1. Both client & server generate fresh ephemeral X25519 key pairs
const client = crypto.generateKeyPairSync('x25519');
const server = crypto.generateKeyPairSync('x25519');

// 2. Exchange ONLY public keys over the untrusted network and derive identical shared secrets
const clientShared = crypto.diffieHellman({ privateKey: client.privateKey, publicKey: server.publicKey });
const serverShared = crypto.diffieHellman({ privateKey: server.privateKey, publicKey: client.publicKey });

// 3. Pass the raw shared secret through HKDF to derive a clean 32-byte AES-256 key
const salt = crypto.randomBytes(16);
const info = Buffer.from('tls13-app-traffic-key', 'utf8');
const clientAesKey = Buffer.from(crypto.hkdfSync('sha256', clientShared, salt, info, 32));
const serverAesKey = Buffer.from(crypto.hkdfSync('sha256', serverShared, salt, info, 32));

// 4. Encrypt application traffic with AES-256-GCM using the derived symmetric key
const nonce = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', clientAesKey, nonce);
const ciphertext = Buffer.concat([cipher.update('GET /api/balance HTTP/2', 'utf8'), cipher.final()]);
const tag = cipher.getAuthTag();

// 5. Server decrypts using its independently derived identical AES key
const decipher = crypto.createDecipheriv('aes-256-gcm', serverAesKey, nonce);
decipher.setAuthTag(tag);
const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');

console.log({ keysMatch: clientAesKey.equals(serverAesKey), plaintext });
```

## Gotchas / Common Misconceptions

- **"Using raw `diffieHellman` output directly as an AES key."** Raw Diffie-Hellman bytes are not uniformly random across every bit; always run the shared secret through a **KDF** like `crypto.hkdfSync('sha256', ...)` first!
- **"TLS encrypts the domain name I'm visiting."** By default, the hostname in **SNI (Server Name Indication)** and DNS lookups are still visible to your ISP/Wi-Fi router (though newer standards like **DoH** and **ECH — Encrypted Client Hello** are closing this gap). TLS *does* hide the URL path (`/accounts/42`), headers, cookies, and body.
- **"TLS protects data once it lands in my database."** TLS is strictly **encryption in transit**. The moment Express receives the JSON body, it is plaintext again in server memory until you encrypt it at rest.

## Active Recall Check

Walk through what happens during a TLS 1.3 connection to `https://api.myapp.com`:
1. Why does the protocol run **HKDF** after X25519 key agreement instead of using the raw shared secret directly?
2. Which specific piece of the TLS 1.3 handshake stops a coffee-shop attacker from performing an active **Man-in-the-Middle** attack on the X25519 key exchange?

## Model Answer

1. The raw X25519 output isn't uniformly random, so it makes a poor key by itself. **HKDF** turns it into strong key material and expands it into separate keys for each direction.
2. The **CertificateVerify** signature. The server signs the whole handshake so far, including both X25519 public keys, with the private key that matches its certificate. An attacker who swaps in their own X25519 key changes what was signed and can't create a new signature. The certificate alone isn't enough, because anyone can copy it.
