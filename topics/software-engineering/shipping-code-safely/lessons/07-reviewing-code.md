# 📍 Lesson 7 of 12 — Reviewing Code

**Recap:** A small pull request with a clear description is waiting. Now you're on the other side of it. Somebody has asked you to look, and "looks good to me" would take five seconds. What should you do instead?

## Definition & Framing

A **code review** is a second person reading a change before it goes in. The aim is to find real problems, share knowledge, and keep the code easy to work with.

It's like proofreading for a friend. The writer knows what they meant, so they read what they meant and not what is on the page. **You see what is actually there, because you don't know what was intended.** Being new to the code is an advantage. If something confuses you, it'll confuse the next person too.

## Deep Explanation

### What only a person can find

Tests check what somebody thought of. A formatter fixes spacing. A review finds what neither can:

- **The wrong thing, built well.** The code gives 10% off every item. The request was 10% off the order.
- **The missing question.** "Can one customer use this twice?"
- **A promise broken elsewhere.** "This would also change the price on old receipts."
- **A simpler way.** "We already have a function for this."

### Look at the big things first

Most people read from top to bottom and comment on whatever they see. They leave six notes about variable names and miss that anyone can choose their own price. Read in this order instead:

1. **Is it the right change?** Read the description first. Does the code do that, all of that, and nothing else?
2. **Can it hurt someone?** Look for money, passwords, personal data, and anything that deletes.
3. **What happens when things go wrong?** An empty cart, an unknown code, a refused payment, two clicks at once.
4. **Do the tests prove it?** For each one, ask Lesson 2's question: "What mistake would make this fail?"
5. **Will the next person understand it?** Names, structure, leftovers.

If you find something serious in step 1, stop and say so. There is no point in polishing sentences in a chapter that has to be rewritten.

```diagram-flow
Is it the right change? -> Can it hurt someone? -> What if it fails? -> Do the tests prove it? -> Is it clear?
caption: The most expensive problems first. Spacing isn't on the list, because a tool should handle it.
```

### Never trust what comes from the browser

One mistake is so common and so costly that it needs its own section. Look at this line:

```js
const total = cart.total;
```

It looks harmless. But `cart` was sent by the shopper's **browser**, and anyone can change what their browser sends. A shopper can edit the total to one cent and check out. The store has to work out the price itself, from its own price list.

The same goes for anything that arrives from outside: user IDs, quantities, "is admin" settings. In a review, follow each value back to where it came from. **If the answer is "the user's machine", it needs checking on yours.**

### Say how much it matters

Six comments that all look equally important are hard to act on. So label them. Many teams use a system like this:

| Label | Meaning | Example |
|---|---|---|
| **Must fix** | It can't go in like this | "The price comes from the browser, so a shopper can change it." |
| **Suggestion** | Better, but your call | "`const` would be clearer here, because it never changes." |
| **Question** | I don't understand yet | "What happens if the code is empty?" |
| **Praise** | I liked this | "Nice test for the $20 edge." |

You'll also hear **nit**, short for nitpick, which means a tiny suggestion that nobody should lose sleep over.

If you find yourself writing the same nit every week, stop. Let a formatter or a **linter** do it. A linter is a tool that reads code and flags likely mistakes. People should spend their attention on things that tools can't see.

### Comment on the code, not the person

```diagram-compare
BAD: Hard to hear, hard to use | “Why would you do this?” | “This is wrong.” | “You always forget the errors.”
GOOD: Easy to hear, easy to use | “An unknown code gives no rule here, so this line crashes.” | “Could we check for that first?” | “Here is an input that shows it: HELLO.”
caption: Say what happens, when it happens, and what might fix it.
```

A useful comment has three parts: **what** goes wrong, **when** it happens, and an **idea** for fixing it. If you can give an input that shows the problem, there is nothing left to argue about.

### When you are the one being reviewed

A comment on your code isn't a comment on you. Everybody's code gets them, including the most experienced person on the team. Answer each one: fix it, explain why not, or agree to do it later and write that down. If a reviewer misunderstood your code, don't only explain it in the comments. The next reader will misunderstand it too, so make the code clearer.

### Good enough is the goal

Don't hold a change back until it is perfect. Google's guide for reviewers says to approve once a change clearly makes the code better overall, even when it isn't perfect. Waiting has a cost, too. A pull request that sits for four days collects conflicts, and its author has moved on and forgotten the details.

So answer quickly, be strict about harm, and be relaxed about taste.

## Interactive Sandbox Lab

```sandbox
type: ship-review
title: Live Lab — Review a Real Pull Request
prompt: This change saves a discount with each order. Mark the lines that must be fixed, leave a suggestion where something is only a matter of taste, and then send your review.
```

## Real-World Code Snippet

Here is the pull request from the lab after its review. Every "must fix" is dealt with:

```js
export async function placeOrder(db, payments, customer, cart, code) {
  // addUp looks up each price in the store's own list. It ignores what the browser says.
  const total = addUp(cart.items);

  // No code, or an unknown one, means no discount. It must not stop the sale.
  const rule = code ? await db.findCode(code) : null;
  const off = rule ? Math.round((total * rule.percentOff) / 100) : 0;
  const paid = total - off;

  await payments.charge(customer, paid);
  await db.saveOrder(customer, cart.items, { total, off, paid });
  return { ok: true, message: 'Thanks for your order' };
}
```

Three things to notice. The logging line is gone, because it wrote card details where they don't belong. The order now records the full price, the discount, **and** what was paid, so refunds and reports will be right. And none of these fixes needed clever code. They needed someone to ask "what if?"

And this is how one of those comments could look:

```markdown
**Must fix:** `cart.total` comes from the browser, so a shopper can change it.

To see it, send a cart with `"total": 1`. The order goes through for one cent.

Could we go back to `addUp(cart.items)`, which uses our own prices?
A test with a wrong total in the cart would keep this from coming back.
```

## Gotchas / Common Misconceptions

- **"The tests pass, so I only need to skim it."** The tests were written by the person who wrote the code. They share the same blind spots.
- **"I'm too junior to review this."** Ask questions. "What happens if this is empty?" has saved more stores than any clever remark.
- **Approving because the author is experienced.** Experienced people make mistakes in bigger changes, more confidently.

## Active Recall Check

1. You open a pull request. In what order do you look at things, and why not simply start at the top?
2. You notice `const total = cart.total`, where `cart` comes from the browser. Write the review comment you would leave.

## Model Answer

1. First, **is it the right change**, then **can it hurt someone**, then **what happens when something fails**, then **whether the tests prove it**, and only then **clarity**. If you start at the top, you spend your attention on names and spacing, and you can run out of it before you reach the problem that costs money.
2. **Must fix:** the total comes from the browser, so a shopper can **change it** and pay one cent. Work out the price from the store's own list instead. Add a test that sends a wrong total and checks that the real price is charged. A good comment says what goes wrong, when it happens, and how it could be fixed.
