# 📍 Lesson 9 of 12 — Releasing Safely

**Recap:** Your change is tested, reviewed, and green. It's as good as you can make it before anyone uses it. But real shoppers have old phones, slow connections, and strange carts. Some problems only appear when they arrive, so the question becomes: how many of them should meet the change at once?

## Definition & Framing

A **gradual release** gives a new version to a small share of people first. You watch how it goes. If it's fine, you give it to more. If it isn't, you stop, and most people never knew.

It is how you get into a cold lake. You put a foot in first. You learn what you need to know, and if it's freezing, you've lost nothing. **Jumping in tells you the same thing, but all of you finds out at once.**

## Deep Explanation

### First stop: a test site

A **test site**, usually called **staging**, is a copy of the live site that only your team can reach. It should be set up like the real one: the same kind of server, the same database version, the same settings.

It's good at finding **setup problems**: a missing setting, a file that never got copied, a database change that fails. It is poor at finding problems that need real people, because it has no real traffic and no real data. Don't copy real customers' details onto it to make up for that. Use made-up ones.

### Then: a few real people

![A US Bureau of Mines foreman holds a small cage with a canary, used to detect dangerous gas, in 1928 (Wikimedia Commons, public domain, by George McCaa)](assets/wikimedia/canary-in-a-mine.jpg)

> **How to read this picture:** Miners once carried canaries underground. The birds are far more sensitive to poisonous gas than people are, so a canary in trouble was a warning while there was still time to leave. That is why releasing to a small group first is called a **canary release**. The small group shows you the danger before everybody is in the mine.

A typical release goes 1%, then 5%, then 25%, then everyone. At each step, you compare the people on the new version with the people still on the old one, **over the same hours**. Don't compare with last week. Last week might have been a holiday.

![A release goes to 1, 5, 25, and then 100 percent of shoppers, with a decision to stop or continue at each step](assets/gradual-release.svg)

> **How to read this diagram:** Each column is one step, and the filled part is the share of shoppers on the new version. After each step there is a question. "Fine" leads to the next step. "Not fine" leads straight down to zero, and it works the same at every step.

### What to watch

Errors are the obvious thing, and they aren't enough. Imagine that the new discount box pushes the Pay button off the bottom of small phone screens. Nothing crashes. No error is logged. People just stop buying.

So watch three kinds of numbers:

1. **Is it broken?** The share of requests that fail.
2. **Is it slow?** How long the slowest pages take.
3. **Are people still getting what they came for?** For a store, that's the share of shoppers who start a checkout and finish it.

The third one catches the problems that the first two can't see.

### How many people are enough?

Say 60% of shoppers normally finish their checkout. You release to 1% and 20 people try it. Ten finish, where you'd expect twelve. Is the new version worse?

**You can't tell.** Two people is well within ordinary luck. Flip a coin 20 times, and you won't get exactly 10 heads most of the time either. The more people you have, the smaller the part that luck can explain:

| Shoppers on the new version | A difference this big could be luck |
|---|---|
| 20 | About 22 points |
| 100 | About 10 points |
| 500 | About 4 points |
| 2,000 | About 2 points |

So a crash that hits one person in five shows up at once, even in a tiny group. A small drop in sales needs hundreds of people before you can see it. If the numbers are unclear, the right move is neither "ship it" nor "stop". It is **wait for more people**.

### Feature flags: a switch in the code

A **feature flag** is a setting that turns a piece of code on or off without a new release. The discount box can be on the live servers for a week, switched off, before anyone sees it.

This separates two things that used to happen together:

- **Deploying:** putting the code on the servers. It should be boring.
- **Releasing:** letting people use it. Now you can do that at ten in the morning, for 5% of shoppers, and undo it in seconds.

Flags have a price. Every flag means two versions of your store to think about. Ten flags mean over a thousand combinations. So give each one an owner and an end date, and **delete it once the feature is on for everyone**.

### Two expensive lessons

**An old switch, left behind.** In August 2012, the trading company Knight Capital released new code that reused an old, retired switch. The new code was copied to seven of its eight servers. On the eighth, the switch woke up old code that nobody had used in years. In about 45 minutes, the company lost more than $460 million. Two habits would have helped: deleting dead code and its switches, and checking that a release really reached **every** server.

**Everyone at once.** In July 2024, the security company CrowdStrike sent a faulty update to Windows computers around the world. It was withdrawn after 78 minutes. By then, about 8.5 million machines had crashed, including ones in airports and hospitals. Afterwards, the company said it would send updates like that in stages, starting with a small canary group.

Neither company was careless about everything. Each was missing **one** of the simple steps on this page.

## Interactive Sandbox Lab

```sandbox
type: ship-gradual
title: Live Lab — Release to a Few Shoppers and Read the Numbers
prompt: Three releases are waiting. One is good, one crashes, and one looks healthy but loses sales. Choose how many shoppers get each one, watch the numbers, and decide.
```

## Real-World Code Snippet

This is the heart of a feature flag. It gives each customer a fixed place from 0 to 99, so that the same person always gets the same answer:

```js
// rollout.js
import { createHash } from 'node:crypto';

/** Gives each customer a fixed number from 0 to 99 for each feature. */
function bucket(feature, customerId) {
  const digest = createHash('sha256').update(`${feature}:${customerId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

/** percent comes from a setting that you can change without releasing new code. */
export const isOn = (feature, customerId, percent) => bucket(feature, customerId) < percent;
```

Here it is with 10,000 made-up customers:

```js
import { isOn } from './rollout.js';

const customers = Array.from({ length: 10_000 }, (_, i) => `customer-${i + 1}`);
const on = (percent) => customers.filter((id) => isOn('discount-box', id, percent));

console.log(on(5).length);   // 505     close to 5%
console.log(on(25).length);  // 2473    close to 25%
console.log(on(0).length);   // 0       switched off

// Everyone who had it at 5% still has it at 25%. Nobody sees it come and go.
const later = new Set(on(25));
console.log(on(5).every((id) => later.has(id))); // true
```

Why not use `Math.random()`? Because then the discount box would appear and disappear each time a shopper loads the page. And the feature's name is part of the calculation, so it isn't the same unlucky 5% who try out every new thing.

You can buy or install a complete flag system, such as LaunchDarkly or Unleash. They add a control panel, a history of who changed what, and rules such as "only our own staff".

## Gotchas / Common Misconceptions

- **"We have a test site, so we don't need a gradual release."** A test site finds setup problems. Only real people find real-people problems.
- **"No errors, so it's fine."** Check whether people are still finishing what they came to do.
- **Releasing right before you leave.** The best time for a release is when the people who can fix it will be around for the next few hours.

## Active Recall Check

1. You release to 1% of shoppers. Twenty of them reach the checkout and ten finish, where you would expect twelve. What do you do?
2. A new version causes no errors at all. How can it still be a bad release, and how would you notice?

## Model Answer

1. **Wait for more people.** With only 20 shoppers, a difference of two is well within ordinary luck, so it proves nothing either way. Keep it at a low percentage for longer, or go to 5%, and compare again once a few hundred people have used it. If lots of them had **crashed**, you would stop right away.
2. It might make the page **harder to use**, such as a Pay button that no longer fits on a small phone. Nothing fails, but fewer people buy. You notice by comparing how many people **finish the checkout** on the new version with how many finish on the old one, over the same hours.
