# 📍 Lesson 11 of 12 — When a Release Goes Wrong

Sooner or later, something gets through. Then two times matter: how long until you **notice**, and how long until it's **undone**. Both can be prepared.

## Find out before your customers tell you

**Monitoring** means that the live system measures itself all the time. An **alert** calls someone when a measurement leaves its normal range.

A good alert is about what people experience: "Fewer than half of the payments are going through." A poor one is about a machine: "The processor is at 85%." That may be harmless, and nobody knows what to do about it.

If an alert goes off and there's nothing to do, change it or remove it. After ten false alarms, nobody runs for the eleventh.

Mark every release in the same charts. If errors start rising two minutes after one, you have your first suspect.

## Stop the harm first

It's tempting to look for the cause right away. But while you search, people keep running into the problem. So first make it stop, and then find out why it happened:

| What you can do | Takes | Works if |
|---|---|---|
| **Turn off the flag** | Seconds | The new part has one |
| **Roll back**: put the previous version back | Minutes | The old code can still work with the data |
| **Fix forward**: repair it and release again | Half an hour or more | You already know the cause |
| **Restore a backup** | Hours | Data was destroyed. Everything since the backup is lost |

Start at the top. You choose the next one only if the one above isn't possible.

The second row has a condition that's easily forgotten, and the next two sections are about it.

## Going back doesn't take the database back

Rolling back replaces the **code**. The database stays as it is, with everything that has been changed and saved in it.

Suppose a release renames a column from `total` to `total_cents`. The new code is fine, but something else is wrong, and you go back. The old code asks for `total`, and there's no such column anymore. Now nothing works at all. The way back is gone at the very moment you need it.

It's no better on the way there. During a rolling release, old and new servers run side by side for a while, and one of the two always looks for a column that doesn't exist.

## Change it in small steps

The solution is to have both for a while. First you **expand** the table, then you move over, and only at the end you **contract** it:

| Step | Table | Code saves | Code reads |
|---|---|---|---|
| 1. Add the new column | both | old | old |
| 2. Save to both | both | both | old |
| 3. Copy the older rows | both | both | old |
| 4. Read the new one | both | both | new |
| 5. Save only the new one | both | new | new |
| 6. Remove the old column | new | new | new |

The order matters. If you copy the old rows **before** the code saves to both, then every order that comes in between is missing from the new column.

Up to step 4, the old column has every order, so you can go back to any earlier version. With step 5, that ends: new orders are no longer in the old column. So wait before you take it, for some days or weeks, until you're sure.

In SQL (this is PostgreSQL), the table's part looks like this:

```sql
-- Step 1
ALTER TABLE orders
  ADD COLUMN total_cents INTEGER;

-- Step 3: in small batches if it's large
UPDATE orders
SET total_cents = ROUND(total * 100)
WHERE total_cents IS NULL;

-- Before step 5: the old one may be empty
ALTER TABLE orders
  ALTER COLUMN total DROP NOT NULL;

-- Step 6
ALTER TABLE orders DROP COLUMN total;
```

In the lab, you try the quick way first, and then find the order in which you can always go back.

```sandbox
type: ship-incident
```

## Find the change that did it

When the harm has stopped, you can look for the cause. If it worked last week and now it doesn't, one of the changes in between did it. With 1,000 changes, you don't have to try them all. Test the one in the middle. If it's good, the bad one comes later, and if it's bad, it's this one or an earlier one. Every test halves what's left:

```js
const tests = (changes) =>
  Math.ceil(Math.log2(changes));

console.log(tests(30), tests(1000));
// 5 10
```

Git does the bookkeeping. If you give it a command that checks for the problem, it does the whole search alone:

```bash
git bisect start
git bisect bad
git bisect good v1.4
git bisect run node --test price.test.js
git bisect reset

# then take that one change back
git revert 4de3503
```

`git revert` adds a new commit that does the opposite. The history keeps what happened, and nobody's copy gets out of step.

This works well when commits are small and each of them runs. If the search ends at a commit with 900 lines, you have to continue by hand.

## Learn from it, without blame

A few days later, write down what happened. This is a **postmortem**, and it's useful when it answers these questions:

1. What did people notice, and for how long?
2. How did we find out, and could it have been sooner?
3. What stopped it?
4. Why did it get through each of our checks?
5. What do we change, who does it, and by when?

"Someone made a mistake" isn't an answer to number 4, because someone always will. Ask what made the mistake easy and hard to see. If people are afraid of being blamed, they stop telling you, and you learn nothing. That's why this is called **blameless**.

The first thing to change is nearly always a test that fails on exactly this problem.

## A backup is only one if it can be restored

Backups fail quietly. The file is empty, the password is lost, or one table was never included. You only notice when you need it. So practice: **restore a backup** into an empty system at regular intervals, and measure how long it takes. That's also the only honest answer to "How long would we be down?"

```quiz
title: The way back

# pick
Errors triple right after a release. The new part has a flag. What's first?
- Search the log for the cause | That can take an hour, and people run into it all the while.
* Turn off the flag | It takes seconds, and then you can search in peace.
- Write a repair and release it | You don't know the cause yet, and the harm goes on.

# order
You want to move from an old column to a new one. Put the steps in order.
1. Add the new column
2. Save to both columns
3. Copy the older rows
4. Read from the new column
5. Remove the old column
= If you copy before saving to both, the orders in between are missing. If you read before copying, all the older ones are.

# guess
One of 500 changes broke something. How many tests does it take if each one halves what's left?
scale: 1 to 500 log
unit: tests
answer: 9
within: 1.4
= 2⁹ = 512. Twice as many changes would need only one more test.

# pick
A team has backed up its database every night for two years. What's the most useful question?
- How large are the files? | A large file can be unusable as well.
* When did we last restore one? | Until someone has tried, nobody knows whether it works.
- Could we do it every hour? | More of them only help if they can be restored.
```
