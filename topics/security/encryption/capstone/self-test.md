# Self-Test

Ten questions, and each one needs more than a single lesson. You get one try at each, and an explanation right after.

```quiz
title: Ten questions across ten lessons

# pick
For which of these is a plain SHA-256 hash the right choice?
- Storing users' passwords | Too fast. Passwords need a salt and a slow hash.
- Storing a token that your server sends to a calendar service | You need the original back to send it. Encrypt it.
* Noticing that the same photo was uploaded twice | The same photo gives the same hash, quickly, and there is nothing secret about it.
- Checking that a message comes from your payment provider | Anyone can calculate a plain hash. With a shared key it becomes an HMAC.

# line
This code stores a token for another service. It works and passes its tests. Which line needs to change?
| const dek = await kms.newDataKey();
> const nonce = sha256(user.id).slice(0, 12);
| const box = aesGcm(token, dek.plain, nonce, user.id);
| await db.save({ box, nonce, key: dek.wrapped });
| dek.plain.fill(0);
= The nonce comes from the user's ID, so it's the same each time for that user. It goes well only as long as every data key is new. Use 12 random bytes.

# pick
An attacker copies a whole database, but can't reach the KMS. Passwords are salted and hashed with Argon2id. Records are encrypted with data keys, and those are stored wrapped. What do they get first?
- The records, by unwrapping the data keys one at a time | Only the KMS can unwrap them.
- Everything, after a few days of computing | AES keys can't be searched.
* The accounts with the weakest passwords | A slow hash makes guessing expensive, but `password` is still the second guess.

# order
You open a website and log in. Put the steps in the order they happen.
1. Both sides exchange fresh Diffie–Hellman key shares
2. The server sends its certificate and signs the handshake
3. Your password travels, encrypted with AES-GCM
4. The server salts and hashes it, and compares
= Key exchange, then identity, then the data. The hash comes last, on the server, where TLS has already ended.

# pick
Someone recorded two years of traffic from two servers, and now steals both private keys. They can read everything from one server and nothing from the other. What made the difference?
- The length of the keys | A stolen key is stolen, whatever its length.
* Whether each connection had fresh keys | With ephemeral keys, the private key only signs. Without them, it also opens every recording.
- The quality of the certificates | Certificates say who someone is. They don't encrypt anything.

# guess
A password is ten random lowercase letters. It's stored with a slow hash that allows 1,000 guesses a second. How many years would it take to try them all?
scale: 1 to 1000000000 log
unit: years
answer: 4473
within: 8
= About 4,500 years for 141 trillion passwords. With plain SHA-256, the same password would last less than two hours.

# pick
Your app checks updates by comparing them with a hash from the same server. How do you make that safe?
- Use a longer hash, such as SHA-512 | Whoever can swap the file can swap its hash, at any length.
- Load the hash over HTTPS | The connection isn't the problem if the attacker controls the server.
* Sign the updates with a key kept elsewhere | The app only has the public key. Without the private one, nobody can make an update it accepts.

# pick
A record was encrypted with AES-GCM, and one bit of it changes on disk. What happens when you decrypt it?
- You get the text with one wrong character | That is what CTR mode without a tag would do.
- You get random bytes | Then your program would carry on with wrong data. GCM doesn't allow that.
* You get an error and no data | The tag depends on every byte, so the check fails.

# pick
A company says: "Our chats are end-to-end encrypted, and our servers can summarize them for you." What follows from that?
- The summaries must be encrypted as well | That doesn't explain how the server could write them.
* The servers can read the chats | To summarize a text, you need the plaintext. Then it isn't end-to-end.
- The servers use a special kind of AES | No cipher lets a server without the key read the text.

# pick
A key that encrypts a million records was public for one minute. What comes first?
- Deleting it from the Git history | Do that too, but someone may already have it.
- Reading the logs to see whether it was copied | They may not show it, and the key keeps working in the meantime.
* Creating a new key and switching to it | Then re-encrypt the records, and disable the old key.
```
