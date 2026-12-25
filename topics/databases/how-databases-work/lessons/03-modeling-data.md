# 📍 Lesson 3 of 13 — Modeling Data

**Recap:** Each family has its own shape. Before you can fill any of them, you have to decide what your data looks like: which things exist, which facts belong to each, and how they connect. That is **data modeling**.

## Definition & Framing

**Data modeling** means choosing how to split real-world information into records and how to link those records together.

Think of a shared address book. If ten people each keep their own copy of Ana's address, someone will miss the update when she moves. If there is one address book and everyone looks there, one change fixes it for all ten. Most of data modeling comes down to a single habit: **write each fact down once, in the place it belongs.**

## Deep Explanation

### The trouble with one big table

Here is the store's first attempt. Everything goes in one table:

| order | customer | email | product | qty |
|---|---|---|---|---|
| 1001 | Ana | ana@old.test | Lamp | 1 |
| 1001 | Ana | ana@old.test | Mug | 2 |
| 1002 | Ben | ben@shop.test | Desk | 1 |
| 1003 | Ana | ana@old.test | Mug | 1 |

It looks tidy, but Ana's email is written three times. That causes three kinds of trouble, called **anomalies**:

- **Update anomaly.** Ana changes her email, and the code updates only one row. Now the table gives two different answers.
- **Delete anomaly.** Ben cancels his only order. Delete that row and you also lose Ben's email.
- **Insert anomaly.** Chloe signs up but hasn't bought anything. There is no row to put her in.

![An update anomaly: employee 519 has two different addresses because one row was missed (Wikimedia Commons, public domain)](assets/wikimedia/update-anomaly.svg)

> **How to read this diagram:** Employee 519 appears twice because they have two skills. Somebody updated the address in one row and missed the other. The red circles mark the result: two addresses, and no way to tell which one is right. Ana's email has the same problem in our store.

### Split it into things

The fix is to give each kind of thing its own table. Ask "what is this fact *about*?" An email is about a customer. A quantity is about one line of an order.

- **customers:** id, name, email, city
- **products:** id, name, price
- **orders:** id, which customer, date
- **order_items:** which order, which product, quantity, price paid

Splitting tables so each fact is stored once is called **normalization**. You may hear about "first, second, and third normal form", which are formal steps toward it. A plain version covers most of them: **every column should describe the thing that row is about, and nothing else.**

### Keys: how the pieces connect

- A **primary key** is the column that identifies each row, such as a customer's `id`. No two rows share one.
- A **foreign key** is a column that holds another table's primary key. `orders.customer_id = 1` means "this order belongs to customer 1".

The database can check foreign keys for you. If you try to save an order for customer 99 and there is no customer 99, it refuses. That promise is called **referential integrity**.

![Broken referential integrity: an album points to artist 4, but no artist 4 exists (Wikimedia Commons, CC BY-SA 3.0, by Ta bu shi da yu)](assets/wikimedia/referential-integrity-broken.png)

> **How to read this diagram:** The top table lists artists 1, 2, and 3. In the bottom table, the album "Eat the rich" says it belongs to artist 4, who isn't in the list. The red cross marks the broken link. A foreign key would have refused that row in the first place.

### Three kinds of relationships

- **One-to-many:** one customer has many orders. Put the foreign key on the "many" side, so each order holds a `customer_id`.
- **Many-to-many:** one order has many products, and one product appears in many orders. Neither side can hold a single ID, so you add a table in the middle. That is what `order_items` is.
- **One-to-one:** one customer has one loyalty card. Often the simplest answer is a few more columns on the same row.

```diagram-flow
customers -> orders -> order_items -> products
caption: One customer has many orders. order_items sits between orders and products because each order can hold many products.
```

### A copy that isn't a mistake

`order_items` stores the price Ana paid, even though `products` already has a price. Isn't that a repeated fact? No, because they are two different facts. One is the price **today**. The other is the price **on the day she ordered**. If the lamp goes up to $45 next month, Ana's old receipt must still say $40. When a copy records history, keep it.

### How a document database would do it

In MongoDB you could **nest** the items inside the order, as Lesson 2 showed. No middle table is needed, and one read loads the whole order. You could also store only the customer's `id` and look the customer up separately, which is called **referencing**.

```diagram-compare
CARD: Nest it inside | You nearly always read the two together | It belongs to one parent | The list stays short | Example: the items in an order
CARD: Keep it separate and refer to it | It is shared by many parents | It changes on its own | The list could grow forever | Example: customers and products
caption: How to decide in a document database
```

"Could grow forever" matters. A single MongoDB document can't be larger than 16 megabytes, and long before that, loading a huge document to read one line is slow.

So both families ask the same question: **what is this fact about, and who else needs it?** Relational design starts from the facts. Document design starts from the screens and requests that will read them.

## Interactive Sandbox Lab

```sandbox
type: db-normalize
title: Live Lab — Break One Big Table, Then Fix It
prompt: Change Ana's email and cancel Ben's only order in the single big table. Then switch to separate tables and make the same two changes.
```

## Real-World Code Snippet

Here is the store's design in SQL. It runs on PostgreSQL:

```sql
CREATE TABLE customers (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE,            -- no two customers share an email
  city  text NOT NULL
);

CREATE TABLE products (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  stock integer NOT NULL CHECK (stock >= 0)
);

CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers (id),   -- foreign key
  placed_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  order_id   bigint  NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id bigint  NOT NULL REFERENCES products (id),
  quantity   integer NOT NULL CHECK (quantity > 0),
  price_each numeric(10,2) NOT NULL,     -- the price on the day of the order
  PRIMARY KEY (order_id, product_id)     -- each product once per order
);
```

`ON DELETE CASCADE` means that deleting an order also deletes its lines, because a line without its order makes no sense. Products have no such rule, so the database refuses to delete a product that still appears in somebody's order.

## Gotchas / Common Misconceptions

- **"Splitting tables makes everything slow."** Joining a few tables by indexed keys is what relational databases are built for. Copy data for speed only after you have measured a real problem.
- **"The app checks the data, so the database doesn't need to."** Apps have bugs, and one database often serves several apps. A rule in the database protects all of them. Note that SQLite leaves foreign key checks **off** until you turn them on for each connection.
- **"Use the email address as the primary key."** People change their email. Pick a key that never changes, such as a generated ID, and mark the email as unique.

## Active Recall Check

1. A single big table repeats each customer's email on every order. Describe one thing that can go wrong when a customer changes their email, and one thing that can go wrong when an order is deleted.
2. `order_items` stores the price even though `products` already has one. Why isn't that a mistake?

## Model Answer

1. **Changing an email** can update some rows and miss others, so the table ends up with two different emails for the same person. **Deleting an order** can remove the only row that held that customer's details, so you lose the customer along with the order.
2. They are **two different facts**. `products.price` is today's price. `order_items.price_each` is what the customer paid that day. If the order pointed at today's price, old receipts would change every time the price did.
