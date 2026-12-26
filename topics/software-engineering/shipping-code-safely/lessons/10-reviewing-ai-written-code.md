# 📍 Lesson 10 of 12 — Reviewing AI-Written Code

**Recap:** You know how to test, review, and release a change that a person wrote. More and more code is now written by AI tools, in seconds and in large amounts. The same checks still work. But the mistakes look different, so you need to know where to look.

## Definition & Framing

An **AI coding assistant** writes code from a description. It has seen an enormous amount of code, and it's very good at producing something that **looks** right.

Imagine a new colleague who types a hundred times faster than you, never gets tired, and has read every programming book. They also never say "I'm not sure", they didn't ask what you meant, and they won't be there when it breaks. You would be glad to have them. You'd also read their work. **The assistant writes the code, but your name is on it.**

## Deep Explanation

### Why these mistakes are hard to see

When a person writes code they don't fully understand, it usually shows. The names are vague, there's a strange comment, and one part looks messier than the rest. A reviewer learns to look there.

AI-written code has no messy parts. It is tidy, well named, and confident **everywhere**, including where it is wrong. Good looks used to be a small sign of careful thinking. That sign is gone.

Developers know this. In a survey published in January 2026 by Sonar, a company that sells code-checking tools, 96% said they don't fully trust AI-written code. Only 48% said they always check it before they commit it. The gap between those two numbers is what this lesson is for.

### Five things to look for

**1. It answers a slightly different question.** You asked for a code that works *through* December 31. It gave you one that stops as December 31 *begins*. Read your request again, word by word, next to the result.

**2. The tests repeat the mistake.** If the same tool writes the code and the tests, both come from the same misunderstanding. They agree with each other, and they're both wrong. More on this below.

**3. It uses something that doesn't exist.** This can be a function, a setting, or a whole package. More on this below, too.

**4. It changed more than you asked.** You wanted one line, and the change touches 23 files. Somewhere in there, it "improved" a rule that you needed. Look at the list of changed files **first**, before you read a single line.

**5. It made the error go away instead of fixing it.** Watch for a test that was deleted or changed to match, an error that is caught and ignored, or a check that was switched off. The screen turns green, and the problem is still there.

### When the test agrees with the bug

Here is what came back for "SAVE10 should work through December 31":

```js
const ENDS = new Date('2026-12-31T00:00:00');
export const isActive = (now) => now < ENDS;

test('the code has ended on December 31', () => {
  assert.equal(isActive(new Date('2026-12-31T12:00:00')), false);
});
```

The code is neat. The test passes. The message says "Done, all tests pass", and every word of that is true. But you said **through** December 31, and every shopper on the last day will be turned away.

A test is only worth something if it comes from the **rule**, not from the code. So for anything that matters, **decide on the test cases yourself.** You can let the assistant type them. Write down the inputs and the right answers first, in plain words:

- December 31 at noon: works
- December 31, one second before midnight: works
- January 1 at midnight: ended

Now the code has to agree with you, and not the other way around.

### Packages that don't exist

AI models sometimes suggest packages that nobody ever wrote. A study presented at the USENIX Security conference in 2025 tested 16 models. On average, at least **5.2%** of the packages suggested by commercial models didn't exist. For open-source models, it was **21.7%**. In total, the researchers collected over 205,000 different made-up names.

That sounds like a harmless error: you try to install it, and it fails. But attackers can look for names that models often invent, and **register them** with harmful code inside. Then the install works.

```diagram-flow
The AI invents a package name -> An attacker registers that name -> You install it without looking -> Their code runs on your machine
caption: Installing a package can run its code right away, before you have used it once.
```

So before you install anything you don't know, spend one minute on it:

- Does it have a history, or did it appear last week?
- Does it have real users, and a link to its source code?
- Is the name exactly right? One letter can make the difference.
- **Do you need it at all?** Often three lines of your own will do.

### Accept, fix, or reject

After you have looked, there are three good answers:

| Answer | When | What you say |
|---|---|---|
| **Accept** | It does what you asked, it's small, and you've checked it | "Good. Merge it." |
| **Fix** | The idea is right, and you can name what's wrong | "It must include December 31. Change the end to January 1 and correct the test." |
| **Reject** | The approach is wrong, or you can't follow it | "Put the test back. The bug is in the discount rule." |

Accepting is a real answer, too. Turning down good work because a machine wrote it is as careless as accepting bad work for the same reason.

And there's a rule for the hard cases: **if you can't explain what the code does, it isn't ready.** Ask the assistant to explain it, or ask for something simpler. At three in the morning, when it breaks, you'll be the one reading it.

### Make it easier to check

What you ask for decides how hard the review will be.

```diagram-compare
BAD: Hard to check | “Add discount codes to the store.” | Forty files at once | Tests written afterwards, by the same tool
GOOD: Easy to check | “Add the rule for SAVE10. Here are six cases and their answers.” | One small change at a time | You decide what “right” means before it starts
caption: The same assistant, asked in two ways
```

You can also ask a second assistant, or the same one in a fresh session, to review the change. It'll often find real problems, and it costs very little. Treat it like a linter with better manners: a useful first look, and not the final decision.

Two more habits are worth keeping. Never paste passwords or customers' data into a tool that you haven't approved for that. And if an assistant can run commands by itself, give it only the access it needs for the task. It shouldn't be able to release to the live store.

## Interactive Sandbox Lab

```sandbox
type: ship-ai-review
title: Live Lab — Accept, Fix, or Reject
prompt: Six changes have arrived from an AI assistant, each with a cheerful summary. Look for evidence first, and then decide what to do with each one.
```

## Real-World Code Snippet

Here is the corrected version. The test cases were written from the request, before anyone looked at the code:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';

// The first moment that SAVE10 no longer works. "Z" means UTC.
const ENDS = new Date('2027-01-01T00:00:00Z');
const isActive = (now) => now < ENDS;

test('works for all of December 31, and not after', () => {
  assert.equal(isActive(new Date('2026-12-31T12:00:00Z')), true);
  assert.equal(isActive(new Date('2026-12-31T23:59:59Z')), true);
  assert.equal(isActive(new Date('2027-01-01T00:00:00Z')), false);
});
```

And this is a request that is easy to check afterwards. It could be for any assistant:

```markdown
Fix the end date of SAVE10. It should work through December 31, 2026, in UTC.

These must be true, and each one needs a test:
- December 31 at 12:00:00 works
- December 31 at 23:59:59 works
- January 1 at 00:00:00 has ended

Change only the discount rule and its test file. Don't add any packages.
If something in this request is unclear, ask me before you start.
```

It names the cases, limits the files, rules out surprises, and invites a question. A person would also be happy to get a request like that.

## Gotchas / Common Misconceptions

- **"It wrote tests too, so it's covered."** Read the tests first. If they were made from the code, they only prove that the code does what it does.
- **"I'll review it all at the end."** A thousand lines of tidy code is the hardest review there is. Check small pieces while you still remember what you asked for.
- **"It sounded sure."** It always sounds sure. Its tone tells you nothing about whether it is right.

## Active Recall Check

1. An assistant writes both a feature and its tests, and all the tests pass. Why isn't that proof, and what would you do?
2. An assistant suggests installing a package that you've never heard of. What do you check, and what could go wrong if you don't?

## Model Answer

1. The code and the tests can share **the same misunderstanding**, so they agree with each other and are both wrong. Go back to the **request**, write down a few inputs with the right answers yourself, including the edges, and check that the code gives those answers. Read the tests as carefully as the code.
2. Check that it **exists for real**: its history, its users, its source code, and the exact name. Then ask whether you need it at all. Models sometimes **invent package names**, and attackers can register those names with harmful code. That code can run on your machine as soon as you install it.
