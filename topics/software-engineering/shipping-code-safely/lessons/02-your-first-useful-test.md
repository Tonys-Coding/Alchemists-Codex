# 📍 Lesson 2 of 12 — Your First Useful Test

**Recap:** Small changes can break things far away, and the earlier you find out, the cheaper it is. The earliest check of all is one you can run every few seconds while you work. That is an automated test.

## Definition & Framing

An **automated test** is a small program that runs your code and checks the result. If the result is wrong, the test fails and tells you where.

It works like a smoke alarm. You don't stand in the kitchen all day watching for smoke. You set up the alarm once, and it watches for you, including on the day you have forgotten all about it. **A test keeps checking long after you have stopped thinking about that code.**

A smoke alarm that never goes off is only comforting if you once pressed its test button. The same goes for tests, as you will see.

## Deep Explanation

### Every test has three parts

1. **Set up.** Prepare what the code needs, such as an order of $64.00.
2. **Run.** Call the code once.
3. **Check.** Compare the result with what you expected.

```js
test('takes 10% off an ordinary order', () => {
  const orderCents = 6400;                               // set up
  const result = applyDiscount(orderCents, 'SAVE10');    // run
  assert.equal(result.totalCents, 5760);                 // check
});
```

You will often see these called **arrange, act, assert**. An *assertion* is the check itself: a statement that must be true, or the test fails.

One detail matters more than it seems. The number `5760` was worked out **by hand, from the rule**. If you copy the number from whatever the code prints, the test only says "the code does what the code does". It would agree with a bug.

### Which inputs should you try?

You can't try every order. There are thousands of possible totals and endless codes. So choose inputs that are **likely to expose a mistake**:

| Kind of input | For `SAVE10` | What it catches |
|---|---|---|
| **An ordinary case** | $64.00 | The rule is wrong altogether |
| **Exactly on the edge** | $20.00 | "More than" where it should be "or more" |
| **Just outside the edge** | $19.99 | No minimum at all |
| **Awkward numbers** | $25.55 | Rounding, since 10% is 255.5 cents |
| **Messy typing** | `" save10 "` | Capital letters and stray spaces |
| **Wrong input** | `HELLO`, or nothing | A crash, or a discount for everyone |

Edges deserve special attention. The rule says "$20 **or more**". In code that is `>=`, and it is very easy to type `>` instead. Both versions give the same answer for $64, $30, and $5. Only an order of **exactly** $20 can tell them apart.

### A passing test can prove nothing

Try this one: does `SAVE10` make a $100 order cost $90? It does. It also costs $90 in a broken version that always takes **$10** off instead of 10%. On a $100 order, those are the same number.

So a passing test isn't automatically a useful one. Ask of each test: **"What mistake would make this fail?"** If you can't think of one, choose a better input.

### See it fail once

The surest way to know that a test works is to watch it fail. Break the code on purpose, run the test, and put the code back. This is what Node.js prints when `<` becomes `<=` in the minimum check:

```text
✔ takes 10% off an ordinary order
✖ works on an order of exactly $20
✔ changes nothing when the order is one cent short
✔ rounds to a whole cent
✔ accepts small letters and stray spaces
✔ an unknown code changes nothing and says so

  AssertionError: Expected values to be strictly equal:
  2000 !== 1800
```

One test failed, and its name says exactly what is wrong. That is why good names matter. `works on an order of exactly $20` is a finished sentence about the store. `test 2` would have sent you off to read code.

Some people go further and write the failing test **before** the code. That is called **test-driven development**, or TDD.

![The test-first cycle: write a failing test, write just enough code to pass it, then tidy up (Wikimedia Commons, CC0, by Kristijan Kralj)](assets/wikimedia/test-first-cycle.png)

> **How to read this diagram:** Start at the red arrow and go clockwise. Red: write a test for something the code can't do yet, and watch it fail. Green: write just enough code to make it pass. Orange: tidy the code while the test keeps you safe. Then start again with the next small rule. You don't have to work this way all the time. It is especially good for fixing bugs, because the failing test proves you have found the bug, and the passing one proves you fixed it.

### The same test in other tools

The idea never changes. Only the spelling does:

| Tool | Language | How the check looks |
|---|---|---|
| Node.js test runner | JavaScript | `assert.equal(total, 5760)` |
| Vitest and Jest | JavaScript | `expect(total).toBe(5760)` |
| pytest | Python | `assert total == 5760` |
| JUnit | Java | `assertEquals(5760, total)` |

The Node.js test runner is built in, so this course uses it. On a real project, use whatever is already there.

## Interactive Sandbox Lab

```sandbox
type: ship-pick-inputs
title: Live Lab — Pick the Inputs That Catch Hidden Bugs
prompt: Five broken versions of the discount code are hiding here. Choose an order total and a code, run the test, and see which versions your input exposes.
```

## Real-World Code Snippet

Here is the discount code itself, and the complete test file. Put them in one folder with a `package.json` that contains `{ "type": "module" }`, and run `node --test`:

```js
// discount.js
const CODES = {
  SAVE10: { percentOff: 10, minimumCents: 2000 },
};

export function applyDiscount(totalCents, code) {
  const rule = CODES[code.trim().toUpperCase()];
  if (!rule) return { totalCents, message: 'We don’t know that code.' };
  if (totalCents < rule.minimumCents) {
    return { totalCents, message: 'This code needs an order of $20 or more.' };
  }
  const offCents = Math.round((totalCents * rule.percentOff) / 100);
  return { totalCents: totalCents - offCents, message: `You saved $${(offCents / 100).toFixed(2)}.` };
}
```

```js
// discount.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount } from './discount.js';

test('takes 10% off an ordinary order', () => {
  assert.equal(applyDiscount(6400, 'SAVE10').totalCents, 5760);
});

test('works on an order of exactly $20', () => {
  assert.equal(applyDiscount(2000, 'SAVE10').totalCents, 1800);
});

test('changes nothing when the order is one cent short', () => {
  assert.equal(applyDiscount(1999, 'SAVE10').totalCents, 1999);
});

test('rounds to a whole cent', () => {
  assert.equal(applyDiscount(2555, 'SAVE10').totalCents, 2299);
});

test('accepts small letters and stray spaces', () => {
  assert.equal(applyDiscount(6400, ' save10 ').totalCents, 5760);
});

test('an unknown code changes nothing and says so', () => {
  const result = applyDiscount(6400, 'HELLO');
  assert.equal(result.totalCents, 6400);
  assert.match(result.message, /don’t know/);
});
```

Each test checks one idea, so a failure points at one problem. The code is easy to test because it takes everything it needs as input and returns an answer. It doesn't read a database, look at the clock, or change the page. **Keeping rules separate from everything else is the best favor you can do for your tests.**

## Gotchas / Common Misconceptions

- **Copying the expected value from the output.** Work it out from the rule. Otherwise you are saving the bug as the correct answer.
- **Testing how instead of what.** "It calls `Math.round` once" breaks when you tidy the code. "$25.55 becomes $22.99" only breaks when the store is wrong.
- **One giant test.** It stops at the first failure and hides the rest. Several small ones tell you much more.

## Active Recall Check

1. The rule says "$20 or more". Which inputs would you test around that limit, and which mistake does each one catch?
2. A test passes. Give two ways it could still be useless, and explain how you would find out.

## Model Answer

1. Test **exactly $20.00**, which catches `>` typed instead of `>=`, and **$19.99**, which catches a missing minimum. An ordinary order such as $64.00 checks the discount itself, but it can't tell those versions apart.
2. The input might be one where **a broken version gives the same answer**, such as $100 for "10% off" and "$10 off". Or the expected value might have been **copied from the code's own output**, so it agrees with the bug. To find out, break the code on purpose and check that the test fails.
