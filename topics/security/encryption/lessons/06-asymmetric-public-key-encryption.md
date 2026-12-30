# 📍 Lesson 6 of 10 — Asymmetric (Public-Key) Encryption

You're in a strange town, and you need to tell a merchant something private. You've never met. Eve sits between you and hears every word that either of you says.

AES would do it, if you had a key in common. But how do you agree on a key, out loud, in front of Eve?

```bet
For most of history the answer was the same. What was it?
- Say the key quietly | Eve hears everything. That's the problem.
* It can't be done. Send somebody with a suitcase | Banks and armies really did fly keys around the world. In 1976, Whitfield Diffie and Martin Hellman published a way to do without the suitcase.
- Lock the key with another key | And how do you agree on that one?
```

It can be done with paint. Sit in all three chairs.

```sandbox
type: crypto-diffie-hellman
```

## The same thing with numbers

Mixing is easy, and unmixing isn't. Mathematicians went looking for numbers that behave like that, and found them on a clock.

Take a clock with 23 hours. Everybody knows that you start at 5 and multiply, and that each time you pass 23 you begin again at 0. The rest goes like this.

| | You | The merchant |
|---|---|---|
| Choose in secret | 6 | 15 |
| Say out loud | 5⁶ → **8** | 5¹⁵ → **19** |
| Use what you heard | 19⁶ → **2** | 8¹⁵ → **2** |

Both of you hold the number 2, and nobody ever said it. Eve knows 5, 23, 8, and 19. To get any further she has to find out how many times you multiplied, and there's no shortcut. She has to try.

With a clock of 23 hours she's done in seconds. Real clocks have a number of hours that is hundreds of digits long. This is **Diffie–Hellman**. Today it is mostly done on curves instead of clocks, because their keys are much shorter. The one you'll meet most is called **X25519**.

## A padlock you can hand out

There's a second trick that grew from the same idea. Make a padlock that anyone can snap shut and only you can open. Then hang a thousand of them in the market, open.

- The open padlock is your **public key**. Everyone may have it.
- The key that opens it is your **private key**. It never leaves you.

Whoever wants to send you something puts it in a chest and snaps your padlock on it. From then on even they can't get it out again. **RSA** works like this. Its padlock is the product of two giant prime numbers, and opening it means finding out which two.

It has a drawback, and it's a big one. An ordinary RSA padlock fits around 190 bytes. That isn't even this paragraph. And it's thousands of times slower than AES.

So nobody locks a film with it. You lock the film with AES, using a fresh key, and put *only that key* under the padlock. This is called **hybrid encryption**, and nearly everything you do online works this way.

## Who mixed the other glass?

At the end of the lab, Eve took your glass and passed you one of her own. You ended up with a perfectly good secret, shared with the wrong person.

Bigger numbers don't help here. Neither do better curves. The paint did its job. What's missing is an answer to a completely different question: *whose glass is this?* For that you need something that only one person can make and everybody can check.

You need a seal.

```quiz
title: In front of Eve

# pick
Same clock: start at 5, with 23 hours. You choose 4 in secret. The merchant says "10". What is the number you share?
- 4 | That's what you say out loud: 5 × 5 × 5 × 5 is 625, and 625 leaves 4 on this clock. Eve hears it.
* 18 | 10 × 10 × 10 × 10 is 10,000, and dividing by 23 leaves 18. The merchant gets 18 as well.
- 17 | That's 10 × 4. You have to multiply 10 by itself, four times over.

# pick
A colleague puts their public key on their website. Somebody warns them that thieves can now download it. What do you say?
* Good, that's what it's for | All a thief can do with it is lock things that only your colleague can open.
- Take it down and make a new pair | The new one would have to be public too, or nobody could write to them.
- Put a password on it | Then a stranger can't write to them, and strangers are the whole point.

# pick
You want to send a video of 50 megabytes to someone who gave you their public key. What do you do?
- Cut it into small pieces and lock each with the public key | That makes about 260,000 pieces, and every one of them is slow. Nobody would wait for it.
* Lock it with a fresh AES key, and lock that key with theirs | Each does what it's good at. AES is fast, and the padlock takes care of a key you never had to meet for.
- Ask for their private key | Then it isn't private any more, and neither is anything else they've ever received.

# pick
Eve swaps the glasses and ends up sharing a secret with each of you. Which change would stop her?
- A clock with more hours | It makes unmixing harder. Eve isn't unmixing anything.
- A new secret color for each conversation | A good habit, and you'll need it in lesson 9. But Eve would simply swap that one too.
* A way to check who mixed your glass | The trick only works because nothing about the paint says whose it is.

# pick
back: 3
If public keys let strangers talk in secret, why does anyone still use AES?
- Out of habit, and it's slowly going away | Almost every byte on the internet is locked with AES or a cipher like it.
* Because it's far faster, at any length | Public keys start the conversation. AES carries it.
- Because AES keys are safer to publish | An AES key opens the lock as well as closing it. Publish it, and it's over.
```
