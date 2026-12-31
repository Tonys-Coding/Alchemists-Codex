# 📍 Lesson 1 of 13 — What a Database Is For

A **database** is an organized collection of data that many programs can search, change, and share. The program that looks after it is a **database management system**, or DBMS. PostgreSQL, SQLite, and MongoDB are DBMSs, although most people simply call them databases.

You could keep the same data in an ordinary file. A database is worth having because it does four jobs that a file leaves to you.

## Four jobs a file leaves to you

**1. Finding one record.** A file has no idea what is inside it. To find one order, a program reads from the beginning until it gets there. A database keeps an **index**, a sorted structure that leads almost straight to the right place.

**2. Keeping writers apart.** Suppose two programs each load a file, change something, and save it. The second save replaces the first one completely. One change is gone, and nobody gets an error. A database makes sure that changes happening at the same time don't erase each other. This is **concurrency control**.

**3. Surviving a crash.** If the power fails while a file is being saved, half of it can be new and half old. A database groups changes into a **transaction**, which happens completely or not at all.

**4. Refusing bad data.** A file accepts anything: a price of `-5`, an order without a customer, the word `free` where a number belongs. In a database you write down **constraints**, rules that every record must follow, and it rejects whatever breaks them.

| Job | What the database uses | Lessons |
|---|---|---|
| Find records quickly | Indexes and query plans | 6, 8 |
| Keep writers apart | Locks, versions, isolation levels | 10, 11 |
| Survive a crash | Transactions and a log | 9 |
| Refuse bad data | Keys and constraints | 3 |

## You say what, the database works out how

With a file, you write the steps: open it, loop over the lines, compare, stop. With a database, you describe the result.

```sql
SELECT id, total
FROM   orders
WHERE  customer = 'Ana'
ORDER  BY id DESC;
```

This is a **query**. It says nothing about how to find Ana's orders. The database decides that itself, and it can change its mind when the table grows or gets a new index. Your query stays the same. Languages that work this way are called **declarative**.

## Inside your program, or on its own

There are two ways to run a database, and the difference matters more than the brand.

An **embedded** database is a library inside your program. SQLite is the best-known one. The whole database is usually one file, and there is nothing to install or start. Your phone has dozens of SQLite databases on it right now.

A **client–server** database is a program of its own, often on its own machine. Your app is the **client**: it connects over the network, sends queries, and gets results. PostgreSQL, MySQL, MongoDB, and Cassandra work like this.

| | Embedded | Client–server |
|---|---|---|
| Runs | Inside your program | As a separate server |
| Who can use it | Programs on one machine | Many programs on many machines |
| Writers at once | One | Many |
| Logins and permissions | None of its own | Yes |
| To look after | One file | A server, its backups, its updates |

Embedded doesn't mean unfinished or slow. If one app on one machine owns the data, it's often the better choice.

## A first database, with rules

Node.js has SQLite built in, so this runs without installing anything:

```js
import { DatabaseSync } from 'node:sqlite';

// ':memory:' keeps it off your disk
const db = new DatabaseSync(':memory:');

db.exec(`
  CREATE TABLE orders (
    id       INTEGER PRIMARY KEY,
    customer TEXT    NOT NULL,
    cents    INTEGER NOT NULL
             CHECK (cents >= 0)
  ) STRICT
`);

const add = db.prepare(`
  INSERT INTO orders (customer, cents)
  VALUES (?, ?)`);
add.run('Ana', 6400);
add.run('Ben', 18000);

try {
  add.run('Ana', -5);
} catch (error) {
  console.log(error.message);
  // CHECK constraint failed: cents >= 0
}
```

`NOT NULL` means the value has to be there. `CHECK` adds a rule of your own. `STRICT` makes SQLite enforce the types. The rules live with the data, so every program that uses this table has to follow them, including one that someone writes next year.

The amounts are whole cents on purpose. Numbers with a decimal point are stored in binary, where `0.1 + 0.2` isn't quite `0.3`. Money shouldn't have that problem.

## What happens to one query

Here is the whole machine at a glance. Each part gets its own lesson, so don't worry about remembering it now.

```timeline
1 | The query arrives | The database checks that it makes sense and that you're allowed to ask.
2 | The planner picks a route | Read everything, or use an index? (Lessons 6 and 8)
3 | Pages are fetched | Data is read in blocks called **pages**, from memory if possible and from disk if not. (Lesson 5)
4 | Changes go into a log first | So that a crash can't leave them half done. (Lesson 9)
5 | Others work at the same time | Locks and row versions keep them out of each other's way. (Lessons 10 and 11)
6 | Copies are updated | Other machines receive the same changes. (Lesson 12)
```

## When a file is enough

Settings, logs, photos, and exports are fine as files. One program writes them, and you read them whole. Move to a database when **several people or programs have to find, change, or share the same records**. SQLite makes that step small.

One thing a database doesn't do for you is keep a **backup**. It protects you from a crash halfway through a change. It doesn't protect you from deleting the wrong table or from a dead disk. For that you need copies kept somewhere else.

```quiz
title: Files and databases

# pick
Two programs load the same file, each adds one order, and each saves. One order is missing. What happened?
- The disk was full | Then at least one of the programs would have got an error.
* The second save replaced the first one | Each program saved its own copy. Nothing failed, so nobody noticed.
- The file system kept only the longer of the two versions | A file system doesn't compare contents. The last write wins.

# pick
An app on one phone keeps its own notes and works offline. What fits best?
* An embedded database such as SQLite | One app on one device owns the data, and there is no server to reach.
- A client–server database such as PostgreSQL | It would have to run somewhere, and the app couldn't reach it offline.
- A text file, since only one person uses it | It would work at first, but the app still has to search, update, and survive a crash.

# line
This table should refuse an order without a customer. Which line has to change?
| CREATE TABLE orders (
|   id INTEGER PRIMARY KEY,
>   customer TEXT,
|   cents INTEGER NOT NULL CHECK (cents >= 0)
| ) STRICT
= Without `NOT NULL`, the customer may be missing. `STRICT` checks the type of a value, not whether there is one.

# pick
Someone deletes the wrong 10,000 rows, and the change is saved. What does the database do about it?
- It notices that the rows were important and asks | It carries out valid commands. It can't know what you meant.
- It undoes the change after a restart | A saved change survives a restart. That is the point of saving it.
* Nothing. You need a backup | For the database this was a correct change. Only a copy from before can bring the rows back.
```
