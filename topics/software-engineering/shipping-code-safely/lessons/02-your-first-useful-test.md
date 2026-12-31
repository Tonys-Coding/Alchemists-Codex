# 📍 Lesson 2 of 12 — Your First Useful Test

An **automated test** is a small program that runs your code and compares the result with what it should be. It takes milliseconds, so you can run it after every change, and it still works on the day you've forgotten the code exists.

Writing a test is easy. Writing one that would notice a mistake takes some thought, and that's what this lesson is about.

## Set up, run, check

Every test has three parts:

```js
test('takes 10% off', () => {
  // set up
  const order = 6400;
  // run
  const paid = priceAfterCode(order);
  // check
  assert.equal(paid, 5760);
});
```

They are also called **arrange, act, assert**. An **assertion** is a statement that has to be true, or the test fails.

Where does `5760` come from? From the rule: 10% of $64.00 is $6.40, which leaves $57.60. You work it out by hand. If you copy the number from what the code prints, the test only says that the code does what it does, and it will defend a bug as faithfully as a correct result.

Prices here are whole cents. Decimal fractions such as `0.1` can't be stored exactly in most languages, and small errors would add up.

## Which inputs to try

There are thousands of possible orders, and you can't try them all. You don't have to. Inputs fall into groups that the code treats alike, called **equivalence classes**. One input from each group is enough. The interesting places are the **boundaries** between them.

The rule is: 10% off orders of $20 or more.

| Input | Why this one | What it catches |
|---|---|---|
| $64.00 | An ordinary order | The rule is wrong altogether |
| $19.99 | The last cent before the boundary | There is no minimum |
| $20.00 | The first cent that counts | "More than" instead of "or more" |
| $25.55 | 10% is 255.5 cents | Rounding in the wrong direction |
| $140.00 | A large order | A limit somewhere above |
| 0, or a negative amount | Values that make no sense | Crashes, or paying the customer |

`>` and `>=` give the same answer for every order in the world except one: exactly $20.00. A test that isn't exactly on the boundary can't see the difference.

In the lab, five broken versions are waiting. You place the inputs.

```sandbox
type: ship-pick-inputs
```

## Which mistake would make it fail?

This test passes: an order of $100 costs $90. It also passes for a broken version that always takes off $10. At $100, both rules give the same number.

So ask of every test: **"Which mistake would make this fail?"** If you can't name one, choose another input.

## See it red once

The surest way to know that a test works is to break the code on purpose. Here, `>=` became `>`:

```text
✔ takes 10% off
✖ $20 is enough
✔ $19.99 isn't
✔ rounds to a whole cent
  AssertionError: Expected values to be
  strictly equal:
  2000 !== 1800
```

Then you put it back. A test that you've never seen fail might not be able to.

The names matter here. "$20 is enough" tells you what's broken before you've opened a file. "test 2" wouldn't.

## The whole file

```js
// discount.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';

function priceAfterCode(cents) {
  if (cents < 2000) return cents;
  return cents - Math.round(cents / 10);
}

const cases = [
  ['takes 10% off', 6400, 5760],
  ['$20 is enough', 2000, 1800],
  ["$19.99 isn't", 1999, 1999],
  ['rounds to a whole cent', 2555, 2299],
];

for (const [name, order, paid] of cases) {
  test(name, () => {
    assert.equal(priceAfterCode(order), paid);
  });
}
```

Save it in a folder with a `package.json` that contains `{ "type": "module" }`, and run `node --test`. In a real project, the function has its own file, and the test imports it. A list of cases like this one is a **table-driven test**. A new case costs one line.

## What makes code easy to test

`priceAfterCode` gets everything it needs as input and returns its answer. The same input always gives the same result, and nothing else changes. That's a **pure function**, and it's the easiest kind of code to test.

Code that reads a database, asks for today's date, and updates the page all at once is the hardest. You can often split it: a pure function that decides, and a thin layer around it that fetches and saves. Test the first one thoroughly. Lesson 4 covers the second.

Also check **what** the code does, and not **how**. "It calls `Math.round` once" breaks when you tidy up the code. "$25.55 becomes $22.99" breaks only when the price is wrong.

## Test first

You can also write the test before the code. This is **test-driven development**, or TDD:

```diagram-flow
Red: write a test that fails -> Green: write just enough code to pass -> Tidy up while the test watches
caption: One small rule at a time, then again from the start
```

You don't have to work this way all the time. For fixing a bug, it's nearly always worth it: the red test proves that you've found the bug, and the green one proves that it's gone.

## The same check elsewhere

| Tool | Language | The check |
|---|---|---|
| Node.js test runner | JavaScript | `assert.equal(paid, 5760)` |
| Vitest, Jest | JavaScript | `expect(paid).toBe(5760)` |
| pytest | Python | `assert paid == 5760` |
| JUnit | Java | `assertEquals(5760, paid)` |

```quiz
title: Tests that notice

# pick
The rule says: free entry for children under 12. Which two ages tell you the most?
- 5 and 40 | Both are far from the boundary. `<` and `<=` give the same answers here.
* 11 and 12 | These are the last age that's free and the first that isn't.
- 0 and 120 | Good for strange input, but they say nothing about the limit.

# line
This test can't find a wrong rule. Which line is the reason?
| const order = 6400;
| const paid = priceAfterCode(order);
> const expected = priceAfterCode(order);
| assert.equal(paid, expected);
= The expected value comes from the code itself, so both are always equal. Work it out from the rule: 5760.

# pick
A test says that a $100 order costs $90 with "10% off". Which broken version does it miss?
* One that always takes off $10 | At $100, 10% and $10 are the same amount.
- One that takes off 1% | That would give $99, and the test fails.
- One that ignores the code | That would give $100, and the test fails.

# pick
You wrote a new test and it passes. What do you do next?
- Write it again in a second tool | Two copies of a weak test are still weak.
- Delete the older tests it overlaps with | They may catch something else.
* Break the code on purpose and run it again | Then you know that it can fail, and that its message is clear.
```
