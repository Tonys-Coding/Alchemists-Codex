# 📍 Lesson 1 of 12 — What Can Go Wrong When Code Changes

**Shipping** a change means getting it from your computer to the people who use it. Shipping it safely doesn't mean that every change is right. It means that you find out early when one is wrong, that few people are affected, and that you can take it back.

The hard part is that a change can break something it never touched.

## Parts depend on each other

A program is made of parts that use each other's results. If part B needs a value from part A, B **depends** on A. Change A, and B may behave differently, although nobody edited it.

The set of parts that a change can affect is its **blast radius**. You find it by following the dependencies forward: what uses this, what uses that, and so on. In a small shop, it could look like this:

| You change | It can affect |
|---|---|
| The receipt | Nothing else |
| The shipping cost | The total, and with it the card charge and the receipt |
| The price list | Search, the cart, the discount, shipping, the total, the charge, the receipt |

So the size of a change in lines tells you little. One line in the price list reaches further than 200 lines in the receipt.

## Two correct parts, one wrong result

Here are two rules. A code takes 10% off. Orders of $50 or more ship for free, and all others cost $7. Each rule is implemented correctly:

```js
const discounted = (cents) =>
  Math.round(cents * 0.9);
const shipping = (cents) =>
  cents >= 5000 ? 0 : 700;

const cart = 5200;
const after = discounted(cart);

console.log(cart + shipping(cart));
// 5200: without the code
console.log(after + shipping(after));
// 5380: with the code, it costs more!
console.log(after + shipping(cart));
// 4680: shipping looks at the full price
```

The discount pushes the order below the limit for free shipping. The customer uses a discount and pays more. No line is wrong on its own. The problem is in how the parts meet, which is called an **interaction**.

Notice that the last version isn't more correct in a technical sense. Someone has to decide which price counts. Many bugs turn out to be a decision that nobody made.

In the lab, you turn up the discount yourself and watch the total.

```sandbox
type: ship-bug-path
```

## Five kinds of failure

When something that used to work stops working, it's called a **regression**. Failures have different causes, and each kind is best found in a different way:

| What went wrong | Example | Best found by |
|---|---|---|
| **A slip** | A misspelled name | Running the code at all |
| **A forgotten case** | An order of exactly $50 | A test at the limit |
| **A misunderstanding** | "10% off" meant each item, not the order | Another person |
| **A different environment** | A setting that only your laptop has | A test site that is set up like the real one |
| **Real use** | Fine with 50 orders, slow with 2 million | A few real users first |

A test can't find a misunderstanding, because the same person wrote the code and the test. A person rarely notices a missing setting. **No single check finds everything**, and that's why this course has more than one.

## The later, the more expensive

The bug itself doesn't grow. What grows is everything around it:

| Found | What it takes |
|---|---|
| While you type | Fix it |
| In review, an hour later | Explain it, come back to it, fix it |
| On the test site, next day | Work out which change did it, fix it, check everything again |
| By customers, next week | Stop the harm, find it, fix it, repair the data, refund, apologize |

Much of this course is about moving discoveries up in this table. That's often called **shifting left**, because on a timeline, earlier is further left.

## Why small changes are safer

Suppose a release breaks something. With one change in it, you have one suspect. With 40, you have 40, and undoing the release takes away 39 good changes as well.

It's worse than that, because changes also interact. Two changes form one pair. Ten form 45, and 40 form 780:

```js
const pairs = (n) => (n * (n - 1)) / 2;
console.log(pairs(2), pairs(10), pairs(40));
// 1 45 780
```

Nobody can think through 780 pairs. Releasing one or two changes at a time, and releasing often, keeps each step small enough to understand and to undo.

## The path to your users

```diagram-flow
Your computer: lessons 2 to 5 -> Review: lessons 6 and 7 -> Automatic checks: lesson 8 -> A few users: lesson 9 -> Everyone: lessons 11 and 12
caption: Each step finds what the ones before it can't see
```

Lesson 10 looks at the same path for code that an AI has written.

```quiz
title: What a change can reach

# pick
You change how the shipping cost is calculated. Shipping gets its input from the discount, and the total uses shipping. What can this affect?
- The discount and the total | The discount comes before shipping. It doesn't use its result.
- Only the lines you edited | Whatever uses the result can change too.
* The total, and everything that uses the total | Follow the dependencies forward, step by step.

# guess
A release contains 20 changes. How many pairs of changes could affect each other?
scale: 1 to 1000 log
unit: pairs
answer: 190
within: 1.7
= 20 × 19 ÷ 2 = 190. With two changes, there's a single pair. This grows much faster than the number of changes.

# pick
The code does exactly what its author intended, and all tests pass. But the customer had asked for something else. Which check has the best chance of finding this?
- More tests by the same author | They would repeat the misunderstanding.
* A review by someone who knows the request | A second person can compare the result with what was asked for.
- A test site that is set up like the real one | It finds missing settings, not a wrong idea.

# order
Sort these by how much work the bug causes, least first.
1. You notice it while typing
2. A reviewer notices it an hour later
3. A tester finds it on the test site the next day
4. Customers report wrong charges a week later
= The bug is the same. What's added each time is searching, repeating checks, and in the end repairing what it did to people.
```
