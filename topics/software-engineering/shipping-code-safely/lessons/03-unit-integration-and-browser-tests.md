# 📍 Lesson 3 of 12 — Unit, Integration & Browser Tests

A test can run one function, or it can start the whole app and click through it like a person. The more it runs, the more it can notice. It also takes longer, and says less about where the problem is.

## Three sizes

| | Unit test | Integration test | Browser test |
|---|---|---|---|
| **Runs** | One piece alone | A few real pieces together | The whole app, through its page |
| **Example** | The price rule | Saving an order in a real database | Type a code, press Apply, pay |
| **Takes about** | 1 ms | 100 ms | 3 s or more |
| **Can't see** | Anything between pieces | The page | Which part is to blame |

A **unit** is the smallest piece that makes sense by itself, usually a function. A browser test is also called an **end-to-end test**, or **E2E**.

People argue about where one size ends and the next begins. The names matter less than two questions: what does this test really run, and what does it therefore not see?

## What a failure tells you

If a test of the price rule fails, the mistake is in the price rule. If a test of the whole app fails, it could be in the button, the page, the rule, the order, the database, or anywhere they meet. You've learned that something is wrong, and the search begins.

So small tests are better at **pointing**, and large tests are better at **noticing**. You need both.

In the lab, you stretch a test over as many pieces as you like and see what it costs.

```sandbox
type: ship-test-budget
```

## Bugs that live in between

Here, both functions are correct, and so are their unit tests:

```js
// The order works in cents.
const makeOrder = (cents) =>
  ({ total: cents });

// The database column stores dollars.
const saveOrder = ({ total }) =>
  `INSERT ... VALUES (${total.toFixed(2)})`;

console.log(saveOrder(makeOrder(5760)));
// INSERT ... VALUES (5760.00)
```

An order of $57.60 was saved as $5,760.00. Each function keeps its promise. They only disagree about what a "total" is. Such an agreement between two pieces is called an **interface** or a **contract**: which values, in which units, with which names.

Typical bugs between pieces:

- **Units and formats:** cents or dollars, seconds or milliseconds, UTC or local time.
- **Names:** one side sends `total`, the other reads `amount`.
- **Missing values:** one side leaves a field out, and the other expects it.
- **No connection at all:** the button exists, the function exists, and nobody connected them.

A unit test can't find any of these, however good it is.

## An integration test

"Each customer can use a code once" is best enforced by the database. So test it with a real one. This SQLite database lives in memory and disappears after the test:

```js
// code-uses.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE code_uses (
  customer TEXT, code TEXT,
  PRIMARY KEY (customer, code))`);

const useCode = (customer, code) => db
  .prepare(`INSERT OR IGNORE
    INTO code_uses VALUES (?, ?)`)
  .run(customer, code).changes === 1;

test('each customer once', () => {
  assert.equal(useCode('Ana', 'A1'), true);
  assert.equal(useCode('Ana', 'A1'), false);
  assert.equal(useCode('Ben', 'A1'), true);
});
```

The rule is in the `PRIMARY KEY`: the same pair can't exist twice. If you had replaced the database with a list, you'd have tested your list.

It should be the **same kind** of database that you use live. SQLite and PostgreSQL treat dates, types, and simultaneous access differently. Many teams start a real PostgreSQL in a container for their tests.

## How many of each

Say you want to check ten prices, and that the whole path works. You could check all ten through the page. At about 3 seconds each, that's half a minute, for a rule that needs a hundredth of a second.

| Plan | Time |
|---|---|
| Ten prices in the browser | 31 seconds |
| Ten prices as unit tests, and one order in the browser | 3.1 seconds |

Both plans notice the same mistakes. The second is ten times as fast, and if a price is wrong, it says so directly.

That leads to a shape called the **testing pyramid**: many small tests at the bottom, fewer in the middle, and a handful at the top. It isn't a law. An app that mostly moves data in and out of a database needs more tests in the middle. A useful question for every new test is: **what's the smallest test that could catch this?**

## What belongs in the browser

Keep browser tests for the journeys you couldn't live without: signing in, finding a product, paying. One test for each is often enough. It proves that the pieces are connected, and the smaller tests prove that each one is right.

Let them use the page as a person would. Look for the button named "Apply", not for the third `div` in the second column. Then the test survives a new design, and it notices when the button has no readable name.

Common tools are Playwright, Cypress, and Selenium.

```quiz
title: How much to run

# pick
All unit tests pass, but the Apply button does nothing. What would have noticed?
- More unit tests for the discount rule | The rule is fine. Nobody calls it.
* A test that presses the button on the real page | Only a test that includes both ends sees whether they're connected.
- An integration test with the database | It starts behind the page and never sees the button.

# pick
Which test points most directly at a wrong rounding rule?
* The one that only runs the rule | If it fails, there's just one place to look.
- The one that buys a lamp in the browser | It may notice the wrong total, and then you have to search for the cause.
- The one that saves an order | It runs more than the rule, so more could be at fault.

# guess
A browser test takes 3 seconds. You check 200 prices with one browser test each. How long does it take?
scale: 1 to 100
unit: minutes
answer: 10
within: 3
= 200 × 3 seconds = 600 seconds, so 10 minutes. As unit tests, the same 200 prices take less than a second.

# pick
One part sends a time in seconds, and the other expects milliseconds. Both have good unit tests. Where's the bug?
- In the first part | It does what its own tests say.
- In the second part | So does this one.
* In the agreement between them | A test that passes the real result of one to the other finds it.
```
