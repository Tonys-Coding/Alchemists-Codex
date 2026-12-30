# 📍 Lesson 10 of 10 — Production Key Management & Common Pitfalls

You know every lock now, and none of them is likely to be your problem. From this week on you're the keeper of a vault with a few million records in it. This is the log of your first week.

## Monday. One key for everything

The keeper before you locked all records with one key. It's written in the program, so it's on every server, every laptop, and in every copy of the code since 2021.

You set it up again, in two layers:

- Each record gets a small key of its own, the **data key**.
- Each data key is locked with one **master key**, and stored right next to its record.
- The master key lives in a safe that never gives it out. You hand a wrapped data key in at the counter, and the safe hands it back unwrapped.

This is called **envelope encryption**, and the safe is a **KMS**. All the big clouds rent one out.

## Tuesday. A key in the public code

At 9:04 somebody pushes a password to a public repository. At 9:05 they notice and delete it.

```bet
It was up for one minute. Is that all right?
- Yes, it's deleted | It's still in the history, where anyone can look it up.
- Yes, if nobody has starred the repository | Nobody has to know you. Bots read every public change as it comes in.
* No. Treat it as stolen and make a new one | Deleting it is good, but it isn't the fix. The fix is that the old one stops working.
```

## Wednesday. Rosa leaves

Rosa has been a good colleague, and today is her last day. What do you have to change?

If she worked through the safe: her name on the list. She never held a key, only permission to ask.

If the master key was in a file: everything. You can't take back something a person has seen.

## Thursday. Changing the locks

The master key has to be replaced. With one key for everything you'd have to unlock and lock millions of records again, with the shop closed.

With two layers you only wrap the small keys again. The records themselves aren't touched. For that to work while the shop stays open, each record has to say which master key it belongs to:

```js
async function open(record) {
  const key = await safe.unwrap(
    record.wrappedKey, record.keyVersion);
  return decrypt(record.locked, key);
}
```

New records use version 2. Old ones still open with version 1. In the background you wrap them again one by one, and when none are left, you destroy version 1. Without that small `keyVersion`, you'd be standing in front of a million chests with two keys and no idea which goes where.

## Friday. The keys were in the logbook

Everything is locked, and the keys are in the safe. Then you read the error log. Each time something goes wrong, the program writes down the whole request, *including the login token*.

Secrets leak where nobody thinks of them as secrets: logs, error reports, screenshots, chat. The safest secret in a log is one that was never written there.

## Saturday. Loaded dice

A colleague makes keys with `Math.random()`. They look random. But that function was built to be fast, for games and animations. From a handful of its results you can work out all the ones that follow.

Every operating system has a real source, and in Node it's `crypto.randomBytes()`. Use it for keys, nonces, and tokens. If it ever fails, stop. Don't fall back to dice.

And if a colleague has invented a cipher of their own over the weekend, give them lesson 2 to read.

## Sunday. Your turn

That was my week. Now have your own. You have four hours a day, and the bad news is in no particular hurry.

```sandbox
type: crypto-envelope-kms
```

```quiz
title: The keeper's exam

# pick
Five million records, each with its own wrapped data key. You replace the master key. What has to be locked again?
- All five million records | That's what the two layers save you from.
* The five million small keys | 32 bytes each, and the records stay as they are. It runs in the background, with the shop open.
- Nothing, since the old master key still works | If you keep using it, you haven't replaced anything.

# order
Master key 1 has leaked. The shop has to stay open. What do you do, in what order?
1. Make master key 2, and use it for everything new
2. Wrap the old data keys again, from 1 to 2
3. Check that no record still says version 1
4. Destroy master key 1
= Destroy the old one too early and you lose every record that still needs it. One thing is left afterwards: a thief may already have copied the table *and* the key. So replace what was in the records too, if it's something you can replace.

# line
The key is in the safe, the nonce is fresh, the cipher is right. Which line still gives secrets away?
| try {
|   await save(lock(token, key, user.id));
| } catch (error) {
>   log.error('save failed', { error, token, user });
| }
= The log now holds the token in plain text, and so does every tool that reads the log. Write down that it failed and for which user, never what they sent.

# pick
Rosa could open records through the safe, and on Friday she left. The day after, the safe's log shows a request in her name. What was forgotten?
- Replacing the master key | She never saw it, so there was no need.
* Taking her off the list | The safe did what it was told, and told you about it. That log is half the reason to have a safe.
- Locking all records again | Nothing was wrong with the locks.

# pick
back: 9
In lesson 9, stealing today's key opened nothing old. Why can't your vault work like that?
- The clouds don't offer it | They could offer anything. This wouldn't help you.
- Records are a lot bigger than messages | Size makes no difference here.
* You need to open old records again | A message is read once, and then its key can go. A record has to open next year, so its key has to be kept, and guarded.
```
