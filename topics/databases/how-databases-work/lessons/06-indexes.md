# 📍 Lesson 6 of 13 — Indexes

**Recap:** Data sits in pages, and reading fewer pages is the key to speed. Reading a whole table to find a few rows is the slowest way there is. An index is how you avoid it.

## Definition & Framing

An **index** is an extra structure, kept beside a table, that tells the database where to find rows by a chosen value.

It works like the index at the back of a textbook. To find "photosynthesis", you don't read all 600 pages. You turn to the back, where the topics are in alphabetical order, and it says "page 212". The index takes up a few extra pages, and someone has to update it when the book changes. In return, finding things becomes quick.

## Deep Explanation

### What it saves

Back to the test store with 1,000,000 orders. The question is "show me customer 4217's orders". There are 24 of them. These are the real page counts from PostgreSQL:

| | Pages read | Rows looked at |
|---|---|---|
| Without an index | 8,334 | 1,000,000 |
| With an index on `customer_id` | 30 | 24 |

Reading the whole table is called a **full scan**, or *sequential scan*. It isn't always bad, as Lesson 8 will show. Reading a million rows to keep 24 is.

### How a B-tree finds things

Most indexes are **B-trees**. More exactly, most databases use a close variation called a B+ tree. It stays sorted, and it is shaped like a very wide, very short upside-down tree.

Say you want order 742. You start at the top page, called the **root**. It doesn't hold the answer. It holds signposts: "below 300, go left; 300 to 600, go to the middle; above 600, go right". You follow one signpost to the next page, which narrows it down again. A few hops later you reach a **leaf** page at the bottom, where the real entries are. The entry for 742 tells you where that row is stored.

![A small B+ tree: signposts at the top, sorted entries linked together at the bottom (Wikimedia Commons, CC BY 3.0, by Grundprinzip)](assets/wikimedia/bplus-tree.png)

> **How to read this diagram:** Start at the top box, which holds 3 and 5. To find 4, notice that it falls between 3 and 5, so follow the middle arrow. The box below holds 3 and 4, and each has a pointer (d3, d4) to the real data. The red squares link each bottom box to the next one, so reading "everything from 3 to 6" is just a walk to the right.

Why is it so quick? Each page holds **hundreds** of signposts, so every hop throws away almost everything. In our test store, the index on order ID covers a million orders and is only **three levels** deep. Ten times more data would add one level at most.

### Sorted order gives you more than lookups

Because the leaves are in order, one B-tree index can answer several kinds of question:

- **Exact:** `WHERE id = 742`
- **Range:** `WHERE placed_at >= '2026-03-01'`
- **Sorting:** `ORDER BY placed_at DESC LIMIT 10`, by reading from the end with no sorting at all

A **hash index** is a different design. It runs the value through a formula that gives a bucket number, then goes straight to that bucket. It is good for exact matches. It can't do ranges or sorting, because neighboring values land in unrelated buckets. That is why B-trees are the default nearly everywhere.

![A hash table: a function turns each name into a bucket number (Wikimedia Commons, CC BY-SA 3.0, by Jorge Stolfi)](assets/wikimedia/hash-table.svg)

> **How to read this diagram:** Each name on the left goes through the hash function in the middle and comes out as a bucket number. "John Smith" always lands in bucket 02, so finding that entry takes one step. But "names from J to L" are scattered over many buckets, so a range question gets no help.

### Indexes on more than one column

An index can cover several columns, such as `(customer_id, placed_at)`. **The order of the columns matters.** Think of a phone book sorted by last name, then first name. Finding every "Smith" is easy. Finding "Smith, John" is easier still. Finding everyone named "John" is hopeless, because the Johns are spread through the whole book.

| Question | Can it use `(customer_id, placed_at)`? |
|---|---|
| One customer's orders | Yes |
| One customer's orders in March | Yes, using both columns |
| One customer's newest five orders | Yes, already in the right order |
| Everyone's orders in March | Not efficiently: the first column is missing |

A good rule is to put columns you match exactly first, and the column you sort or range over last. Some newer databases can partly work around a missing first column. PostgreSQL 18 and MySQL 8 both have a feature called *skip scan*. It helps mainly when that first column has only a few different values, so don't design around it.

### What an index costs

Indexes aren't free:

- **Every write does more work.** Adding one order to a table with five indexes means updating six structures.
- **They take up space.** A heavily indexed table can have indexes larger than the table itself.
- **They compete for the cache.** An index nobody uses still has to be updated, and that pushes useful pages out of memory.

So add an index because a real query needs it. "Just in case" is a poor reason.

## Interactive Sandbox Lab

```sandbox
type: db-btree-walk
title: Live Lab — Walk Down a B-Tree
prompt: Find an order with a full scan, then with the index, and compare the work. Then add orders until a page overflows and splits.
```

## Real-World Code Snippet

These are the indexes the store needs, with the question each one answers:

```sql
-- The order history page: one customer's orders, newest first.
CREATE INDEX orders_customer_placed_idx ON orders (customer_id, placed_at DESC);

-- Primary keys and UNIQUE columns already get an index automatically.
-- Foreign keys don't in PostgreSQL, so add one if you join or delete by them.
-- (MySQL's InnoDB creates that one for you.)
CREATE INDEX order_items_product_idx ON order_items (product_id);

-- Partial index: only the few orders still waiting to ship.
-- It stays tiny however many shipped orders pile up. (PostgreSQL and SQLite)
CREATE INDEX orders_waiting_idx ON orders (placed_at) WHERE status = 'waiting';

-- Expression index: people type their email in any mix of capitals.
CREATE INDEX customers_email_lower_idx ON customers (lower(email));
SELECT id, name FROM customers WHERE lower(email) = lower('Ana@Shop.test');
```

The last pair shows a common trap. An index on `email` is sorted by the email exactly as it is stored. If the query asks about `lower(email)`, that index can't help, because the database would have to work out `lower()` for every row. The index has to match the question.

## Gotchas / Common Misconceptions

- **"I added an index, so the query uses it."** The database decides. If most rows match, reading the whole table is cheaper, and it will ignore your index. Lesson 8 shows how to check.
- **Searching the middle of text.** `LIKE 'lamp%'` can use a sorted index in many setups. `LIKE '%lamp%'` can't, because you don't know what the word starts with. Use a text search feature for that.
- **Two indexes that do the same job.** If you have `(customer_id, placed_at)`, a separate index on `(customer_id)` alone is usually unnecessary.

## Active Recall Check

1. You have an index on `(customer_id, placed_at)`. Why does it help "one customer's orders in March" but do little for "all orders in March"?
2. If indexes make reading so much faster, why not put one on every column?

## Model Answer

1. The index is sorted by **customer first**, and by date only within each customer. For one customer, all the entries sit together and are already in date order. For all orders in March, the matching entries are scattered across every customer, so the database can't jump to one place and read.
2. Every index has to be **updated on each write**, takes up **disk space**, and competes for the **cache**. An index that no query uses costs all of that and gives nothing back. Add indexes for questions you really ask.
