# 📍 Lesson 2 of 10 — Classical Ciphers & Kerckhoffs's Principle

A **cipher** is a method for turning plaintext into ciphertext and back. Classical ciphers work on letters, by hand. Nobody should use them today, but they're small enough to see right through, and they show four ideas that every modern cipher is judged by: how many keys there are, whether patterns survive, what happens when a key repeats, and what exactly has to stay secret.

There are two basic moves:

- **Substitution** replaces each letter with another one. `CAT` becomes `FDW`.
- **Transposition** keeps the letters and changes their order. `CAT` becomes `TCA`.

Modern ciphers such as AES still use both, many times over.

## Caesar: too few keys

The **Caesar cipher** moves every letter the same number of places along the alphabet. That number is the key. With key 3, A becomes D and Z wraps around to C.

```text
Plaintext     H   E   L   L   O
Count A as 0  7   4  11  11  14
Add key 3    10   7  14  14  17
Ciphertext    K   H   O   O   R
```

To decrypt, subtract the key instead.

The set of all possible keys is called the **keyspace**. Here it has 25 useful keys, because moving by 26 changes nothing. Trying them all is a **brute-force attack**, and against 25 keys it takes a minute with a pencil.

So the first requirement for any cipher is a keyspace too large to search.

## Substitution: patterns survive

Now replace letters by a shuffled alphabet instead of a fixed shift: A becomes Q, B becomes M, and so on. The key is the whole table. There are 26 × 25 × 24 × … × 1 possible tables, which is about 400 trillion trillion. At a billion a second, trying them all would take almost 13 billion years.

It can still be broken in an afternoon, because each letter is always replaced by the same symbol. In English, about 13% of letters are E, 9% are T, and 8% are A. The most common symbol in the ciphertext is therefore probably E, whatever it looks like now. Counting symbols and matching them to the language is called **frequency analysis**.

The second requirement: the ciphertext must not keep any pattern of the plaintext. A huge keyspace is no help if there's a way around guessing.

## Vigenère: keys that repeat

The **Vigenère cipher** hides letter frequencies by using several Caesar shifts in turn. A keyword sets the shifts: K moves by 10, E by 4, Y by 24, and then it starts again.

```text
Plaintext   A  T  T  A  C  K
Key         K  E  Y  K  E  Y
Ciphertext  K  X  R  K  G  I
```

The two T's became X and R, so counting all the letters together tells you nothing.

The weakness is the repeat. If the keyword has 3 letters, then letters 1, 4, 7, 10… all had the same shift. Take only those and you have a plain Caesar cipher, which frequency analysis breaks. Do that three times, and the whole key is found. A longer keyword only means more rounds of the same easy work.

In the lab, you encrypt with a Caesar wheel, then break three messages: by brute force, by letter frequency, and one key letter at a time.

```sandbox
type: crypto-classical-breaker
```

## The one-time pad: perfect, and impractical

Make the key random and as long as the message, so that it never repeats, and you have a **one-time pad**. It can't be broken, not even with unlimited computing power. Every possible message of that length is equally likely, so there is nothing to work out.

That holds only under three conditions:

1. The key is truly random.
2. It is at least as long as the message.
3. It is used for one message, and never again.

On a computer, the pad is combined with the message by **XOR**. XOR compares two bits and gives 1 if they differ. Doing it twice with the same value gets you back where you started, so the same step encrypts and decrypts.

That is also why the third condition matters. Encrypt two messages with one pad, XOR the two ciphertexts, and the pad cancels out:

```js
const xor = (a, b) =>
  a.map((byte, i) => byte ^ b[i]);

const c1 = xor(message1, pad);
const c2 = xor(message2, pad);

xor(c1, c2);
// the same as
xor(message1, message2);
```

What's left contains no key at all, only two messages mixed together. Guess a word in one, and the matching letters of the other appear. The same mistake is still made with modern ciphers, and lesson 4 shows it.

A key as long as everything you'll ever send isn't practical. Modern ciphers use a short key instead and make a long, random-looking stream from it.

## Kerckhoffs's principle: only the key is secret

> A cipher must stay secure even if everything about it, except the key, is public.

This is **Kerckhoffs's principle**. Relying on a secret method instead is called **security through obscurity**, and it fails for practical reasons:

- **The method gets out.** It ships inside an app or a device, and people take those apart.
- **It can't be swapped quickly.** A leaked key is replaced in a minute. A leaked method means new software for everyone.
- **Nobody has tested it.** AES has been attacked in public by experts for more than 20 years. A homemade cipher has been checked by the person who made it.

Here is what each cipher in this lesson adds to that:

| Cipher | What breaks it | The rule for modern ciphers |
|---|---|---|
| Caesar | Trying all 25 keys | Have too many keys to try |
| Substitution | Counting letters | Leave no patterns |
| Vigenère | The repeating key | Never repeat the key stream |
| One-time pad | Using it twice | Use each key stream once |

```quiz
title: What makes a cipher weak

# pick
A substitution cipher has about 400 trillion trillion possible keys. Why is it still easy to break?
- Computers can now try that many keys | At a billion a second it takes almost 13 billion years.
* Each letter always becomes the same symbol | The most common symbol is still E. Nobody has to try keys at all.
- The table is too long to keep secret | It's only 26 letters, and the attack works without ever seeing it.

# order
You have a long Vigenère ciphertext and no key. Put the attack in order.
1. Work out how long the keyword is
2. Split the letters into groups that share a key letter
3. Count the letters in each group
4. Shift each group until its counts look like English
= Once you know where the key repeats, each group is an ordinary Caesar cipher.

# pick
Two messages were encrypted with the same one-time pad. An attacker XORs the two ciphertexts. What do they get?
- The pad | Not directly. The pad is exactly what disappears.
* Both plaintexts mixed together, without the pad | The pad is in both, so it cancels out. That leaves something people can untangle.
- Random noise, because the pad is unbreakable | That holds only while each pad is used once.

# pick
A vendor says: "We don't publish our encryption algorithm, so it's safer than AES." What is the strongest objection?
* If the algorithm leaks, every copy has to be replaced | And it does leak, because it ships inside the product. With a public algorithm, you'd only change a key.
- Secret algorithms are always slower than AES | Speed isn't the issue, and it may not even be true.
- Encryption algorithms must be published by law | No such law exists. It's a design rule.

# pick
back: 1
A game scrambles its save files with a secret method, but uses no key. Going by lesson 1, what is that?
- Encryption, with the method as the key | A key is something you can change without changing the method. Here you can't.
* Encoding | There's no key, and anyone who learns the method can reverse it.
- Hashing | The game reads its save files back, so the step can be reversed.
```
