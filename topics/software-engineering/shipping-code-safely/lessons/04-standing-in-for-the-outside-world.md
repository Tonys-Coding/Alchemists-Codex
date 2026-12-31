# 📍 Lesson 4 of 12 — Standing In for the Outside World

Some code talks to things you don't control: a payment service, an email server, the clock. You can't charge a real card every time a test runs, and you can't wait until New Year's Eve to check an end date.

So tests use a **stand-in**, also called a **test double**: something that looks the same to your code and does what the test needs. The danger is that it might be kinder than the real thing.

## What makes the outside difficult

| Your code uses | The problem in a test |
|---|---|
| A payment service | It moves money, needs the network, and can't be told to fail |
| Email | Someone receives it |
| The clock | It's always now |
| Random numbers | A different result every time |
| Another company's service | It's slow, sometimes down, and may limit how often you ask |

All of these make a test slow, unreliable, or impossible to repeat.

## Hand it in from outside

If a function fetches its own clock, a test can't change it. If it's handed a clock, a test can bring any clock it likes:

```js
// Fixed: always the real time
const isActiveNow = () =>
  Date.now() < Date.UTC(2027, 0, 1);

// Open: the caller brings the time
const isActive = (now) =>
  now < Date.UTC(2027, 0, 1);

const last = '2026-12-31T23:59:59Z';
const next = '2027-01-01T00:00:00Z';
console.log(isActive(Date.parse(last)));
// true
console.log(isActive(Date.parse(next)));
// false
```

Giving code what it depends on, instead of letting it fetch that itself, is called **dependency injection**. It sounds grand. Mostly it means one more parameter.

The live app passes the real clock and the real payment service. The test passes stand-ins. The code in between is the same.

`Z` at the end of a time means UTC. Without a time zone, the same text is a different moment on another computer. Whose midnight ends an offer is a decision, so make it on purpose.

## Five kinds of stand-ins

| Name | What it does | Example |
|---|---|---|
| **Dummy** | Fills a place and is never used | An empty logger |
| **Stub** | Always gives the same answer | A clock that says December 31 |
| **Fake** | Really works, in a simpler way | A payment service that only keeps a list |
| **Spy** | Remembers how it was used | An email sender that collects its messages |
| **Mock** | Knows in advance how it should be used, and fails otherwise | "Exactly one email to Ana" |

In conversation, many people say "mock" for all five.

Stubs and fakes help you check a **result**. Spies and mocks check **calls**. Results are usually the better choice, because they stay the same when you reorganize the code. Calls are right when the call is the result, for example "no email goes out when the payment fails".

## A small world for tests

```js
// checkout.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';

async function checkout(order, world) {
  const { pay, send } = world;
  const { ok } = await pay(order.cents);
  if (ok) await send(order.email);
  return ok;
}

function fakeWorld() {
  const sent = [];
  return {
    sent,
    send: async (to) => sent.push(to),
    pay: async (cents) =>
      ({ ok: cents >= 50 }),
  };
}

test('not paid, no email', async () => {
  const world = fakeWorld();
  const order = { email: 'a@b.test', cents: 40 };
  const paid = await checkout(order, world);
  assert.equal(paid, false);
  assert.deepEqual(world.sent, []);
});
```

This tests a payment that fails, which is hard to arrange with a real service and takes one line here. Every test calls `fakeWorld()` for itself, so that no test finds the leftovers of another.

## When the fake is too kind

What if `pay` always answered yes? Then an order of $0.30 would pass every test. A real service refuses it. Stripe, for example, takes at least 50 cents for a card payment in US dollars, and at most $999,999.99.

The fake didn't just miss the problem. It **hid** it behind a green check. A test with a fake proves that your code works with that fake. Whether it works in the world depends on how alike the two are.

In the lab, you stop the clock at midnight, and then you find out what the real service refuses and teach it to the fake.

```sandbox
type: ship-fakes
```

## Keeping it honest

A **contract test** asks the fake and the real service the same questions and expects the same answers:

```js
const fake = (cents) =>
  cents >= 50 && cents <= 99_999_999;

const contract = [
  [49, false],
  [50, true],
  [99_999_999, true],
  [100_000_000, false],
];

for (const [cents, ok] of contract) {
  console.log(cents, fake(cents) === ok);
}
// 49 true, 50 true, ...
```

You run the same list against the real service in its **test mode**, which accepts pretend cards and moves no money. Once a day or before each release is enough. If the service changes its rules, this is the test that turns red, and you find out before your customers do.

Never put a key that can move real money into a test.

## What not to replace

Replace what you don't control. Use your own code for real. If the rules, the database, and the payment are all stand-ins, the only thing left to test is the stand-ins.

The database is a common question. It's yours, and it enforces rules such as "each customer once". So use a real one, as in lesson 3.

```quiz
title: Real enough

# pick
Every test passes with a payment fake that always says yes. What do you know about real payments?
* That the code works if the payment is accepted | Nothing about refusals, limits, or missing answers.
- That real payments will work | The real service has rules that the fake never had.
- Nothing at all | You do know that the successful path works.

# pick
An offer ends on March 31. How do you test April 1 in January?
- Change the computer's date before the tests run | That affects everything else on the computer, too.
- Skip it, and check by hand on April 1 | By then it's live.
* Give the code a clock that says April 1 | The code asks the clock it was given, and the test decides what it says.

# pick
You want to check that a failed payment sends no email. Which stand-in for the email server do you need?
- A stub that always answers "sent" | It can't tell you whether it was called.
* A spy that keeps a list of its messages | Afterwards, the list should be empty.
- The real server, with a test address | It works, but it's slow, and proving that nothing arrived is awkward.

# order
You're adding a new service. Put the steps in a sensible order.
1. Try the real service in test mode and note what it refuses
2. Write a fake with the same rules
3. Use the fake in your everyday tests
4. Run the contract test against the real service once a day
= First learn how the real one behaves. A fake built on guesses only confirms the guesses.
```
