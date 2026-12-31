# 📍 Lesson 14 of 15 — Latency, Cost, and Model Routing

An AI feature that gives good answers can still fail because it's too slow or too expensive. Both can be calculated, and both come mainly from the same thing: the number of tokens.

## Where the time goes

**Latency** is how long someone waits. With a language model, it has two parts:

- **Time to first token**, or TTFT: until the answer begins. The model reads the whole input first.
- **Speed:** how many tokens per second follow after that.

```js
const wait =
  ({ search, first, out, speed }) =>
  search + first + out / speed;

console.log(wait({
  search: 0.3, // seconds
  first: 0.8,  // seconds
  out: 400,    // tokens
  speed: 80,   // tokens per second
})); // 6.1
```

Five of the 6.1 seconds are spent writing. A search that's twice as fast saves 0.15 seconds. An answer half as long saves 2.5. So first ask whether the answer has to be that long.

If the model thinks before it answers, those tokens count too. The reader sees nothing during that time, unless you show that something is happening.

## Showing words as they come

With **streaming**, the app shows each token right away instead of waiting for the last one. The total stays at 6.1 seconds, but the first words appear after 1.1. For most people, that's the difference between waiting and reading.

Streaming has a price: you can't take back what's already on the screen. If an answer has to be checked first, for example for its sources, then either check it piece by piece or show the progress instead: "Searching the handbook…"

## Side by side instead of one after another

Steps that don't need each other can run at the same time:

```js
const after = (ms, value) =>
  new Promise(
    (ok) => setTimeout(ok, ms, value));

const start = Date.now();
const [notes, order] = await Promise.all([
  after(300, 'notes'), // search
  after(200, 'order'), // database
]);
console.log(notes, order);
console.log(Date.now() - start); // about 300
```

One after another, it would be 500 milliseconds. The slowest step decides, not the sum.

## What an answer costs

Providers charge separately for input and output, per million tokens. The prices here are only an example. The way to calculate stays the same:

```js
// Dollars per million tokens
const price = { in: 2, out: 10 };
const cost = (input, output) =>
  (input * price.in + output * price.out) / 1e6;

console.log(cost(6000, 400));
// 0.016
```

That's 1.6 cents. With 100,000 answers a month, it's $1,600, and three quarters of that are for the input: instructions, tools, examples, and passages.

## Paying once for the beginning

A large part of the input is the same in every call. With **prompt caching**, the provider keeps the calculated state of the beginning, the KV cache from lesson 3, and reads it back the next time. Those tokens then often cost only a tenth, and the answer starts sooner.

One rule decides everything: the beginning has to be **exactly** the same, from the first token on. At the first difference, reuse ends, and everything after it counts in full. Two orders of the same prompt with 6,000 tokens:

| Order | Reused | Paid for, in full tokens |
|---|---|---|
| **Time**, rules, tools, examples, notes, question | 0 | 6,000 |
| Rules, tools, examples, notes, question, **time** | 4,200 | 2,220 |

A single line with the time at the very top makes the cache useless. So: what never changes goes first, what's new goes last.

The details differ between providers. Usually there's a minimum length, often around a thousand tokens. The state is kept for a few minutes, longer if it's used again. Some charge a bit extra for storing it the first time. The answer itself doesn't get any worse, because the calculation is the same.

In the lab, you put a prompt in order, shorten the waiting time, and decide which model gets which question.

```sandbox
type: ai-routing
```

## Small models for easy work

Providers offer models in several sizes, and the large ones can cost ten times as much or more. Many tasks don't need them. **Routing** means that a program decides for each request which model gets it.

Here's a calculation with 60 requests of varying difficulty. The large model costs ten times as much as the small one:

| Rule | Cost | Right |
|---|---|---|
| Everything to the large model | 100% | 98% |
| What looks easy goes to the small one | 46% | 98% |
| Medium ones as well | 28% | 80% |
| Everything to the small model | 10% | 62% |

The second row costs half as much and is just as good. The third is cheap and does more harm than it saves. Where the line should be isn't something you can guess. You need the test set from lesson 12.

How does the program know what's easy? By rules ("only asks about opening hours"), with a small model that sorts, or by trying: the small one answers first, and if a check fails, the large one takes over.

The right measure isn't the cost per call. It's the **cost per solved task**. A cheap answer that has to be asked for three times isn't cheap.

## When a call fails

| Error | Meaning | What to do |
|---|---|---|
| `429` | Too many requests | Wait, then try again |
| `500`, `503` | Problem on their side | Wait, then try again |
| Timeout | No answer in time | Try once more, then switch |
| `400` | Your request is wrong | Don't repeat it, fix it |

Between attempts, wait longer each time, plus a random bit: 1 second, 2, 4. This is called **exponential backoff**. Without the random part, thousands of apps would all come back at the same moment.

If that doesn't help, there's a **fallback**: a second model, perhaps from another provider, a simpler function such as plain search, or an honest message. Test it before you need it. A prompt that works well with one model can fail with another.

## If there's no hurry

Reports, translations of whole catalogs, or test runs don't have to be done right away. For such jobs, many providers have **batch processing**: you hand everything in together and get it back within hours, often for half the price.

## Numbers to watch

- **TTFT and total time**, not just the average but also the slowest 5% (called p95)
- **Tokens in and out** per request
- **Share of the input that came from the cache**
- **Error rate**, and how often the fallback was used
- **Cost per solved task**

Set a limit for spending as well, per user and per day. One faulty loop can otherwise use up a month's budget overnight.

```quiz
title: Seconds and cents

# guess
Search takes 0.5 seconds, the first token another second, and then 300 tokens follow at 60 per second. How long until the answer is complete?
scale: 1 to 30
unit: seconds
answer: 6.5
within: 1
= 0.5 + 1 + 300 ÷ 60 = 6.5. Writing alone takes 5 of them.

# pick
You turn on streaming. What changes?
- The answer is finished sooner | The last token comes just as late as before.
* The first words appear sooner | People can start reading while the rest is being written.
- Fewer tokens are charged | It's exactly the same number.

# line
Caching is on, but nothing gets reused. Which line at the start of the prompt is to blame?
| You answer questions for a shop.
> Current time: 14:32:07
| Rules: …
| Examples: …
= It changes with every call, and everything after it counts as new. Move the time to the end.

# pick
The small model costs a tenth. With it, 62% of the answers are right instead of 98%. What do you do?
- Use only the small one and save 90% | More than a third of the answers would be wrong. Repairing that costs more.
- Use only the large one, to be safe | That works, but it's far too expensive for the easy half.
* Send only the easy requests to the small one | That keeps the quality and saves about half. The test set shows where to draw the line.

# pick
A call fails with `400`. What does your program do?
* Report it, without trying again | The request is wrong. It'll be just as wrong the second time.
- Wait and try again with backoff | That's for errors that pass on their own, such as `429`.
- Switch to another provider | The same faulty request will probably fail there too.
```
