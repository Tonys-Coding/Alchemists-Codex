# 📍 Lesson 9 of 13 — Transactions & Crash Recovery

Most real changes are several changes. Saving an order means adding a row to `orders` *and* lowering the number in stock. If only one of the two is saved, the data is wrong.

A **transaction** is a group of changes that succeeds or fails as a whole.

## BEGIN, COMMIT, ROLLBACK

```sql
BEGIN;
INSERT INTO orders (customer_id)
VALUES (1);
UPDATE products SET stock = stock - 1
WHERE id = 1;
COMMIT;
```

**`COMMIT`** makes all changes since `BEGIN` permanent. **`ROLLBACK`** undoes them all. If the program or the server crashes before `COMMIT`, that counts as a rollback.

A single statement is always all-or-nothing, even without `BEGIN`. If an `UPDATE` changes a million rows and fails at the last one, none of them is changed.

## ACID: four promises

| Letter | Promise | Meaning |
|---|---|---|
| **A** | **Atomicity** | All changes happen, or none |
| **C** | **Consistency** | The rules you defined hold before and after |
| **I** | **Isolation** | Transactions running at the same time don't disturb each other |
| **D** | **Durability** | After `COMMIT`, not even a crash can undo it |

Consistency comes from the constraints in lesson 3. Isolation gets the next two lessons. This one is about A and D, and both rest on the same idea.

## Write it in the log first

Here's the difficulty. The two changes are on two different pages. A disk can't write both at the same instant, so there's always a moment when one is on disk and the other isn't. And pages are changed in memory first, where a power failure wipes them out.

The solution is the **write-ahead log**, or **WAL**: a file in which the database notes every change *before* it changes a page on disk.

```timeline
1 | Note the change | Each change is added to the end of the log.
2 | Change the page in memory | The page on disk is still the old one.
3 | COMMIT | A commit record is added, and the log is forced onto the disk. **Only now** does the database report success.
4 | Later | The changed pages are written to disk whenever it suits.
```

At `COMMIT`, a single file has to be safe, and writing to the end of one file is fast. The pages can wait. If they're lost, the log knows what was on them.

## After a crash, read the log

When the database starts again, it goes through the log:

- Changes **with** a commit record are done again on any page that doesn't have them yet. This is called **redo**, or replay.
- Changes **without** a commit record don't count. The transaction never finished, so the database makes sure that none of it is visible.

Reading a log that goes back to the beginning would take far too long. So every few minutes, the database writes all changed pages to disk and notes how far it got. That's a **checkpoint**, and recovery starts at the last one.

In the lab, you can cut the power at any step you like, with and without a log.

```sandbox
type: db-wal-crash
```

The log is useful for more than crashes. Send it to a second machine and replay it there, and you have a live copy (lesson 12). Keep it together with a backup, and you can restore the data as it was at any moment, for example one minute before a mistake.

## What "saved" means depends on the database

| Database | When it reports success, by default |
|---|---|
| PostgreSQL, MySQL | The log is on disk |
| MongoDB | Most of the copies have the change |
| Redis | The change is in memory |

Redis saves a snapshot from time to time and can keep a log if you turn it on. That log is usually written once per second, so a crash can lose the last second. For a page counter that's fine. For payments it isn't. PostgreSQL and MySQL have settings that do the same thing for more speed, so check them before you rely on a promise.

## A transaction in code

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    stock INTEGER CHECK (stock >= 0));
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    customer TEXT);
  INSERT INTO products VALUES (1, 1);
`);

function order(customer) {
  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO orders (customer)
      VALUES (?)`).run(customer);
    db.exec(`
      UPDATE products
      SET stock = stock - 1`);
    db.exec('COMMIT');
    return 'saved';
  } catch (error) {
    db.exec('ROLLBACK');
    return error.message;
  }
}

order('Ana'); // saved
order('Ben');
// CHECK constraint failed: stock >= 0

db.prepare(
  'SELECT count(*) AS n FROM orders').get().n;
// 1
```

Ben's order was inserted *before* the stock check failed. The rollback removed it again, so there is one order and not two.

## What a rollback can't undo

A rollback undoes changes in the database and nothing else. An email that was sent stays sent, and a charged card stays charged. So do such things after `COMMIT`, not in the middle. Lesson 13 shows a reliable way.

And keep transactions short. Until yours ends, others may be waiting for the rows it changed. Never wait for a person or a slow website between `BEGIN` and `COMMIT`.

```quiz
title: All or nothing

# order
Put the steps of saving a change with a write-ahead log in order.
1. The change is added to the log
2. The page is changed in memory
3. The log is forced onto the disk at COMMIT
4. The database reports success
5. The page is written to disk
= The report comes after the log is safe and before the page is. The page can always be rebuilt from the log.

# pick
The power fails right after `COMMIT` reported success. The changed pages were still in memory. What happens after the restart?
- The change is lost, and the app has to repeat it | Then the report would have been a lie. The log was already on disk.
* The change is replayed from the log | The commit record is there, so the change counts.
- The database asks whether the change should be kept | It doesn't need to ask. The commit record answers that.

# pick
The power fails before `COMMIT`. Some of the changes are already in the log. What happens to them?
- They're replayed, since they're in the log | Without a commit record, they don't count.
- They stay half done until someone repairs them | That is what atomicity rules out.
* They have no effect | The transaction never finished, so it's as if it had never begun.

# pick
Between `BEGIN` and `COMMIT`, your code sends a confirmation email. Then the transaction fails. What now?
* The email is out, but the order doesn't exist | The rollback covers only the database.
- The email is called back | Nothing outside the database knows about the rollback.
- The database waits until the email has been read | It doesn't know that there was an email.
```
