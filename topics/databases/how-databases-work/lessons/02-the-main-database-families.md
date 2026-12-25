# 📍 Lesson 2 of 13 — The Main Database Families

**Recap:** A database finds, protects, and shares data so your code doesn't have to. But databases don't all store data in the same shape. Today we compare the five shapes you'll meet most often.

## Definition & Framing

A **database family** is a group of databases that organize data in the same basic shape. The five main ones are **relational**, **key-value**, **document**, **wide-column**, and **graph**.

Think about how you could store recipes. You could use index cards sorted by ingredient, a stack of sealed envelopes with a number on each, or a wall of notes joined by string. All of them hold the same recipes. Each makes one question easy and another one painful. **Choosing a family means choosing which questions will be easy.**

## Deep Explanation

Let's store the same order in all five. Ana bought one lamp for $40 and two mugs for $12 each, as order 1001.

### 1. Relational: tables that refer to each other

Data lives in **tables** made of rows and columns. Each table describes one kind of thing, and rows point at each other by ID.

```text
orders        1001 | customer 1 | 2026-03-02
order_items   1001 | product 1 (Lamp) | quantity 1 | $40
              1001 | product 2 (Mug)  | quantity 2 | $12
```

You can combine tables in any way you like when you ask a question, so relational databases handle questions you didn't plan for. They are also strict about rules. **Examples:** PostgreSQL, MySQL, SQLite, SQL Server, Oracle.

### 2. Key-value: a label and a sealed envelope

You store a value under a key and fetch it back with the same key. In the simplest form, the database doesn't look inside the value.

```text
order:1001  →  (whatever you put in, returned exactly as it was)
```

It is very fast and very simple. The catch is that you need to know the key. "Which orders contain a lamp?" means opening every envelope. **Examples:** Redis, Memcached, and Amazon DynamoDB, which adds more ways to search.

### 3. Document: one self-contained record

Each record is a document, usually written like JSON, and related details are nested inside it.

```json
{
  "_id": 1001,
  "customer": { "id": 1, "name": "Ana", "city": "Lisbon" },
  "items": [
    { "product": "Lamp", "quantity": 1, "price": 40 },
    { "product": "Mug", "quantity": 2, "price": 12 }
  ]
}
```

Everything for the order page arrives in one read, and the database *can* search inside the document. Facts that appear in many documents get repeated, though. If Ana moves city, you may have many copies to change. **Examples:** MongoDB, Couchbase, Firestore.

### 4. Wide-column: drawers of sorted folders

Rows are grouped into **partitions**. A partition key picks the drawer, and a second key sorts the rows inside it. Each partition lives together, and different partitions can live on different machines.

```text
drawer: customer 1   →  2026-03-02 | order 1001 | $64
                        2026-03-09 | order 1003 | $12
drawer: customer 2   →  2026-03-04 | order 1002 | $180
```

"Ana's orders by date" opens one drawer and reads in order, even with billions of rows. "Every order over $100" would have to open every drawer. You design each table around one question. **Examples:** Cassandra, ScyllaDB, HBase, Google Bigtable.

### 5. Graph: dots and arrows

Things are **nodes**, and the connections between them are **relationships** that are stored as data too.

```text
(Ana) -PLACED-> (Order 1001) -CONTAINS-> (Lamp)
                             -CONTAINS-> (Mug) <-CONTAINS- (Order 1004) <-PLACED- (Ben)
```

Following connections is what a graph does best. "What else did people buy who bought the same things as Ana?" is a short walk along the arrows. **Examples:** Neo4j, Amazon Neptune, Memgraph.

![A property graph: people and a group are nodes, and labeled arrows say how they are related (Wikimedia Commons, CC0)](assets/wikimedia/property-graph.png)

> **How to read this diagram:** The circles are things: two people and a chess group. The arrows are relationships such as "knows" and "is member". Both can carry details, such as a name or a start date. In our store the circles would be customers, orders, and products, and the arrows would be PLACED and CONTAINS.

### Side by side

| Family | Shape | Easy | Hard |
|---|---|---|---|
| Relational | Linked tables | New questions, strict rules | Spreading writes over many machines |
| Key-value | Key → value | Very fast lookups by key | Searching by anything else |
| Document | Nested records | Loading one whole thing | Facts shared by many records |
| Wide-column | Partitions of sorted rows | Huge volumes, one known question | Questions you didn't design for |
| Graph | Nodes and relationships | Following many connections | Simple totals over everything |

### The edges are blurry

These are starting points and not walls. PostgreSQL can store and search JSON documents. Redis values can be lists, sets, and sorted rankings. MongoDB can combine two collections. You may also hear the word **NoSQL**, which loosely covers every family except relational. It tells you what a database *isn't*, so ask which family it belongs to.

There are specialists too: search engines for text, time-series databases for measurements, and vector databases for finding similar meanings. They usually sit beside a main database and don't replace it.

## Interactive Sandbox Lab

```sandbox
type: db-family-match
title: Live Lab — One Store, Five Shapes, Four Questions
prompt: Choose a database family and a question. The lab answers it from the same five orders and counts every record it had to read.
```

## Real-World Code Snippet

The same order page, asked for in four different query languages. Each one fetches order 1001:

```sql
-- Relational (PostgreSQL, MySQL, SQLite): combine two tables
SELECT p.name, i.quantity, i.price_each
FROM order_items i
JOIN products p ON p.id = i.product_id
WHERE i.order_id = 1001;
```

```js
// Key-value (Redis): fetch by key, then unpack it yourself
const order = JSON.parse(await redis.get('order:1001'));

// Document (MongoDB): the items are already inside
const doc = await db.collection('orders').findOne({ _id: 1001 });
```

```text
// Graph (Neo4j's Cypher language): draw the path you want
MATCH (o:Order {id: 1001})-[c:CONTAINS]->(p:Product)
RETURN p.name, c.quantity, c.price
```

Notice what each one makes you do. The relational and graph versions describe a connection. The document version needs nothing extra. The key-value version hands you raw text, and the rest is your job.

## Gotchas / Common Misconceptions

- **"NoSQL is newer, so it's better."** These families trade away some abilities to gain others. Relational databases are still the most common choice for new apps.
- **"Relational databases can't scale."** One well-run server handles far more than most apps will ever need. Lesson 12 covers what happens after that.
- **"Document databases have no structure."** The structure still exists. It just moves into your code, which now has to cope with every shape of document ever saved.

## Active Recall Check

1. A key-value database can return order 1001 instantly. Why does it struggle with "list every order that contains a lamp"?
2. Pick a family for each and say why: (a) showing a customer's order history from billions of orders, always by date; (b) suggesting products bought by similar shoppers.

## Model Answer

1. It finds a value only by its **key**, and it doesn't look inside the value. Nothing connects the word "lamp" to the orders that contain one, so every order has to be read and checked.
2. (a) **Wide-column.** Make the customer the partition key and sort by date, and one drawer answers the question however large the whole table gets. (b) **Graph.** The question is a walk along connections, from the shopper to their products, to other buyers, and on to what those buyers bought.
