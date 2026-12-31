# 📍 Lesson 9 of 10 — End-to-End Encryption & Forward Secrecy

With TLS, a chat message is encrypted from your phone to the server, and again from the server to your friend. In between, the server has it as plaintext. With **end-to-end encryption**, or E2EE, only the two phones have the keys. The server passes along ciphertext that it can't read.

```diagram-compare
CARD: TLS only | You → **server reads it** → your friend | The company holds the keys | A break-in at the server exposes the messages
CARD: End-to-end encrypted | You → server passes it on → your friend | Only the two phones hold the keys | A break-in at the server yields ciphertext
caption: Both use TLS for the connection. E2EE adds a second layer that the server has no key for.
```

Signal, WhatsApp, and iMessage work this way.

E2EE raises a new problem, though. A web page is loaded in a second, and its keys are thrown away. A conversation can go on for years. If one key protected all of it, a single stolen phone would expose everything ever said. So the keys have to keep changing, even while nobody is looking.

## Two promises about a stolen key

Suppose an attacker copies all the keys from your phone at this moment. There are two things you'd still like to be true:

- **Forward secrecy:** messages from *before* the theft stay secret.
- **Post-compromise security:** messages become secret again some time *after* the theft.

Neither follows from good encryption alone. Each one needs its own mechanism, and both are called a **ratchet**, after the wheel that turns in one direction and never back.

## Ratchet one: hash forward

Both phones hold the same **chain key**. For each message, they do two things with it:

1. Calculate a **message key** from it, and encrypt one message with that.
2. Calculate the *next* chain key from it, and delete the old one.

```text
chain 1 ──▶ chain 2 ──▶ chain 3
   │           │           │
   ▼           ▼           ▼
 key 1       key 2       key 3
```

Each arrow is an HMAC, which can't be reversed. Someone who steals chain key 3 can calculate 4, 5, and 6, but never 2 or 1. Those have been deleted, and there's no way back to them. That is forward secrecy.

```js
import crypto from 'node:crypto';

const step = (key, label) =>
  crypto.createHmac('sha256', key)
    .update(label).digest();

let chain = sharedSecret;

function nextMessageKey() {
  const key = step(chain, 'message');
  chain = step(chain, 'chain');
  return key;
}
```

The assignment to `chain` is what matters: it overwrites the old value. Both phones run the same steps, so they always arrive at the same keys without sending any.

## Ratchet two: new Diffie–Hellman keys

The first ratchet doesn't help with the second promise. The attacker has the chain key too, and can turn it forward just as you do.

What throws them off is something they can't calculate: fresh randomness. Each time the conversation changes direction, the sender creates a new Diffie–Hellman key pair and sends the public half along with the message. Both phones calculate a new shared secret and mix it into the chain. The attacker sees the public halves go by, but as in lesson 6, those aren't enough. Their copy of the chain is now out of date. That is post-compromise security.

Used together, the two are called the **Double Ratchet**. It was developed for Signal, and WhatsApp uses it as well.

In the lab, you send messages, steal the chain key in the middle, and see which messages open. Then you add new Diffie–Hellman keys, and compare it all with one key that never changes.

```sandbox
type: crypto-ratchet-pfs
```

## What E2EE doesn't protect

- **Metadata.** The server still knows who talks to whom, when, how often, and from where.
- **The phones themselves.** On the screen, the text is plaintext. Someone with your unlocked phone reads it like you do.
- **Backups.** If your chats are backed up to a cloud without encryption, the copy there is readable. Check this setting. It's the most common hole.
- **The identity of your contact.** The server hands out public keys, so a dishonest server could hand out its own. That is why these apps show a **safety number** that you can compare with your friend in person.
- **The app.** You trust that it does what it says. In a web app, the server sends the code each time you open it, and could send different code tomorrow.

## The price

E2EE isn't automatically the right choice. When the server can't read the data, it also can't do anything useful with it.

| | TLS only | End-to-end |
|---|---|---|
| Search on the server | Yes | No, only on the device |
| Restore everything after losing your phone | Yes | Only with a backup key you kept |
| Spam filters that read messages | Yes | No, only reports from users |
| Break-in at the server | Messages exposed | Only ciphertext and metadata |

A bank has to be able to read its own records. A private messenger doesn't. Decide by asking whether your server really needs the plaintext.

```quiz
title: Who can read it, and when

# pick
A chat app says: "All messages are encrypted in transit and at rest." Is that end-to-end encryption?
- Yes, since they're encrypted everywhere | There's a gap between the two, on the server.
* No, the server can still read them | It holds the keys for both. End-to-end means that only the devices have them.
- Yes, as long as it uses AES-256 | The cipher doesn't matter here. What matters is who has the key.

# pick
An attacker copies the chain key after message 50. There has been no new Diffie–Hellman exchange. What can they read?
- Messages 1 to 50 | Those keys came from older chain keys, and hashing can't be reversed.
* Messages 51 and later | They can turn the ratchet forward just as the phones do.
- Every message | That would be the case with one key that never changes.

# pick
Which step locks that attacker out again?
- Turning the hash ratchet more often | They turn their copy just as often.
* Mixing in a new Diffie–Hellman secret | It contains randomness that the attacker never saw, so their copy stops matching.
- Deleting old messages from the phone | That protects the past, not what comes next.

# line
This ratchet works, but it has no forward secrecy. Which line is the reason?
| let chain = sharedSecret;
| const messageKey = step(chain, 'message');
> history.push(chain);
| chain = step(chain, 'chain');
= It keeps the old chain keys. An attacker finds the list and can calculate every earlier message key. Forward secrecy only exists if old keys are really deleted.

# pick
back: 7
Your messenger shows a safety number, and you compare it with your friend's phone. What are you checking?
- That the message arrived without errors | The tag of the encryption takes care of that.
* That you have each other's real public keys | Without it, you trust the server to hand out the right ones. This does the job of a certificate, without an authority.
- That both of you have the same version of the app | It has nothing to do with the version.
```
