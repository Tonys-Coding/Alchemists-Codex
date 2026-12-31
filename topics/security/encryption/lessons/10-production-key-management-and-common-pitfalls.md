# 📍 Lesson 10 of 10 — Production Key Management & Common Pitfalls

Encryption doesn't make a secret disappear. It turns a large secret, your data, into a small one, the key. In practice, attackers almost never break the cipher. They find the key: in the source code, in a log file, or in a backup. This lesson is about looking after it.

## The life of a key

```timeline
Generate | From a secure random source | `randomBytes(32)`, or let a key service create it.
Store | Away from the data it protects | Someone who steals the database shouldn't get the key along with it.
Use | For one purpose only | One key for sessions, another for backups. A leak then stays in one place.
Rotate | On a schedule | New data gets a new key. This also proves that you *can* change it.
Revoke | At once, if it may have leaked | Stop using it and re-encrypt what it protected.
Destroy | When nothing needs it anymore | Whatever is still encrypted with it is gone for good. That can be useful: it's a fast way to delete data.
```

The random source matters more than it seems. `Math.random()` is made for games and animations. Its next values can be calculated from earlier ones, so a key made with it can be too. Use `crypto.randomBytes()` in Node, or `crypto.getRandomValues()` in a browser.

## Where to keep it: a key management service

A **key management service**, or KMS, is a separate system that stores keys and never gives them out. Your app sends it something to encrypt or decrypt, and gets the result back. AWS, Google Cloud, and Azure each offer one, and Vault is a version you can run yourself.

Inside, the keys often sit in an **HSM**, a hardware security module. That is a physical device built so that keys can't be read out of it.

You gain three things:

- **Nothing to steal in the app.** The code contains the name of a key, not the key.
- **Access rules.** You decide which service may use which key, and you can withdraw that in seconds.
- **A log.** Every use is recorded, so you notice when someone decrypts ten thousand records at night.

## Envelope encryption

One problem is left. Sending every file through the KMS would be slow and expensive, and most of them only accept a few kilobytes. The answer is to use two levels of keys:

- A **data encryption key**, or DEK, encrypts one piece of data. There are many of them.
- A **key encryption key**, or KEK, encrypts the DEKs. It never leaves the KMS.

```text
KEK      stays inside the KMS
   ↓ encrypts
DEK      one for each record
   ↓ encrypts
record   your data
```

Encrypting a key with another key is called **wrapping** it.

To save a record:

1. Ask the KMS for a new DEK. You get it twice: once as plaintext, and once wrapped with the KEK.
2. Encrypt the record with the plaintext DEK.
3. Delete the plaintext DEK from memory.
4. Store the encrypted record and the *wrapped* DEK next to each other.

To read it, send the wrapped DEK to the KMS, get the plaintext DEK back, and decrypt the record. Someone who steals the database has the records and the wrapped DEKs, and can open neither without the KMS.

```js
async function save(text, userId) {
  const dek = await kms.newDataKey();
  const box = encrypt(
    text, dek.plaintext, userId);
  dek.plaintext.fill(0); // wipe it
  await db.insert({
    ...box,
    wrappedKey: dek.wrapped,
    keyVersion: dek.version,
  });
}
```

`encrypt` is the AES-GCM function from lesson 4. `kms` stands for whichever service you use.

In the lab, you encrypt a record this way, leak different keys to see how much each one opens, and then rotate the KEK.

```sandbox
type: crypto-envelope-kms
```

## Rotation, and what to do after a leak

**Rotation** means replacing a key with a new one. With envelope encryption, there are two very different cases.

| | Rotating the KEK | Replacing a leaked DEK |
|---|---|---|
| **When** | On a schedule, often yearly | Right away |
| **What changes** | The DEKs are unwrapped and wrapped again | The data is encrypted again with a new DEK |
| **Work** | A few bytes per record | Only the records that used that DEK |

The first is cheap even with terabytes of data, because the data itself isn't touched. That's the main reason for having two levels.

Store a **key version** with every record, as in the code above. During a rotation, old and new versions exist side by side, and without the number you'd have to guess which key opens what.

One limit to keep in mind: rotating a key doesn't take back what has leaked. If someone copied both the old key and the old data, they can still read that copy.

## Mistakes that show up in real projects

| Mistake | What happens | Instead |
|---|---|---|
| A key in the source code or in Git | Everyone who ever had the code has the key. Deleting the line leaves it in the history. | A KMS or a secret manager |
| The key stored in the database it protects | One theft gets both | Keep them in separate systems |
| Secrets written to logs or error reports | Logs are copied widely and kept for a long time | Filter them out before logging |
| One key for everything | One leak exposes everything | One purpose per key, one DEK per record |
| No plan for changing keys | After a leak, nobody dares to touch it | Practice rotation before you need it |
| Your own cipher or protocol | It has flaws you can't see | Well-known libraries, such as `node:crypto` or libsodium |

If a key does end up in a public place, assume that it was copied within seconds. Make a new one and switch over first. Clean up afterwards.

## Looking ahead: quantum computers

A large quantum computer could solve the problems behind RSA and elliptic curves. None that big exists yet, but traffic recorded today could be decrypted later. The replacement for key exchange is called **ML-KEM**, and browsers already use it together with X25519. AES-256 and SHA-256 aren't seriously affected.

You don't have to do anything special today. Keep your TLS libraries up to date, and store the name of the algorithm next to your data, so you can change it later.

```quiz
title: Looking after keys

# order
Save a record with envelope encryption.
1. Get a new data key from the KMS, plain and wrapped
2. Encrypt the record with the plain data key
3. Delete the plain data key from memory
4. Store the encrypted record with the wrapped data key
= The plain data key exists only for a moment. Only its wrapped form is ever stored.

# pick
You rotate the KEK for a database with 2 TB of encrypted files. What has to be encrypted again?
- All 2 TB | That would be so if the KEK encrypted the files directly.
* Only the data keys | The files stay as they are. Each small data key is unwrapped with the old KEK and wrapped with the new one.
- Nothing at all, because only the version number changes | The data keys still have to move over to the new KEK before you can retire the old one.

# pick
A key was in a public repository for one minute before you noticed. What do you do first?
- Remove it from the Git history | Do that later. Someone may already have it.
* Create a new key and switch to it | Until you do, the leaked one still works. Then re-encrypt the data and disable the old key.
- Check the logs for suspicious use | Worth doing, but it doesn't stop anyone.

# line
Which line in this token generator lets someone predict the next token?
| const letters = 'abcdefghijklmnopqrstuvwxyz';
| let token = '';
| for (let i = 0; i < 32; i++) {
>   const at = Math.floor(Math.random() * 26);
|   token += letters[at];
| }
= `Math.random()` isn't secure. From a few outputs, someone can calculate the rest. Use `crypto.randomBytes()` or `crypto.randomInt(26)`.

# pick
back: 4
Records are encrypted with AES-GCM, with the user ID as additional authenticated data. What does that prevent?
- Someone who has the key reading the record | With the key, you can decrypt it. The user ID isn't a secret.
* Someone moving one user's record into another user's row | The ID no longer matches, so the tag check fails and nothing is decrypted.
- Two records getting the same nonce | That takes random nonces. The extra data has no effect on them.
```
