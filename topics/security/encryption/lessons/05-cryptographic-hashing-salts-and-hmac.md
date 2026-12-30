# 📍 Lesson 5 of 10 — Cryptographic Hashing, Salts & HMAC

A thief gets into the inn on four different nights, and every time they take the same thing: the table with the guests' passwords. Every time, you've stored it better than before. This is a race, so keep an eye on the clock.

## Night one: as written

The passwords are in the table as the guests typed them.

**The thief needs: no time at all.** They also have the keys to the guests' email, since most people use one password for everything. That's why a small shop with nothing to steal still gets robbed.

## Night two: stamped

You hash each password, so the table only holds marks. When a guest logs in, you hash what they typed and compare. From lesson 1 you know that no mark can be turned back.

Turning it back isn't what the thief has in mind. Sit in their chair.

```sandbox
type: crypto-hash-salt-hmac
```

**The thief needs: an afternoon.** They hash a list of popular passwords and look for matches. One graphics card stamps 22 billion guesses a second, and each guess is checked against *every guest at once*. In 2012 this happened to LinkedIn. Its hashes had no salt, and millions of them were cracked within days.

## Night three: salted

Now you invent a few random letters for each guest, mix them in before hashing, and write them down next to the mark. That is a **salt**. It isn't secret. Its only purpose is to be different for everyone.

**The thief needs: an afternoon for each guest.** Equal passwords no longer look equal, and lists that were stamped in advance are worthless. But anyone the thief really cares about still falls the same day.

## Night four: slow

The last weapon is your own patience. Hash the password thousands of times over, or make it fill a lot of memory, so that one guess takes about a quarter of a second. **Argon2id**, **scrypt**, and **bcrypt** are built for exactly this.

**The thief needs: longer than they'll live, for a decent password.** A guest waits a quarter of a second and never notices. A thief waits that long for *each guess*.

`password` still falls on the second try. There's no hash that helps with that.

```bet
You run a video site, and want to notice when somebody uploads a film you already have. Which hash fits?
- Argon2id with a salt, because it's the best one | The same film would get a different mark every time, so you'd never find a match. It would also take ages.
* SHA-256, because it's fast and always gives the same mark | Speed is a flaw when somebody guesses passwords. Everywhere else it's what you want.
```

## Another job for the same stamp

One morning a message arrives: "Ada has paid. Let her in." It claims to come from the bank. Anyone could have sent it.

So you and the bank share a secret. The bank hashes the message *together with that secret* and sends the mark along. You do the same and compare. Whoever doesn't know the secret can't make the mark, and any change to the message spoils it. That is an **HMAC**, and it's how payment services sign the messages they send to your server.

```js
const { createHmac, timingSafeEqual } =
  require('node:crypto');

function isFromTheBank(body, mark, secret) {
  const good = createHmac('sha256', secret)
    .update(body).digest();
  const given = Buffer.from(mark, 'hex');
  return given.length === good.length
    && timingSafeEqual(given, good);
}
```

Why not simply `===`? It stops at the first letter that's wrong, so a mark that starts well takes a tiny bit longer to refuse. With enough tries, a patient thief can measure that and find the mark letter by letter. `timingSafeEqual` always takes the same time.

```quiz
title: Beat the clock

# guess
A guest's password is eight random lowercase letters, stored as a plain SHA-256 hash. One card makes 22 billion guesses a second. How long until it has tried them all?
scale: 1 to 1000000000 log
unit: seconds
answer: 9.5
within: 5
= About nine and a half seconds. There are 209 billion such passwords, which sounds like a lot until you divide. At four guesses a second, a slow hash turns that into about 1,650 years.

# pick
What does a salt take away from the thief?
- The chance to guess at all | They can still guess for any single guest. The salt is right there in the table.
* The chance to attack everyone at once | Every guest now needs their own round of guessing. With a million guests, that's a million times the work.
- The salt itself, because it's kept secret | It's stored in the open. Being different is enough.

# pick
back: 1
You forgot your password, and the shop emails it to you. What have you just learned about the shop?
- It uses a slow hash, so it took a while | A hash can't give a password back, fast or slow.
* It can read every guest's password | So can whoever robs it. It keeps them as written or locked with a key. A shop that hashes can only offer you a new one.
- Nothing, as long as the email was encrypted | The trouble started long before the email.

# line
This checks whether a message really comes from the bank. Which line helps a patient thief?
| const mark = req.headers['x-mark'];
| const good = createHmac('sha256', secret)
|   .update(req.body).digest('hex');
> if (mark === good) letIn(req.body);
= `===` gives up at the first wrong letter, and how long that takes gives something away. Compare with `timingSafeEqual`. The rest is just as it should be.

# pick
Why isn't a plain hash of the message enough to show that it came from the bank?
- A hash is too short to describe a payment | 32 bytes are plenty to tell two messages apart.
- Hashes are only for passwords | They're for anything you want to compare.
* Anyone can hash anything | A thief writes their own message and stamps it. The shared secret is what they can't add.
```
