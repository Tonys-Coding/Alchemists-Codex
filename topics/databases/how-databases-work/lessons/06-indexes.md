# 📍 Lesson 6 of 13 — Indexes

An **index** is an extra structure, stored next to a table, that keeps one or more columns in sorted order together with the addresses of the rows. It works like the index at the back of a book: a few extra pages that save you from reading all the others.

How much it saves is easy to measure. This is one customer's 24 orders, out of a million:

| | Pages read | Rows looked at |
|---|---|---|
| Without an index | 8,334 | 1,000,000 |
| With an index on `customer_id` | 30 | 24 |

Reading the whole table is called a **full scan** or *sequential scan*.

## A tree that is wide and flat

Nearly every index is a **B-tree**. (Most are a variant called B+ tree, but people say B-tree for both.) It has three kinds of pages:

- The **root** is where every search starts.
- **Branch** pages contain signposts: "up to 300 this way, from 300 to 600 that way".
- **Leaf** pages contain the sorted values, each with the address of its row. Every leaf also points to the next one.

It's flat because a page has room for hundreds of signposts. This is the real index on the million order IDs:

| Level | Pages | Entries on each page |
|---|---|---|
| Root | 1 | 10 |
| Branches | 10 | about 270 |
| Leaves | 2,733 | about 370 |

Three pages lead from the root to any of a million orders, and a fourth is the row itself. That's the `hit=4` from the last lesson. Ten times as many orders would still fit into three levels.

In the lab, you walk down such a tree and then make it grow.

```sandbox
type: db-btree-walk
```

## Sorted means more than findable

Since the leaves are in order and linked, one index answers several kinds of questions:

- **Exact:** `WHERE id = 742`
- **Range:** `WHERE id BETWEEN 400 AND 520`. Walk down once, then follow the leaves.
- **Sorted:** `ORDER BY id DESC LIMIT 5`. Start at the last leaf and read backward. Nothing has to be sorted.
- **Beginning of a text:** `WHERE name LIKE 'Cust%'`. The matches are next to each other. In PostgreSQL, this depends on the language settings of the database.

`LIKE '%omer'` gets no help. If you don't know how a word begins, a sorted list doesn't tell you where to look.

There is another kind, the **hash index**. A formula turns the value into the number of a bucket, and the entry is in that bucket. That's enough for `=`, but neighboring values end up in unrelated buckets, so ranges and sorting don't work. That's why B-trees are the default.

## Two columns, and why their order matters

An index can cover several columns:

```sql
CREATE INDEX ON orders
  (customer_id, placed_at);
```

It's sorted by customer first, and by date *within* each customer. Think of a phone book, sorted by last name and then by first name. "Every Smith" is easy, and so is "John Smith". "Everyone called John" is hopeless.

| Question | Pages read |
|---|---|
| Customer 4217's five newest orders | 8 |
| All orders of one day | 8,334 |

The second question has no customer, so the matching entries are scattered over the whole index. The database ignored the index and read the table instead.

A good rule: first the columns you compare with `=`, then the one you sort by or use a range on. An index on `(customer_id, placed_at)` also covers questions about `customer_id` alone, so you don't need a separate one for those.

## What an index costs

**Every write takes longer.** A new row has to be added to the table and to each index. Copying 300,000 orders into an empty table took 0.15 seconds without an index, 0.3 with one, and 1.4 with five.

**They need space.** The table with a million orders is 65 MB. The index on its ID takes 21 MB, and the one on customer and date 30 MB.

**They compete for the cache.** Pages of an index that nobody needs push out pages that somebody does.

So create an index because a real query needs it, not because one might.

## The index has to match the question

```sql
-- One customer's orders, newest first
CREATE INDEX ON orders
  (customer_id, placed_at DESC);

-- Only the few orders that are waiting.
-- It stays small, however many are sent.
CREATE INDEX ON orders (placed_at)
  WHERE status = 'waiting';

-- For WHERE lower(email) = '...'
CREATE INDEX ON customers
  (lower(email));
```

The second is a **partial index**. The third is an **expression index**, and it avoids a common trap: an index on `email` is sorted by the email as it was typed, so it can't help find `lower(email)`.

Primary keys and `UNIQUE` columns get an index automatically. Foreign keys don't in PostgreSQL, and that's one of the most common reasons for slow joins. MySQL's InnoDB creates them for you.

```quiz
title: Which index helps?

# pick
There is an index on `(country, city)`. Which question can't use it well?
- All customers in Portugal | The index is sorted by country first, so they're all together.
- All customers in Portugal who live in Lisbon | Both columns help, one after the other.
* All customers in any city called Springfield | Without a country, the matches are scattered over the whole index.

# guess
In a B-tree, each page points to about 300 pages below it, and each leaf holds about 300 entries. How many rows can three levels cover?
scale: 1000 to 10000000000 log
unit: rows
answer: 27000000
within: 4
= 300 × 300 × 300 is 27 million. Three pages are enough to find any one of them.

# pick
Why isn't it a good idea to put an index on every column?
- A table can have only one index | It can have many.
* Each one slows down every write and takes up space | An index that no query uses costs all that and gives nothing back.
- The database would read all of them for each query | It uses only the ones that help.

# pick
There's an index on `email`. This query still reads the whole table: `WHERE lower(email) = 'ana@new.test'`. Why?
- Indexes work only for numbers | Text can be sorted just as well.
- The index has to be rebuilt after each new row | It's updated along with every write.
* It's sorted by `email`, not by `lower(email)` | An index on the expression `lower(email)` would help.

# pick
back: 5
An index doesn't contain the whole row. What does it store to find it?
* The row's address: page number and place on the page | With that, one more page is enough to get the row.
- The number of milliseconds it takes to reach it | Nobody could know that in advance.
- A copy of the page the row is on | Then the index would be larger than the table.
```
