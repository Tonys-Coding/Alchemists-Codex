# Self-Test

Ten questions, and each one needs more than a single lesson. You get one try at each, and an explanation right after.

```quiz
title: Ten questions across thirteen lessons

# line
A page shows one customer's orders, newest first. There are a million orders. The plan has one line that explains why it's slow. Which one?
| Limit
| -> Sort by placed_at
> -> Seq Scan on orders
| Filter: customer_id = 4217
= It reads all 8,334 pages to find 24 rows. An index on `(customer_id, placed_at)` leads straight to them, and they're already in order, so the sort goes away too.

# pick
You add an index on `status`. Nearly every order has the status `sent`, and the report on sent orders is as slow as before. What would really help?
- A second index on `status` and `id` | Nearly every page still has a matching row. The problem isn't which index it is.
- Updating the statistics | They're right. The planner knows that nearly all rows match.
* A column store for the report | It reads only the columns that the report adds up, and those are far fewer pages.
- Setting the isolation level lower | That decides what a transaction sees, not how many pages it reads.

# pick
One customer moved, and now has two different addresses in the database, depending on which order you look at. What went wrong?
* The address is stored in every order, and only some were changed | One fact in many places. It belongs in `customers`, once.
- The transaction ran at too low an isolation level | A level protects transactions that run at the same time. This table can contradict itself all day.
- A follower was behind | That would pass by itself after a moment, and it would affect new changes, not old orders.
- The foreign key is missing | A foreign key makes sure that the customer exists. It doesn't look at the address.

# order
A shop saves an order in PostgreSQL. Put the steps in the order in which they happen.
1. The row is locked
2. The new version of the row is on its page in memory
3. The log with the commit record is on disk
4. The app hears "saved"
5. The changed page is written to disk
= The page comes last, often minutes later. Until then, the log is what keeps the promise.

# pick
Two people buy the last lamp at the same moment. The code runs `UPDATE products SET stock = stock - 1 WHERE id = 1 AND stock > 0`. What does the second one get?
- An error, and the code has to try again | That's what happens at stricter levels, or in a deadlock. Here it only has to wait.
* "0 rows changed", and the code says that it's sold out | The second one waits for the first, looks at the row again, and finds a stock of 0.
- A lamp, because the stock was read before | The check and the change are one statement. Nothing old is used.

# guess
There are 2,000,000 orders of 100 bytes, and pages of 8,000 bytes. A query needs the average total, and the database is a row store. How many pages does it read?
scale: 100 to 1000000 log
unit: pages
answer: 25000
within: 1.5
= 80 orders fit on a page, and 2,000,000 divided by 80 is 25,000. It has to read all of them, although it needs one number per row.

# pick
A log collects millions of entries per minute, and hardly anyone ever reads them. Which engine suits this, and why?
- A B-tree, because it never needs to merge | It would have to find and change a page somewhere on the disk for nearly every entry.
* An LSM-tree, because it writes many entries in one go | It collects them in memory and writes sorted files. Reading costs more, but that's rare here.
- A hash index, because it finds an entry at once | An index doesn't decide how the entries get to the disk.

# line
This is meant to transfer money safely. Which line can go wrong when two transfers run at the same time?
| BEGIN;
> SELECT balance FROM accounts WHERE id = 7;
| -- the app checks: is there enough?
| UPDATE accounts SET balance = balance - 50 WHERE id = 7;
| UPDATE accounts SET balance = balance + 50 WHERE id = 9;
| COMMIT;
= Both transfers can see enough money, and then both take it. With `FOR UPDATE`, the second one has to wait and then sees the new balance.

# pick
You divide orders over eight machines by a hash of the order ID. The work is spread evenly, but the page "My orders" has become slow. Why?
- The hash takes too long to calculate | That takes less than a microsecond.
- One machine has most of the orders | A hash of the ID spreads them evenly.
* Each customer's orders are on many machines, and all of them have to answer | The key spreads the work, but it doesn't keep together what's asked for together. The customer ID does both.

# pick
A new project: a club wants to manage members, courses, and payments. Someone suggests a document database for the members, a key–value store for the courses, and a graph for who knows whom. What do you say?
- Good, each part gets the family that suits it | It also gets three backups, three things to learn, and no transaction that covers more than one of them.
* One relational database does all of it, and the payment and the booking can share a transaction | Linked facts, clear rules, small numbers. If one part is ever too much for it, you'll be able to measure that.
- Start with the document database and move later | The data is full of links between members, courses, and payments, and those are easiest in tables.
```
