# 📍 Lesson 5 of 12 — Tests You Can Trust

**Recap:** You can now test rules, connections, and code that talks to the outside world. As the tests pile up, a new problem appears. Some of them fail for no clear reason, and then pass when you run them again.

## Definition & Framing

A **flaky test** gives different answers for the same code. You change nothing, run it twice, and it passes once and fails once.

Think of a smoke alarm that goes off at random. The first time, everybody leaves the building. By the tenth time, nobody looks up. Then there is a real fire. **A flaky test does its harm slowly: it teaches people to ignore red.**

## Deep Explanation

### This happens to everyone

Google wrote about this in 2016. Almost **16% of its tests** had failed at random at some point. When a test went from passing to failing, about **84%** of the time a flaky test was involved. If five out of six alarms are false, people stop believing the sixth.

### Why tests fail at random

| Cause | In our store | The real fix |
|---|---|---|
| **Fixed waits** | The test presses Apply, waits 200 ms, then looks. Sometimes the answer takes 300 ms | Wait **until** the answer appears |
| **Shared data** | Two tests both use Ana's one and only `SAVE10` | Each test makes its own customer |
| **Order** | A test passes only if another one ran before it | Each test sets up everything it needs |
| **The clock** | It fails at midnight, or in another time zone | Hand the test a clock (Lesson 4) |
| **The network** | It calls a real website that is sometimes slow | Use a fake for everyday runs |
| **A real bug** | Two shoppers sometimes both buy the last lamp | **Fix the store, not the test** |

Read the last row again. The test isn't always the problem.

### Waiting the right way

Fixed waits are the most common cause, so they deserve a closer look. How long should a test wait for the discount to appear? If you choose 200 ms, it fails on a slow day. If you choose 10 seconds, it's steady, and every run wastes almost 10 seconds.

![A test that waits a fixed 200 ms and sometimes looks too early, next to one that waits until the answer arrives](assets/fixed-wait.svg)

> **How to read this diagram:** Time runs from left to right, and each bar is how long the answer took. In the top half, the test always looks at the same moment, marked with a line. The third answer arrives after it, so the test fails. In the bottom half, the test keeps checking and moves on the moment each answer arrives. It is faster on good days and patient on bad ones.

So don't ask "how long does it take?" Ask **"how will I know that it's done?"** and wait for that. Browser tools such as Playwright do this for you when you use their built-in checks.

### Is it the test, or the store?

When a test fails now and then, it's tempting to add "try again up to three times" and move on. Sometimes that's reasonable for a short while. But look at what it can hide.

Suppose the test says "the last lamp is only sold once", and it fails in about one run out of ten. The cause is in the store. It reads the stock, then writes it back, and two shoppers can slip in between. That is the **race condition** from the databases course. If the test tries three times, it'll almost always pass in the end. Your screen is green, and real shoppers still sometimes buy a lamp that doesn't exist.

**A test that fails once in ten runs may have found a bug that happens once in ten orders.** So before you call a test flaky, find out *why* it failed.

Here is a routine that works:

1. **Repeat it.** Run it 50 times and count. Now you know how often it happens, and later you can prove that it's fixed.
2. **Read the failure**, not only its color. What did the test see?
3. **Ask which side is wrong**, the test or the store.
4. **Fix the cause.** Then run it 50 times again.
5. **If you can't fix it today**, move it out of the way of everyone else, and write down who will fix it and when. This is called **quarantine**. A quarantined test with no owner is only a deleted test that still takes up space.

### What a coverage score tells you

**Code coverage** measures which lines of your code ran while the tests were running. It sounds like a grade for your tests, but it isn't. Here's a test for the discount code from Lesson 2:

```js
test('discounts', () => {
  applyDiscount(6400, 'SAVE10');
  applyDiscount(1000, 'SAVE10');
  applyDiscount(6400, 'HELLO');
});
```

It checks **nothing**. There is no `assert` anywhere. Yet Node.js reports this:

```text
file        | line % | branch % | funcs % | uncovered lines
discount.js | 100.00 |   100.00 |  100.00 |
```

A perfect score, from a test that can't notice a single wrong price. Coverage tells you which code ran. It can't tell you whether anybody looked at the result.

So use it one way only. **Low coverage is a real warning:** those lines were never even run. High coverage promises nothing. If you want a tougher check, **mutation testing** tools such as Stryker make small breaks in your code and see whether any test notices. That is the "see it fail once" idea from Lesson 2, done by a machine.

## Interactive Sandbox Lab

```sandbox
type: ship-flaky
title: Live Lab — Run a Test 50 Times and Find Out Why It Fails
prompt: Three tests pass most of the time. Run each one 50 times, work out the cause, and choose the fix that gets it to 50 out of 50 for the right reason.
```

## Real-World Code Snippet

This small helper replaces fixed waits. The second test shows how to use it:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Checks again and again until something is true, and gives up after a while. */
async function waitFor(check, { timeoutMs = 5000 } = {}) {
  const giveUpAt = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > giveUpAt) throw new Error(`Still not true after ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

// A stand-in for the page. The answer takes between 50 and 400 ms to arrive.
function pressApply(page) {
  setTimeout(() => { page.message = 'You saved $6.40.'; }, 50 + Math.random() * 350);
}

// Flaky: right most of the time, and wrong whenever the answer takes over 200 ms.
test('shows the saving (fixed wait)', { skip: 'kept here only to compare' }, async () => {
  const page = { message: '' };
  pressApply(page);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(page.message, 'You saved $6.40.');
});

// Steady: moves on as soon as the answer is there, however long it takes.
test('shows the saving', async () => {
  const page = { message: '' };
  pressApply(page);
  await waitFor(() => page.message !== '');
  assert.equal(page.message, 'You saved $6.40.');
});
```

There is still a limit of five seconds. Without one, a page that never answers would leave the test hanging forever. The limit is only for when something is broken, so it can be generous.

To run a test many times, use a loop in your terminal. This one stops at the first failure:

```bash
for i in $(seq 50); do node --test discount.test.js || break; done
```

## Gotchas / Common Misconceptions

- **"It passed the second time, so it's fine."** It gave two answers to one question. One of them is wrong, and you don't know which yet.
- **"We need 100% coverage."** People then write tests that run lines and check nothing. Ask for tests that would catch a mistake.
- **"I'll make the wait longer."** That makes it rarer and every run slower. It comes back on the first busy day.

## Active Recall Check

1. A test for "the last lamp is only sold once" fails about one time in ten. A teammate suggests trying it again automatically when it fails. What would you say?
2. A file has 100% code coverage. What do you know for certain, and what do you still not know?

## Model Answer

1. Find out **why** it fails first. Here the test may be right and the **store may be wrong**: two shoppers can both read the stock before either saves it. Trying again would turn the screen green while real shoppers still buy a lamp that doesn't exist. Run it 50 times, read the failure, fix the store, and run it 50 times again.
2. You know that **every line ran** while the tests were running. You don't know whether **anyone checked the results**. A test with no checks at all can reach 100%. Low coverage is a useful warning, but high coverage isn't proof.
