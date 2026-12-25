# 📍 Lesson 4 of 13 — Asking for Data

**Quick Recall (from Lessons 1–2):**
1. *Why can two people saving to the same file lose an order?* → Both read the same version, and the second save replaces the first.
2. *What does a key-value database need before it can find anything?* → The exact key.

**Recap:** Last lesson we split the store into customers, products, orders, and order items. Now we put those pieces back together to answer questions.

## Definition & Framing

A **query** is a question you send to a database. Most relational databases use **SQL**, short for Structured Query Language.

SQL is **declarative**. You describe the answer you want, and the database works out the steps. It's like ordering in a restaurant. You say "the soup, no onions". You don't walk into the kitchen and explain how to hold the ladle. That gives the database room to find a fast route, which is the subject of Lesson 8.

## Deep Explanation

### One question, built in steps

The store asks: **how much has each customer in Lisbon spent?** Here is the data we need:

| customer id | name | city |
|---|---|---|
| 1 | Ana | Lisbon |
| 2 | Ben | Austin |
| 3 | Chloe | Lisbon |
| 4 | Dev | Lisbon |

| order | customer id | total |
|---|---|---|
| 1001 | 1 | $64 |
| 1002 | 2 | $180 |
| 1003 | 1 | $12 |
| 1004 | 2 | $24 |
| 1005 | 4 | $40 |

**Step 1: join.** The names are in one table and the orders in another. `JOIN` pairs up the rows that match.

```sql
SELECT c.name, o.id
FROM customers c
JOIN orders o ON o.customer_id = c.id;
```

This gives five rows, one per order. The letters `c` and `o` are just short nicknames for the tables.

**Step 2: filter.** `WHERE` keeps only the rows you want.

```sql
WHERE c.city = 'Lisbon'
```

Ben lives in Austin, so his two orders drop out. Three rows remain.

**Step 3: group.** `GROUP BY` gathers rows into piles, and a function such as `SUM` or `COUNT` turns each pile into one number.

```sql
GROUP BY c.id, c.name
```

Ana's two orders become one row with $76. Dev's order becomes one row with $40.

**Step 4: sort.** `ORDER BY total DESC` puts the biggest number first. Without `ORDER BY`, the order of the rows is never guaranteed, even if it looks right today.

```diagram-flow
FROM and JOIN -> WHERE -> GROUP BY -> SELECT -> ORDER BY -> LIMIT
caption: You write SELECT first, but this is the order in which a query makes sense. Rows are matched and filtered before they are grouped.
```

### Who went missing?

Chloe lives in Lisbon, yet she isn't in the result. A plain `JOIN` keeps only rows with a match on **both** sides, and Chloe has no orders. If you want everyone, use a `LEFT JOIN`. It keeps every row from the first table and fills the gaps with `NULL`, which means "no value here".

![Seven kinds of SQL join drawn as overlapping circles (Wikimedia Commons, CC BY 3.0, by Arbeck)](assets/wikimedia/sql-joins.svg)

> **How to read this diagram:** In each pair, the left circle is table A and the right circle is table B. The blue area is what you get back. Look at two of them. At the top, the **inner join** colors only the overlap, so Chloe is left out. The **left join** on the upper left colors all of A, so Chloe stays. You will use those two for most of your work.

`NULL` has one surprise. It means "unknown", so nothing is equal to it, not even another `NULL`. Write `WHERE total IS NULL`, never `WHERE total = NULL`. To show a zero in its place, use `COALESCE(total, 0)`, which returns the first value that isn't `NULL`.

### The same question in MongoDB

In the document version, each order already holds the customer's name and city, so there is nothing to join. You write a **pipeline**: a list of steps, where each step passes its results to the next.

```js
db.orders.aggregate([
  { $match: { 'customer.city': 'Lisbon' } },                          // like WHERE
  { $group: { _id: '$customer.name', total: { $sum: '$total' } } },   // like GROUP BY
  { $sort:  { total: -1 } },                                          // like ORDER BY
]);
```

The ideas are the same even though the words are different. MongoDB can also combine collections with a step called `$lookup`, which works like a left join.

### The same question in Redis

Redis has no general way to ask this. You have to **prepare the answer in advance**. Each time an order arrives, your code adds its total to a running ranking:

```text
ZINCRBY spend:Lisbon 64 Ana        when order 1001 arrives
ZINCRBY spend:Lisbon 12 Ana        when order 1003 arrives
ZRANGE  spend:Lisbon 0 9 REV WITHSCORES      read the top ten
```

Reading the ranking is extremely fast. But if someone asks for spending **by month** tomorrow, that answer doesn't exist yet. This is the trade from Lesson 2 in practice: flexible questions, or answers prepared ahead of time.

| | SQL | MongoDB | Redis |
|---|---|---|---|
| Filter | `WHERE` | `$match` | Choose the key |
| Combine | `JOIN` | Nesting or `$lookup` | Your code |
| Total up | `GROUP BY` | `$group` | Keep a running total |
| New question tomorrow? | Easy | Usually easy | Build it first |

## Interactive Sandbox Lab

```sandbox
type: db-query-builder
title: Live Lab — Build a Query and Watch the Rows Change
prompt: Turn each part of the query on or off. The result, the SQL, and the MongoDB version all update as you go.
```

## Real-World Code Snippet

The finished query, with Chloe included. `order_items` holds quantities and prices, so the total is worked out from there:

```sql
SELECT   c.name,
         COUNT(DISTINCT o.id)                         AS orders,
         COALESCE(SUM(i.quantity * i.price_each), 0)  AS total
FROM     customers c
LEFT JOIN orders      o ON o.customer_id = c.id
LEFT JOIN order_items i ON i.order_id    = o.id
WHERE    c.city = 'Lisbon'
GROUP BY c.id, c.name
ORDER BY total DESC;

--  name  | orders | total
--  Ana   |      2 | 76.00
--  Dev   |      1 | 40.00
--  Chloe |      0 |     0
```

When the city comes from a user, never paste it into the query text. Send it separately as a **parameter**:

```js
// Safe: the database treats the value as data and never as part of the command.
await client.query('SELECT id, name FROM customers WHERE city = $1', [city]);

// Dangerous: a "city" of  ' OR '1'='1  would return every customer.
await client.query(`SELECT id, name FROM customers WHERE city = '${city}'`);
```

The second version allows **SQL injection**, where a visitor types text that changes what your query does. It is one of the oldest security holes on the web, and parameters close it.

## Gotchas / Common Misconceptions

- **Putting a `LEFT JOIN` condition in the wrong place.** `WHERE o.status = 'paid'` removes customers without orders, because their status is `NULL`. To keep them, put the condition in the join: `ON o.customer_id = c.id AND o.status = 'paid'`.
- **Counting the same order twice.** Joining orders to items gives one row per *item*. `COUNT(*)` would then count items. `COUNT(DISTINCT o.id)` counts orders.
- **Asking inside a loop.** Loading 100 orders and then running one query per order for its customer makes 101 trips to the database. This is called the **N+1 problem**. One join does it in a single trip.

## Active Recall Check

1. The store wants a list of every customer with their total spending, but customers without orders are missing. What caused that, and how do you fix it?
2. "Top customers by spending" works instantly in Redis. Why would "top customers by spending in March" be harder there than in SQL?

## Model Answer

1. A plain `JOIN` keeps only rows that match on **both** sides, so a customer with no orders disappears. Use a `LEFT JOIN` from customers to orders, which keeps every customer, and use `COALESCE` to turn the missing total into 0.
2. Redis returns only answers you **prepared in advance**, and nobody kept a running total for each month. You would have to build that ranking from the original orders first. SQL still has every order and can filter by date when you ask.
