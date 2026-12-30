# 📍 Lesson 4 of 10 — Block Modes, IVs & Authenticated Encryption

In 2013, somebody walked out of Adobe with about 150 million passwords. They had been encrypted, with a real cipher and a key that never leaked. People were reading passwords out of the file within days.

Nobody broke the lock. The lock was used badly. This lesson is about the three ways to do that.

## Ruin it by locking every tile the same way

A cipher like AES locks 16 bytes at a time. The obvious way to lock something longer is to cut it into tiles and lock them one by one. That is called **ECB**, and it's what Adobe did, with an older cipher.

Before I tell you what goes wrong, draw something.

```sandbox
type: crypto-ecb-vs-gcm
```

Equal tiles come out equal. You could see your drawing because every blank tile turned into the same locked tile.

At Adobe, equal *passwords* came out equal. The most common locked password in the file belonged to nearly two million people. Many of those people had also written themselves a hint, and the hints weren't locked at all. Read a few hundred hints for one locked password, and you know the password for everyone who shares it.

## Ruin it by using a number twice

The cure is to mix a number into each message, so that nothing ever comes out the same way twice. That number is called a **nonce**, or an IV.

It isn't a secret. You store it right next to the locked data, because you'll need it to open the thing again. It has one job, and that is to be different every time.

You saw what happens when it isn't: two pictures under one number, laid over each other, and both drawings appear. That's the pad used twice, from lesson 2. In 2017 it turned out that the locks on nearly every Wi-Fi network could be tricked into repeating a number, and every phone and router needed an update.

## Ruin it by not looking at the seal

When you scratched the locked picture, you couldn't read a thing. You could still change what its owner would see.

```bet
A bank stores a transfer as `pay $100`, locked with a cipher that has no seal. A thief can't read it, but knows what it says. What can they do?
- Nothing without the key | Hiding and protecting are two different jobs. This lock only hides.
* Change the 1 into a 9 | In this kind of lock, flipping a bit of the locked text flips the same bit of the message. The bank opens it and pays $900.
- Destroy it, but not choose what it becomes | That is true for some locks. Here every bit sits in its old place, so the thief can aim.
```

So the lock needs a seal that depends on every single byte. If anything has changed, it refuses to open. It's called an **authentication tag**.

## The version to use

**AES-GCM** does all of this at once: a fresh number for each message, and a tag of 16 bytes on the result. This is how it looks in Node.

```js
const { createCipheriv, randomBytes } =
  require('node:crypto');

function lock(text, key, owner) {
  // New every time, and not a secret
  const nonce = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm', key, nonce);
  // Stays readable, but is part of the seal
  cipher.setAAD(Buffer.from(owner));
  const locked = Buffer.concat([
    cipher.update(text), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([nonce, tag, locked]);
}
```

The line with `setAAD` is easy to skip, and it stops a clever theft. Without it, a thief who can write to your database copies Ada's locked token into their own row. It opens perfectly, because it *is* a good token. With the owner's name in the seal, a token that was locked for Ada only opens for Ada.

```quiz
title: Would you sign off on this lock?

# line
A teammate made the locking faster. Which line has to go back?
| function lock(text, key) {
>   const nonce = Buffer.alloc(12);
|   const c = createCipheriv('aes-256-gcm', key, nonce);
|   const out = [c.update(text), c.final()];
|   return Buffer.concat([nonce, ...out, c.getAuthTag()]);
| }
= `Buffer.alloc(12)` is twelve zeros, every single time. All messages now share one number, so they can be laid over each other. With GCM, a repeated number even lets a thief forge the seal.

# pick
You look at an encrypted column in a database. The rows for Finn and Hana hold exactly the same bytes. What do you know?
- Two people picked the same key | The key belongs to the database, not to its guests.
* Both have the same text there | Either it was locked tile by tile, or the number was repeated. A sound lock never gives the same result twice.
- Nothing, since the column is encrypted | You know that they match. Learn one, and you have the other for free.

# pick
A reviewer is alarmed: the number is stored in the open, right beside the locked data. What do you say?
* "It has to be new each time, not hidden." | Anyone may see it. Without the key it's just twelve random bytes.
- "You're right, I'll encrypt it as well." | With which number? You'd need another one, and so on forever.
- "You're right, I'll leave it out altogether." | Then nobody can open the data again, and that includes you.

# pick
A thief can write to your table but has no key. They copy Ada's locked token into their own row, and your app opens it for them. What would have stopped this?
- A longer key | The key was never in danger.
- A new number for each token that gets locked | Each one had its own. The copied token brought its number along.
* Putting the owner's name into the seal | Then a token locked for Ada fails when the thief's row asks for it.

# pick
back: 2
Repeating a number ruins AES-GCM. It ruined another lock too, one that had been proven perfect. Which?
- The letter wheel | That one never needed any help.
* The one-time pad | Same mistake, same result. Whatever covered both messages cancels out.
- The keyword cipher | It fell because its key was repeating by design, which is a close relative.
```
