# 📍 Lesson 7 of 10 — Digital Signatures & Trust Certificates

**Recap:** Last lesson we used public-key pairs to encrypt secrets for a stranger, but uncovered a dangerous flaw: *how do you know a public key actually belongs to `github.com` and not an attacker sitting on your Wi-Fi?*

## Definition & Framing

A **digital signature** is the cryptographic reverse of public-key encryption: the sender signs a message's hash using their **private key**, and anyone in the world can verify the signature using the sender's **public key**. A **digital certificate** (X.509) is a digital passport—a public key bound to a domain name (like `api.stripe.com`) and digitally signed by a trusted third party called a **Certificate Authority (CA)**.

Digital signatures provide **authenticity** (who sent it), **integrity** (it wasn't altered), and **non-repudiation** (the signer can't credibly claim they didn't sign it).

## Deep Explanation

### 1. How a Digital Signature Works (Hash + Sign)

Because asymmetric math is slow, you never sign a whole 20 MB software update directly. Instead:
1. **Sender (Signing):** Compute `digest = SHA-256(message)`, then sign `digest` with the **private key** (using **Ed25519**, **ECDSA**, or **RSA-PSS**) to produce a tiny 64-byte **signature**. Send `(message, signature)`.
2. **Receiver (Verification):** Independently compute `SHA-256(message)` and run `verify(publicKey, digest, signature)`.
   - If even **one character** of `message` changed, the digests don't match → verification returns `false`.
   - If someone tried to forge the signature without the private key → verification returns `false`.

```diagram-flow
Document -> SHA-256 Digest -> Sign With Private Key -> Attach Signature -> Receiver Verifies With Public Key
caption: Digital signatures prove authenticity and integrity without hiding (encrypting) the document
```

![Digital signature signing and verification workflow (Wikimedia Commons, Public Domain)](assets/wikimedia/Digital_Signature_diagram.svg)

> **How to read this diagram:** On the **left (Signing)**, the document is hashed first and that compact hash is signed with the sender's **private key**. On the **right (Verification)**, the receiver independently hashes the received document and checks the attached signature using the sender's **public key**—if the two hashes match, the document is authentic and unaltered.

Notice the crucial mental distinction:
- **Encryption (Public → Private):** Hides content so only the private-key owner can read it.
- **Signing (Private → Public):** Leaves content readable, but proves only the private-key owner could have produced it.

### 2. Solving the Imposter Problem: Certificates & Chains of Trust

Imagine you visit `https://chase.com` on airport Wi-Fi. An attacker could intercept your request and send back their own public key saying *"Hi, I'm chase.com!"*

How does Chrome or Safari catch the lie instantly?
1. Your operating system and browser ship with a pre-installed list of ~150 **Root Certificate Authorities** (like DigiCert, Let's Encrypt, GlobalSign) whose public keys your device already trusts.
2. When Chase sets up HTTPS, they prove to a CA (e.g., DigiCert) that they control `chase.com`. DigiCert then issues an **X.509 Certificate** containing:
   - Domain: `chase.com`
   - Chase's **Public Key**
   - Expiration date
   - **DigiCert's Digital Signature** over all of the above!
3. When you connect, Chase sends its certificate. Your browser verifies DigiCert's signature using the trusted Root CA public key built into macOS/Windows/iOS.
4. Because the airport attacker does *not* have DigiCert's private key, they cannot forge a valid certificate for `chase.com`—so your browser throws the scary red **"Your connection is not private"** warning!

```diagram-sequence
Browser -> chase.com Server: Connect to https://chase.com
chase.com Server -> Browser: Send X.509 Certificate (PubKey + DigiCert Signature)
Browser -> OS Root CA Store: Look up pre-installed DigiCert Root Public Key
Browser -> Browser: Verify DigiCert signature + domain match + expiry
chase.com Server -> Browser: Sign handshake challenge with chase.com Private Key
caption: Certificates bind a domain to a public key; Root CAs let your browser verify the signature offline
```

| Concept | Who Holds Private Key? | Who Can Verify? | Real-World Example |
|---|---|---|---|
| **HMAC-SHA256** | Both sender & receiver share 1 secret | Only parties holding the secret | Stripe webhooks, internal microservices |
| **Digital Signature (Ed25519)** | Only the signer | **Anyone** with the public key | Signed Git commits, npm/macOS app signing, RS256/EdDSA JWTs |
| **X.509 Certificate** | Domain owner (for leaf cert) & CA (for signing) | Every browser on Earth via Root Store | Every `https://` website on the web |

## Interactive Sandbox Lab

```sandbox
type: crypto-ecdsa-signature
title: Live Lab — Real WebCrypto ECDSA P-256 Digital Signatures
prompt: Sign a software release manifest with Alice's ECDSA P-256 private key, verify it with her public key, then try tampering 1 character or swapping to Mallory's impostor key to see cryptographic verification catch the forgery instantly.
```

## Real-World Code Snippet

Here is **Ed25519** (the fast, modern elliptic-curve signature algorithm used by SSH, Signal, and modern software signing) in Node.js `node:crypto`:

```ts
import crypto from 'node:crypto';

// 1. Release build server generates an Ed25519 signing key pair
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');

const releaseManifest = Buffer.from(
  JSON.stringify({ version: '2.4.0', sha256: '9f86d081884c7d659a2feaa0c55ad015' }),
  'utf8'
);

// 2. Build server signs the manifest with its PRIVATE key
const signature = crypto.sign(null, releaseManifest, privateKey);

// 3. Client app (holding only the PUBLIC key) verifies authenticity & integrity
const isAuthentic = crypto.verify(null, releaseManifest, publicKey, signature);

// 4. If an attacker alters even a single character in transit...
const tamperedManifest = Buffer.from(
  JSON.stringify({ version: '2.4.1', sha256: '9f86d081884c7d659a2feaa0c55ad015' }),
  'utf8'
);
const isTamperedValid = crypto.verify(null, tamperedManifest, publicKey, signature);

console.log({ isAuthentic, isTamperedValid }); // { isAuthentic: true, isTamperedValid: false }
```

## Gotchas / Common Misconceptions

- **"A digitally signed file or JWT is secret."** No! Signing does *not* encrypt the payload. Anyone can read a signed release manifest or signed JWT; the signature solely proves it hasn't been forged or altered.
- **"HTTPS padlock means a website is trustworthy and not a scam."** Careful! A certificate from Let's Encrypt only proves that you are talking securely to whoever owns `totally-real-bank-login.xyz`—phishing sites get valid HTTPS certificates all the time! Certificates prove **domain ownership**, not moral trustworthiness.
- **"Never turn off TLS certificate verification (`rejectUnauthorized: false`) in production."** Setting `NODE_TLS_REJECT_UNAUTHORIZED=0` in Node/Express disables the entire chain-of-trust check and opens your app wide to trivial Man-in-the-Middle attacks.

## Active Recall Check

Suppose an attacker on a public coffee-shop router intercepts your browser's request to `https://github.com` and replies with a **copy of GitHub's real X.509 certificate** (which is public!)—without knowing GitHub's private key.

1. Will your browser accept the certificate's CA signature as valid?
2. Why will the attacker *still* fail to impersonate `github.com` during the handshake?

## Model Answer

1. **Yes.** It is GitHub's genuine certificate, so the CA's signature on it is valid. A certificate is public, so having a copy proves nothing about who sent it.
2. The server must also prove that it holds the **private key** that matches the certificate, by signing data from this particular handshake. The browser checks that signature with the public key inside the certificate. The attacker has no private key, so they can't produce a valid signature and the browser ends the connection. Putting their own public key in the certificate would break the CA's signature.
