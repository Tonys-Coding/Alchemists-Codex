# 📍 Lesson 5 of 12 — Tests You Can Trust

A red test should mean one thing: something is broken. If tests also turn red for no reason, people learn to run them again until they're green, and one day they do that with a real bug.

A test that sometimes passes and sometimes fails, while the code stays the same, is called **flaky**.

## A small rate adds up

One test that fails by chance once in 100 runs doesn't sound bad. But a run is only green when every test in it passes:

```js
const falseAlarm = (tests, rate) =>
  1 - (1 - rate) ** tests;

const show = (x) => `${Math.round(x * 100)}%`;
console.log(show(falseAlarm(1, 0.01)));
// 1%
console.log(show(falseAlarm(100, 0.01)));
// 63%
```

With 100 such tests, 63% of all runs are red without any reason. That's why a team can't shrug off a single flaky test. The share that you can afford is close to zero.

## Where chance gets in

The same code and the same test give different results, so something else must differ:

| What differs | Typical sign | Repair |
|---|---|---|
| **How long something takes** | Fails on a busy computer | Wait for the event, not for a time |
| **Leftovers** of other tests | Passes alone, fails with the others | Give each test its own data |
| **The order** of the tests | Fails when shuffled | The same: rely on no other test |
| **The clock** | Fails at night, or on the 31st | Hand in a fixed time |
| **The network** | Fails when a service is down | Use a stand-in |
| **Your code itself** | Fails now and then, everywhere | It's a real bug. Repair the code |

Don't skip the last row. If two things happen at once in your program and the result depends on which finishes first, that's a **race condition**. Your users have it too.

## Waiting for the right thing

The most common cause is waiting. A page asks for a price, and the answer comes a moment later. The test has to wait, and the obvious way is a fixed time:

```js
await sleep(200);
assert.equal(page.total, '$57.60');
```

How long is long enough? Answers are usually quick and sometimes slow. If the wait is short, slow answers fail the test. If it's long enough for the slowest, every run pays for it.

The way out is to stop guessing. Look again and again, and go on as soon as the answer is there:

```js
async function waitFor(check, limit = 5000) {
  const end = Date.now() + limit;
  while (!(await check())) {
    if (Date.now() > end) {
      throw new Error('Waited too long');
    }
    await sleep(20);
  }
}

await waitFor(() => page.total !== '');
assert.equal(page.total, '$57.60');
```

The limit is only for the case that nothing ever comes. You can set it high, because a normal run never reaches it. Browser test tools such as Playwright wait this way by themselves.

In the lab, you see 50 answers arrive and place the wait yourself.

```sandbox
type: ship-flaky
```

## Leave nothing behind

Suppose one test saves a customer called Ana, and another counts all customers and expects one. The second only passes if it runs first.

Three habits prevent this:

- **Fresh data for each test.** Create what you need inside the test, or in a function that every test calls.
- **Unique names** where tests share a database, such as an email address with a random part.
- **A shuffled order**, now and then. It brings hidden dependencies to light.

## When a test turns red

1. **Read the message.** What was expected, and what came?
2. **Repeat it**, without changing anything. If it fails every time, it isn't flaky.
3. **Decide who's wrong.** It can be the code, the test, or the rule that both follow.
4. **Repair the cause.** Changing the expected value until it's green isn't a repair.

To find out how often a test fails, repeat it many times and stop at the first failure:

```bash
for i in $(seq 50); do
  node --test price.test.js || break
done
```

If you can't repair a flaky test today, take it out of the required checks, write down who will look at it, and set a date. That's called **quarantine**. Without a name and a date, it's just deleting.

Many tools can also **retry** a failed test and count it as passed if the second try works. That keeps people moving, and it also hides every race condition that a test would have shown you. If you use it, keep a list of the tests that needed it.

## What coverage tells you

**Coverage** measures how much of your code ran during the tests. These three lines reach 100%:

```js
test('discounts', () => {
  priceAfterCode(6400);
  priceAfterCode(2000);
  priceAfterCode(1999);
});
```

Every line ran, and nothing was checked. So a high number doesn't say that the tests are good. A low number is more useful: it shows you code that no test has ever touched.

A stricter method is **mutation testing**. A tool such as Stryker changes your code in small ways, for example `>=` to `>`, and runs the tests each time. If they stay green, no test would notice that mistake. It's what you did by hand in lesson 2.

```quiz
title: Red for a reason

# pick
A test passes when you run it alone and fails when you run the whole file. What do you check first?
- Whether the computer is fast enough | Speed would show up when it runs alone, too.
* What the tests before it leave behind | Something in the shared data is different by the time it runs.
- Whether the expected value is right | Then it would fail alone as well.

# guess
You have 50 tests. Each fails by chance in 2 of 100 runs. How many of 100 runs are red for no reason?
scale: 0 to 100
unit: runs
answer: 64
within: 14
= 1 − 0.98⁵⁰ is about 0.64. Small rates multiply quickly.

# pick
Answers usually take 0.1 seconds, and sometimes 0.8. How should the test wait?
- 1 second each time, to be on the safe side | It's slow on every run, and still fails if an answer takes 1.1 seconds.
- 0.2 seconds, and retry if it fails | That hides the failures instead of removing them.
* Until the answer is there, for up to 5 seconds | Normal runs stay quick, and slow answers get their time.

# pick
A file has 100% coverage. What do you know?
* Every line ran while the tests ran | Whether anyone looked at the results is another question.
- Every line was checked by a test | Running a line and checking its result are different things.
- There are no bugs in these lines | A line can run in every test and be wrong each time.
```
