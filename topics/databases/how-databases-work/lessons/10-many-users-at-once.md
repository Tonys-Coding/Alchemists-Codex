# 📍 Lesson 10 of 13 — Many Users at Once

**Recap:** A transaction makes a group of changes all-or-nothing, even in a crash. But so far only one shopper was in the store. Now two of them reach for the last lamp in the same second.

## Definition & Framing

A **race condition** is a bug where the result depends on who happens to go first. Each person's steps are correct on their own. The trouble comes from how the steps **overlap**.

Picture two people sharing a kitchen whiteboard that says "1 egg left". Both read it. Both start cooking a one-egg cake. Both wipe the board and write "0". Nobody did anything silly, and yet one of them has no egg.

**Concurrency control** is the set of tools a database uses to stop this. There are two big ideas: **locks**, which make people wait, and **versions**, which let people keep reading while others write.

## Deep Explanation

### How the last lamp gets sold twice

This is the most common mistake in shop code. The app reads a number, does some thinking, and writes a new number back:

```diagram-sequence
Ana's checkout -> Database: how many lamps are left?
Database -> Ana's checkout: 1
Ben's checkout -> Database: how many lamps are left?
Database -> Ben's checkout: 1
Ana's checkout -> Database: set stock to 0, save my order
Ben's checkout -> Database: set stock to 0, save my order
caption: Two orders and one lamp. Ben acted on a number that was already out of date.
```

This is called a **lost update**. Notice that a transaction alone doesn't fix it. Each checkout is complete and all-or-nothing, and the result is still wrong.

### Fix 1: let the database do the arithmetic

Often the best fix is to stop reading first. Put the check and the change in **one statement**:

```sql
UPDATE products
SET    stock = stock - 1
WHERE  id = 1 AND stock > 0;
```

The database lets only one change at a time touch a row. Ana's update runs first and leaves 0. Ben's update waits a moment, looks at the row again, finds that `stock > 0` is no longer true, and changes **0 rows**. Your code checks that number and tells Ben the lamp is sold out.

### Fix 2: lock the row while you think

Sometimes you need to read, decide something in code, and then write. In that case, take a **lock**. A lock is a claim on some data that makes others wait.

```sql
BEGIN;
SELECT stock FROM products WHERE id = 1 FOR UPDATE;   -- "this row is mine for now"
-- your code decides what to do
UPDATE products SET stock = stock - 1 WHERE id = 1;
COMMIT;                                               -- the lock is released
```

Ben's `SELECT ... FOR UPDATE` waits until Ana commits, and then he reads the **new** number, 0. A **shared** lock lets several people read at once. An **exclusive** lock, like this one, lets in just one.

Assuming there will be a clash and locking first is called **pessimistic**. The alternative is **optimistic**: don't lock, but check at the end that nothing changed. Usually each row has a `version` number, and you write `WHERE id = 1 AND version = 7`. If somebody got there first, zero rows change and you try again. Optimistic suits data that rarely clashes, such as editing a profile. Pessimistic suits data that everyone wants at once.

### Deadlock: when both sides wait forever

Locks bring a new danger. Ana's order has a lamp and a mug. Ben's has a mug and a lamp.

1. Ana locks the **lamp**.
2. Ben locks the **mug**.
3. Ana needs the mug, so she waits for Ben.
4. Ben needs the lamp, so he waits for Ana.

Neither can ever continue. That is a **deadlock**.

![A deadlock: two processes each hold one resource and wait for the other's (Wikimedia Commons, Free Art License)](assets/wikimedia/process-deadlock.svg)

> **How to read this diagram:** P1 and P2 are two transactions, and R1 and R2 are two rows. Follow the arrows and you go around in a circle: each transaction holds one row and wants the one the other is holding. A circle of waiting means nobody can move. Remove any one arrow and the problem is gone.

Databases watch for these circles. When they find one, they cancel one transaction so the other can finish. PostgreSQL reports `ERROR: deadlock detected`. Two habits deal with it:

- **Always lock things in the same order**, such as lowest product ID first. Then a circle can't form.
- **Be ready to try again.** A cancelled transaction did nothing wrong. Running it again normally works.

### Versions: readers don't have to wait

If every reader had to lock what it reads, one long report could block every checkout. Most modern databases avoid that by keeping **several versions of a row** for a while. The name for this is **multiversion concurrency control**, or MVCC.

When Ana changes the stock from 5 to 4, the database doesn't destroy the 5. It adds a new version that says 4. A report that started earlier keeps seeing 5, and anyone who starts later sees 4. Each one works from a **snapshot**, a consistent picture of the data at one moment.

![Two versions of one row: an earlier reader sees stock 5 while a later reader sees stock 4](assets/row-versions.svg)

> **How to read this diagram:** One product row has two versions, an old one and a new one. The report on the left started before the change, so its snapshot points to the old version. The page on the right started after the change, so it sees the new one. Neither waited for the other.

This gives a very useful rule: **readers don't block writers, and writers don't block readers.** Two *writers* on the same row still have to take turns.

Old versions pile up, so they have to be cleaned away once nobody needs them. In PostgreSQL that job is called **VACUUM**, and it normally runs by itself. This is one reason a transaction left open for hours is harmful: the database has to keep every old version it might still ask for.

### How different databases handle it

| Database | Writers | Readers during a write |
|---|---|---|
| PostgreSQL | Take turns on each row | See an older version |
| MySQL (InnoDB) | Take turns on each row | See an older version |
| SQLite | One writer for the whole database | See an older version in WAL mode |
| MongoDB | Clashes on a document are detected and tried again | See an older version |
| Redis | Runs commands one at a time | Wait their very short turn |

## Interactive Sandbox Lab

```sandbox
type: db-last-item
title: Live Lab — Two Shoppers, One Lamp
prompt: You control the timing. Move Ana and Ben forward one step at a time and try to sell the last lamp twice. Then see whether the safer versions can be broken too.
```

## Real-World Code Snippet

Here is a safe checkout for a cart with several items, written for PostgreSQL. It applies both habits: a fixed order, and one statement per change.

```js
export async function checkout(client, customerId, cart) {
  // Always the same order, so two carts can never wait for each other in a circle.
  const items = [...cart].sort((a, b) => a.productId - b.productId);

  await client.query('BEGIN');
  try {
    const { rows } = await client.query(
      'INSERT INTO orders (customer_id) VALUES ($1) RETURNING id',
      [customerId]
    );
    for (const { productId, quantity } of items) {
      // The check and the change happen in one step.
      const taken = await client.query(
        `UPDATE products SET stock = stock - $2
         WHERE id = $1 AND stock >= $2
         RETURNING price`,
        [productId, quantity]
      );
      if (taken.rowCount === 0) throw new Error(`Product ${productId} is sold out`);

      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price_each)
         VALUES ($1, $2, $3, $4)`,
        [rows[0].id, productId, quantity, taken.rows[0].price]
      );
    }
    await client.query('COMMIT');
    return rows[0].id;
  } catch (error) {
    await client.query('ROLLBACK'); // the order and any stock already taken are undone
    throw error;
  }
}
```

If the third item is sold out, the first two go back on the shelf automatically. That is the transaction from Lesson 9 working together with the row locks from this one.

## Gotchas / Common Misconceptions

- **"It's in a transaction, so it's safe."** A transaction by itself doesn't stop a lost update at most databases' default settings. The next lesson explains exactly what those settings promise.
- **"It has never happened to us."** Races depend on timing. They hide during testing and appear on your busiest day, when more people overlap.
- **Holding a lock while calling another service.** If the card company takes ten seconds to answer, everyone who wants that row waits ten seconds. Do slow work before or after the transaction.

## Active Recall Check

1. Two checkouts both read "1 lamp left" and both sell it. Why doesn't wrapping each one in a transaction fix that, and what does?
2. How does a deadlock happen, and what simple habit prevents it?

## Model Answer

1. A transaction makes each checkout **all-or-nothing**, but both still acted on the same old number. The fix is to join the check and the change: use one `UPDATE ... WHERE stock > 0` and look at how many rows changed, or lock the row with `SELECT ... FOR UPDATE` before reading it, so the second shopper waits and sees the new number.
2. Two transactions each **hold a lock the other needs**, so both wait forever. Taking locks **in the same order every time**, such as lowest product ID first, means a circle can't form. You should also be ready to run a cancelled transaction again.
