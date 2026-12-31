# 📍 Lesson 13 of 13 — Choosing a Database

For most new projects, the answer is short: **one relational database**. PostgreSQL or MySQL if there's a server, SQLite if everything runs on one machine.

This lesson explains why that is, how to recognize the exceptions, and what a second database really costs.

## Why start with a relational one

- **You don't know all your questions yet.** SQL can answer new ones without changing how the data is stored.
- **Mistakes are caught.** Constraints and transactions protect the data while your code is still changing.
- **It goes further than people think.** With good indexes, a single server handles thousands of queries per second and hundreds of millions of rows.
- **It can do a bit of everything.** PostgreSQL stores JSON, searches text, and finds similar vectors, well enough for a long time.

## Five questions

If you're not sure, answer these on paper. Rough numbers are enough.

1. **What will you ask most often?** List the ten most frequent questions. This is the **access pattern**, and it decides more than anything else.
2. **How much data is there, and how fast does it grow?** Rows, and writes per second at the busiest time.
3. **What does an outdated answer cost?** For a number of likes, nothing. For an account balance, a lot.
4. **What has to change together?** Whatever must be all-or-nothing belongs in *one* database.
5. **Who looks after it?** Backups, updates, and alarms at night come with it. A database your team knows is worth a lot.

## From need to family

| If you mostly need | Look at | Because |
|---|---|---|
| Linked facts, rules, new questions | Relational | Joins, constraints, transactions |
| Values by key, very fast, not kept for long | Key–value | In memory, nothing to search |
| Whole records with different fields | Document | One read loads everything |
| A flood of writes and one known question | Wide-column | LSM engine, spread over many machines |
| Long chains of connections | Graph | Relationships are stored, not calculated |
| Totals over millions of rows | Column store | Reads only the columns it needs |
| Text by relevance | Search engine | Made for words and ranking |

The need has to be a real one, something you've measured or can calculate. "We might grow a lot" isn't a need.

## The cheapest fix comes first

When a database becomes slow, there's nearly always a simpler step than a new database:

| What you see | First step | Lesson |
|---|---|---|
| One query is slow | Read its plan, add an index | 6, 8 |
| The same few results are loaded all the time | Put a **cache** in front | 2 |
| Reports slow down everything else | Run them on a replica or a column store | 5, 12 |
| Too many people are reading | More replicas | 12 |
| Writes no longer fit on one machine | Sharding, or a database made for it | 12 |

The list is sorted by effort. An index takes a minute. Sharding takes months, and hardly anyone ever needs it.

## What a second database costs

Using several databases, each for what it does best, is called **polyglot persistence**. It works. But as soon as the same fact is in two places, the two can disagree.

Suppose you save an order in PostgreSQL and then add it to a search engine. If the program crashes in between, the order exists but can't be found. One transaction can't cover both systems. This is the **dual-write problem**.

The solution has two parts. First, name one **source of truth**. The other place is a copy that you could rebuild at any time. Second, use an **outbox**: in the *same transaction* as the order, save a note about what still has to be done. A separate program works through these notes.

```diagram-flow
Save the order and a note together -> Read the open notes -> Update the search engine -> Mark the note as done
caption: If something crashes, the note is still there, and the step is repeated
```

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    customer TEXT NOT NULL);
  CREATE TABLE outbox (
    id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL,
    done INTEGER NOT NULL DEFAULT 0);
`);

function saveOrder(customer) {
  db.exec('BEGIN');
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO orders (customer) VALUES (?)'
  ).run(customer);
  db.prepare(
    'INSERT INTO outbox (order_id) VALUES (?)'
  ).run(lastInsertRowid);
  db.exec('COMMIT'); // both or neither
}

// Runs every few seconds
async function workThroughOutbox(send) {
  const open = db.prepare(
    `SELECT id, order_id FROM outbox
     WHERE done = 0 ORDER BY id`).all();
  for (const note of open) {
    await send(note.order_id);
    db.prepare(`
      UPDATE outbox SET done = 1
      WHERE id = ?`).run(note.id);
  }
}
```

If the program crashes after `send` but before the note is marked, the same order is sent again. So the receiver has to be **idempotent**: doing it twice has the same effect as doing it once. "Save this order under its ID" is idempotent. "Add 1 to the counter" isn't.

This also solves the email from lesson 9. The note says "send the email", and it exists only if the order does.

## Before you go live

These matter more than which database you picked:

- **Backups you have restored.** A backup that nobody has ever tried is only a hope.
- **A connection pool.** Opening a connection is slow, and there's a limit. A **pool** keeps some open and shares them.
- **A log of slow queries.** So that you notice before your users do.
- **As few permissions as possible.** The app's login needs to read and write its tables. It doesn't need to delete them.

```quiz
title: Which one, and when?

# pick
A new app for booking courses: users, courses, dates, payments. A few hundred bookings a day. Where do you start?
- A wide-column database, so that it can grow later | It's made for a flood of writes. Here it would only make new questions hard.
* One relational database | Linked facts, clear rules, and payments that must be all-or-nothing.
- A document database for courses and a relational one for payments | Two systems to look after and to keep in agreement, with nothing gained.

# pick
One page of your app takes four seconds. Everything else is fast. What do you do first?
* Look at the plan of its query | It's probably a missing index, and that's fixed in a minute.
- Add a replica | It would take four seconds there as well.
- Put a cache in front of the database | The first visitor would still wait, and you still wouldn't know why.

# line
Orders also have to reach a search engine. Which line can leave the two systems in disagreement?
| await db.query('BEGIN');
| await db.query('INSERT INTO orders ...');
| await db.query('COMMIT');
> await search.add(order);
= If the program crashes just before this line, the order is saved and can never be found. A note in an outbox, saved in the same transaction, would survive the crash.

# pick
An outbox worker may send the same note twice. Which receiver copes with that?
- One that adds the order's amount to a total | The amount would be counted twice.
- One that sends an email for every note | The customer would get two.
* One that saves the order under its ID | The second time, it writes the same thing to the same place.

# pick
back: 12
A read from a replica may be slightly outdated. For which of these does it matter?
- The number of views below a video | Nobody notices if it's a few behind.
* The balance checked before a withdrawal | An old balance could allow money to go out that isn't there.
- The list of the most popular courses this month | A few seconds make no difference to it.
```
