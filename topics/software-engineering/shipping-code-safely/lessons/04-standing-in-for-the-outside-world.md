# 📍 Lesson 4 of 12 — Standing In for the Outside World

**Quick Recall (from Lessons 2 and 3):**
1. *Which input tells `>` and `>=` apart when the minimum is $20?* → An order of exactly $20.
2. *Which kind of test proves that the Apply button is connected?* → A browser test.

**Recap:** The discount rule was easy to test because it only needed numbers. The checkout is harder. It charges a card, sends an email, and looks at today's date. You don't want a test to do any of that for real.

## Definition & Framing

A **fake** is a stand-in that your test uses instead of something real. It looks the same from the outside, but it is quick, free, and does what you tell it.

Pilots train in simulators for the same reasons. An engine failure in a simulator costs nothing, and you can repeat it ten times before lunch. But a simulator is only useful while it behaves like the real plane. **If the simulator is more forgiving than the plane, it teaches you to crash.** Keep that in mind, because it is the most important idea in this lesson.

## Deep Explanation

### Why not use the real thing?

Imagine a test that runs the real checkout:

- It would **charge a card** every time anybody runs the tests.
- It would **send Ana an email** 40 times a day.
- It would be **slow**, and it would fail whenever your internet does.
- It could never check December 31, except **on** December 31.
- You couldn't easily make a payment fail on purpose, and that is exactly the case you most need to test.

### Make room for a stand-in

Before you can swap something out, the code has to let you. Compare these two:

```diagram-compare
BAD: The checkout reaches out by itself | It calls the payment service directly | It asks the computer for today’s date | A test can’t change either one
GOOD: The checkout is handed what it needs | It receives a payment service | It receives a clock | The live store passes the real ones, and a test passes fakes
caption: The same checkout, before and after making it testable
```

Handing a piece of code the things it depends on is called **dependency injection**. The name sounds grand. In practice it means adding a parameter.

### Four kinds of stand-in

People use these words loosely, so expect to hear "mock" for all of them:

| Name | What it does | In our store |
|---|---|---|
| **Stub** | Gives a fixed answer | A clock that always says December 31 |
| **Fake** | A simple version that really works | A payment service with a few rules |
| **Spy** | Remembers how it was used | An email sender that keeps a list |
| **Mock** | Fails the test if it isn't used as expected | "Exactly one email must be sent" |

### Stopping the clock

Time is the sneakiest part of the outside world. `SAVE10` works through December 31. A test that uses the real date can only check whatever today happens to be. Worse, it will suddenly fail in January, although nobody changed anything.

So the test brings its own clock. Set it to one minute before midnight on December 31, and check that the code works. Set it to midnight, and check that it has ended. Now you have tested New Year's Eve in the middle of July.

### When the fake is too kind

Here is a real trap. The store adds a gift code that takes 100% off a mug. The test uses this payment fake:

```js
const payments = { charge: async () => ({ ok: true }) }; // always says yes
```

The test asks it to charge $0.00, and it says yes. Everything is green, and you ship it. The first shopper with a gift code gets an error, because **the real payment service refuses very small charges**. Stripe, for example, won't take a card payment under 50 cents in US dollars.

The fake didn't just miss the bug. It **hid** it. A test with a fake proves that your code works *with the fake*.

![Two setups side by side: a test that talks to a fake, and the live store that talks to the real service](assets/fake-or-real.svg)

> **How to read this diagram:** The checkout in the middle is the same code in both rows. In the top row, a test connects it to a fake that says yes to everything. In the bottom row, the live store connects it to the real service, which has a minimum charge. The gap marked in red is where the bug lives: the two services answer the same question differently.

### Keeping a fake honest

You can't get rid of the gap, but you can keep it small:

1. **Copy the rules that matter.** If the real service refuses amounts under 50 cents, so should your fake.
2. **Try the real one now and then.** Most payment services have a **test mode** with pretend cards. Run a few tests against it once a day, or before each release, and leave the fast fakes for everyday work.
3. **Share one checklist.** Write a small set of tests that says "a payment service must do this", and run it against both the fake and the real one. This is called a **contract test**. If the real one changes, you find out.
4. **Fake only the edges.** Fake what you don't control: payments, email, time, and other companies' services. Use your own code for real. Faking your own database hides the kind of bug that Lesson 3 caught.

## Interactive Sandbox Lab

```sandbox
type: ship-fakes
title: Live Lab — Find the Bug That the Fake Is Hiding
prompt: Test the checkout with a payment service that always says yes, then release it. After that, look for a way to find the bug before your shoppers do.
```

## Real-World Code Snippet

This checkout is handed everything it needs from outside. The tests give it a fake world:

```js
// checkout.js
const CODE_ENDS = new Date('2027-01-01T00:00:00Z'); // works through December 31

export async function checkout(order, { payments, sendEmail, now }) {
  const active = order.code === 'SAVE10' && now() < CODE_ENDS;
  const totalCents = active ? Math.round(order.totalCents * 0.9) : order.totalCents;

  const payment = await payments.charge(order.email, totalCents);
  if (!payment.ok) return { ok: false, message: payment.message };

  await sendEmail(order.email, `Thanks! You paid $${(totalCents / 100).toFixed(2)}.`);
  return { ok: true, totalCents };
}
```

```js
// checkout.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkout } from './checkout.js';

/** Stand-ins for the outside world. Each test gets fresh ones. */
function fakeWorld({ today }) {
  const emails = [];
  return {
    emails,
    now: () => new Date(today),
    sendEmail: async (to, text) => { emails.push({ to, text }); },
    payments: {
      // The same rule as the real service: it refuses anything under 50 cents.
      charge: async (_who, cents) =>
        cents >= 50 ? { ok: true } : { ok: false, message: 'Amount is too small.' },
    },
  };
}

const order = { email: 'ana@example.com', totalCents: 6400, code: 'SAVE10' };

test('the code works late on December 31', async () => {
  const world = fakeWorld({ today: '2026-12-31T23:59:00Z' });
  const result = await checkout(order, world);
  assert.equal(result.totalCents, 5760);
  assert.equal(world.emails[0].text, 'Thanks! You paid $57.60.');
});

test('the code has ended on January 1', async () => {
  const world = fakeWorld({ today: '2027-01-01T00:00:00Z' });
  assert.equal((await checkout(order, world)).totalCents, 6400);
});

test('no email is sent when the payment is refused', async () => {
  const world = fakeWorld({ today: '2026-12-01T12:00:00Z' });
  const result = await checkout({ ...order, totalCents: 40, code: null }, world);
  assert.equal(result.ok, false);
  assert.equal(world.emails.length, 0);
});
```

Look at the last test. It checks what happens when a payment **fails**, and that nothing was sent afterwards. With the real service that would be awkward to arrange. With a fake it takes one line.

The dates end in `Z`, which means UTC, the world's shared clock. Without it, the same date means a different moment on a computer in another country. A store should also decide **whose** midnight counts.

## Gotchas / Common Misconceptions

- **"All green with fakes, so it will work live."** It works with your idea of the outside world. Check that idea against the real thing regularly.
- **Faking everything.** If the test fakes the database, the payments, and the rules, the only thing left to test is the fakes.
- **Using live keys in tests.** Tests should never hold a password or key that can move real money. Use the service's test mode, and keep even those keys out of your code.

## Active Recall Check

1. A test uses a payment fake that always says yes. The tests pass, and the first shopper with a 100%-off code gets an error. What happened, and how could you have caught it?
2. `SAVE10` ends after December 31. How do you test the last day and the day after without waiting for them?

## Model Answer

1. The real payment service **refuses very small charges**, and the fake didn't have that rule, so it hid the bug. Give the fake the same rule, or run a few tests against the real service's **test mode** before each release. The checkout should also skip the payment when there is nothing to pay.
2. Don't let the code ask the computer for the date. **Hand it a clock**, and in the test, make that clock say December 31 just before midnight and then January 1. The first should give the discount, and the second shouldn't.
