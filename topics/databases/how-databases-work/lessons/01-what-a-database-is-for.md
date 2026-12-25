# 📍 Lesson 1 of 13 — What a Database Is For

## Definition & Framing

A **database** is an organized collection of data that programs can search, change, and trust. The software that looks after it is called a **database management system**, or DBMS. PostgreSQL, MySQL, SQLite, and MongoDB are all DBMSs. In everyday speech people say "database" for both the data and the software, and this course does too.

Picture an online store with a stockroom. If every employee walks in and moves boxes around, things go missing and nobody knows the real count. So the store hires a clerk. You ask the clerk for what you need, the clerk finds it, and the clerk refuses requests that make no sense. **A database is that clerk for your data.** Your code asks. It never touches the shelves itself.

This course follows one small online store from its first order to its busiest day. Every idea is shown on the same few customers, products, and orders, so you can focus on what changes.

## Deep Explanation

### Start with a plain file

Suppose the store saves its orders in a text file:

```json
[
  { "id": 1001, "customer": "Ana", "total": 64 },
  { "id": 1002, "customer": "Ben", "total": 180 }
]
```

To add an order, the program reads the whole file, adds one entry to the list, and writes the whole file back. For one person with ten orders, that works. As the store grows, four things go wrong.

1. **Finding things gets slow.** To find one order, the program has to read all of them. Ten is fine. Ten million is not.
2. **Two people can erase each other's work.** Ana and Ben check out at the same moment. Both copies of the program read a file with 100 orders. Each adds its own order and writes back a list of 101. The second write replaces the first, so one paid order is gone.
3. **A crash can leave half a file.** If the power fails partway through the write, the file can stop mid-word. Now none of the orders can be read.
4. **Nothing checks the data.** A bug can save a total of `"free"`, or an order for a customer who doesn't exist. A file accepts anything.

None of these show up on the day you build it. They appear later, when the data matters.

### What a database adds

Each of those problems has a matching job that the database does for you:

| Problem with a file | What the database does | Lessons |
|---|---|---|
| Slow to find one thing | Keeps an **index**, so it can jump close to the right place | 6 and 8 |
| Two writers clash | Makes them take turns, or gives each a safe view | 10 and 11 |
| A crash halfway through | Treats a group of changes as all or nothing | 9 |
| Bad data gets in | Enforces rules you write down, such as "a total can't be negative" | 3 |

There is one more benefit. You describe **what** you want, such as "Ana's orders, newest first", and the database works out **how** to get it. Lesson 4 covers that.

```diagram-compare
BAD: Orders in a plain file | Read everything to find one order | The last writer wins | A crash can leave half a file | Accepts any value
GOOD: Orders in a database | Jump close to the right order | Writers can't erase each other | A change happens fully or not at all | Refuses values that break your rules
caption: The same orders, kept two ways
```

### Two ways to run a database

**Embedded.** The database is a library that runs inside your program. SQLite is the best-known example. The whole database is normally a single file, and there is nothing to install or start. Phones, web browsers, and desktop apps rely on it. The main limit is that only one writer can change the data at a time, although writes are usually so short that small apps never notice.

**Client-server.** The database is its own program, running all the time and often on its own machine. Your app is the **client**. It connects over the network, sends a request, and gets an answer back. PostgreSQL, MySQL, MongoDB, and Cassandra all work this way. Many copies of your app can share the same data, and each connection can have its own login and permissions. In exchange, you have one more thing to run, protect, and back up.

![The client-server model: several clients reach one shared server through a network (Wikimedia Commons, LGPL)](assets/wikimedia/client-server-model.svg)

> **How to read this diagram:** The devices on the left are clients, and the machine on the right is the server they all share. In our store, the clients are copies of the store's app. Shoppers' phones talk to that app and never to the database directly. Every client goes through the same server, so there is one place that knows the true stock count and one place that enforces the rules.

Here is one short conversation between the two:

```diagram-sequence
Store app -> Database: save order 1001 for Ana, total 64
Database -> Database: check the rules, then save it safely
Database -> Store app: saved
Store app -> Database: which orders does Ana have?
Database -> Store app: 1001 and 1003
caption: The app asks and the database answers. The app never opens the data files itself.
```

### When a file is still the right choice

Files are fine for settings, logs, photos, and exports. You read those whole, and one program usually writes them. The signal to switch is when **several people or programs need to find, change, or share the same records**. SQLite makes that switch small, because it is still just one file on disk.

## Interactive Sandbox Lab

```sandbox
type: db-file-vs-database
title: Live Lab — Break a File, Then Try the Same Thing on a Database
prompt: Pick an accident and run it against a plain file. Then run the same accident against a database and compare what is left afterwards.
```

## Real-World Code Snippet

Node.js has SQLite built in, so you can try a real database without installing anything:

```js
// Works on Node.js 22.13 or newer.
import { DatabaseSync } from 'node:sqlite';

// ':memory:' keeps this demo off your disk. Use a file name to keep the data.
const db = new DatabaseSync(':memory:');

db.exec(`
  CREATE TABLE orders (
    id          INTEGER PRIMARY KEY,
    customer    TEXT    NOT NULL,
    total_cents INTEGER NOT NULL CHECK (total_cents >= 0)
  ) STRICT
`);

const add = db.prepare('INSERT INTO orders (customer, total_cents) VALUES (?, ?)');
add.run('Ana', 6400);
add.run('Ben', 18000);

try {
  add.run('Ana', 'free'); // a bug that a plain file would happily save
} catch (error) {
  console.log('Refused:', error.message);
  // Refused: cannot store TEXT value in INTEGER column orders.total_cents
}

const anas = db.prepare('SELECT id, total_cents FROM orders WHERE customer = ?').all('Ana');
console.log(anas.length); // 1
```

The rules live next to the data. `NOT NULL` means the value must be there. `CHECK` adds a condition of your own. `STRICT` tells SQLite to enforce the column types. Every program that uses this table gets the same protection, including one somebody writes next year. Money is stored as whole cents, because decimal fractions can pick up tiny rounding errors.

## Gotchas / Common Misconceptions

- **"A database is just a big spreadsheet."** A spreadsheet is for people to look at and edit by hand. A database enforces rules, serves many programs at once, and recovers from a crash.
- **"SQLite is only for practice."** It runs in real products on billions of devices. It struggles when many writers compete at the same moment. It isn't short on quality.
- **"My data is in a database, so it's backed up."** A database protects you from a crash halfway through a change. It can't protect you from a mistaken delete or a dead disk. For that you need copies stored somewhere else.

## Active Recall Check

1. A store keeps its orders in one text file. Two customers check out at the same moment, one order disappears, and no error appears. Explain step by step how that happened.
2. When would you choose an embedded database such as SQLite, and what would make you move to a client-server one such as PostgreSQL?

## Model Answer

1. Both checkouts **read the same file** before either had saved. Each added its own order to its own copy of the list, then wrote the **whole file** back. The second write replaced the first, so the first order vanished. Nothing failed from the program's point of view, which is why there was no error.
2. Choose **SQLite** when one app on one machine owns the data and you want nothing extra to run, such as a phone app or a small site. Move to a **client-server** database when several machines or many writers need to share the same data at once, or when you need separate logins and permissions.
