# 📍 Lesson 9 of 12 — Releasing Safely

Tests and reviews make a good guess about what will happen. Only real use tells you. A safe release lets reality answer while few people are affected and the way back is short.

## A rehearsal first

**Staging** is a copy of the live system for trying things out. It's set up in the same way, but with made-up data and pretend payments. That's where you find a missing setting, a database change that doesn't run, or a service that can't be reached.

What it can't show you is real traffic, real data, and real people. For that, you need the next step.

## Three ways to switch over

| Method | How it works | If it goes wrong |
|---|---|---|
| **Rolling** | Servers get the new version one after another | Go through all of them again |
| **Blue-green** | A second, complete system waits with the new version. All traffic moves at once | Move it back, within seconds |
| **Canary** | A small share of people gets the new version first, then more | Send that share back |

They can be combined. A canary release has one advantage over the others: it limits **how many** people meet a problem.

With 2,000 visitors an hour and a problem that you notice after an hour:

| Share on the new version | People affected |
|---|---|
| 1% | 20 |
| 5% | 100 |
| 25% | 500 |
| 100% | 2,000 |

A usual path is 1, 5, 25, and 100 percent, with a pause and a decision at every step.

## What to compare

While both versions are running, compare them with each other, and not with last week. Then both have the same weather, the same hour, and the same advertising.

- **Errors:** how many requests fail?
- **Speed:** how long do the slowest take?
- **Success:** how many people finish what they came for?

The third is easy to forget, and it finds what the others can't. If the Pay button is hidden behind a banner, nothing fails and everything is fast. People just stop buying.

## How many people are enough?

Suppose 60 of 100 people usually complete their order. On the new version, 11 of the first 20 did. That's 55%. Is it worse?

You can't tell yet. With so few people, chance alone moves the number that much. How far it can move depends on how many there are:

```js
// The range that luck explains, 95 times
// out of 100. p is the usual share.
const luck = (people, p = 0.6) =>
  1.96 * Math.sqrt(p * (1 - p) / people);

for (const people of [20, 100, 500, 2000]) {
  const points = luck(people) * 100;
  console.log(people, points.toFixed(0));
}
// 20 21, 100 10, 500 4, 2000 2
```

With 20 people, anything between 39% and 81% is normal. With 2,000, a drop to 57% means something. For half the range, you need **four times** as many people.

So big problems show at 1%, and small ones only later. If one in five requests crashes, 20 people are plenty. If one in ten customers gives up, you need several hundred.

In the lab, you hold the lever and decide when you've seen enough.

```sandbox
type: ship-gradual
```

## Delivered isn't switched on

A **feature flag** is a setting that decides whether a piece of code is used:

```js
const flags = { newCheckout: false };

const checkout = () => flags.newCheckout
  ? 'the new page'
  : 'the old page';

console.log(checkout());
// the old page
flags.newCheckout = true;
console.log(checkout());
// the new page
```

In a real app, the setting is stored outside the code, so you can change it without a new release. That separates two things:

- **Deploy:** the code is on the servers.
- **Release:** people use it.

You can deploy unfinished work that's switched off, and nobody notices. And if something goes wrong, turning off a flag takes seconds.

## The same people every time

At 5%, who are the five? If you roll dice on every visit, people see the new page now and the old one a minute later. So calculate a fixed number from 0 to 99 for each customer:

```js
import { createHash } from 'node:crypto';

const bucket = (flag, customer) =>
  createHash('sha256')
    .update(`${flag}:${customer}`)
    .digest()
    .readUInt32BE(0) % 100;

const isOn = (flag, customer, percent) =>
  bucket(flag, customer) < percent;

const flag = 'discount-box';
const all = Array.from({ length: 10_000 },
  (_, i) => `customer-${i + 1}`);
const at = (percent) => all.filter((one) =>
  isOn(flag, one, percent));

const [few, more] = [at(5), at(25)];
console.log(few.length, more.length);
// 505 2473
console.log(few.every((one) =>
  more.includes(one)));
// true
```

A **hash** turns a text into a number that looks random and is always the same for that text. So everyone who had the feature at 5% keeps it at 25%. And because the flag's name is part of the text, it isn't always the same customers who go first.

## Throw old flags away

Every flag doubles the number of possible combinations. Two flags make 4, and ten make 1,024. Nobody tests them all. When a feature has reached everyone and stays, delete the flag and the old code. It's easiest if you write down the date when you create it.

```quiz
title: A few go first

# pick
At 1%, 9 of 20 people finished their order. Usually it's 60 of 100. What do you do?
- Go back at once, since 45% is clearly worse | With 20 people, anything from 39% to 81% is normal.
- Go to 100%, since nothing crashed | You don't know anything yet about how many people finish.
* Keep going carefully until there are more people | With several hundred, the range is narrow enough to decide.

# guess
With 500 people, luck explains about 4 points in either direction. How many people do you need for 2 points?
scale: 100 to 100000 log
unit: people
answer: 2000
within: 1.5
= Half the range takes four times as many people.

# pick
The new version has no errors and is faster. Still, fewer people buy. What does that suggest?
* Something keeps people from finishing, although it works technically | For example, a button that's hard to see. That's why you measure success as well.
- The measurement must be wrong, since there are no errors | Errors only count what the program notices.
- It's too fast, and people don't notice it | Look at the page before inventing theories.

# pick
What's the difference between deploying and releasing?
- There's none. They're two words for the same thing | With a flag, they can be weeks apart.
- Deploying is for tests, and releasing is for the live site | Both happen on the live site.
* Deploying puts the code there, and releasing lets people use it | A flag keeps the two apart.
```
