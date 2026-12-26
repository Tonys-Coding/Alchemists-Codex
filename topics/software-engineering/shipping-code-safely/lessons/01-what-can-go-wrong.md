# 📍 Lesson 1 of 12 — What Can Go Wrong When Code Changes

## Definition & Framing

**Shipping** code means getting a change from your computer to the people who use it. Shipping it **safely** means that when the change is wrong, and sometimes it will be, you find out early and few people are hurt.

Think of a kitchen in a restaurant. The cook tastes the sauce, a second person checks the plate, and the waiter looks at it once more before it reaches the table. None of them is perfect. Together, they stop nearly every bad plate. **Shipping safely works the same way: several simple checks, each one catching what the others miss.**

This course follows one small online store and one change to it. The store sells lamps, mugs, and desks, and today it wants a discount code called `SAVE10`. You will take that change from the first test to the live store, and then to the night it breaks.

## Deep Explanation

### A bug nobody typed

Here is the plan for the code:

- `SAVE10` takes 10% off an order of $20 or more.
- It works through December 31.
- Each customer can use it once.

A developer adds it, tries it on a $64 order, and sees $57.60. Correct! They ship it. An hour later, Ana writes to complain.

Ana's cart holds a lamp for $40 and a mug for $12, so $52. The store gives free shipping on orders of $50 or more. Without a code, Ana pays $52.00. With the code, the total drops to $46.80. That is under $50, so the store adds $7 for shipping. **With her discount, Ana pays $53.80, which is more than she would have paid without it.**

Look at what happened. The discount code is right. The shipping code is right, and nobody touched it. The bug lives in the space **between** them. That is why "I only changed one small thing" is never proof that a change is safe.

### Five ways a change goes wrong

| What goes wrong | In our store |
|---|---|
| **A plain mistake** | A misspelled name stops the checkout |
| **A forgotten case** | An order of exactly $20 gets no discount |
| **A misunderstanding** | Nobody said each customer gets the code once, so nobody built it |
| **A different place** | It works on your laptop, but the live server is missing a setting |
| **Real life** | It is quick with 50 orders and takes nine seconds with 2 million |

These need different checks. A test is good at forgotten cases. It is useless against a misunderstanding, because the person who misunderstood the rule also wrote the test. That is why no single check is enough.

![The first computer bug: a moth found in a relay and taped into the logbook in 1947 (Wikimedia Commons, public domain, courtesy of the Naval Surface Warfare Center)](assets/wikimedia/first-computer-bug.jpg)

> **How to read this picture:** This is a page from a real logbook. In September 1947, the team running the Harvard Mark II computer found a moth stuck in one of its switches. They taped it to the page and wrote "First actual case of bug being found". Engineers were already calling faults "bugs", which is why it was funny. Notice the times down the left side. They wrote down what they did and when they did it, which is still how you track down a problem.

### The later you find it, the more it costs

Imagine the same forgotten case, found at four different moments:

1. **While you are typing.** You fix it in five minutes. Nobody else ever knows.
2. **In review, an hour later.** A teammate spots it. You switch back to it and fix it.
3. **On the test site, that afternoon.** Someone reports it, you work out which change caused it, and it all has to be checked again.
4. **Live, next week.** Shoppers are charged the wrong amount. Now you fix the code, work out who was affected, refund them, and apologize.

The bug is the same every time. What grows is everything around it. So the goal is simple: **move each discovery as early as you can.**

### Small changes are safer

Suppose something breaks right after a release. If the release held one change, you know where to look. If it held 40 changes from six people, you have 40 suspects, and undoing it takes away 39 good changes too.

```diagram-compare
BAD: One big release a month | 40 changes at once | 40 suspects when something breaks | Undoing it removes everyone’s work | Scary, so people put it off
GOOD: Small releases, often | One or two changes at once | You know where to look | Undoing it is quick and safe | Routine, so people get good at it
caption: The same work, shipped in two ways
```

That sounds backward at first. Releasing more often feels like more risk. In practice, each release is smaller, easier to understand, and easier to undo.

### The path from your laptop to live

Here is the route a change takes, and what this course will add at each step:

![The path a change takes, from your laptop to every shopper, with a check at each step](assets/path-to-live.svg)

> **How to read this diagram:** A change moves from top to bottom. Each box is a check, with the lessons that cover it. The bar beside it shows who is affected if a problem is found there. For the first four boxes, that is only your team. From then on it is real shoppers, first a few and then everyone.

## Interactive Sandbox Lab

```sandbox
type: ship-bug-path
title: Live Lab — Follow a Bug From Your Laptop to the Live Store
prompt: Pick a bug and choose which checks are switched on. Then send the change and see who finds it first, your team or your shoppers.
```

## Real-World Code Snippet

This is the bug from Ana's order. You can run it with Node.js, and nothing needs to be installed:

```js
const FREE_SHIPPING_CENTS = 5000;

const discounted = (cents) => Math.round(cents * 0.9);
const shippingFor = (cents) => (cents >= FREE_SHIPPING_CENTS ? 0 : 700);

const cart = 4000 + 1200; // a lamp and a mug, in cents

const withoutCode = cart + shippingFor(cart);
const withCode = discounted(cart) + shippingFor(discounted(cart));

console.log(withoutCode); // 5200   $52.00
console.log(withCode);    // 5380   $53.80, more than without the code!

// The fix is a decision, not only a line of code: free shipping should
// depend on the price BEFORE the discount.
const fixed = discounted(cart) + shippingFor(cart);
console.log(fixed);       // 4680   $46.80
```

The fix changes one word. Finding out that it was needed is the hard part, and that is what the rest of this course is about. As before, money is stored in whole cents, because decimal fractions can pick up tiny rounding errors.

## Gotchas / Common Misconceptions

- **"It works on my machine."** That proves it works with your data, your settings, and one user. The live store has different data, different settings, and everybody at once.
- **"Good developers don't ship bugs."** Everyone does. Careful teams find them early and undo them quickly.
- **"More checks are always better."** Every check costs time. If they make people wait too long, people start to skip them. The last lesson is about choosing the right ones.

## Active Recall Check

1. A shopper pays more with a discount code than without it, although the discount code and the shipping code are both correct. How can that happen, and what does it tell you about small changes?
2. Why is it usually safer to release one small change at a time than to save up 40 and release them together?

## Model Answer

1. The two pieces **affect each other**. The discount brought the total under the free-shipping limit, so the store added a shipping fee that was bigger than the saving. Each part was right alone, and the bug was in how they worked together. So "I only changed one small thing" doesn't prove that nothing else is affected.
2. When a small release breaks, there are **one or two suspects**, and you can undo it without removing anyone else's work. With 40 changes you have to search through all of them, and undoing the release takes away 39 good ones.
