# 📍 Lesson 11 of 12 — When a Release Goes Wrong

**Quick Recall (from Lessons 9 and 10):**
1. *Why isn't "no errors" enough to call a release healthy?* → People might be unable to finish what they came for, without anything crashing.
2. *What is the difference between deploying and releasing?* → Deploying puts code on the servers. Releasing lets people use it.

**Recap:** You've done everything well, and it's 6:05 on a Friday evening. Checkouts are failing. This will happen to you one day. What you do in the next ten minutes matters more than how it happened.

## Definition & Framing

An **incident** is any time your users can't do what they came to do. The most important rule fits in one line: **stop the harm first, and find the cause afterwards.**

If a pipe bursts in your kitchen, you don't begin by studying the pipe. You turn off the water at the main tap. Then, with a dry floor and a clear head, you look for the crack. **A rollback is the main tap.** It's there so that you don't have to be clever under pressure.

## Deep Explanation

### Know before your users tell you

You can't stop harm that you don't know about. **Monitoring** collects numbers from the live store all the time, and an **alert** wakes somebody up when one of them looks wrong. Start with the few that matter most:

- The share of requests that **fail**
- How long the **slow** pages take
- **Orders per minute.** If it suddenly drops to zero, something is broken, even if nothing reports an error.

An alert should mean "a person must act now". If it goes off every night and nobody does anything, it has become a flaky test.

Mark every release on the same graph. "Errors started at 6:02, and we released at 6:00" solves most mysteries in one look.

### Four ways out

| Way out | How long | Use it when |
|---|---|---|
| **Switch it off** | Seconds | The new part is behind a feature flag |
| **Roll back** to the last good version | Minutes | The change can be undone cleanly |
| **Fix forward** with a new release | Half an hour or more | Going back would do more damage |
| **Restore a backup** | An hour or more, and you lose data | The data itself is destroyed |

Start at the top and go down only if you have to. A small fix looks tempting: "It's one line, I can see it!" But it needs a test, a review, and a release, and you're writing it under stress. Meanwhile, every minute costs orders. Roll back first. The bug will still be there tomorrow, and you'll fix it better after some sleep.

```diagram-flow
Notice it -> Tell people -> Stop the harm -> Find the cause -> Fix it calmly -> Learn from it
caption: Finding the cause comes fourth, not first.
```

"Tell people" is on the list for a good reason. One short message, such as "Checkout is failing, we're rolling back, next update in 15 minutes", stops ten people from asking and two people from fixing the same thing in opposite ways.

### The rollback that makes it worse

Rolling back swaps the **code** for the old version. It doesn't swap the **database**. That's where people get hurt.

Suppose your release renamed the column `total` to `total_cents`, and new code went out with it. The new code has a bug, so you roll back. Now the old code is running, and it asks for `total`, which is gone. Before, 30% of checkouts failed. Now all of them do.

Knight Capital, from Lesson 9, met something similar. While orders were flying out, its staff removed the new code from the seven servers that had it. But the new code was the good part. The old code on those servers woke up as well, and the losses grew.

So before you roll back, ask one question: **"Can the old code still live with everything that this release changed?"**

### Changing a column without burning the bridge

The answer is to never remove something in the same release that stops using it. Go in steps, and make sure that the version before and the version after both work. This is called **expand and contract**:

![Renaming a column in four safe steps: add the new one, write both, read the new one, and only then remove the old one](assets/safe-column-change.svg)

> **How to read this diagram:** Time runs from left to right, and each step is one release. The upper boxes are the old database column, and the lower ones are the new column. The old one stays, complete and up to date, through the first three releases, so you can go back one step at any moment. Only the last release closes the door, and it waits until you're sure that you won't need to go back.

It's four small releases instead of one. It feels slow. But each one is safe, and on the evening when something goes wrong, it's the difference between ten minutes and a lost weekend.

### Finding the bad change

The store is stable again. Which change did it? If the release was small, you already know. If not, Git can search for you. **`git bisect`** picks a version halfway between a good one and a bad one, tests it, and throws half away. Then it does it again.

It is the same trick as finding a name in a phone book. In a history of 30 changes, it needs about five tests, not 30. In a thousand, about ten.

### Learn from it, without blame

Afterwards, write one page: what happened, when, who was affected, and what will make it less likely. This is called a **postmortem**. Good teams keep it **blameless**. It's not because nobody made a mistake. It's because "Ben should be more careful" fixes nothing. If one tired person can break the store with one command, the problem is that they **could**.

A famous example is from January 2017. An engineer at GitLab, working late on a database problem, deleted data from the wrong server. That was a human slip. What turned it into a disaster was the next discovery: the backups that they counted on **weren't there**. The backup job had been failing, and nobody had noticed. About six hours of data was lost. GitLab published the whole story, including its own mistakes, and many teams went and tested their backups that week.

Have you ever restored one of yours?

## Interactive Sandbox Lab

```sandbox
type: ship-incident
title: Live Lab — Recover a Failing Release
prompt: It is 6:05 pm, and 30% of checkouts are failing. Choose what to do, watch the error graph, and see how many orders each decision costs. One of the three releases has a trap in it.
```

## Real-World Code Snippet

This is the safe way to rename a column, written for PostgreSQL. Each block is its own release, with hours or days in between:

```sql
-- Release 1. Add the new column. The old code doesn't notice it.
ALTER TABLE orders ADD COLUMN total_cents INTEGER;

-- Release 2. New code saves both columns, and still reads the old one.
INSERT INTO orders (customer_id, total, total_cents) VALUES (1, 64.00, 6400);

--   Then fill in the older rows. On a big table, do this in small batches.
UPDATE orders SET total_cents = ROUND(total * 100) WHERE total_cents IS NULL;

-- Release 3. New code reads total_cents. It still saves both,
-- so you can go back to release 2 at any time.

-- Release 4, once you are sure. First let the old column be empty,
-- then stop saving it, and only then remove it.
ALTER TABLE orders ALTER COLUMN total DROP NOT NULL;
ALTER TABLE orders DROP COLUMN total;
```

And these are the Git commands for the calm part afterwards:

```bash
# Undo one change by adding its opposite. The history stays honest.
git revert 4de3503

# Which change broke it? Say what is bad now and what was good before,
# then let a test decide.
git bisect start
git bisect bad                 # the version I have now is broken
git bisect good v1             # version v1 was fine
git bisect run node --test discount.test.js
git bisect reset               # go back to where I was
```

In a practice project with 30 changes since `v1`, this found the bad one after five tests. It was called "Tidy up the minimum check". Nobody would have suspected that one, which is the best reason to let a test do the looking.

## Gotchas / Common Misconceptions

- **"I can see the bug, so I'll just fix it."** You might be right. Roll back first anyway. Being right takes 40 minutes, and rolling back takes ten.
- **"We can always roll back."** Only if you have practiced it, and only if the database hasn't moved on. Try it on a quiet Tuesday.
- **"We have backups."** You have files. They become backups on the day you restore one and check what is in it.

## Active Recall Check

1. Checkouts started failing right after a release. You can see the bug, and it's a one-line fix. What do you do first, and why?
2. A release renames a database column. Why might rolling back make things worse, and how could the rename have been done safely?

## Model Answer

1. **Stop the harm first:** switch the feature off, or roll back to the last good version. Even a one-line fix needs a test and a release, and it's easy to make a second mistake under pressure. Every minute costs orders. Once the store works again, fix the bug calmly.
2. A rollback brings back the **old code** but not the **old database**. The old code asks for a column that no longer exists, so everything fails. The safe way is **expand and contract**: add the new column, save both, switch reading to the new one, and remove the old one in a later release. Then every step can be undone.
