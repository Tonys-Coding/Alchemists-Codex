# 📍 Lesson 4 of 13 — Asking for Data

**SQL** (Structured Query Language) is how you ask a relational database for something. Almost every question is built from the same few steps: combine tables, keep the rows you want, put them into groups, and sort.

This lesson builds one query out of those steps: *how much has each customer in Lisbon spent?*

```text
customers               orders
id  name   city         id    cust.  total
1   Ana    Lisbon       1001  1      64
2   Ben    Austin       1002  2      180
3   Chloe  Lisbon       1003  1      12
4   Dev    Lisbon       1004  2      24
                        1005  4      40
```

## JOIN: put matching rows side by side

The names are in one table and the amounts in the other. A **join** pairs up the rows that belong together.

```sql
SELECT c.name, o.id, o.total
FROM   customers c
JOIN   orders o ON o.customer_id = c.id;
```

`c` and `o` are short names for the tables. The condition after `ON` says which rows match. The result has five rows, one for each order: Ana appears twice, Ben twice, Dev once.

Chloe isn't there at all, because she has no order. A plain `JOIN` keeps only rows that have a partner on **both** sides, which is why it's called an **inner join**. A **left join** keeps every row of the first table and fills the gaps:

```sql
FROM      customers c
LEFT JOIN orders o ON o.customer_id = c.id
```

Now Chloe is there, with nothing in the order columns.

## WHERE: keep the rows you want

```sql
WHERE c.city = 'Lisbon'
```

Each row is tested by itself. Ben's two rows drop out.

## GROUP BY: many rows become one

```sql
SELECT   c.name, SUM(o.total) AS spent
...
GROUP BY c.id, c.name
```

Rows with the same customer are collected into a group, and each group becomes a single row. An **aggregate function** turns the group's values into one: `SUM`, `COUNT`, `AVG`, `MIN`, or `MAX`. Ana's two orders become 76.

To filter *after* grouping, for example customers who spent more than 50, use **`HAVING`**. `WHERE` looks at single rows and can't see totals yet.

## ORDER BY and LIMIT: sort, then cut

`ORDER BY spent DESC` puts the largest first, and `LIMIT 10` keeps the first ten. Without `ORDER BY`, a database may return rows in any order it likes, even if the order looked right yesterday.

## Written in one order, carried out in another

You write `SELECT` first, but it's nearly the last step:

```diagram-flow
FROM and JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT
caption: The order in which the parts of a query take effect
```

This explains two common errors. You can't use a total in `WHERE`, because groups don't exist yet at that point. And in standard SQL you can't use the name `spent` in `WHERE` either, because `SELECT` hasn't given it that name yet.

The lab runs this query with you, one step at a time.

```sandbox
type: db-query-builder
```

## NULL means "unknown"

The empty places from the left join hold **`NULL`**, SQL's mark for a missing value. It behaves in a way that surprises everyone once: nothing is equal to it, not even another `NULL`. An unknown value might or might not equal another unknown value, so the answer is unknown too.

```sql
WHERE total = NULL    -- never true
WHERE total IS NULL   -- what you want
```

Aggregates skip it. `SUM` over nothing gives `NULL` rather than 0, so the finished query uses **`COALESCE`**, which returns the first value that isn't `NULL`:

```sql
SELECT    c.name,
          COUNT(o.id)               AS orders,
          COALESCE(SUM(o.total), 0) AS spent
FROM      customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE     c.city = 'Lisbon'
GROUP BY  c.id, c.name
ORDER BY  spent DESC;

--  name  | orders | spent
--  Ana   |      2 |    76
--  Dev   |      1 |    40
--  Chloe |      0 |     0
```

`COUNT(o.id)` counts only orders that exist. `COUNT(*)` would count rows, and Chloe has one row, so it would say 1.

## Never build a query out of user input

If the city comes from a user, send it separately, as a **parameter**:

```js
// Safe: the value is only ever a value
db.query(
  'SELECT id FROM customers WHERE city = $1',
  [city]);

// Dangerous
db.query(
  `SELECT id FROM customers
   WHERE city = '${city}'`);
```

If someone enters `' OR '1'='1` as a city, the second version returns every customer. This is **SQL injection**. It has been one of the most common security holes for decades, and parameters close it completely.

A second habit is just as useful: don't run queries in a loop. Loading 100 orders and then fetching each customer separately takes 101 trips to the database, the **N+1 problem**. One join takes a single trip.

## The same question elsewhere

MongoDB passes documents through a **pipeline** of stages, and you'll recognize each one:

```js
db.orders.aggregate([
  { $match: { 'customer.city': 'Lisbon' } },
  { $group: { _id: '$customer.name',
              spent: { $sum: '$total' } } },
  { $sort: { spent: -1 } },
]);
```

Redis can't answer the question from raw orders. You would keep a running total and update it with every new order: `ZINCRBY spent:Lisbon 64 Ana`. Reading it is extremely fast. But "how much in March?" can't be answered, because nobody kept that total.

```quiz
title: Building a query

# order
Put the parts of a query in the order in which they take effect.
1. JOIN pairs up the rows
2. WHERE drops single rows
3. GROUP BY collects rows into groups
4. HAVING drops whole groups
5. ORDER BY sorts what's left
= Rows first, then groups, then sorting. That's why `WHERE` can't use a total.

# line
This should list every customer, including those without orders. Which line has to change?
| SELECT c.name, COUNT(o.id)
| FROM customers c
> JOIN orders o ON o.customer_id = c.id
| GROUP BY c.id, c.name
| ORDER BY c.name
= A plain `JOIN` drops customers without a match. `LEFT JOIN` keeps them.

# pick
A left join gives Chloe one row without an order. What do `COUNT(*)` and `COUNT(o.id)` return for her?
- 0 and 0 | `COUNT(*)` counts rows, and there is one.
* 1 and 0 | One counts rows, the other counts values that aren't `NULL`.
- 1 and 1 | `COUNT(o.id)` skips `NULL`, and her order ID is `NULL`.

# pick
Which query finds orders whose shipping date is missing?
- `WHERE shipped_at = NULL` | A comparison with `NULL` is never true, so this returns nothing.
- `WHERE shipped_at = ''` | An empty text is a value, and a date column can't even hold one.
* `WHERE shipped_at IS NULL` | `IS NULL` is the only way to test for it.

# pick
back: 3
The customer's name isn't in the `orders` table, so this query needs a join. Why wasn't the name stored there in the first place?
* It would be repeated in every order, and the copies could disagree | A name is a fact about the customer. The join brings it back when you need it.
- Tables can only hold numbers and IDs | They can hold text just as well.
- Joins are faster than reading one table | A join is more work. What you gain is one place for each fact.
```
