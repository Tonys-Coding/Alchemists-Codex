# 📍 Lesson 5 of 13 — How Data Sits on Disk

A table looks like a list of rows. On disk it's a list of **pages**, blocks of a fixed size, each holding as many rows as fit. A database never reads a single row. It reads the page that the row is on.

This one fact explains most of what makes a query fast or slow, so the next few lessons keep coming back to it.

## Every row has an address

| Database | Page size |
|---|---|
| SQLite | 4 kB |
| PostgreSQL | 8 kB |
| MySQL (InnoDB) | 16 kB |

PostgreSQL will show you where a row is. `ctid` is its address: the page number, then the place on that page. This is the real output for a table with 1,000,000 orders:

```text
SELECT ctid, id FROM orders ...

   ctid    |   id
-----------+--------
 (0,1)     |      1
 (0,120)   |    120
 (1,1)     |    121
 (4166,80) | 500000
```

Page 0 holds orders 1 to 120, and then page 1 begins. The whole table takes **8,334 pages**. Remember that number: "read every order" means "read 8,334 pages".

The same table is used for the real measurements in lessons 6 and 8.

## Why pages are what counts

A page has to be in memory before the database can look at it. If it isn't, it comes from disk, and that is a different world:

| Where the page is | Time to get it | If memory took 1 second |
|---|---|---|
| Memory | about 100 nanoseconds | 1 second |
| Solid-state drive | about 100 microseconds | 17 minutes |
| Hard disk | about 10 milliseconds | more than a day |

Comparing two numbers takes less than a nanosecond. So for the time a query takes, the work done *on* a page hardly matters. What matters is **how many pages it needs, and how many of them come from disk**.

## The cache

Every database keeps recently used pages in a part of memory called the **cache**. PostgreSQL calls it *shared buffers*, MySQL the *buffer pool*.

If a page is there, that's a **cache hit**. If not, it's a **miss**: the page is read from disk and kept. When the cache is full, a page that hasn't been used for a while has to make room. The simplest version of that rule is **LRU**, "least recently used".

This is why a query is often slow the first time and quick the second. It's also why an app can become slow quite suddenly as its data grows: as long as the busy pages fit into memory, everything is fine, and then one day they don't.

## Rows together, or columns together?

There's one more decision: which values share a page?

A **row store** keeps the values of one row together. A **column store** keeps the values of one column together.

```text
Row store
  page 1   1001 Ana  sent  $64
           1002 Ben  sent  $180 ...

Column store
  page 1   1001 1002 1003 1004 ...
  page 2   Ana Ben Ana Ben Dev ...
  page 3   $64 $180 $12 $24 ...
```

To show one order, the row store reads one page. The column store reads a page for every column and puts the row back together.

To find the average total, the row store reads all 8,334 pages, although it needs only one number per row. A column store reads just the totals. At 8 bytes each, a million of them fit on about 1,000 pages.

Column stores have a second advantage: similar values next to each other compress well. A million times the word `sent` shrinks to almost nothing.

Try both layouts in the lab. Each question needs certain values, and you decide which pages to load.

```sandbox
type: db-page-reader
```

## Two kinds of work

The two layouts belong to two kinds of work, and you'll meet their names everywhere:

| | OLTP | OLAP |
|---|---|---|
| Stands for | Online transaction processing | Online analytical processing |
| Typical | Many small reads and writes | A few huge questions |
| Example | Save an order, load a profile | Sales per region in the last five years |
| Layout | Row store | Column store |
| Databases | PostgreSQL, MySQL, SQLite | DuckDB, ClickHouse, BigQuery, Snowflake |

Many companies run one of each and copy the data from the first to the second, for example every night.

## Count the pages of your own query

PostgreSQL counts for you. Add `BUFFERS` when you ask for a query's plan:

```text
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE id = 500000;

 Index Scan using orders_pkey on orders
   Buffers: shared hit=4
```

`hit` counts pages found in the cache, and `read` counts pages that had to be fetched. Four pages instead of 8,334: the next lesson shows how.

Two habits follow from all this. Name the columns you need instead of writing `SELECT *`, especially in a column store, where every extra column means extra pages. And when you test a query, look at the pages and not only at the time, because on your own computer everything is in the cache already.

```quiz
title: Pages, cache, and layout

# guess
A table has 3,000,000 rows, and about 120 of them fit on a page. How many pages does reading the whole table take?
scale: 100 to 10000000 log
unit: pages
answer: 25000
within: 2
= 3,000,000 divided by 120 is 25,000. At 8 kB each, that's about 200 MB.

# pick
You run a query twice. The first run takes 900 ms, the second 20 ms. Nothing in the data changed. Why?
- The database saved the result and returned it again | Most databases don't keep results. They keep pages.
- The first run built an index | Indexes are only built when you ask for one.
* The pages were already in the cache the second time | The first run paid for the trips to the disk.

# pick
A report needs the sum of one column over 50 million rows. Why does a column store read so much less?
* It reads only the pages of that one column | A row store has the other columns on the same pages and has to read them too.
- It keeps the sum of every column ready | It really adds up the values. It just has fewer pages to read.
- It leaves out rows that look similar | No row is left out. Similar values are only stored in less space.

# pick
Which job suits a row store better?
- The average order total per month over ten years | That reads two columns of every row, which is what column stores are for.
* Loading one customer's profile to edit it | All its values are on one page, and the change goes back to one page.
- Counting how often each status occurs | That needs one column of the entire table.
```
