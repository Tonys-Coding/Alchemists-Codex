# The ten-lock exam

Ten questions, and none of them belongs to a single lesson. Take your time. You get one try at each, and an explanation right after.

```quiz
title: Ten locks, ten questions

# pick
You're building a small shop. For which of these would a plain SHA-256 hash be the right choice?
- The guests' passwords | Too fast. Those need a salt and a slow hash.
- The token your shop uses to read a guest's calendar | You have to send it to the calendar again, so it has to come back. Encrypt it.
* Noticing that the same photo was uploaded twice | The same photo gives the same mark, quickly, and there's nothing to guess.
- Checking that a message comes from the payment service | Anyone can make a plain hash. Add a shared secret, and it becomes an HMAC.

# line
This stores a guest's calendar token. It works, and it passed the tests. Which line do you send back?
| const key = await safe.newDataKey();
> const nonce = sha256(user.id).slice(0, 12);
| const locked = aesGcm(token, key.plain, nonce, user.id);
| await db.save({ locked, nonce, key: key.wrapped });
| key.plain.fill(0);
= The nonce comes from the guest's name, so it's the same every time for that guest. Here a new data key each time happens to save them. The day somebody reuses a data key, it all comes apart. Use 12 random bytes.

# pick
A thief copies your whole database, but not the safe. Passwords are salted and slow, records are locked with data keys, and those are wrapped. What do they get first?
- The records, by unwrapping the data keys one by one | Only the safe can unwrap them, and it isn't in the database.
- Everything, given a weekend | Nobody guesses AES keys.
* The accounts of guests with the worst passwords | Slow hashing makes every guess expensive. `password` still falls on the second one.

# order
You open `https://inn.example` and log in. Which lesson does its work first?
1. Lesson 6: both sides send fresh half-keys
2. Lesson 7: the inn shows its certificate and signs
3. Lesson 4: your password goes out, locked and sealed
4. Lesson 5: the inn salts it, hashes it slowly, and compares
= The paint makes the key, the seal says whose door it is, and AES-GCM carries the password. The hash only gets its turn at the inn, where the wire ends.

# pick
Someone has recorded two years of traffic from two servers, and now steals the private keys of both. From one server they can read everything, from the other nothing. What was the difference?
- The length of the keys | A stolen key is stolen, however long it is.
* New half-keys for each visit | The second server made them. The stolen key could only sign. On the first server, it also opened the lock.
- The second one had a better certificate | Certificates say who somebody is. They don't lock anything.

# guess
A password is ten random lowercase letters, stored with a slow hash that allows 1,000 guesses a second. How many years does it take to try them all?
scale: 1 to 1000000000 log
unit: years
answer: 4473
within: 8
= About 4,500 years. There are 141 trillion of them. As a plain SHA-256 hash, the same password would be gone in less than two hours.

# pick
Your app checks updates by comparing a file with a hash from the same server. What do you change?
- A longer hash, such as SHA-512 | Whoever swaps the file swaps the hash, long or short.
- Fetch the hash over HTTPS | The road was never the problem. The thief is in the house.
* Sign them with a key kept elsewhere | The app has the public key. Without the private one, a thief can't make an update that it accepts.

# pick
A locked record is changed by one bit while it lies in the database. It was locked with AES-GCM. What happens when you open it?
- You get the text with one wrong letter | That's what a lock without a seal would do.
- You get noise | That would be some other lock without a seal. Your app would carry on with the noise.
* It refuses, and you get nothing | The tag depends on every byte. An error is better than a lie.

# pick
"We're end to end encrypted, and our assistant can summarize all your chats on our servers." What do you say to that?
- That's clever | It would be. It doesn't add up.
* Then your servers can read them | Either the end is at your friend's phone, or the server knows what's in there. It can't be both.
- That's fine, as long as the summary is encrypted | To write it, the server had to read everything first.

# pick
A key that locks a million records was in a public repository for one minute. What do you do first?
- Delete it from the history | Do that too. Somebody may have it already.
- Look in the logs whether anyone copied it | You can't see that. And while you look, it still works.
* Make a new key, and switch to it | Then move everything over, destroy the old one, and think about what may already have been copied.
```
