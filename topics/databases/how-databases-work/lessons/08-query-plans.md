# 📍 Lesson 8 of 13 — Query Plans

A query says what you want. A **query plan** is the list of steps the database chose to get it. The part that chooses is the **query planner**, also called the optimizer.

Reading a plan is the most useful skill for fixing a slow query, because it tells you what the database really did.

## Choosing a route before knowing the way

The planner can't try every route to see which is fastest. It has to **estimate**, and it uses **statistics** that the database collects about each table: how many rows there are, how many different values a column has, and which ones are common.

From these it works out how many rows each step will return. Then it gives each route a **cost**, a number that stands for the amount of work, mostly pages. The route with the lowest cost wins.

## Reading a plan

Put `EXPLAIN` before a query to see its plan. Add `ANALYZE` to run it as well and see what really happened. This is PostgreSQL's real output for the table with a million orders, without an index:

```text
EXPLAIN ANALYZE
SELECT * FROM orders
WHERE customer_id = 4217;

Seq Scan on orders
  (cost=0.00..20834.00 rows=21)
  (actual rows=24)
  Filter: (customer_id = 4217)
  Rows Removed by Filter: 999976
```

- **`Seq Scan`** is a full scan. It reads the whole table.
- **`cost=…20834`** is the estimated work. The number has no unit. It's only good for comparing.
- **`rows=21`** is how many rows the planner expected, and **`actual rows=24`** is how many there were. That's close, so it understood the data well.
- **`Rows Removed by Filter: 999976`** is the problem. It read a million rows and threw nearly all of them away.

After `CREATE INDEX ON orders (customer_id)`:

```text
Bitmap Heap Scan on orders
  (cost=4.59..85.69 rows=21)
  (actual rows=24)
  ->  Bitmap Index Scan
        on orders_customer_id_idx
        Index Cond: (customer_id = 4217)
```

The cost went from 20,834 to 86. A plan is a tree, so **read it from the inside out**: the innermost line runs first and passes its rows up. Here, PostgreSQL first collects all matching addresses from the index and then visits each page of the table once. That's a **bitmap scan**.

## When reading everything is the better route

An index saves work only if it lets you skip pages. Matching rows are usually scattered, so they are on many more pages than you'd think:

| Rows that match | Pages that have at least one | Route |
|---|---|---|
| 0.002% | 21 | Index |
| 0.5% | about 3,800 of 8,334 | Index |
| 3% | nearly all of them | Index, but it saves little |
| 60% | all of them | Full scan |

If every page has to be read anyway, the trip through the index is extra work. So a database that ignores your index is often right.

In the lab, you decide how many rows match and watch both routes. Then you give the planner outdated statistics.

```sandbox
type: db-query-planner
```

## Three ways to join

To combine two tables, the planner picks one of three methods:

| Method | How it works | Good when |
|---|---|---|
| **Nested loop** | For each row on one side, look up its partners on the other | One side is small, and the other has an index |
| **Hash join** | Put one side into a table in memory, by key, then go through the other side once | Both sides are large |
| **Merge join** | Go through both sides at the same time, in sorted order | Both are already sorted |

With the example tables, PostgreSQL uses a nested loop for one customer's orders and a hash join for the totals of all customers. You don't choose the method. But if you see a nested loop over a million rows, you know why the query is slow.

## When the estimate is wrong

Statistics describe the past. A table with 200,000 jobs had 200 with the state `waiting`. Then two thirds of them were set to `waiting`, and the same query ran again:

```text
Index Scan using jobs_state_idx on jobs
  (rows=367)
  (actual rows=133400)
```

The planner expected 367 rows and got 133,400. In a small query, that costs some time. In a query with several joins, it can be a disaster: a nested loop is a fine choice for 367 rows and a terrible one for 133,400.

Databases update their statistics by themselves, but a large, sudden change can get ahead of them. `ANALYZE jobs;` updates them right away. (That is a command of its own, not the option of `EXPLAIN`.)

## A routine for a slow query

1. Run it with `EXPLAIN (ANALYZE, BUFFERS)`.
2. Compare `rows` with `actual rows`. Are they far apart? Then update the statistics and look again.
3. Look for a step that reads many rows and keeps few. It probably needs an index.
4. Look for a `Sort` over many rows. An index in the right order makes it unnecessary.
5. Change one thing, and run step 1 again.

`EXPLAIN ANALYZE` really runs the query. Before a `DELETE` or an `UPDATE`, leave out `ANALYZE`, or put everything in a transaction and roll it back.

Every database has its own words for the same two routes:

| Database | Command | Full scan | Index |
|---|---|---|---|
| PostgreSQL | `EXPLAIN ANALYZE` | `Seq Scan` | `Index Scan` |
| MySQL | `EXPLAIN` | `type: ALL` | `type: ref`, `range` |
| SQLite | `EXPLAIN QUERY PLAN` | `SCAN` | `SEARCH` |
| MongoDB | `explain()` | `COLLSCAN` | `IXSCAN` |

```quiz
title: Reading plans

# line
This query is slow. Which line shows the reason?
| Seq Scan on orders
|   (cost=0.00..20834.00 rows=21)
|   (actual rows=24)
|   Filter: (customer_id = 4217)
>   Rows Removed by Filter: 999976
= It read a million rows to keep 24. An index on `customer_id` would lead straight to them.

# pick
There's an index on `status`, and 99.9% of all orders have the status `sent`. For `WHERE status = 'sent'`, the database reads the whole table. What should you do?
- Force it to use the index | It would read the same pages, plus the index.
- Build the index again, because it must be damaged | Nothing suggests that. For a rare status, it would be used.
* Nothing, the planner is right | Nearly every page has matching rows, so skipping isn't possible.

# pick
A plan says `rows=367` and `actual rows=133400`. What do you do first?
* Update the statistics | The planner was working with an old picture. With a new one it may choose a different route.
- Add an index | Maybe later. First let the planner see what the data really looks like.
- Rewrite the query with a loop in your code | That would be much slower than any plan.

# pick
In a plan with several indented lines, which step runs first?
- The line at the top | That one runs last. It returns the result.
* The most deeply indented line | It gets the first rows and passes them up.
- The line with the highest cost | Cost tells you how much work it is, not when it happens.

# pick
back: 6
A plan has a `Sort` step after `WHERE customer_id = 4217 ORDER BY placed_at`. Which index makes the sorting unnecessary?
- `(placed_at)` | Sorted by date, but all customers are mixed together.
- `(placed_at, customer_id)` | One customer's orders are scattered over the whole index.
* `(customer_id, placed_at)` | One customer's orders are together and already sorted by date.
```
