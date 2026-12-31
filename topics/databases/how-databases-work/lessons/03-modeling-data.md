# 📍 Lesson 3 of 13 — Modeling Data

**Data modeling** means deciding which tables you need and what goes into each. You do it once, near the beginning, and every query afterwards depends on it.

One question does most of the work: **what is this fact about?**

## The trouble with one big table

It's tempting to put everything into one table:

| order | customer | email | product | qty |
|---|---|---|---|---|
| 1001 | Ana | ana@old.test | Lamp | 1 |
| 1001 | Ana | ana@old.test | Mug | 2 |
| 1002 | Ben | ben@shop.test | Desk | 1 |
| 1003 | Ana | ana@old.test | Mug | 1 |

Ana's email is there three times, because it was stored with her orders and not with her. That leads to three kinds of trouble, called **anomalies**:

- **Update anomaly.** You change the email in one row and miss the others. Now the table gives two answers.
- **Delete anomaly.** You delete order 1002. It was Ben's only one, so his email is gone too.
- **Insert anomaly.** Chloe signs up but hasn't ordered anything. There is no row to put her in.

## One table for each kind of thing

An email is a fact about a customer. A date is a fact about an order. The quantity is a fact about one line of an order. So each of them gets its own table:

```text
customers     id, name, email
products      id, name, price
orders        id, customer_id, placed_at
order_items   order_id, product_id,
              qty, price_each
```

Dividing tables until every fact is stored once is called **normalization**. Textbooks describe it in steps named first, second, and third **normal form**. A short version covers most of it: *every column describes the thing its row is about, and nothing else.*

In the lab, you first feel the problem and then take the table apart.

```sandbox
type: db-normalize
```

## Keys hold the tables together

Once the facts are apart, something has to connect them again.

A **primary key** identifies each row in a table. No two rows share it, and it's never empty. Here it's the `id` column.

A **foreign key** is a column that holds the primary key of another row. If an order has `customer_id = 1`, it belongs to customer 1.

The database checks foreign keys for you. Try to save an order for customer 99 when there is no such customer, and it refuses. The same happens if you try to delete a customer who still has orders. This guarantee is called **referential integrity**: no reference ever points to nothing.

Choose a primary key that never changes. An email address looks unique, but people get new ones, and then every row that refers to it has to change as well. A generated number or a random ID (a **UUID**) has no meaning, and that's its strength. You can still mark the email as `UNIQUE`.

## One to many, many to many

| Relationship | Example | How to store it |
|---|---|---|
| **One-to-many** | A customer has many orders | A foreign key on the "many" side: `orders.customer_id` |
| **Many-to-many** | An order has many products, a product is in many orders | A table in between: `order_items` |
| **One-to-one** | A customer has one address | More columns in the same table, or a second table with the same key |

The table in between is called a **junction table**. It has one row for each pair, and it's the natural home for facts about the pair. A quantity belongs neither to the order nor to the product. It belongs to *this product in this order*.

## A copy that belongs there

`products` has a `price`, and `order_items` has a `price_each`. Isn't that the same fact twice?

No. One is the price today. The other is what the customer paid that day. When the lamp goes up to $45, old orders must still say $40. A value that records history isn't a duplicate, even when both numbers happen to be equal.

## The same model in SQL

```sql
CREATE TABLE customers (
  id    bigint PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE
);

CREATE TABLE products (
  id    bigint PRIMARY KEY,
  name  text NOT NULL,
  price numeric(10,2) NOT NULL
        CHECK (price >= 0)
);

CREATE TABLE orders (
  id          bigint PRIMARY KEY,
  customer_id bigint NOT NULL
              REFERENCES customers (id),
  placed_at   timestamptz NOT NULL
);

CREATE TABLE order_items (
  order_id   bigint NOT NULL
             REFERENCES orders (id)
             ON DELETE CASCADE,
  product_id bigint NOT NULL
             REFERENCES products (id),
  qty        integer NOT NULL
             CHECK (qty > 0),
  price_each numeric(10,2) NOT NULL,
  PRIMARY KEY (order_id, product_id)
);
```

`REFERENCES` makes a column a foreign key. `ON DELETE CASCADE` means that deleting an order deletes its lines too, because a line without an order makes no sense. There is no such rule for products, so a product that was ever ordered can't be deleted by accident.

The last primary key has two columns. Together they say that a product appears at most once in each order.

## In a document database

A document database can put the lines inside the order. That's called **embedding**. Or it can store only an ID and look the other record up, which is called **referencing**.

| Embed it when | Reference it when |
|---|---|
| You nearly always read both together | Many records share it |
| It belongs to exactly one parent | It changes by itself |
| The list stays short | The list could grow forever |

The lines of an order fit the left side. Customers and products fit the right side. The last row matters: a document in MongoDB can't be larger than 16 megabytes, and it gets slow long before that.

```quiz
title: Which table does it belong in?

# pick
Customers can give each product they bought a rating from 1 to 5. Where does the rating go?
- In a new column of `products`, next to the price | Then a product could have only one rating, and each new one would replace the last.
- In a new column of `customers`, next to the name | Then a customer could rate only one product.
* In a table with one row for each customer and product | The rating is a fact about the pair, so it belongs to the pair.

# line
A new design for the order lines. Which column doesn't describe the thing its row is about?
| order_id bigint REFERENCES orders,
| product_id bigint REFERENCES products,
| qty integer,
> customer_email text,
| price_each numeric
= The email is a fact about the customer. Here it would be repeated on every line of every order.

# pick
You try to delete customer 1, who has two orders. There's a plain foreign key from `orders` to `customers`. What happens?
* The database refuses | Otherwise two orders would refer to a customer who doesn't exist.
- The customer and the orders are deleted | Only if the foreign key says `ON DELETE CASCADE`.
- The customer is deleted, and the orders keep the number 1 | This is exactly what referential integrity prevents.

# pick
Why is an email address a poor primary key?
- Text can't be a primary key | It can. A UUID is often stored that way.
* It can change, and other tables refer to it | Every foreign key would have to change along with it.
- Two people might have the same address one day | You can forbid that with `UNIQUE`. The trouble is that it changes.

# pick
back: 1
What does a database gain from a `CHECK (qty > 0)` when the app already checks the quantity?
- The app runs faster, because it has less to check | The check costs a tiny bit of time.
- Nothing, it's the same rule twice | The app isn't the only way in: there are other apps, scripts, and bugs.
* The rule holds for every program that writes to this table | It lives with the data, so nothing gets around it.
```
