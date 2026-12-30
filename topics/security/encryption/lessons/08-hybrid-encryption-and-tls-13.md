# 📍 Lesson 8 of 10 — Hybrid Encryption & How HTTPS (TLS 1.3) Works

You type an address, press Enter, and a tenth of a second later there's a padlock. In that tenth of a second, everything from the last five lessons happens once.

First build it yourself. Eve is listening, and you know what she can do.

```sandbox
type: crypto-tls-handshake
```

Now watch it happen for real. You're on the train, logging in at `inn.example`. The server is 20 milliseconds away, so there and back takes 40.

```timeline
0 ms | You knock | Your phone asks the server to open a line. This part is ordinary internet, with nothing secret about it.
40 ms | You say hello | Your phone sends a fresh half-key, made for this visit only, and the name `inn.example`.
60 ms | The inn answers | It makes a half-key of its own. Now it can work out the shared secret, so everything it sends after that is locked.
60 ms | It shows who it is | First its certificate. Then its signature over everything said so far, both half-keys included.
80 ms | You check | The guild's seal, the name, the date, and the signature. If anything is off, it ends here.
81 ms | You log in | Your password leaves the phone, locked with AES-GCM.
```

## 40 milliseconds: two half-keys cross

This is the paint from lesson 6. Both sides make a new half-key for each visit and throw it away afterwards, so there's nothing left to steal next year.

What comes out isn't used as a key straight away. It first goes through a hash-like machine called **HKDF**, which turns one secret into several clean keys. You get one for each direction.

## 60 milliseconds: the inn proves itself

A certificate alone is only a copy of a public note. Eve can show you a real one. So the inn signs *this very conversation*, with the key that belongs to the certificate.

```bet
Eve passes everything along, but swaps in her own half-key as it goes by. What does your phone notice?
- That the half-key looks odd | A half-key is just random bytes. Hers looks like any other.
* That the signature doesn't fit what it heard | The inn signed the conversation as the inn heard it. Your phone heard a different half-key, so the seal cracks.
- That the certificate is false | Eve passed on the real one. It's perfectly fine.
```

## 81 milliseconds: the password goes out

From here on it's all AES-GCM. Eve sees bytes, and if she changes one of them, the tag fails and the line drops.

That is **TLS 1.3**. The older versions needed one more trip there and back, and let you choose from ciphers that should have been retired. This one threw them all out.

## The end of the wire

Here's how this lock falls. It doesn't break. It *ends*.

At the inn the password is unlocked and lies there in the open, because the inn has to read it. A thief in the kitchen doesn't need to touch the wire at all. TLS protects the road and says nothing about the house.

On the road, a little still shows:

- **The name of the site.** Your phone says it out loud in its hello, because one server may answer for a hundred names. A newer extension hides it, though not everywhere yet.
- **When, and how much.** A film is a different size from a password.

What doesn't show is the page you're on, what you type, and what you get back.

```quiz
title: A tenth of a second

# order
Your browser opens a secure line. What happens first, and what last?
1. Your browser sends a fresh half-key
2. The server sends its own half-key
3. The server shows its certificate
4. The server signs the conversation
5. Your password is sent
= The half-keys come first because everything after them can then travel locked, even the certificate. The password waits until the server has proven itself.

# pick
Somebody in a coffee shop shows your browser an exact copy of GitHub's real certificate. What stops them?
- The guild's seal on the certificate | The seal is real, and so is the certificate. It's a copy.
- Certificates can't be copied | Everyone who visits GitHub gets one.
* They can't sign this conversation | For that they'd need GitHub's private key. A certificate says whose key it is, and only a signature shows that they have it.

# pick
You read `https://health.example/questions/insomnia` on hotel Wi-Fi. What can the hotel see?
- The whole address, down to the question | Everything after the name of the site is inside the lock.
* The site's name, and how much you load | The name slips out in the hello. That can be telling enough.
- Nothing at all | People often think so. The name of the site usually still shows.

# pick
Eve has recorded your visits for a year. Today she steals the server's private key. What can she read now?
- The whole year | She could have, with the older way of doing this. That's why it was dropped.
* None of what she recorded | That key only signs. The half-keys that made the secret were thrown away after every visit.
- Only the visits since the certificate was renewed | A new certificate changes who vouches, not how the secret was made.

# pick
back: 4
The line is locked, and Eve changes a single byte on its way past. Which part notices?
- The certificate from the start of the visit | It did its work before the first byte of your data went out.
* The tag on every locked piece | AES-GCM puts it there. It depends on every locked byte. If one is different, the piece is thrown away and the line drops.
- HKDF | It made the keys, and then it was done.
```
