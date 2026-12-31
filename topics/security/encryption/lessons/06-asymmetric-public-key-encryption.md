# 📍 Lesson 6 of 10 — Asymmetric (Public-Key) Encryption

Symmetric encryption has one gap. Both sides need the same key before they can start, so how does the key get there? You can't send it over the network, because anyone listening would have it too. This is the **key distribution problem**.

It also grows quickly. If every pair in a group needs its own key, 10 people need 45 keys, and 1,000 people need 499,500.

**Asymmetric encryption**, also called public-key encryption, solves it by giving each person two keys instead of one.

## Two keys that belong together

A **key pair** is created in one step and has two halves:

- The **public key** can be given to anyone. You can print it on a poster.
- The **private key** stays with its owner and is never sent anywhere.

The two halves are used on opposite sides, and that gives you two different tools:

| To do this | Use | The other side uses |
|---|---|---|
| Send someone a secret | *Their* public key to encrypt | Their private key to decrypt |
| Prove that a message is yours | *Your* private key to sign | Your public key to verify |

This lesson is about the first row. Lesson 7 covers the second.

Notice what is gone: nobody had to deliver a secret. The public key can travel in plain sight, because all it can do is lock things.

## The math behind it: easy one way, hard to reverse

Asymmetric encryption rests on calculations that are quick in one direction and hopeless in the other, unless you know one extra fact. Such a calculation is called a **trapdoor function**, and the private key is the trapdoor.

**RSA** uses multiplication. Multiplying two large prime numbers takes no time. Finding those two primes again, starting from the result, takes longer than anyone can wait. Here it is with tiny numbers:

```text
Two primes     p = 61, q = 53
In both keys   n = 61 × 53 = 3233
Public key     e = 17
Private key    d = 2753

Encrypt 65
65^17 mod 3233 = 2790

Decrypt 2790
2790^2753 mod 3233 = 65
```

`mod` means "the remainder after dividing". You can only calculate `d` if you know `p` and `q`. With 3233 anyone can find them. In real RSA, `n` has more than 600 digits.

**Elliptic curve cryptography** (ECC) uses a different problem, based on points on a curve. It's just as hard to reverse with much smaller numbers, which makes it faster:

| Strength | RSA key | Elliptic curve key |
|---|---|---|
| Common minimum | 2048 bits | 224 bits |
| Same as AES-128 | 3072 bits | 256 bits |
| Same as AES-256 | 15360 bits | 521 bits |

For new projects, **X25519** is the usual curve for agreeing on keys, and **Ed25519** is the one for signatures.

## Diffie–Hellman: agreeing on a key in public

There's a second way to solve the key problem. Instead of encrypting a key and sending it, both sides *calculate* the same key. Every message they exchange can be public. This is **Diffie–Hellman key exchange**, and nearly every secure connection uses it.

Both sides start with two public numbers. Here they are `g = 5` and `p = 23`.

| Step | Alice | Bob |
|---|---|---|
| Pick a private number | a = 6 | b = 15 |
| Calculate a public one | 5⁶ mod 23 = **8** | 5¹⁵ mod 23 = **19** |
| Exchange the public ones | receives 19 | receives 8 |
| Combine with your own private number | 19⁶ mod 23 = **2** | 8¹⁵ mod 23 = **2** |

Both end up with 2, the **shared secret**, and 2 was never sent. Someone listening saw 5, 23, 8, and 19. To get further, they'd have to find out which power of 5 gives 8. With numbers this small, that's easy. With real ones, nobody knows how.

A common way to picture it is mixing paint. Mixing is easy, but you can't take a color back out of a mix. The lab uses both: paint for the idea and numbers for the calculation. It begins with the small RSA key from above.

```sandbox
type: crypto-diffie-hellman
```

## The missing piece: whose key is it?

In the lab's last task, an attacker sits in the middle and swaps the public keys for their own. Both sides finish without an error, and both share a secret with the attacker. This is a **man-in-the-middle attack**.

Public-key math protects against someone who only listens. It says nothing about *who* you're talking to. For that, a public key has to come with proof of its owner, and that's what signatures and certificates in lesson 7 are for.

## Why it isn't used for everything

| | Symmetric | Asymmetric |
|---|---|---|
| **Keys** | One, shared | Two, one of them public |
| **Speed** | Very fast, gigabytes per second | Hundreds of times slower or more |
| **Message size** | Any | About 190 bytes with RSA-2048 |
| **Typical use** | The data itself | Agreeing on keys, signing |

So the two are combined: asymmetric cryptography gets a key to both sides, and AES does the rest. That is **hybrid encryption**, the subject of lesson 8.

If you do encrypt something small with RSA, use OAEP padding. It adds randomness, so the same message never gives the same ciphertext twice. Plain RSA without padding is not secure.

```js
import {
  privateDecrypt, publicEncrypt,
} from 'node:crypto';

// Node uses OAEP padding by default
const oaepHash = 'sha256';
const box = publicEncrypt(
  { key: publicKey, oaepHash },
  Buffer.from('a short secret'));

privateDecrypt(
  { key: privateKey, oaepHash },
  box); // 'a short secret'
```

```quiz
title: Public and private keys

# pick
You want to send Bob a file that only Bob can read. Which key do you need?
- Your own private key | That one is for signing. Anyone with your public key could undo it.
* Bob's public key | Only Bob's private key can decrypt the result.
- Bob's private key | You should never have it. If you did, Bob's secrets wouldn't be secret.

# order
Put a Diffie–Hellman key exchange in order.
1. Both sides agree on public numbers
2. Each side picks a private number
3. Each side calculates a public value and sends it
4. Each side combines the other's public value with its own private number
= The shared secret appears only in the last step, on both sides at once. It never crosses the network.

# pick
Someone records a complete Diffie–Hellman exchange. Why can't they calculate the shared secret?
- The public values are encrypted | They're sent in the open. That is the whole point.
* They'd need one of the private numbers | Getting one from a public value means reversing a calculation that nobody can reverse at real sizes.
- The recording comes too late, because the key expires | Time has nothing to do with it. The recording never contained enough.

# pick
A developer encrypts 5 MB photos directly with RSA-2048, and the code throws an error. What should they do?
- Use a longer RSA key | Even RSA-4096 takes only a few hundred bytes.
- Cut the photo into pieces of 190 bytes | It might run, but it would be extremely slow, and it's nobody's idea of a safe design.
* Encrypt the photo with AES, and the AES key with RSA | That is hybrid encryption. The AES key is 32 bytes, which fits easily.

# pick
back: 3
Alice and Bob now have a shared secret. What do they use for the messages that follow?
- RSA, because it's stronger than AES | Strength isn't the difference. RSA is far too slow for this.
* A symmetric cipher such as AES | It's fast and has no practical size limit. All it needed was a shared key, and now there is one.
- Diffie–Hellman again for each message | It makes keys. It doesn't encrypt messages.
```
