# 📍 Lesson 13 of 13 — Choosing a Database

**Recap:** You now know the families, how they store and find data, and how they behave when many people, or many machines, are involved. This last lesson turns all of that into a decision you can explain to someone else.

## Definition & Framing

Choosing a database means matching what your app **asks for** with what a database is **good at**, and then accepting the trade-offs on purpose.

It's like choosing a vehicle. "Which is the best?" has no answer. "I move furniture twice a week in a city with narrow streets" does. **Start with the trips, and the vehicle becomes obvious.** In a database, the trips are your questions and your writes.

## Deep Explanation

### Start with one relational database

For most new apps, the best first choice is a single relational database, such as PostgreSQL or MySQL, or SQLite for one small server. There are good reasons:

- You don't know all your questions yet, and SQL can answer new ones without redesigning anything.
- Transactions and rules protect you while your code is still changing.
- One well-indexed server handles far more than most apps ever need.
- There are plenty of tools, answers, and people who know it.

Choosing something else should come from a **specific need you can point to**. "We might be huge one day" isn't one.

### Five questions that decide it

1. **What will you ask, and how often?** Write down your ten most common questions. "By ID", "newest first for one user", and "totals by month" lead to different places.
2. **How much, and how fast?** Estimate rows, writes per second, and growth. Rough numbers are enough.
3. **What does a wrong or old answer cost?** A stale like-count costs nothing. A stale bank balance is serious.
4. **What must change together?** Anything that has to be all-or-nothing should live in **one** database.
5. **Who will look after it?** Backups, upgrades, and 3 a.m. alarms are part of the choice. A managed service or a tool your team knows is worth a lot.

![A decision path: start with one relational database and add others only for a specific need](assets/choose-path.svg)

> **How to read this diagram:** Begin at the top with one relational database. Each question on the way down is a real problem you can measure. Only when the answer is yes do you move right and add something. Most stores never get past the second box.

### Matching needs to families

| If your main need is... | Look at | Because |
|---|---|---|
| Linked records, rules, and new questions | Relational | Joins, constraints, transactions |
| Very fast lookups by key, short-lived data | Key-value | Kept in memory, no searching |
| Self-contained records that vary in shape | Document | One read loads the whole thing |
| A constant flood of writes, known questions | Wide-column | LSM engine, spread over machines |
| Following connections many steps deep | Graph | Relationships are stored as data |
| Totals over millions of rows | Column store | Reads only the columns it needs |
| Searching text by relevance | Search engine | Built for words and ranking |

### Growing one step at a time

Here is the store from its first day to its busiest. Notice how long one database lasts.

1. **50 orders a day.** One PostgreSQL server. Backups switched on.
2. **The order history page gets slow.** A plan shows a full scan. Fix: **an index**. (Lessons 6 and 8)
3. **Every page view loads the same 50 popular products.** Fix: **a cache**, often Redis, that holds those answers for a minute.
4. **Monthly reports slow down the checkout.** Fix: **a replica** for reports, or a column store. (Lessons 5 and 12)
5. **You want to record every click, 50,000 a second.** Fix: **a wide-column database** or an event log for that data only. Orders stay where they are.
6. **Orders outgrow the largest server you can buy.** Fix: **sharding**. Very few stores get here.

Each step fixes a problem that somebody measured. The cheapest fix comes first, too: an index costs a minute, and a second database costs years of care.

### The price of a second database

Using several databases, each for what it does best, is called **polyglot persistence**. It works, but the moment the same fact lives in two places, they can disagree.

Suppose you save an order in PostgreSQL and then add it to a search engine. If the program crashes between the two, the order exists but can't be found. You can't wrap both in one transaction, because they are separate systems. This is the **dual-write problem**.

The usual answer has two parts:

- **Name one source of truth.** Orders live in PostgreSQL. The search engine is a copy that you could rebuild at any time.
- **Use an outbox.** In the *same transaction* as the order, save a row in an `outbox` table that says "tell the search engine about this order". A separate worker reads that table and does the telling, trying again until it works.

```diagram-flow
Save the order and an outbox row together -> Worker reads the outbox -> Worker updates the search engine -> Worker marks the row as done
caption: If anything crashes, the outbox row is still there, so the work is tried again.
```

### Before you go live

Whatever you choose, these matter more than the brand:

- **Backups that you have actually restored.** A backup you've never tested is only a hope.
- **A connection pool.** Opening a connection is slow, and servers have a limit. A pool keeps a few open and shares them.
- **Slow query logs.** Know which questions are slow before your users tell you.
- **Careful table changes.** Test them on a copy, and avoid ones that lock a busy table for long.
- **Least privilege.** The app's login should be able to do only what the app needs.

## Interactive Sandbox Lab

```sandbox
type: db-choose
title: Live Lab — Grow the Store Without Overbuilding It
prompt: Six problems arrive as the store grows. Each time, choose the simplest fix that solves the problem you can see.
```

## Real-World Code Snippet

Here is the outbox idea, complete and working. The order and the "to do" note are saved together, and the worker can safely be run again:

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT NOT NULL) STRICT;
  CREATE TABLE outbox (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0) STRICT;
`);

function placeOrder(customer) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const { lastInsertRowid } = db.prepare('INSERT INTO orders (customer) VALUES (?)').run(customer);
    db.prepare('INSERT INTO outbox (order_id) VALUES (?)').run(lastInsertRowid);
    db.exec('COMMIT'); // the order and the note exist together, or not at all
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Runs every few seconds. "send" updates the search engine, cache, or email service.
async function runOutbox(send) {
  for (const row of db.prepare('SELECT id, order_id FROM outbox WHERE done = 0 ORDER BY id').all()) {
    try {
      await send(row.order_id);
      db.prepare('UPDATE outbox SET done = 1 WHERE id = ?').run(row.id);
    } catch {
      break; // leave it for the next run, and keep the order of events
    }
  }
}

placeOrder('Ana');
placeOrder('Ben');

const searchEngine = new Set(); // a set, so adding the same order twice does no harm
let online = false;
const send = async (id) => { if (!online) throw new Error('offline'); searchEngine.add(id); };

await runOutbox(send);
console.log(searchEngine.size); // 0   the search engine was down, but nothing was lost
online = true;
await runOutbox(send);
console.log(searchEngine.size); // 2   both orders arrived on the next run
```

If the worker crashes after sending but before marking the row as done, it will send that order **again** next time. So the receiving side must cope with repeats. Being safe to repeat is called being **idempotent**.

## Gotchas / Common Misconceptions

- **"Big companies use it, so we should."** They have problems of a size you don't have, and whole teams to look after the answer.
- **"We'll switch databases later if we need to."** Moving live data is slow and risky. But picking something exotic "to be safe" is usually the more expensive mistake.
- **A cache treated as the truth.** Everything in a cache should be safe to lose. If emptying it would lose data, it isn't a cache.

## Active Recall Check

1. A friend is starting a small online store and wants to use four different databases "so it scales". What would you suggest, and what would make you add a second one?
2. You save an order in your main database and then update a search engine. Why can the two disagree, and how does an outbox fix it?

## Model Answer

1. Start with **one relational database**. It handles linked data, new questions, and transactions, and a single server goes a long way. Add a second only for a **specific, measured problem** that an index or a simpler fix can't solve, such as a cache for the same few pages or a column store for heavy reports.
2. They are separate systems, so **no single transaction covers both**. A crash between the two saves leaves the order in one and not the other. With an outbox, a note about the pending update is saved **in the same transaction as the order**. A worker then keeps trying until the search engine is updated.
