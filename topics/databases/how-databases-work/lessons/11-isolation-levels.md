# 📍 Lesson 11 of 13 — Isolation Levels

Full isolation would mean that every transaction runs as if it were alone. That's possible, but it costs waiting or repeating. So databases let you choose how much isolation you want: the **isolation level**.

A level is defined by what it *doesn't* protect you from. So let's start there.

## Five things that can go wrong

| Name | What happens |
|---|---|
| **Dirty read** | You see a change that hasn't been committed, and may still be undone |
| **Non-repeatable read** | You read the same row twice and get two different values |
| **Phantom read** | You run the same search twice, and the second time there are new rows |
| **Lost update** | Your write replaces a change you never saw (lesson 10) |
| **Write skew** | Two transactions check the same rule, change *different* rows, and break it together |

## Four levels

The SQL standard defines four levels by the first three problems. Write skew was described later, but it's the difference you'll notice between the top two.

| Level | Dirty read | Non-repeatable | Phantom | Write skew |
|---|---|---|---|---|
| **Read Uncommitted** | Possible | Possible | Possible | Possible |
| **Read Committed** | No | Possible | Possible | Possible |
| **Repeatable Read** | No | No | Possible | Possible |
| **Serializable** | No | No | No | No |

**Serializable** has the simplest promise: the result is one that you could also get by running the transactions one after another, in some order.

## When is the snapshot taken?

With versions, as in PostgreSQL, the levels come down to one question: how old is the view that a transaction works with?

- **Read Committed:** each *statement* gets a new snapshot. Two statements in the same transaction can see different data.
- **Repeatable Read:** the *whole transaction* uses one snapshot, taken at its first statement.
- **Serializable:** the same single snapshot, and the database also watches whether what you read was changed by others.

```bet
At Read Committed, a transaction reads a price: 40. Another one changes it to 45 and commits. The first one reads the price again. What does it get?
- 40, because its transaction began earlier | That is Repeatable Read. Here, each statement looks again.
* 45, because the change is committed | Every statement sees the newest committed state.
- An error, because the row was changed | Reading an old or new version never causes an error.
```

In the lab, you move the moment of a commit back and forth and watch what each level sees.

```sandbox
type: db-isolation-levels
```

## Write skew, step by step

This one is hard to find, because each part looks right. A clinic has a rule: at least one doctor must be on call. Ana and Ben are both on call, and both want to leave.

```diagram-sequence
Ana -> Database: How many are on call?
Database -> Ana: 2, so I can leave
Ben -> Database: How many are on call?
Database -> Ben: 2, so I can leave
Ana -> Database: Take Ana off, commit
Ben -> Database: Take Ben off, commit
caption: Both checks were true, and now nobody is on call
```

They changed two different rows. No lock was contested and no update was lost. Only the *combination* breaks the rule, and only Serializable notices that each decision depended on something the other one changed.

## Stricter levels answer with an error

A stricter level doesn't repair anything. It refuses. These are PostgreSQL's real messages, the first at Repeatable Read, the second at Serializable:

```text
ERROR:  could not serialize access due to
        concurrent update

ERROR:  could not serialize access due to
        read/write dependencies among
        transactions
HINT:   The transaction might succeed
        if retried.
```

That isn't a malfunction. The database noticed that going on could give a wrong result. It's now your code's job to **run the whole transaction again**, including the reads, because the old answers are what caused the trouble.

```js
const RETRY = new Set([
  '40001', // could not serialize
  '40P01', // deadlock
]);

async function inTransaction(db, work) {
  for (let attempt = 1; ; attempt += 1) {
    await db.query(
      'BEGIN ISOLATION LEVEL SERIALIZABLE');
    try {
      const result = await work(db);
      await db.query('COMMIT');
      return result;
    } catch (error) {
      await db.query('ROLLBACK');
      if (!RETRY.has(error.code)
        || attempt === 5) throw error;
    }
  }
}
```

`COMMIT` is inside the `try` because the error can come as late as that. And since `work` may run several times, it must not do anything outside the database, such as sending an email.

## The same name isn't the same promise

| Database | Default | Good to know |
|---|---|---|
| **PostgreSQL** | Read Committed | Its Repeatable Read also prevents phantoms and lost updates |
| **MySQL (InnoDB)** | Repeatable Read | Reading and then writing can still lose an update |
| **Oracle, SQL Server** | Read Committed | Stricter levels are available |
| **SQLite** | Serializable | Because only one transaction writes at a time |

So "we use Repeatable Read" is only half an answer. The other half is which database.

## Which level for what

| You want to | Use |
|---|---|
| Do ordinary work | The default |
| Change a counter or a stock | One statement: `SET stock = stock - 1` |
| Read one row, decide, and change it | `SELECT … FOR UPDATE` |
| Write a report whose numbers fit together | Repeatable Read |
| Keep a rule that covers several rows | Serializable, with a retry |

You choose for each transaction, not once for the whole database.

```quiz
title: How much isolation?

# pick
A report adds up all accounts, then reads the bank's total, and the two don't match. In between, someone transferred money. Which is the lowest level that prevents this?
- Read Committed | Each statement sees a new state, and that's exactly the problem.
* Repeatable Read | Both statements use the same snapshot, so the numbers fit together.
- Serializable | It would work, but a lower level is enough. The report changes nothing.

# pick
Which of these is write skew?
- Two transactions write the same row, and one change is gone | That's a lost update.
- A transaction sees a new row, and that row is then rolled back | That's a dirty read.
* Two people book two different rooms, though together they may only have one | Different rows, one shared rule, and each check was true.

# pick
At Serializable, your code gets the error `could not serialize access`. What should it do?
* Run the whole transaction again from the beginning | The second time, it reads the current data and decides anew.
- Send only the last statement again, a moment later | It would be based on the outdated reads. Besides, the transaction has already ended.
- Switch to a lower level and carry on | Then the wrong result would go through without a word.

# pick
You move an app from PostgreSQL to MySQL and keep the level Repeatable Read. What do you have to check?
- Nothing, because the SQL standard defines what the level does | The standard leaves room, and databases use it.
* Whether code that reads and then writes can lose updates now | PostgreSQL stops the second writer. MySQL doesn't.
- Whether MySQL offers the level at all | It's even the default there.
```
