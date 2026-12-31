# 📍 Lesson 8 of 10 — Hybrid Encryption & How HTTPS (TLS 1.3) Works

Asymmetric cryptography can set up a secret between strangers, but it's slow. Symmetric encryption is fast, but it needs a shared key first. **Hybrid encryption** uses each for what it does well: the slow one creates a key, and the fast one encrypts the data with it.

**TLS** is the best-known example. It's the protocol that protects HTTPS, and it puts together everything from the last five lessons. The current version is TLS 1.3.

| Question | Answered by | Lesson |
|---|---|---|
| How do both sides get a key? | Diffie–Hellman (X25519) | 6 |
| Is this really `example.com`? | Certificate and signature | 7 |
| How is the data kept secret and unchanged? | AES-GCM or ChaCha20-Poly1305 | 4 |
| How do we know nobody edited the setup? | An HMAC over every message so far | 5 |

## The handshake, message by message

Before any page is sent, the browser and the server exchange a few messages. This is the **handshake**.

```timeline
1 | ClientHello, from the browser | The ciphers it supports, the name of the site it wants, and a fresh Diffie–Hellman public key, called a **key share**.
2 | ServerHello, from the server | The chosen cipher and the server's own fresh key share. Both sides can now calculate the shared secret. Everything after this message is encrypted.
3 | Certificate, from the server | The certificate chain for the site's name.
4 | CertificateVerify, from the server | A signature over the whole handshake so far, made with the private key that belongs to the certificate.
5 | Finished, from both sides | An HMAC over every handshake message. If anyone changed even one byte along the way, it won't match, and the connection ends.
6 | The first request, from the browser | `GET /`, encrypted with AES-GCM.
```

The browser can send its request after a single round trip, there and back. TLS 1.2 needed two.

Messages 3 and 4 look similar, and people often think one of them would do. They answer different questions. The certificate is public, so anyone can copy and show it. The signature proves that the server holds the matching private key *right now*, for *this* connection. A copied certificate is worthless without it.

In the lab, you send the messages yourself and watch what someone on the network can read at each step. Then you leave parts out and see which attack each one was stopping.

```sandbox
type: crypto-tls-handshake
```

## From one shared secret to several keys

The Diffie–Hellman result isn't used as an AES key directly. It goes through **HKDF** first, a function built on HMAC that turns one secret into as many separate keys as you need.

TLS makes different keys for the handshake and for the data, and different ones for each direction. If a key is used for one purpose only, a problem in one place can't spread to another. The handshake messages are mixed in as well, so the keys fit this one connection and no other.

## Fresh keys for every connection

Both key shares are created for one connection and deleted afterwards. Such keys are called **ephemeral**.

Older versions of TLS also allowed another way: the browser made up a key and encrypted it with the server's permanent RSA key. That looks simpler, but it has a serious flaw. Someone could record the traffic today, steal the server's private key years later, and decrypt everything they had saved.

With ephemeral keys, the server's permanent key is used only to *sign*. Stealing it later doesn't open old recordings. This is called **forward secrecy**, and TLS 1.3 made it a requirement. Lesson 9 takes the idea further.

## What HTTPS doesn't hide

| To the network, this is | What |
|---|---|
| **Hidden** | The page address after the domain, page contents, passwords, cookies |
| **Visible** | Your IP address and the server's, how much data is sent, and when |
| **Usually visible** | The name of the site, because it's in the ClientHello |

A newer extension called Encrypted Client Hello hides the name too, where both sides support it.

The larger limit is that TLS protects data **in transit** only. It ends at the server. From there on, the server has the plaintext, and what happens to it depends on how the server stores it. If two servers behind it talk to each other without TLS, that part isn't protected at all.

## The same pattern in your own code

Use TLS whenever you can. When you need to encrypt something for one particular receiver outside a connection, the recipe is the same: key exchange, then HKDF, then AES-GCM.

```js
import {
  createCipheriv,
  diffieHellman, generateKeyPairSync,
  hkdfSync, randomBytes,
} from 'node:crypto';

function sealFor(theirKey, text) {
  // 1. A new key pair, used once
  const mine =
    generateKeyPairSync('x25519');
  const shared = diffieHellman({
    privateKey: mine.privateKey,
    publicKey: theirKey,
  });
  // 2. From the secret to an AES key
  const key = Buffer.from(
    hkdfSync('sha256', shared,
      '', 'my-app', 32));
  // 3. Encrypt the data
  const nonce = randomBytes(12);
  const c = createCipheriv(
    'aes-256-gcm', key, nonce);
  const data = Buffer.concat([
    c.update(text), c.final(),
  ]);
  return {
    data, nonce, tag: c.getAuthTag(),
    publicKey: mine.publicKey,
  };
}
```

The receiver does the same calculation with their private key and the `publicKey` from the package. In a real project, use a library that has done this for you, such as libsodium.

```quiz
title: Inside an HTTPS connection

# order
Put the TLS 1.3 handshake in order.
1. The browser sends its key share
2. The server sends its key share
3. The server sends its certificate and a signature
4. Both sides confirm with Finished
5. The browser sends the encrypted request
= The two key shares come first, so that everything after them can be encrypted, even the certificate.

# pick
An attacker copies the certificate of `example.com` and shows it to visitors. Why does the connection fail?
- The certificate is encrypted, so it can't be copied | Anyone can download it. Showing it is what it's for.
- The browser notices that the certificate is a copy | A copy is identical to the original.
* The attacker can't sign the handshake with the matching private key | CertificateVerify needs the private key, and the certificate only contains the public one.

# pick
Someone records your HTTPS traffic for a year and then steals the server's private key. The server used TLS 1.3. What can they read?
* None of the recorded traffic | The keys came from key shares that were deleted long ago. The stolen key can only sign.
- All of it | That was possible in older versions, where the permanent key was used to encrypt.
- Only the requests, not the answers | Both directions are protected in the same way.

# pick
Your site uses HTTPS everywhere. A backup of its database is stolen. What does TLS do about it?
- The data in the backup is still encrypted by TLS | TLS encryption was removed when the data reached the server.
* Nothing, because TLS only covers the connection | Data at rest needs its own encryption, with keys kept somewhere else.
- It lets you see who took the backup | TLS doesn't keep such records.

# pick
back: 5
What stops someone from quietly editing the ClientHello, for example to force a weaker cipher?
- The ClientHello is encrypted | It's sent before there's a key, so it can't be.
- The browser sends it twice and compares | It's sent once.
* The Finished message contains an HMAC over the whole handshake | If the two sides saw different messages, their HMACs don't match and the connection ends.
```
