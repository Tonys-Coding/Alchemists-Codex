# 📍 Lesson 7 of 10 — Digital Signatures & Trust Certificates

Four letters are on the table this morning. Each one wants something from you. Decide what you'd do before you open the answer.

```letter
from: "The bank"
to: You
ask: Would you do it?
verdict: Don't. Nothing here shows who wrote it. A name at the top of a letter is only ink, and so is the sender's name on an email.

Somebody is robbing your account. Move your money to this one at once, it's safe there.
```

```letter
from: Mira, with a whole wax seal
to: You
ask: The seal fits every word. Is it Mira?
verdict: You can't tell yet. A seal that fits proves that the letter hasn't been changed since *somebody* sealed it. Anyone can carve a stamp and write "Mira" on the handle.

Give my horse to the new guard.
```

```letter
from: Mira, with a whole wax seal and a note from the guild
to: You
ask: And now?
verdict: Now you can. The seal shows that nothing was changed, and the guild, which you trust, says whose seal it is. You need both.

Two barrels of ale to the mill, please.
```

```letter
from: https://my-bank-login.example, with a padlock in the address bar
to: You
ask: There's a padlock, so it's your bank?
verdict: No. The padlock says that you're really talking to *my-bank-login.example*, and that nobody can listen. Who's behind that name, and whether they're honest, it doesn't say. Thieves get certificates too.

Welcome back! Please type your password.
```

You've just judged the two halves of this lesson: does the **seal** fit, and whose **stamp** is it? Now do it with a real one.

```sandbox
type: crypto-ecdsa-signature
```

## How to seal a letter with a number

A **digital signature** turns the padlock from the last lesson around. There, everybody could close it and one person could open it. Here, one person can make the seal and everybody can check it.

Mira hashes her letter and signs that hash with her **private key**. You hash the letter that arrived and check it against the seal with her **public key**. Change a comma, and the hash is a different one, so the seal cracks.

The letter itself stays readable. A signature hides nothing. If it has to be secret too, you have to lock it as well.

```bet
In lesson 5 you and the bank used an HMAC, and that also showed that a message was real. Why isn't that enough for a program that a million people download?
- It's too slow | It's faster than a signature.
* A million people would need the secret, and each of them could then make fakes | With an HMAC, whoever can check can also forge. With a signature, everybody can check and only one can make it.
- It only works on short messages | It works on anything you can hash.
```

## Who vouches for the stamp?

Your computer came with a list of about 150 names that it trusts, called **certificate authorities**. Think of them as guilds.

When Mira opens a website, she shows a guild that `mira.example` is really hers. The guild writes a short note: *this public key belongs to mira.example, until March.* Then it signs the note. That is a **certificate**.

```timeline
1 | The site sends its certificate | "This key belongs to mira.example, says the guild."
2 | Your browser checks the guild's seal | It uses the guild's public key, which has been on your computer from the start.
3 | It checks the name and the date | Is this the address you typed? Is the note still good?
4 | The site signs something new | A certificate is public, so anyone can show you a copy. Only Mira can sign what you've just said to her.
```

Step four is the one people forget. Having somebody's certificate proves as much as having their business card.

And if a tool complains about a certificate, somebody will tell you to switch the check off. In Node it's called `rejectUnauthorized: false`. It makes the error go away, along with every reason to believe who you're talking to.

```quiz
title: Whose seal is it?

# order
Mira sends you a sealed letter. Put the steps in order.
1. Mira hashes the letter
2. She signs the hash with her private key
3. The letter and the seal travel to you
4. You hash the letter that arrived
5. You check the seal with her public key
= Both of you hash the same letter, each on your own. If the seal fits your hash, not a comma has changed on the way.

# pick
A thief breaks into the server where a program can be downloaded. Next to it are its hash and a signature. The thief swaps the program. What gives them away?
- The hash no longer matches | They swap the hash too. It takes a second, and anyone can make one.
* The signature no longer fits | For a new one they'd need the private key, and that was never on this server.
- Nothing, once they're on the server | They can replace everything that's there. They can't make what isn't.

# pick
You're on `chase-secure-login.example`. There's a padlock, and the certificate is valid. What has been proven?
* That you're talking to this address | And that nobody else can listen. Whether they deserve your password is a different question, and no certificate answers it.
- That this is the bank | The bank owns a different address. Anybody can register this one.
- That somebody has looked into who runs this site | For most certificates, a computer checks who controls the address. That's all.

# pick
Ada and Ben share a secret for their HMACs. Ben shows a judge a message with a correct mark, and says that Ada wrote it. What does the mark prove?
- That Ada wrote it, and not Ben | Ben has the same secret, so he could have made the same mark.
* That one of them wrote it | An HMAC works between people who trust each other. To convince a stranger you need a signature, because only one person can make it.
- Nothing whatsoever | It does rule out everybody else.

# pick
back: 6
In the paint lab, Eve swapped the glasses and nobody noticed. What would have given her away?
- Sealing the glass, with any key at all | Eve seals her own glass with her own key. That seal fits too.
* Sealing it with a key the guild vouches for | Then Eve can neither make the seal nor pass off her own as the merchant's.
- Sending the glass twice, an hour apart, and comparing | She'd swap it twice.
```
