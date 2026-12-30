# 📍 Lesson 3 of 10 — Symmetric Encryption & AES

In 1997 the American standards office put up something unusual: a public order for a new lock. Anyone in the world could send one in, and anyone could try to break the others. It ran for more than three years. Rewritten for our tavern, the order would go something like this.

```letter
from: The guild
to: Every locksmith alive

We need one lock for everything: letters, ledgers, songs.

It must open with the **same key** that closed it.
It must be fast enough that nobody is tempted to leave the door open.
If one letter of the message changes, everything that comes out must change.
And the drawings will hang in the market square, for thieves to study.
```

Fifteen locks were good enough to be tested. Two Belgians, Joan Daemen and Vincent Rijmen, won. Since 2001 their lock has been called **AES**, and there's a good chance that it guarded this page on its way to you.

## One key for both sides

A lock that opens with the key that closed it is called **symmetric**. It is the simple, fast kind. Your phone locks everything on it this way, and so does every website once the greeting is over.

AES works on small tiles: 16 bytes at a time, laid out in a square of four by four. It pushes that square through ten rounds, and each round does four plain things. You can take two of them out and see what breaks.

```sandbox
type: crypto-aes-avalanche
```

## What the four gears are for

- **Swap** trades each byte for another, using a fixed table. It breaks up any neat relation between what goes in and what comes out.
- **Slide** and **Mix** carry a change sideways and down. You saw it: with both of them in place, one letter reaches all 16 tiles in two rounds. Take one out and the ink stays put, and then a thief could attack one small corner at a time.
- **Key** lays a piece of your secret over the square. The other three gears are public. This is the only part a thief doesn't have.

When it's done, about half of the 128 bits have flipped. Half is exactly what you'd get by tossing a coin for each bit, so the result says nothing about what you changed. This is the **avalanche effect**.

## What a thief has left

Counting letters is out, because there are no letters to count. Nobody has found a shortcut that matters in more than twenty years of trying. That leaves guessing.

```bet
AES comes with a key of 128 bits or 256 bits. What happens to the number of keys when you add a single bit?
- It goes up by one | That would be adding one more key to the ring. A bit is a choice between two, for every key you had.
* It doubles | So 128 bits is already 2 × 2 × 2, a hundred and twenty-eight times over. That is why nobody guesses AES keys.
- It goes up by a hundredth | It would, if keys were counted in bits. They're counted in combinations.
```

A thief who can't guess the key goes after whoever made it. `summer2026` is not a key. It's a word and a year, and it's on a list. Real keys come from the computer's own source of randomness, and a password has to go through a slow machine first. You'll meet that one in lesson 5.

## What it doesn't do

The order had two gaps, and the rest of this course lives in them.

AES locks *one tile* of 16 bytes. It says nothing about what to do with the second one. That sounds like a detail. It's the next lesson.

And both sides need the same key. If you've never met, how do you hand it over? Hold on to that one until lesson 6.

```quiz
title: Test the lock

# guess
A machine tries a trillion AES-128 keys every second. To try them all, how many times would it have to live through the age of the universe?
scale: 1 to 1000000000000000 log
unit: times
answer: 780000000
within: 1000
= About 780 million times. AES-256 multiplies that by another 340 trillion trillion trillion. Thieves don't guess AES keys. They look for one that was left lying around.

# pick
You take Slide and Mix out of the machine and leave the rest. Why is that a gift to a thief?
- The key can be read straight from the output | The key is still laid over the square in every round.
* Each tile now hangs on one letter alone | So the tiles can be attacked one at a time, and sixteen tiny puzzles are far easier than one big one. That is exactly how the keyword cipher fell in lesson 2.
- The lock becomes slow | It would even get faster. Fewer gears.

# pick
A colleague uses the text `summer2026!` as an AES key and says: "It's AES, so it's safe." What's wrong?
- AES keys may not contain letters | A key is just bytes. Letters would do, if they were chosen at random.
- It's fine, because AES hides the key | AES does its part. The thief won't touch it.
* Thieves try words and years first | The lock is as strong as the number of keys someone has to try. For passwords, that number is small.

# pick
What is twice as long in AES-256 as in AES-128?
- The tile it works on | Both work on tiles of 16 bytes. This one catches a lot of people.
* The key | 256 bits instead of 128. It also takes 14 rounds instead of 10.
- The message you can lock | Neither has a limit there. Long messages are cut into tiles, and how you do that matters a great deal.

# pick
back: 2
The drawings of AES have hung in the market square for more than twenty years. What has that done to it?
* Made people trust it more | Everyone who could break it has had the chance. A secret lock never gets that test.
- Made it weaker every year | The drawings give away nothing but the method. Everything that has to stay secret is in the key.
- Nothing, since thieves don't read standards | They do. That was the idea.
```
