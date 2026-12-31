# 📍 Lesson 7 of 12 — Reviewing Code

In a **code review**, someone other than the author reads a change before it's merged. Tests check what the author thought of. A reviewer can notice what the author **didn't** think of.

Reviews also spread knowledge. After one, two people understand the code.

## What to leave to machines

Don't spend attention on spaces, missing semicolons, or unused variables. A **formatter** and a **linter** find those in seconds and never get tired. A person is needed for questions like these:

- Is this what was asked for?
- What happens in the case that nobody mentions?
- Is there a simpler way?
- Will someone understand this in a year?

## Big questions first

Read in this order, and stop when something important is wrong:

1. **The description.** What should this change do, and does it make sense?
2. **The tests.** They say what the author believes the code does. What's missing?
3. **The heart of the change.** Find the few lines where the decision is made.
4. **The rest.** Names, structure, and leftovers.

If the approach is wrong, comments about names only waste time, since those lines will be gone.

## Where does this value come from?

This question finds more serious bugs than any other. Pick a value that matters and follow it backward, from where it's used to where it began:

```js
async function placeOrder(request, shop) {
  const { items, total } = request;
  await shop.charge(total);
  await shop.save(items, total);
}
```

What's charged is `total`. It comes from `request`. And the request comes from the customer's browser, where anyone can change it. This shop lets its customers set their own prices.

Your server and your database are under your control. A browser never is, even if you wrote the page. The line between the two is a **trust boundary**. Whatever crosses it has to be checked, or better, not used at all:

```js
const PRICES = { lamp: 4000, mug: 1200 };

function totalOf(items) {
  let sum = 0;
  for (const { id, count } of items) {
    const isKnown = Object.hasOwn(PRICES, id);
    const isCount = Number.isInteger(count)
      && count > 0 && count < 100;
    if (!isKnown || !isCount) {
      throw new Error('Not a valid order');
    }
    sum += PRICES[id] * count;
  }
  return sum;
}

const items = [{ id: 'lamp', count: 2 }];
console.log(totalOf(items));
// 8000, whatever the browser says
```

The browser may say **what** it wants. What that costs is the shop's business.

In the lab, you trace values back to their source and test what happens when someone changes them on the way.

```sandbox
type: ship-review
```

## Four more questions

| Ask | Because |
|---|---|
| What if this fails halfway? | The card may be charged and the order not saved |
| What if it happens twice? | People double-click, and networks repeat |
| What if there are none, or a million? | Lists are tested with three entries |
| Who's allowed to do this? | Hiding a button doesn't stop anyone from calling the server |

## Comments that help

A useful comment says what happens, when it happens, and what could be done:

```markdown
**Must fix:** `total` comes from the
browser. If I send `"total": 1`, two
lamps cost me one cent. Could we add
up our own prices here, as `totalOf`
does?
```

Compare that with "This is insecure." The author would have to guess what you mean.

Start with how serious it is. Otherwise, every remark looks like a demand:

| Label | Means |
|---|---|
| **Must fix** | Please don't merge before this is solved |
| **Suggestion** | I'd do it differently. You decide |
| **Question** | I don't understand this yet |
| **Nit** | A trifle. Ignore it if you like |
| **Praise** | This is good, and here's why |

Write about the code, and not about the person: "This loop runs once for each order", not "You forgot about large lists".

## When is it good enough?

Approve when the change clearly makes the program better, and nothing serious is left. It doesn't have to be the way you'd have written it. Waiting for perfection has a price, too: the branch gets older, and conflicts build up.

If you don't understand a part, say so. That's a finding. If a careful reader can't follow the code today, neither will the next person who has to repair it at night.

## When your own code is reviewed

- **Read it yourself first**, as a pull request and not in your editor. In a different form, you'll see it with fresh eyes.
- **Answer every comment**, even if it's only "Done".
- **If someone misreads your code, change the code.** An explanation in the comments helps one reader. A better name helps them all.

```quiz
title: Follow the value

# line
In which line does a value that the customer controls do real harm?
| const { items, total, note } = request;
| const order = { items, note };
> await shop.charge(total);
| await shop.save(order);
= Reading `total` is harmless. Charging it lets the customer choose the price. A strange note is only text, as long as it's shown as text.

# pick
A shop's page doesn't show the Delete button to customers. Is that enough?
- Yes, because nobody can press what isn't there | The request can be sent without the page.
* No, the server has to check who's asking | What the page shows is a convenience, not a protection.
- Yes, if the button is removed and not just hidden | The server's address stays the same.

# pick
You find a wrong approach and five unclear names. What do you write?
- All six, in the order they appear | The one that matters gets lost, and the names may be gone tomorrow.
- The names first, since they're quick to repair | That polishes code that has to be replaced.
* The approach, and nothing about the names yet | Once it's settled, look at what's left.

# pick
Which comment helps most?
* "With an empty cart, this divides by zero. Return 0 here?" | It says when, what, and how it could be solved.
- "This doesn't look right to me. Please check it again." | Check what? The author has to start from nothing.
- "Why did you do it like this?" | It sounds like blame, and doesn't say what the concern is.
```
