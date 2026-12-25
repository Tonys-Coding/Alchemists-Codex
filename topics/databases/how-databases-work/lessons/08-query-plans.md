# 📍 Lesson 8 of 13 — Query Plans

**Quick Recall (from Lessons 5–7):**
1. *Why does a database read more than the one row you asked for?* → It reads whole pages, and the row sits on one of them.
2. *Which questions can an index on `(customer_id, placed_at)` answer well?* → One customer's orders, with or without a date range.

**Recap:** You now know the ways a database can find data: scan everything, or walk an index. But you never tell it which to use. So who decides, and how can you see the decision?

## Definition & Framing

A **query plan** is the list of steps a database chooses for answering your query. The part that chooses is the **query planner**, also called the optimizer.

It works like a map app. You give the destination. The app knows several routes, estimates how long each will take, and picks the one that looks quickest. It relies on what it knows about traffic. **If its traffic data is old, it can confidently send you down the wrong road.** Planners fail in the same way.

## Deep Explanation

### How the planner decides

The planner has no idea how long anything will take until it runs. So it **estimates**, using **statistics** it collected about each table: how many rows there are, how many different values a column has, and which values are most common.

From those it guesses how many rows each step will produce. Then it gives each possible route a **cost**, which is a made-up unit for "amount of work". The lowest total wins.

### Reading your first plan

Put `EXPLAIN` in front of a query to see the plan. Add `ANALYZE` to run it as well and show what really happened. This is real output from the test store with 1,000,000 orders, before it had an index:

```text
EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 4217;

 Seq Scan on orders  (cost=0.00..20834.00 rows=21) (actual rows=24)
   Filter: (customer_id = 4217)
   Rows Removed by Filter: 999976
```

Take it one piece at a time:

- **`Seq Scan`** is a sequential scan. It reads the whole table.
- **`cost=...20834`** is the estimated work.
- **`rows=21`** is how many rows the planner *expected*. **`actual rows=24`** is how many it *got*. Those are close, so the planner understood the data.
- **`Rows Removed by Filter: 999976`** is the alarm. It read a million rows and threw nearly all of them away.

Here is the same query after adding an index on `customer_id`:

```text
 Bitmap Heap Scan on orders  (cost=4.59..85.69 rows=21) (actual rows=24)
   ->  Bitmap Index Scan on orders_customer_id_idx  (actual rows=24)
         Index Cond: (customer_id = 4217)
```

The estimated cost fell from 20,834 to 86. A *bitmap* scan is PostgreSQL's way of collecting all the matching locations from the index first, then visiting each table page once.

### Plans are trees, so read from the inside out

A bigger query has steps inside steps. The most indented lines run first and pass their rows up to the line above.

![A query plan drawn as a tree: two table scans feed a hash join, which feeds a grouping step](assets/plan-tree.svg)

> **How to read this diagram:** Start at the bottom, where two scans read the tables. The customers scan keeps only the 12,500 people in Lisbon. The hash join in the middle matches orders to those customers. The top box adds up the totals. The row counts beside the arrows show where the work is: one million rows go in, and 12,500 come out.

### Three ways to join

When a query combines two tables, the planner has three main methods. Imagine matching a guest list to a pile of coats.

| Method | How it works | Good when |
|---|---|---|
| **Nested loop** | For each guest, go and look for their coat | One side is small and the other has an index |
| **Hash join** | Lay the coats out by name tag, then hand them over as guests arrive | Both sides are large |
| **Merge join** | Line up guests and coats in the same order and walk along both | Both are already sorted |

In the test store, loading one customer's orders used a nested loop. Totaling all of Lisbon's orders used a hash join. Same tables, different questions, different methods.

### Why it may ignore your index

Suppose 999,000 of the million orders have the status `shipped`. An index on `status` would mean hopping between index and table for almost every row. Reading the table straight through is less work, so the planner does exactly that. In the test store, `status = 'shipped'` used a full scan and `status = 'refunded'`, with about 1,000 matches, used the index. **An ignored index is often the right decision.**

### When the planner gets it wrong

The planner trusts its statistics, and statistics go stale. In another test, a table of 200,000 jobs had only 200 waiting. Then two thirds of all the jobs were switched to waiting, and the same question was asked again:

```text
 Index Scan using jobs_state_idx on jobs  (rows=367) (actual rows=133400)
```

It expected 367 rows and got 133,400. A guess that far off can lead to a poor choice, especially in a query with several joins, because every later step builds on it. Databases normally refresh statistics on their own, but a big sudden change can get ahead of them. In PostgreSQL, `ANALYZE jobs;` refreshes them right away.

So when a query is slow, compare **estimated rows** with **actual rows** first. If they are far apart, suspect the statistics. If they are close and the query is still slow, look for a missing index.

### Every database has this

| Database | Command | Reads everything | Uses an index |
|---|---|---|---|
| PostgreSQL | `EXPLAIN ANALYZE` | `Seq Scan` | `Index Scan`, `Bitmap Index Scan` |
| MySQL | `EXPLAIN` | `type: ALL` | `type: ref` or `range` |
| SQLite | `EXPLAIN QUERY PLAN` | `SCAN` | `SEARCH ... USING INDEX` |
| MongoDB | `.explain('executionStats')` | `COLLSCAN` | `IXSCAN` |

## Interactive Sandbox Lab

```sandbox
type: db-query-planner
title: Live Lab — Think Like the Planner
prompt: Change how many orders match and see which route looks cheaper. Then change the data without refreshing the statistics and watch the planner choose badly.
```

## Real-World Code Snippet

Here is a routine for a slow page, in the order you would run it on PostgreSQL:

```sql
-- 1. See what really happens. ANALYZE runs the query, so be careful with writes.
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, total FROM orders WHERE customer_id = 4217 ORDER BY placed_at DESC LIMIT 5;

-- 2. Are the row estimates far from the actual rows? Refresh the statistics.
ANALYZE orders;

-- 3. Is it reading everything to keep a little? Add the index this question needs.
--    CONCURRENTLY builds it without blocking new orders while it works.
CREATE INDEX CONCURRENTLY orders_customer_placed_idx ON orders (customer_id, placed_at);

-- 4. Run step 1 again. In the test store the plan became:
--    Limit
--      ->  Index Scan Backward using orders_customer_placed_idx on orders
--            Index Cond: (customer_id = 4217)
```

That last plan doesn't have a sorting step at all. The index is already in date order, so the database reads the last five entries backward and stops.

## Gotchas / Common Misconceptions

- **`EXPLAIN ANALYZE` really runs the query.** `EXPLAIN ANALYZE DELETE ...` deletes the rows. Use plain `EXPLAIN` for that, or wrap it in a transaction and roll it back.
- **"A sequential scan is always bad."** For a small table, or when most rows match, it is the fastest route.
- **"It's fast on my laptop."** The planner chooses by table size and statistics. With 50 test rows it may pick a completely different plan than it would with 50 million.

## Active Recall Check

1. You add an index on `status`, but the database keeps scanning the whole table for `status = 'shipped'`. Give a good reason why it might be right.
2. A plan says it expected 367 rows and got 133,400. What does that tell you, and what would you do first?

## Model Answer

1. Probably **most rows match**. Using the index would mean looking up nearly every row one at a time, going back and forth between index and table. Reading the table straight through is less work. The index would still help for a rare status, such as `refunded`.
2. The planner's **statistics are out of date** or don't describe the data well, so its choice was based on a bad guess. Refresh them first, with `ANALYZE` in PostgreSQL, and then look at the plan again before adding indexes or rewriting the query.
