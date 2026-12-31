# 📍 Lesson 10 of 12 — Reviewing AI-Written Code

An AI assistant can write in a minute what takes you an hour. Understanding it still takes as long as ever. So the work moves: you write less, and you check more.

Everything in lesson 7 still applies. What's different is **which** mistakes to expect, and how good they look.

## It always sounds sure

When people are unsure, you can often tell. The code gets clumsy, or there's a comment such as "not sure about this". A language model writes likely text. Its wrong code looks as tidy as its right code, with good names, helpful comments, and tests that pass.

| | A person | An AI assistant |
|---|---|---|
| **Typical slip** | Typing mistakes, copied lines | Rare |
| **Unclear request** | Asks, or guesses with doubt | Often picks one reading without saying so |
| **Knows your project** | From months of work | Only what it has read this time |
| **Size of the change** | As small as possible, it's work | Often larger than needed |
| **When it's wrong** | Often looks wrong | Looks just as good |

So tidy code isn't a sign that it's correct. Read what it **does**.

## Tests that agree with the bug

You ask for a code that works "through December 31". You get this, with a test, and it's green:

```js
const ENDS = new Date('2026-12-31T00:00:00');
const isActive = (now) => now < ENDS;

const noon = new Date('2026-12-31T12:00:00');
console.log(isActive(noon) === false);
// true: the test "it has ended" passes
```

It ends at the **start** of December 31, so the last day is missing. The test says the same, because the same misunderstanding wrote both. A green test only proves that the two agree.

Code like this has a second gap: no time zone. It ends at a different moment on every computer that's set to a different zone.

The protection is a value that comes **from you**. Before you read the code, write down two or three cases with their results, from the rule and not from the program:

```js
const ENDS = new Date('2027-01-01T00:00:00Z');
const isActive = (now) => now < ENDS;

const cases = [
  ['2026-12-31T12:00:00Z', true],
  ['2026-12-31T23:59:59Z', true],
  ['2027-01-01T00:00:00Z', false],
];
for (const [time, works] of cases) {
  const now = new Date(time);
  console.log(isActive(now) === works);
}
// true, true, true
```

## Names that don't exist

A model may call a function that a library doesn't have, or an option that was removed long ago. That's a nuisance, but you notice as soon as you run it.

Invented **packages** are worse. In a study from 2025, researchers had 16 models write code and checked the packages it asked for. Among the commercial models, at least 5% of the names didn't exist, and among the open ones, about 22%. Some of those names came up again and again.

That can be abused. Someone registers the invented name and puts harmful code there, which then runs on your computer as you install it. This is called **slopsquatting**. Before you install a package you don't know:

- Look it up in the registry. Who maintains it, since when, and how many people use it?
- Follow the link to its source code.
- Ask whether you need it at all. Ten lines of your own are often better.

## Where to look

Read these places in every change that an AI has written:

1. **The limits.** `<` or `<=`, the first and last day, the empty list.
2. **What happens on failure.** Watch for a `catch` that swallows the error and returns something harmless. The program continues, and nobody finds out.
3. **Anything from outside.** Is it checked on the server, as in lesson 7?
4. **What was deleted or weakened.** A test that's gone, or an exact check that became "is not empty", can turn red into green without repairing anything.
5. **What you didn't ask for.** New packages, other files, a changed setting.

Number 4 deserves extra care. If you ask for green tests, green tests are what you may get.

## Ask so that you can check

Most of the trouble starts with a vague request. A precise one gives you something to compare the result with:

```markdown
Fix the end date of the code SAVE10.
It should work through
December 31, 2026, UTC.

Each of these needs a test:
- December 31, 23:59:59 works
- January 1, 00:00:00 has ended

Only change the discount rule and
its test. Don't add packages.
If something is unclear, ask before
you start.
```

It has four parts: the **goal**, the **cases**, the **boundaries**, and permission to **ask**. The cases are the most valuable. You need them for checking anyway.

Ask for one step at a time. Fifty lines that you understand get you further than 800 that you don't.

## Keep, repair, or start over

| What you see | What to do |
|---|---|
| It does what you want, and you can explain every line | Keep it |
| The idea is right, and a detail is wrong | Repair it, and add a test for the detail |
| The approach is wrong, or you've corrected it three times | Throw it away and ask more precisely |

Throwing it away feels wasteful, but the text cost almost nothing. A clear request and a fresh start are often quicker than a long series of corrections.

## You're the author

Whoever puts a change forward answers for it, no matter who typed it. A good test is this: **could you explain the change to a colleague without looking at the assistant's explanation?** If not, it isn't ready.

You can use a second AI review as an extra pair of eyes. It finds real problems, and it also shares blind spots with the first. So it adds to a person's review and doesn't replace it. For code that handles money, access, or people's data, someone who understands it should have read every line.

```quiz
title: Looks right, is right?

# pick
An assistant wrote a function and five tests for it. All are green. What do you know?
- That the function does what you asked for | Function and tests may share the same misunderstanding.
* That the function and its tests agree with each other | Now compare them with cases that you worked out yourself.
- That it's well tested, since there are five | The number says nothing about what they check.

# line
Which line hides a problem from everyone?
| try {
|   await saveOrder(order);
| } catch (error) {
>   return { ok: true };
| }
= The order wasn't saved, and the program reports success. At the very least, it has to say that it failed.

# pick
The code needs a package called `fast-date-utils-pro`. You've never heard of it. What now?
- Install it and see whether the tests pass | Installing can already run its code.
- Ask the assistant whether it exists | It would answer with the same confidence either way.
* Look it up in the registry, and at who maintains it | Then decide whether you need it at all.

# pick
You asked: "Make the tests pass." They're green now. Where do you look first?
* At what changed in the tests | A test that's gone or checks less is green, too.
- At the names of the new functions | They matter, but not first.
- At how long the tests take | That doesn't tell you whether anything was repaired.
```
