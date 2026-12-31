# 📍 Lesson 2 of 13 — The Main Database Families

A **data model** is the shape in which a database lets you store things. The shape decides which questions are easy and which are slow, so it's the first thing to know about any database.

There are five common families. To compare them fairly, this lesson stores the same order in each one: order 1001, in which Ana from Lisbon bought one lamp for $40 and two mugs for $12 each.

## Relational: tables that refer to each other

Data goes into **tables** with fixed columns. Each kind of thing has its own table, and rows refer to each other by ID.

```text
orders       id    customer_id
             1001  1

customers    id  name  city
             1   Ana   Lisbon

order_items  order_id  product  qty  price
             1001      Lamp     1    40
             1001      Mug      2    12
```

Every fact is stored once, and you can combine tables in any way you like when you ask. That makes this family the best at **questions nobody thought of yet**. The structure, called the **schema**, is fixed in advance, and the database enforces it.

**Examples:** PostgreSQL, MySQL, SQLite, SQL Server, Oracle.

## Key–value: a value under a name

There is a **key**, and there is a value. The database doesn't look inside the value.

```text
order:1001  →  {"customer":"Ana", ...}
```

Fetching by key is about as fast as a database can be. Anything else is up to you.

```bet
You have a million orders in a key–value database, under keys like `order:1001`. Which question does it answer quickly?
- Which orders contain a mug? | The database can't see inside the values. You'd have to fetch all of them and look.
* What is in order 1001? | You know the key, so it's one step, no matter how many orders there are.
- What are Ana's orders? | Her name is inside the values. You would have to keep a second entry yourself, such as `orders-of:ana`.
```

**Examples:** Redis, Memcached. Amazon DynamoDB started from this idea and adds sorting and more ways to search.

## Document: one record with everything in it

A record is a **document**, usually written like JSON. Details are nested inside.

```json
{
  "_id": 1001,
  "customer": {
    "name": "Ana", "city": "Lisbon"
  },
  "items": [
    { "name": "Lamp", "qty": 1, "price": 40 },
    { "name": "Mug", "qty": 2, "price": 12 }
  ]
}
```

One read brings the whole order, and unlike a key–value database, this one can search inside. Documents in the same collection don't need the same fields.

The price is repetition. If Ana's city is written in 50 orders and she moves, there are 50 places to change.

**Examples:** MongoDB, Couchbase, Firestore.

## Wide-column: sorted rows in partitions

Rows are grouped by a **partition key** and sorted inside each group. Different partitions can live on different machines.

```text
partition: customer 1
   2026-03-02   order 1001   $64
   2026-03-09   order 1003   $12

partition: customer 2
   2026-03-04   order 1002   $180
```

"Customer 1's orders, by date" reads one partition from top to bottom, and that stays fast with billions of rows. "All orders over $100" would have to visit every partition. So you design each table around **one question you already know**, and often store the same data twice for a second question.

**Examples:** Cassandra, ScyllaDB, HBase, Google Bigtable.

## Graph: things and connections

Things are **nodes**. The connections between them are stored as data too, and are called **relationships** or edges.

```text
(Ana) ─PLACED→ (1001) ─CONTAINS→ (Mug)
                                   ↑
(Ben) ─PLACED→ (1004) ─CONTAINS────┘
```

Following connections is quick, because each node knows its neighbors. "What else did people buy who bought the same things as Ana?" is a short walk: from Ana to her orders, to the products, to other orders, to their products. In a relational database, each of those steps is another join.

**Examples:** Neo4j, Amazon Neptune, Memgraph.

## What each shape makes easy

| Family | Easy | Hard |
|---|---|---|
| **Relational** | New questions, strict rules, linked facts | Spreading writes over many machines |
| **Key–value** | Fetching by key | Everything else |
| **Document** | Loading one whole record | Facts that many records share |
| **Wide-column** | One known question over huge amounts of data | Questions you didn't plan for |
| **Graph** | Following many connections | Simple totals over everything |

You may have noticed that no column says "fast" or "slow". Each family is fast at what it was designed for.

## Where the lines blur

These are starting points, not walls. PostgreSQL can store and search JSON. Redis values can be lists, sets, and rankings. MongoDB can combine two collections.

**NoSQL** is a loose name for every family except the relational one. It tells you what a database isn't. To know what to expect from it, ask which family it belongs to.

There are also specialists that usually work beside a main database:

- **Column stores** add up a few columns over millions of rows. Lesson 5 shows why they are good at it.
- **Search engines** find text by relevance and forgive typos.
- **Time-series databases** store measurements that arrive all the time.
- **Vector databases** find things with a similar meaning, such as related pictures or passages.

```quiz
title: Which shape fits?

# pick
A sensor network writes billions of readings. The only question is "all readings of one sensor, in order of time". Which family was made for this?
- Graph | There are no connections to follow, just a long list per sensor.
* Wide-column | The sensor is the partition key and time is the sort order, so one partition answers the question.
- Key–value | It could store each reading, but it couldn't list them by sensor and time.

# pick
You're building something new and don't know yet what reports people will want. Which family keeps the most options open?
* Relational | Every fact is stored once, and you can combine the tables in new ways later.
- Document | Good for loading records whole. New questions that cut across documents are harder.
- Wide-column | It's designed around questions you already know.

# pick
In a document database, every order contains the customer's full address. A customer moves. What's the difficulty?
- Documents can't be changed once they're saved | They can. Changing one is easy.
- The address no longer fits into the document | Documents may grow, up to a limit that an address won't reach.
* Every document with the old address has to be changed | That's the price of having everything in one place.

# pick
"It's a NoSQL database." What do you know about it now?
- It can't be queried | Most of them have a query language, and some even look like SQL.
- It's faster than a relational one | For some questions, and slower for others.
* Only that it isn't relational | It could be any of four very different families.
```
