# 📍 Lesson 7 of 10 — Digital Signatures & Trust Certificates

A **digital signature** is a short piece of data that proves two things about a message: it hasn't been changed, and it was approved by the holder of one particular private key. Anyone can check it with the matching public key.

A signature gives you:

- **Integrity.** Change one character, and the check fails.
- **Authenticity.** Only the holder of the private key could have made it.
- **Non-repudiation.** The signer can't easily deny it later, because nobody else has that key.

It doesn't hide anything. A signed message is still readable by everyone.

## How signing works

The signer does three things:

1. Hash the message with SHA-256.
2. Calculate the signature from the hash and the **private key**.
3. Send the message together with the signature.

The receiver does two:

1. Hash the message again.
2. Check the signature against that hash, with the **public key**.

So the private key makes a signature, and the public key can only check one.

The message is hashed first, because public-key math only works on short inputs. A 4 GB file and a one-line email both become 32 bytes. That is also why collisions matter: if two files had the same hash, a signature on one would be valid for the other. It's the reason nobody signs with MD5 or SHA-1 anymore.

In Node, one call does the hashing and the signing:

```js
import {
  generateKeyPairSync, sign, verify,
} from 'node:crypto';

const { publicKey, privateKey } =
  generateKeyPairSync('ed25519');

const file = Buffer.from('app 2.1');
const sig =
  sign(null, file, privateKey);

verify(null, file, publicKey, sig);
// true

const other = Buffer.from('app 2.2');
verify(null, other, publicKey, sig);
// false
```

**Ed25519** is the best choice for new code. **ECDSA** and **RSA-PSS** are the other two you'll meet, mostly in certificates.

In the lab you sign a message with a real key, break the signature by changing a word, and then find the one message out of four that you can trust.

```sandbox
type: crypto-ecdsa-signature
```

## Signature, HMAC, or encryption?

All three use a key, and they're easy to mix up. Ask what each one proves, and to whom.

| | Encryption | HMAC | Signature |
|---|---|---|---|
| **Hides the message** | Yes | No | No |
| **Detects changes** | Only with a tag | Yes | Yes |
| **Who can make it** | Key holders | Both sides, same key | One person, private key |
| **Who can check it** | Key holders | Both sides, same key | Everyone, public key |
| **Typical use** | Private data | Webhooks between two servers | Software updates, certificates |

The deciding question between the last two: does everyone who checks it also have to be trusted not to make one? With an HMAC, whoever can check can also create. An app on a million phones can't hold an HMAC key safely, but it can hold a public key.

## Certificates: proof of who owns a key

The lab's last task shows the gap that is left. A valid signature proves that the message fits the *public key you checked it with*. If an attacker gave you that key, everything looks fine.

A **certificate** closes the gap. It's a small file that says "this public key belongs to this name", signed by someone you already trust. The standard format is called **X.509**, and it contains:

- the name it's for, such as `example.com`
- that site's public key
- the first and last day it is valid
- who issued it
- the issuer's signature over all of the above

The issuer is a **certificate authority**, or CA. Before signing, it checks that the person asking really controls the domain, for example by having them place a certain file on the website.

Why trust the CA? Because your browser or operating system comes with a list of about 150 **root certificates**. A root rarely signs websites itself. It signs an **intermediate** certificate, and that one signs the website's. This is the **chain of trust**:

```text
Root CA          built into your device
   ↓ signs
Intermediate CA  issues certificates
   ↓ signs
example.com      the site you opened
```

Your device already trusts the first one, so it can check the rest.

When you open a site, your browser checks that every signature in the chain is valid, that it ends at a root it knows, that the name matches the address, and that nothing has expired. If one of these fails, you get the full-page warning.

## What the padlock tells you

It tells you that the connection is encrypted, and that the server at the other end controls the domain in the address bar.

It does *not* tell you that the site is honest. Anyone can register `paypa1-login.com` and get a valid certificate for it, free, within minutes. The certificate is correct. It just isn't PayPal's.

In code, the same check happens whenever you call an HTTPS address, and sometimes it gets in the way during development. The quick fix is dangerous:

```js
new https.Agent({
  rejectUnauthorized: false, // don't
});
```

This accepts any certificate from anyone. The connection is still encrypted, but possibly to an attacker, as in the man-in-the-middle attack from lesson 6. Add your test certificate to the trusted list with the `ca` option instead.

```quiz
title: Signatures and certificates

# pick
An app downloads updates and has to be sure that they come from its maker. Why sign them instead of adding an HMAC?
- An HMAC can't detect changes in large files | It can. Size makes no difference.
* Every copy of the app would need the HMAC key | Anyone who takes the app apart could then make valid updates. A public key can only check them.
- A signature also hides the contents of the update | It doesn't hide anything.

# pick
You receive a signed contract. The signature is valid for the public key that came in the same email. What do you know?
- The contract was signed by the person named in it | Only if you know that the key is theirs. An attacker could have sent both.
* It hasn't changed since the owner of that key signed it | That's all. Who owns the key is a separate question, and a certificate answers it.
- Nobody else has read the contract | Signing doesn't hide anything.

# order
Your browser checks the certificate of `example.com`. Put the chain in order, starting with what it already trusts.
1. The root certificate on your device
2. The intermediate certificate, signed by the root
3. The site's certificate, signed by the intermediate
4. The public key of `example.com`
= Trust starts at a key you already have and is passed on, one signature at a time.

# pick
A fake shop at `amaz0n-deals.com` has a valid certificate and a padlock. How is that possible?
- The certificate authority made a mistake | It checked the only thing it promises to check.
* Its owner really does control that domain | A certificate connects a key to a name. It says nothing about honesty.
- The padlock can be faked by any website | The browser draws it, and only after a successful check.

# line
This request sends an encrypted password, but possibly to the wrong server. Which line is to blame?
| const agent = new https.Agent({
|   keepAlive: true,
>   rejectUnauthorized: false,
| });
| https.request(url, { agent, method: 'POST' });
= It turns off the certificate check, so any server in the middle is accepted. The encryption still works, just not with the right partner.
```
