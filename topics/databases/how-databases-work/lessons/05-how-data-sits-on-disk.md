# 📍 Lesson 5 of 13 — How Data Sits on Disk

**Recap:** So far you have described *what* you want and let the database find it. Now we look underneath. Where do the rows actually live, and why does the same question take a blink one day and a minute the next?

## Definition & Framing

A database keeps its data on disk in fixed-size blocks called **pages**. A page is the smallest amount it reads or writes at once. To read one row, the database loads the whole page that row sits on.

Imagine a warehouse where nothing leaves in single items. You can only request a full crate. If the three things you need are in one crate, that's one trip. If they are in three crates, that's three trips. **Most of making a database fast is reading fewer crates.**

## Deep Explanation

### Pages

The size depends on the database, but the idea is the same everywhere:

| Database | Default page size |
|---|---|
| SQLite | 4 kB |
| PostgreSQL | 8 kB |
| MySQL (InnoDB) | 16 kB |

For this course, a test store with **1,000,000 orders** was loaded into PostgreSQL. The orders filled **8,334 pages**, or about 120 orders per page. So "read every order" really means "read 8,334 pages". Keep that number in mind. It comes back in the next few lessons.

### Why disk trips matter

Computers have several places to keep data, and they are wildly different in speed. These are rough figures, and real hardware varies:

| Where the data is | Time to fetch | If memory took one second |
|---|---|---|
| Memory (RAM) | about 100 nanoseconds | 1 second |
| Solid-state drive | about 100 microseconds | about 17 minutes |
| Spinning hard disk | about 10 milliseconds | more than a day |

![The computer memory hierarchy: small and fast at the top, large and slow at the bottom (Wikimedia Commons, public domain)](assets/wikimedia/memory-hierarchy.svg)

> **How to read this diagram:** The top of the pyramid is small, very fast, and very expensive. Each level down is bigger, slower, and cheaper. "Power off" on the lower levels means the data is still there after a restart. A database lives in two of these levels at once: it works in memory, but it must keep its data on a level that survives losing power.

### The cache: keeping useful pages close

Because memory is so much faster, every database keeps recently used pages there. This area is a **cache**. PostgreSQL calls it *shared buffers*, and MySQL calls it the *buffer pool*.

When you ask for a row, the database checks the cache first. If the page is there, that is a **cache hit** and no disk is involved. If not, that is a **miss**. The page is read from disk and kept, and a page nobody has used lately is dropped to make room.

```diagram-flow
Query needs a page -> Is it in the cache? -> Yes: use it now -> No: read it from disk, then keep it
caption: Every page request goes through the cache first.
```

This explains a common mystery. A query is slow the first time and fast the second time, because the first run paid for the disk trips. It also explains why an app can slow down suddenly as it grows. While the busy data fits in memory, everything feels quick. Once it no longer fits, many requests start going to disk.

### Rows together, or columns together?

There is one more choice: what goes *next to* what on a page.

A **row store** keeps all the details of one order side by side. A **column store** keeps all the values of one column side by side.

```text
Row store       page 1:  1001 Ana  shipped $64 | 1002 Ben shipped $180 | 1003 Ana ...
Column store    page 1:  1001 1002 1003 1004 1005 ...        (order numbers)
                page 2:  Ana Ben Ana Ben Dev ...             (customers)
                page 3:  $64 $180 $12 $24 $40 ...            (totals)
```

Now ask two different questions:

- **"Show me order 1001."** The row store reads one page. The column store has to visit a page for every column and put the row back together.
- **"What is the average order total?"** The row store reads every page, dragging along names and addresses it doesn't need. The column store reads only the totals.

Column stores have a second advantage. Values in one column look alike, so they compress very well. A million rows that say "shipped" can shrink to almost nothing.

```diagram-compare
CARD: Row store | Loads or saves one whole record quickly | Suits checkouts, accounts, and most apps | PostgreSQL, MySQL, SQLite
CARD: Column store | Reads a few columns across millions of rows | Suits reports and dashboards | DuckDB, ClickHouse, BigQuery, Snowflake
caption: Neither is better. They are built for different questions.
```

People use two old names for these kinds of work. **OLTP**, or online transaction processing, means many small reads and writes, such as orders being placed. **OLAP**, or online analytical processing, means a few huge questions, such as last year's sales by region. Row stores suit OLTP, and column stores suit OLAP. Many companies run one of each and copy data from the first to the second.

## Interactive Sandbox Lab

```sandbox
type: db-page-reader
title: Live Lab — Count the Pages
prompt: Choose a layout and a question, then run it. Each square is one page. Try the same question twice, then switch the layout and compare.
```

## Real-World Code Snippet

You can see pages for yourself. SQLite reports its page size and how many pages it uses:

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE orders (
    id          INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    status      TEXT    NOT NULL,
    total_cents INTEGER NOT NULL,
    address     TEXT    NOT NULL
  ) STRICT
`);

const add = db.prepare(
  'INSERT INTO orders (customer_id, status, total_cents, address) VALUES (?, ?, ?, ?)'
);
db.exec('BEGIN'); // one transaction for all the inserts, which is far faster
for (let i = 1; i <= 100_000; i += 1) {
  add.run(i % 5000, 'shipped', 500 + (i % 20000), `${i} Market Street, Lisbon`);
}
db.exec('COMMIT');

const { page_size } = db.prepare('PRAGMA page_size').get();
const { page_count } = db.prepare('PRAGMA page_count').get();
console.log(page_size, page_count, Math.round(100_000 / page_count));
// 4096 1231 81    → 4 kB pages, 1,231 of them, about 81 orders on each
```

PostgreSQL can tell you where each page came from. Add `BUFFERS` when you ask it to explain a query:

```text
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE id = 500000;

 Index Scan using orders_pkey on orders  (actual rows=1 loops=1)
   Buffers: shared hit=3 read=4
```

`hit=3` means three pages were already in PostgreSQL's cache. `read=4` means four had to be fetched. Seven pages is a long way from 8,334, and Lesson 6 explains how it managed that.

## Gotchas / Common Misconceptions

- **"Asking for every column is harmless."** `SELECT *` fetches all of them, including ones you never show. In a column store it throws away the main benefit. Ask only for what you need.
- **"It was fast when I tested it."** Your test data probably fit in memory, and you may have run the query twice. Test with realistic amounts of data, and look at pages read as well as time.
- **"More memory always fixes it."** Memory helps repeated work. A query that reads the whole table still has to look at every page, wherever those pages are. PostgreSQL even limits how much of its cache one big scan may use, so a report can't push out everything else.

## Active Recall Check

1. A report averages one column across 50 million orders. Why would a column store read far less data than a row store for this question?
2. The same query took two seconds the first time and a fraction of that the second time. Nothing in the data changed. What is the most likely reason?

## Model Answer

1. A row store keeps whole orders together on each page, so it has to read **every page of the table** and skip the parts it doesn't need. A column store keeps that one column's values **side by side**, so it reads only those pages. Similar values also compress well, which shrinks them further.
2. The first run read its pages from **disk**, and the database kept them in its **cache**. The second run found those pages already in memory. If the cache were full of other work, or the server restarted, the query would be slow again.
