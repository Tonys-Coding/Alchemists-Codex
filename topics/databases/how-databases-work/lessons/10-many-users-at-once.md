# 📍 Lesson 10 of 13 — Many Users at Once

A database serves many transactions at the same time. As long as they touch different rows, nothing special happens. When two of them want the same row, the result can depend on which one is a millisecond faster. That's a **race condition**.

A database has two tools against it: **locks**, which make others wait, and **versions**, which let them look at an older state.

## The lost update

This is the most common race. A program reads a number, calculates a new one, and writes it back. Two of them do it at the same time, with one lamp in stock:

```diagram-sequence
Ana -> Database: How many are left?
Database -> Ana: 1
Ben -> Database: How many are left?
Database -> Ben: 1
Ana -> Database: Set stock to 0, save my order
Ben -> Database: Set stock to 0, save my order
caption: Two orders for one lamp
```

Ben decided with a number that was no longer true. This is called a **lost update**. A transaction alone doesn't prevent it: each of the two did everything completely, and the result is still wrong.

## Fix 1: check and change in one statement

```sql
UPDATE products
SET    stock = stock - 1
WHERE  id = 1 AND stock > 0;
```

Only one transaction at a time can change a row. The first one makes it 0. The second waits, looks at the row again, finds that `stock > 0` is no longer true, and changes **0 rows**. Your code reads that number and knows that the lamp is sold out.

This is the best fix whenever the new value can be calculated in SQL.

## Fix 2: lock the row while you decide

Sometimes your code has to look at the value first. Then lock the row as you read it:

```sql
BEGIN;
SELECT stock FROM products
WHERE  id = 1 FOR UPDATE;
-- decide in your code
UPDATE products SET stock = stock - 1
WHERE  id = 1;
COMMIT;  -- the lock is released here
```

A **lock** is a claim on a row. A second `FOR UPDATE` on the same row waits until the first transaction ends, and then it reads the *new* value.

| | Another shared lock | Another exclusive lock |
|---|---|---|
| **Shared lock**, for reading | Allowed | Waits |
| **Exclusive lock**, for changing | Waits | Waits |

Locking first is called **pessimistic**, because it expects a clash. The **optimistic** way doesn't lock. It gives every row a version number and checks at the end whether it's still the same: `WHERE id = 1 AND version = 7`. If no row was changed, someone else was faster, and you start again. That works well when clashes are rare.

## Deadlocks

Locks bring a new danger. Transaction A locks the lamp and then needs the mug. Transaction B has locked the mug and then needs the lamp. Each waits for the other, and neither can ever go on. That's a **deadlock**.

Databases look for such circles and break them by cancelling one of the two:

```text
ERROR:  deadlock detected
```

Two habits deal with it:

- **Lock in the same order everywhere**, for example by ascending ID. Then a circle can't form.
- **Be ready to repeat a transaction.** The cancelled one did nothing wrong. A second try nearly always works.

In the lab, you decide who takes the next step.

```sandbox
type: db-last-item
```

## Versions: readers don't have to wait

If every reader needed a lock, one long report would block every write. Most databases avoid that by keeping several versions of a row. This is **multiversion concurrency control**, or **MVCC**.

You can watch PostgreSQL do it. `ctid` is the row's address from lesson 5, and `xmin` is the number of the transaction that wrote it:

```text
SELECT ctid, xmin, stock FROM products
WHERE id = 1;

 ctid  | xmin | stock
 (0,1) |  789 |     5

UPDATE products SET stock = 4
WHERE id = 1;

 ctid  | xmin | stock
 (0,3) |  792 |     4
```

The `UPDATE` didn't overwrite the row. It wrote a new one at a new address, and the old one is still on the page. A transaction that began earlier keeps seeing 5. One that begins now sees 4. Each has its own **snapshot**, a view of the data at one moment.

So **readers don't block writers, and writers don't block readers**. Only two *writers* of the same row have to take turns.

Old versions have to be removed once nobody can see them anymore. In PostgreSQL that's the job of **`VACUUM`**, which runs by itself. It can't remove a version that some open transaction might still need, and that's why a transaction left open for hours is a problem for everyone.

## Who does what

| Database | Two writers | Readers during a write |
|---|---|---|
| PostgreSQL, MySQL (InnoDB) | Take turns on each row | See an older version |
| SQLite | Take turns on the whole database | See an older version in WAL mode |
| MongoDB | Clash on a document, and one repeats | See an older version |
| Redis | Commands run one after the other | Wait for a moment |

Locks are held until the transaction ends. If yours calls a slow web service in the middle, everyone who wants the same row waits for that service.

```quiz
title: Two at the same time

# pick
Two transactions run this at the same moment: read `stock`, subtract 1 in the app, write it back. Both are complete and correct. Stock was 5. What is it now?
- 3 | It would be if one had waited for the other.
* 4 | Both read 5 and both wrote 4. One of the updates is lost.
- 5 | At least one of them was saved.

# line
This is meant to be safe for the last item. Which line lets it go wrong?
| BEGIN;
> SELECT stock FROM products WHERE id = 1;
| -- the app checks that stock > 0
| UPDATE products SET stock = stock - 1 WHERE id = 1;
| COMMIT;
= Without `FOR UPDATE`, another transaction can read the same number before this one writes.

# pick
One part of an app locks the account first and then the order. Another part locks the order first and then the account. What will happen sooner or later?
* A deadlock | Each holds what the other needs. If both used the same order, it couldn't happen.
- A lost update | Both take locks, so neither works with an old value.
- Nothing, because the locks are on different tables | The circle is formed by who waits for whom, whatever the tables are.

# pick
A report runs for ten minutes and reads every product. Can someone change a price in the meantime?
- No, the rows are locked until the report ends | Plain reads don't lock rows in a database with MVCC.
- Yes, and the report sees the new price from then on | One statement sees a single snapshot, from start to end.
* Yes, and the report still sees the old price | The change creates a new version, and the report's snapshot shows the old one.

# pick
back: 9
A transaction is waiting for a lock. When will it get it?
- As soon as the other one has finished its `UPDATE` | The lock stays, because that change could still be rolled back.
* When the other one commits or rolls back | Only then is it certain which value counts.
- After a fixed time of one second | You can set a limit, but by default it waits as long as it takes.
```
