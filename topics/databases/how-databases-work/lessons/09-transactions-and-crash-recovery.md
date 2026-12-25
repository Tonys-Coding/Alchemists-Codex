# 📍 Lesson 9 of 13 — Transactions & Crash Recovery

**Recap:** The last few lessons were about reading quickly. This one is about writing **safely**. What happens if the power fails exactly halfway through a checkout?

## Definition & Framing

A **transaction** is a group of changes that the database treats as one. Either **all** of them happen, or **none** of them do.

Think of handing over a house. Paying the money and passing over the keys have to happen together. If only one happens, somebody is in serious trouble. So both sides sit at one table, and nothing counts until everyone has signed. **`COMMIT` is that final signature.**

## Deep Explanation

### Why one change is rarely just one change

Ana buys the last lamp. The store has to do two things:

1. Record the order.
2. Take one lamp out of stock.

If the program crashes between them, Ana has an order for a lamp the store thinks it can still sell. Swap the steps and it's just as bad: the stock is gone and no order exists. There is no safe order to do them in. They need to happen **together**.

```sql
BEGIN;
INSERT INTO orders (customer_id) VALUES (1);
UPDATE products SET stock = stock - 1 WHERE id = 1;
COMMIT;
```

`BEGIN` starts the group. `COMMIT` makes it permanent. If anything goes wrong before that, `ROLLBACK` undoes it all, as though nothing had happened. If the program or the database crashes before `COMMIT`, the database rolls back for you.

### ACID: four promises

You'll often hear that a database is **ACID**. It stands for four promises about transactions:

| Letter | Promise | In our store |
|---|---|---|
| **A**tomicity | All or nothing | Never an order without its stock change |
| **C**onsistency | Your rules hold before and after | Stock never drops below zero |
| **I**solation | People working at once don't trip over each other | Two shoppers can't both get the last lamp |
| **D**urability | Once confirmed, it stays | A crash right after "Order confirmed" loses nothing |

This lesson explains A and D. The next two are about I. C mostly comes from the rules you wrote in Lesson 3.

### How do you survive a power cut?

Here is the difficulty. The two changes live on two different pages. A disk can't write both at the exact same instant, so there will always be a moment when one is saved and the other isn't. And as Lesson 5 explained, changes are made in memory first, and memory is wiped when the power goes.

The solution is simple and clever: **before changing anything, write down what you are about to do.** That record is called the **write-ahead log**, or WAL.

1. Each change is added to the end of the log.
2. The page is changed in memory only.
3. At `COMMIT`, the log is forced onto disk. **Only then** does the database say "done".
4. The changed pages are written to disk later, whenever it's convenient.

Adding to the end of one file is quick, even though the changed pages may be scattered all over the disk.

![Timeline of a write-ahead log: the log reaches disk at commit, and the changed pages follow later](assets/wal-timeline.svg)

> **How to read this diagram:** Time runs from left to right. The top row is the log, and the bottom row is the table's pages on disk. The customer hears "confirmed" as soon as the log is safe. The pages catch up afterwards. If the power fails in the shaded area, the pages are out of date but the log has everything needed to finish the job.

### Recovery: reading the log after a crash

When the database starts again, it reads the log from the last safe point:

- **The log has the changes and a COMMIT.** The customer was told "confirmed". The database **replays** those changes onto the pages.
- **The log has changes but no COMMIT.** The transaction never finished. The database makes sure **none** of its changes count.

```diagram-compare
CARD: Crash before COMMIT | The log has no commit record | None of the changes count | Ana sees an error and can try again
CARD: Crash after COMMIT | The log has the commit record | The changes are replayed | Ana's order is there when the store comes back
caption: In both cases the store ends up in a state that makes sense.
```

Reading the entire log since the beginning of time would take too long. So every so often the database writes all its changed pages to disk and notes the position. That is a **checkpoint**, and recovery starts from the latest one.

This idea is everywhere. PostgreSQL calls it the WAL, MySQL's InnoDB calls it the *redo log*, and Cassandra calls it the *commit log*. SQLite can use a WAL too, although its original method works the other way around: it saves a copy of the **old** page first, so it can put it back.

The same log has two more uses. Copy it to another machine and replay it there, and you have a live copy of the database (Lesson 12). Keep it along with a backup, and you can restore to a moment just before a mistake.

### "Saved" means different things

How safe is "saved"? That depends on the database and its settings:

| Database | By default, when it says "saved" |
|---|---|
| PostgreSQL | The log is on disk |
| MySQL (InnoDB) | The log is on disk |
| MongoDB | A majority of the copies have the write |
| Redis | It is in memory, and snapshots are saved from time to time |

Redis can also keep a log, which is off by default. In its usual setting the log is saved once per second, so a crash can lose about a second of writes. That is fine for a page-view counter and not fine for payments. You can loosen PostgreSQL and MySQL in the same way for extra speed. Know which promise you are relying on.

## Interactive Sandbox Lab

```sandbox
type: db-wal-crash
title: Live Lab — Pull the Plug Halfway Through a Checkout
prompt: Step through Ana's checkout and cut the power whenever you like. Then restart and see whether the store still makes sense. Try it with the log on and off.
```

## Real-World Code Snippet

This is a complete checkout. If any step fails, nothing is left behind:

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, stock INTEGER CHECK (stock >= 0)) STRICT;
  CREATE TABLE orders   (id INTEGER PRIMARY KEY, customer TEXT, product_id INTEGER) STRICT;
  INSERT INTO products VALUES (1, 'Lamp', 1);
`);

function checkout(customer, productId) {
  db.exec('BEGIN IMMEDIATE'); // start, and claim the right to write
  try {
    db.prepare('INSERT INTO orders (customer, product_id) VALUES (?, ?)').run(customer, productId);
    db.prepare('UPDATE products SET stock = stock - 1 WHERE id = ?').run(productId);
    db.exec('COMMIT');        // both changes become real together
    return 'confirmed';
  } catch (error) {
    db.exec('ROLLBACK');      // undo everything since BEGIN
    return `failed: ${error.message}`;
  }
}

console.log(checkout('Ana', 1)); // confirmed
console.log(checkout('Ben', 1)); // failed: CHECK constraint failed: stock >= 0
console.log(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n); // 1
```

Look closely at Ben. His order was inserted **before** the stock check failed. Without the transaction, his order would still be sitting in the table with no lamp to send him. The rollback removed it, so the count is 1.

## Gotchas / Common Misconceptions

- **A rollback can't undo the outside world.** If your code sends an email or charges a card inside the transaction, a rollback won't take that back. Commit first, then do those things. Lesson 13 shows a reliable way.
- **Long transactions cause trouble.** Don't wait for a person or a slow website between `BEGIN` and `COMMIT`. Other work may be stuck waiting for you.
- **"Each statement is on its own, so I don't need transactions."** A single statement *is* automatically all-or-nothing. Two statements that depend on each other aren't, unless you group them.

## Active Recall Check

1. The database confirms an order, and the power fails before the changed pages reach the disk. Why is the order still there after a restart?
2. A checkout inserts an order, then fails while reducing the stock. What happens with a transaction, and what would happen without one?

## Model Answer

1. Before confirming, the database forced its **write-ahead log** onto the disk, including the commit record. After the restart it reads the log, sees that the transaction committed, and **replays** its changes onto the pages. The pages were only out of date.
2. **With a transaction**, everything since `BEGIN` is rolled back, so the order disappears and the stock is unchanged. **Without one**, the order was already saved on its own, so the store is left with an order whose stock was never taken.
