# 📍 Lesson 11 of 13 — Isolation Levels

**Recap:** Locks make people wait, and versions let readers carry on. Databases combine the two into a few ready-made settings. You are already using one of them, whether you chose it or not.

## Definition & Framing

An **isolation level** is a promise about how much one transaction can be affected by others running at the same time. A higher level means fewer surprises. The price is more waiting, or more transactions that have to be run again.

Imagine writing a report while colleagues keep editing the same spreadsheet. At the loosest setting, numbers change while you're looking at them. At a stricter one, you work from a photo taken when you started. At the strictest, the result is guaranteed to be as if everyone had worked **one after another, alone in the room**.

## Deep Explanation

### What can go wrong

The levels are defined by the surprises they allow. Here they are, from the most basic to the most subtle:

- **Dirty read.** You see a change that hasn't been committed. If it's rolled back, you acted on something that never happened.
- **Non-repeatable read.** You read the same row twice in one transaction and get two different answers, because someone changed it in between.
- **Phantom read.** You run the same *search* twice, and new rows have appeared that match it.
- **Lost update.** Two people read a value, both work out a new one, and the second write wipes out the first. You met this in Lesson 10.
- **Write skew.** Two people read the same facts, then change **different** rows. Each change is fine on its own. Together they break a rule.

### Write skew, step by step

Write skew is the hardest to spot, so here is a clear example. The store's help desk has one rule: **at least one person must be on shift**. Ana and Ben are both on shift, and both feel unwell.

```diagram-sequence
Ana -> Database: how many people are on shift?
Database -> Ana: 2, so it is safe for me to leave
Ben -> Database: how many people are on shift?
Database -> Ben: 2, so it is safe for me to leave
Ana -> Database: take Ana off shift, commit
Ben -> Database: take Ben off shift, commit
caption: Both checks were true. Both changes were allowed. Now nobody is on shift.
```

They changed two different rows, so no row lock was ever contested. The rule was broken by the **combination**.

### The four levels

The SQL standard names four levels and defines them by the first three surprises. Write skew was described later, but it is what separates the top two levels in practice, so it has its own column here:

| Level | Dirty read | Changed row | New rows | Write skew |
|---|---|---|---|---|
| Read Uncommitted | Possible | Possible | Possible | Possible |
| Read Committed | No | Possible | Possible | Possible |
| Repeatable Read | No | No | Possible | Possible |
| Serializable | No | No | No | No |

A simple way to remember them:

- **Read Committed:** each *statement* gets a fresh, committed view. Two statements may see different data.
- **Repeatable Read:** the *whole transaction* works from one view.
- **Serializable:** the result is the same as some order in which the transactions ran **one at a time**.

### The same name can mean different things

The standard leaves room for interpretation, and every database used some of it:

| Database | Default level | Worth knowing |
|---|---|---|
| PostgreSQL | Read Committed | Its Repeatable Read also stops new rows and lost updates |
| MySQL (InnoDB) | Repeatable Read | An ordinary read-then-write can still lose an update |
| SQL Server and Oracle | Read Committed | Both offer stricter levels |
| SQLite | Serializable | Because only one writer runs at a time |

So "we use Repeatable Read" isn't a full answer. **Repeatable Read in which database?**

### What stricter levels do to you

A stricter level usually works by **refusing**. Suppose Ana and Ben both read a stock of 5 in PostgreSQL at Repeatable Read, and both try to write 4. The first one succeeds. The second gets this:

```text
ERROR:  could not serialize access due to concurrent update
```

And when the help desk example runs at Serializable, one person gets this:

```text
ERROR:  could not serialize access due to read/write dependencies among transactions
HINT:   The transaction might succeed if retried.
```

This isn't a bug. The database noticed that carrying on could give a wrong result, so it stopped one side. **Your code's job is to run that transaction again from the start.** On the second try, Ben counts one person on shift and is told he has to stay.

### Which one should you use?

1. **Start with your database's default.** It's right for most work.
2. **For counters and stock, use one-statement updates** such as `SET stock = stock - 1`. They are safe at every level.
3. **For a read-decide-write on one row, lock the row** with `FOR UPDATE`.
4. **For a long report, use Repeatable Read**, so that all its numbers describe the same moment.
5. **For rules that span several rows, use Serializable** and be ready to retry. Money and scheduling are typical cases.

```diagram-compare
CARD: Looser levels | Less waiting and fewer retries | You must think about overlaps yourself | Good for most pages
CARD: Stricter levels | The database protects you | Some transactions must be run again | Good for rules you can't afford to break
caption: You choose per transaction. One app can use both.
```

## Interactive Sandbox Lab

```sandbox
type: db-isolation-levels
title: Live Lab — Same Story, Three Levels
prompt: Choose a situation and an isolation level, then play it through. The rules match PostgreSQL. Find the lowest level that stops each problem.
```

## Real-World Code Snippet

If you use a stricter level, you need a retry. This helper does it properly for PostgreSQL:

```js
const RETRYABLE = new Set([
  '40001', // serialization failure: the database stopped an unsafe overlap
  '40P01', // deadlock detected (Lesson 10)
]);

export async function inTransaction(client, work, { level = 'SERIALIZABLE', tries = 5 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    await client.query(`BEGIN ISOLATION LEVEL ${level}`);
    try {
      const result = await work(client); // runs again from the start on every try
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      if (!RETRYABLE.has(error.code) || attempt === tries) throw error;
      // Wait a little, and a random amount, so the same two don't collide again.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 50 * attempt));
    }
  }
}

// Leave the shift only if somebody else is still on it.
export const leaveShift = (client, agent) =>
  inTransaction(client, async (tx) => {
    const { rows } = await tx.query('SELECT count(*)::int AS n FROM shifts WHERE on_shift');
    if (rows[0].n <= 1) return 'You are the last one here, so you have to stay.';
    await tx.query('UPDATE shifts SET on_shift = false WHERE agent = $1', [agent]);
    return 'Get well soon.';
  });
```

Two details matter. The **whole** function runs again, including the count, because the old answer is what caused the trouble. And the error can arrive at `COMMIT`, so the commit sits inside the `try`.

`level` is pasted into the SQL text here, so it must only ever come from your own code and never from a user.

## Gotchas / Common Misconceptions

- **"ACID means my transactions can't affect each other."** Only at Serializable. Most databases start at a lower level.
- **"Strictest is best, so use it everywhere."** It's a fair choice if you handle retries. Without them, users will see errors on busy days.
- **Sending an email inside a transaction that may be retried.** The function can run several times, and so will the email. Keep outside effects out of it.

## Active Recall Check

1. Ana and Ben both check that two people are on shift, and both then leave. They changed different rows. What is this problem called, and why wouldn't locking your own row help?
2. A transaction at Serializable fails with "could not serialize access". Is that a bug? What should your code do?

## Model Answer

1. It is **write skew**. Each person relied on a fact about *other* rows, the total on shift, and then changed only their own. Locking your own row doesn't protect the count you relied on, so both can still go ahead. You need **Serializable**, or you must lock all the rows you counted.
2. No. The database noticed that this overlap could give a result that no one-at-a-time order would give, so it stopped one transaction. Your code should **roll back and run the whole transaction again**, including the reads, because those answers may have changed.
