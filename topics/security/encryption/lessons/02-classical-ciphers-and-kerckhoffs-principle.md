# 📍 Lesson 2 of 10 — Classical Ciphers & Kerckhoffs's Principle

This lesson is a case file. For two thousand years people built locks out of letters, and every one of them was called unbreakable. Here are four, in the order they fell.

```timeline
About 50 BC | The wheel | Caesar shifts every letter by three.
About 850 | The table | Al-Kindi, in Baghdad, writes down how to break any letter-for-letter cipher.
1863 | The keyword | Friedrich Kasiski publishes a way into the "undecipherable" cipher.
1940s | The perfect pad | Codebreakers read messages locked with a cipher that can't be broken.
```

## Case one: the wheel

Caesar moved each letter three places along, so A became D. Moving letters is the **method**. The number three is the **key**.

A thief who knows the method only has to find the number, and there are just 25 of them. Trying every key like that is called **brute force**. Here is the wheel. You're the thief.

```sandbox
type: crypto-classical-breaker
```

## Case two: the table

You broke the second note without reading it, and that is what sank the next lock too.

Don't shift the alphabet, then. Shuffle it. Let A become Q, B become M, and so on, by a secret table. Now there are about 400 trillion trillion possible tables, and nobody will ever try them all.

Nobody has to. E is still the most common letter in English, whatever it is called today. Count the letters, match the tall ones to E, T, and A, and the table falls out piece by piece. This is **frequency analysis**. A good student can do it with a pencil over lunch.

> A huge number of keys only helps if there is nothing to go on besides guessing.

## Case three: the keyword

So the locksmiths used several shifts in turn, spelled out by a word. With the keyword KEY, the first letter moves by K, the second by E, the third by Y, then K again. One E now turns into three different letters, and the skyline goes flat.

It held for about three hundred years. Then Kasiski noticed that the keyword *repeats*. Find its length, and you no longer face one clever cipher. You face three simple wheels, one for every letter of the word. That was your third note.

## Case four: the perfect pad

What if the key never repeats, because it is random and as long as the message itself?

That is the **one-time pad**, and in 1949 Claude Shannon published the proof that it can't be broken. Every possible message of that length is equally likely, so there is nothing to find.

```bet
In the 1940s, American and British codebreakers read Soviet messages that were locked with one-time pads. How?
- They tried every pad | A random pad for a hundred letters has more settings than there are atoms in the universe.
- They found a flaw in the proof | The proof still stands today.
* Some pads had been used twice | The printers were in a hurry and made copies. Lay one message over the other, and the pad cancels itself out. What's left is two messages tangled together, and people can untangle those.
```

The perfect lock has a terrible price: a key as long as everything you'll ever say, delivered safely in advance, and never used again. Later locks try to come close to it with a short key.

## What the case file teaches

Auguste Kerckhoffs wrote it down in 1883, and every lock since then is built on it:

> Assume the thief has your lock and its drawings. It must stay shut anyway, as long as they don't have the key.

People who hide the method instead call it a "proprietary algorithm". It ships inside an app, somebody takes the app apart, and then there's nothing left to change. A leaked key can be replaced this afternoon. A leaked method means building a new lock for everyone.

```quiz
title: Close the case

# pick
A cipher swaps every letter by a secret table. There are 400 trillion trillion possible tables. Where does a good thief start?
- With the first table, and a fast computer | At a billion tables a second it takes longer than ten billion years.
* By counting how often each letter appears | The table changes what E is called. It can't change how common it is.
- With the person who made the table | That can work, but this thief won't even need to leave the house.

# pick
A game studio says: "Our save files use a scrambler we invented. Nobody knows how it works, so it's safer than AES." What is the best answer?
- "Fine, as long as the scrambler is far more complicated than AES." | Complicated isn't the same as tested. Experts have attacked AES in public since the 1990s. Nobody has attacked this.
- "Fine, as long as you never publish it." | It is published already. It ships inside the game.
* "And what will you do on the day somebody takes the game apart?" | They'd have to build a new scrambler and update every copy. With a public cipher they'd only change a key.

# pick
You catch two notes that were locked with the same one-time pad. You lay one over the other. What do you have?
- Nothing. The pad is proven to be unbreakable | Only when each pad is used once. The proof says nothing about the second time.
* Two messages in a tangle, and no pad | The pad is in both, so it cancels out. Wherever the two messages agree, you see it at once.
- The pad itself | Not yet. But guess one message, and the pad falls out.

# pick
back: 1
A thief takes the studio's game apart and finds the scrambler, but no key anywhere. What did the studio really build?
- Encryption with a very short key | There isn't a key at all.
* An encoding | No key, and anyone who knows the method can undo it. That is Base64 with extra steps.
- A hash | The game has to read its own save files, so the scrambling can be undone.
```
