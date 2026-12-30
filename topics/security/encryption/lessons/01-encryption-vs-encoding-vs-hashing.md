# 📍 Lesson 1 of 10 — Encryption vs. Encoding vs. Hashing

Three boxes came with the morning post. Each has a tag full of nonsense letters, and the carrier swears that all three are locked.

The carrier is wrong. Try them yourself before you read on.

```sandbox
type: crypto-three-pillars
```

## The box that was never locked

The first tag was **Base64**. It writes the same message in a different alphabet, much like Morse code does. There is no key, so there is nothing to steal and nothing to guess. Anyone who knows the alphabet can read it. This is called **encoding**.

It exists because some roads only carry plain letters. An email was built for text, so a photo sent by email has to dress up as text first. It comes out about a third longer, and nobody minds.

The trouble is that it *looks* secret. When you log in to a website, your browser is often given a token like this one:

```text
eyJ1c2VyIjoiYWRhIiwiYWdlIjozMX0=
```

```bet
That is the middle of a login token, called a JWT. Who can read what it says?
- Only the website that made it | It has no key to keep for itself. It only wrote the text in Base64.
- Only the person it was given to | Nothing ties it to them. It reads the same for everybody.
* Anyone who gets hold of it | It says `{"user":"ada","age":31}`. A real token also carries a signature, which stops people changing it. Nothing stops them reading it.
```

## The box with nothing inside

The second tag was a **hash**. You could stamp guesses and compare the marks, but nothing would ever come out of that box, because the message was never in it.

A hash function such as **SHA-256** takes anything, a word or a whole film, and boils it down to a mark of 32 bytes. Two things make that mark useful:

- The same input always leaves the same mark.
- The smallest change leaves a completely different one. `cat` starts with `77af778b` and `car` starts with `2b2961a4`.

So a hash answers one question very well: *is this the same thing as before?* That is enough to check a download, or to check a password without ever storing it.

## The box with a real lock

The third one was **encrypted**. With the key, the words came straight out. With the wrong key, you got noise.

Three words you'll meet in every lesson from here on:

- **Plaintext** is the message anyone can read.
- **Ciphertext** is the noise it becomes.
- The **key** is the small secret that turns one into the other, and back.

## Two questions that settle it

Next time somebody tells you that their data is "scrambled", ask these.

| | Is there a key? | Can it be undone? |
|---|---|---|
| **Encoding** | No | Yes, by anyone |
| **Hashing** | No | No, by nobody |
| **Encryption** | Yes | Yes, with the key |

If you need the data back, a hash will lose it forever. If you never need it back, don't keep something a thief could unlock.

```quiz
title: Three boxes, one more time

# pick
A shop saves your card number as `NDExMSAxMTExIDExMTEgMTExMQ==`. What has the shop done with it?
* Written it in other letters | It's Base64. Paste it into any decoder and it says 4111 1111 1111 1111.
- Locked it with a key | There is no key anywhere. Looking unreadable and being locked are different things.
- Turned it into a mark that can't be undone | A hash would always have the same length, and it couldn't be turned back. This can, in one step.

# pick
A diary app has to show you your own pages again tomorrow, and nobody else may read them. How should it store them?
- As a hash | Then your diary is gone. Nothing brings text back out of a hash.
- As Base64, inside a private folder | A thief who gets into the folder can read every page.
* Encrypted | You get the pages back with the key, and a thief without it gets noise.

# pick
A website prints a SHA-256 mark next to a download. You hash the file you got, and the marks match. What do you know?
* The file is the same one the mark was made from | One changed byte would have given a completely different mark.
- The file was made by somebody honest | A thief who swaps the file can swap the printed mark too. Lesson 7 deals with that.
- Nobody else has seen the file | A hash hides nothing. It only compares.

# guess
How long is the SHA-256 mark of a film that takes up 4 billion bytes?
scale: 1 to 4000000000 log
unit: bytes
answer: 32
within: 3
= Always 32 bytes, whether you hash one letter or a whole film. That is also why nothing can be turned back: the film simply doesn't fit in there.

# line
One of these lines leaves a secret where anyone can read it. Which one?
| const mark = await argon2.hash(password);
> const token = Buffer.from(apiKey).toString('base64');
| const page = encrypt(diary, key);
| await db.save({ mark, token, page });
= Base64 has no key, so whoever sees the table can read the API key. The password became a hash and the diary was encrypted, so both are fine.
```
