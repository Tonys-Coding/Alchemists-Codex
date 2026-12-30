# 📍 Lesson 9 of 10 — End-to-End Encryption & Forward Secrecy

A key kept a diary. This is what's left of it.

```timeline
May 2019 | I was made | Two friends agreed on me. From now on I lock every note they send. I feel important.
June 2021 | Nothing happens | Forty thousand notes so far. Somebody has been copying all of them off the wire. They can't read a word. Why do they bother?
March 2024 | A bad day | Someone left their phone on a train. I was in it.
March 2024, evening | Now I understand | They opened everything. Not only today. Everything, back to May 2019.
```

The copies were worthless for five years. Then a single key turned them all into plain text, on one evening. Spies have a name for this: *harvest now, decrypt later*.

The key did nothing wrong. It was simply around for too long.

## A key that lives for one note

So don't keep it. Turn the wheel, and see how short a key's life can be.

```sandbox
type: crypto-ratchet-pfs
```

Here's the diary of one of those keys, complete:

```timeline
9:14:02 | I was made | From the key before me, by hashing it. It's gone now.
9:14:02 | I locked a note | "See you at six."
9:14:03 | I was erased
```

Nobody can steal that one next year. It was gone after a second. And a thief who has today's key can't work backward to it, because a hash doesn't run backward. This is **forward secrecy**. TLS 1.3 gives it to every visit to a website. Signal and WhatsApp give it to every message.

## Getting rid of a thief who's already in

The wheel only protects the past. Whoever copies it today can turn their copy along with yours, and read tomorrow's notes.

That's what the fresh paint was for. Each time the conversation changes direction, both phones mix in new secrets that never touched the wire. The thief's copy no longer fits, and they're out again. The two together, hash and paint, are called the **Double Ratchet**.

```bet
A thief copies the keys from your phone on Monday, then loses access to it. You chat all week. Which of your notes can they read?
- Everything from Monday on | They could, if the wheel only turned by hashing.
* Only the first few, until you've both written again | Each change of direction puts in new paint. Once you've both added some, their copy is useless.
- Everything before Monday | Those keys were erased, one note at a time.
```

## Who holds the ends?

In lesson 8 the lock ended at the server, which read everything. In an **end-to-end** app it ends at your friend's phone. The server passes on locked notes it can't open. It could be robbed, or ordered by a judge to hand over everything it has, and the notes would still be noise.

It costs something. The server can't search your notes. It can't show you a summary either, and if you lose your keys, there is no "forgot my password".

## And how does this one fall?

Never at the lock.

- **The phone is unlocked.** Whoever holds it reads what you read.
- **The backup isn't.** For years, WhatsApp chats were locked end to end and then copied to the cloud in a form the cloud could read. Today you can lock the backup too, but you have to turn that on.
- **The outside of the envelope.** Who writes to whom, when, and how often is often still visible. That alone tells a story.
- **The app itself.** Whoever writes the app decides what happens before the lock. In a web page, that code arrives fresh from the server each time you open it.

```quiz
title: What does the thief get?

# line
This app gives every note its own key. One line throws all of that away. Which?
| const key = hash(chain + 'note');
| send(encrypt(text, key));
> keyHistory.push(key);
| chain = hash(chain + 'next');
= Somebody kept the old keys, probably to make searching easier. A stolen phone now opens every note, just like the key with the diary. Forward secrecy only works if you really erase them.

# pick
A judge orders the maker of an end-to-end encrypted app to hand over everything it has on two people. What can it hand over?
- Their messages, as soon as it unlocks them | It never had the keys, so it only has noise.
* Who wrote to whom, and when | If it keeps that. The lock is around the message. What's on the outside of the envelope is up to the app.
- Nothing whatsoever | Some apps come close, because they keep as little as they can. It isn't true of end-to-end encryption in general.

# pick
A wheel turns by hashing only, with no new paint. A thief copies its key right after note 50. What can they read?
- Notes 1 to 50 | Those keys are gone, and a hash doesn't run backward.
* Note 51 and everything after | They have the same key as you do, so they can turn it forward just as you can.
- Nothing, since every key is used only once | The past is safe. The future isn't, until something new is mixed in.

# pick
Your chats are locked end to end. Your phone copies them to the cloud every night, with no passphrase of your own. Who can read them?
- Only you and your friends | That was true until the first backup.
* Whoever runs the cloud, and whoever robs it | The chain is as strong as its weakest copy. Set a passphrase for the backup.
- Nobody, because a copy of locked notes stays locked | The app copies what's on your phone, and there it has to be readable.

# pick
back: 8
An app says: "All your messages are encrypted with HTTPS, end to end." What's wrong with that?
- HTTPS isn't encryption | It is, and it's a good one.
* With HTTPS, the end is the server | It unlocks each message, reads it, and locks it again for your friend. That's two locked roads with an open house in between.
- Nothing, because both ends use HTTPS | They do, but not with each other. Each of them talks to the server.
```
