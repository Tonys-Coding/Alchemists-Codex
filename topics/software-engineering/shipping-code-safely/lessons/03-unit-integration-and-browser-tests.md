# 📍 Lesson 3 of 12 — Unit, Integration & Browser Tests

**Recap:** You can now write a test that fails for the right reason. Those tests checked one function on its own. But a store is many pieces working together, and Lesson 1 showed that bugs love the gaps between pieces.

## Definition & Framing

Tests come in three common sizes:

- A **unit test** checks one small piece on its own, such as the discount rule.
- An **integration test** checks that a few real pieces work together, such as the checkout and the database.
- A **browser test** opens the real page and clicks through it like a shopper. It is also called an **end-to-end** or **E2E** test.

Think of building a car. You test each brake pad on a bench. Then you test the pads, the pedal, and the brake fluid together. Finally, somebody drives the car around a track. **The bench test is quick and exact. The test drive is slow, but only the test drive can tell you that the car stops.**

## Deep Explanation

### What each size can see

Our discount code has rules (10%, $20 minimum, an end date), a database (one use per customer), and a page (a box and an Apply button). Here is who can catch what:

| Bug | Unit | Integration | Browser |
|---|---|---|---|
| It takes the wrong percentage off | Yes | Yes | Yes |
| The same customer can use it twice | No, that lives in the database | **Yes** | Yes, slowly |
| The order is saved with the full price | No | **Yes** | Only if it looks at the saved order |
| The Apply button isn't connected to anything | No | No | **Yes** |

Every unit test can pass while the button does nothing. Nothing is wrong with those tests. They were never asked about the button.

### Why not test everything in the browser?

A browser test sees the most, so why write anything else? There are three reasons:

1. **Speed.** A unit test takes about a millisecond. A browser test takes seconds, because it starts a browser, loads pages, and waits for answers. A thousand unit tests finish before one browser test has loaded its page.
2. **Pointing at the cause.** When "a shopper can buy a lamp" fails, the cause could be the page, the network, the discount rule, or the database. When "works on an order of exactly $20" fails, you know which line to read.
3. **Steadiness.** More moving parts means more ways to fail for no good reason. Lesson 5 is about that.

![The testing pyramid: many unit tests at the bottom, fewer integration tests, and a few end-to-end tests at the top (Wikimedia Commons, public domain, by Mike Wacker)](assets/wikimedia/testing-pyramid.png)

> **How to read this diagram:** The width of each layer is how many tests you have, not how important they are. At the bottom are many small, fast tests. At the top are a few slow ones that cover the most important journeys. If your pyramid is upside down, with a few unit tests and hundreds of browser tests, every change means a long wait.

The pyramid is a guide, not a law. If your app is mostly database work with few rules of its own, more integration tests make sense. The question to ask is always the same: **what is the smallest test that would catch this bug?**

### When every piece works and the whole doesn't

In 1999, NASA lost a spacecraft called the Mars Climate Orbiter. The software on the ground worked out thruster numbers in English units. The software on board expected metric ones. Both did their own job. Together, they sent the spacecraft too close to Mars, and it was never heard from again. It probably burned up in the atmosphere.

![A labeled drawing of the Mars Climate Orbiter spacecraft (Wikimedia Commons, public domain, NASA/JPL)](assets/wikimedia/mars-climate-orbiter.png)

> **How to read this picture:** Each labeled part was built and tested by specialists. The mistake was in none of them. It was in the numbers passed between two pieces of software, which is exactly the kind of gap an integration test is for: take the real output of one piece, feed it to the other, and check that the answer makes sense.

The same thing happens in an ordinary store. One piece sends a total in cents, and the other expects dollars. Two sets of perfect unit tests will never notice.

### Choosing a mix

For the discount code, a sensible set looks like this:

- **Unit tests** for each rule and its edges. There might be ten of them, and they finish in a blink.
- **Integration tests** with a real database: the code works once per customer, and the order is saved with the discounted total.
- **One browser test** for the journey that pays the bills: add a lamp, apply the code, pay, and see the right total.

You don't repeat every edge case in the browser. The unit tests have already proved the rules. The browser test only has to prove that the rules are **connected** to the page.

```diagram-flow
Rules and edges: unit -> Pieces that talk to each other: integration -> The main journey: browser
caption: Push each check down to the smallest, quickest test that can catch the bug.
```

### Tools for each size

| Size | Common tools |
|---|---|
| Unit | Node.js test runner, Vitest, Jest, pytest, JUnit |
| Integration | The same tools, with a real test database |
| Browser | Playwright, Cypress, Selenium |

People argue about where one size ends and the next begins. Don't worry about the labels. Know what each test **can** and **can't** see.

## Interactive Sandbox Lab

```sandbox
type: ship-test-budget
title: Live Lab — Build a Test Set You Can Run in a Minute
prompt: Six bugs are hiding in the discount code. Choose tests that catch all of them, and keep the total under 60 seconds so that people will actually run them.
```

## Real-World Code Snippet

"Once per customer" can't be checked without a database, because the database is what enforces it. This integration test uses a real SQLite database that exists only while the test runs:

```js
// code-uses.js
import { DatabaseSync } from 'node:sqlite'; // built into Node.js 22.13 or newer

export function openStore() {
  const db = new DatabaseSync(':memory:'); // real, but gone when the test ends
  db.exec(`
    CREATE TABLE code_uses (
      customer TEXT NOT NULL,
      code     TEXT NOT NULL,
      PRIMARY KEY (customer, code)
    ) STRICT
  `);
  return db;
}

/** Returns true the first time a customer uses a code, and false after that. */
export function useCode(db, customer, code) {
  const { changes } = db
    .prepare('INSERT OR IGNORE INTO code_uses (customer, code) VALUES (?, ?)')
    .run(customer, code);
  return changes === 1;
}
```

```js
// code-uses.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, useCode } from './code-uses.js';

test('each customer can use a code once', () => {
  const db = openStore();
  assert.equal(useCode(db, 'Ana', 'SAVE10'), true);
  assert.equal(useCode(db, 'Ana', 'SAVE10'), false); // the database said no
  assert.equal(useCode(db, 'Ben', 'SAVE10'), true);  // Ben hasn't used it yet
});
```

(Node.js may warn you that its SQLite support is experimental. That's fine for this example.)

The `PRIMARY KEY` on both columns is the rule: the same pair can't be saved twice. A unit test with a pretend database would only have checked our pretending. In a real project, test against the **same kind** of database you run live, because small differences between them matter.

## Gotchas / Common Misconceptions

- **"All our unit tests pass, so it works."** They prove that the pieces work. They say nothing about the connections.
- **"Browser tests are the real tests."** They are the slowest way to find out that a percentage is wrong. Keep them for journeys.
- **Testing the same thing three times.** If a unit test covers the $20 edge, the browser test doesn't have to. Repeating it only adds waiting.

## Active Recall Check

1. Every unit test for the discount code passes, but shoppers can't use it. Give two bugs that would explain this, and say which kind of test would catch each one.
2. Why shouldn't you check every discount rule with a browser test, even though browser tests can see the most?

## Model Answer

1. The **Apply button might not be connected** to the code, which a browser test would catch. Or the order might be **saved with the full price**, which an integration test with a real database would catch. Unit tests check each piece alone, so they can't see either one.
2. Browser tests are **slow**, they **don't point at the cause**, and they have more ways to **fail for no good reason**. Unit tests can check every rule and edge in milliseconds. One browser test is then enough to prove that the rules are connected to the page.
