# Cheat Sheet

The thirteen lessons in one place: the main ideas, what to use when, and what to check when something goes wrong.

## The main idea of each lesson

1. **What a database is for.** It handles four things that a file leaves to you: many users, crashes, rules, and fast searches.
2. **Families.** Relational, key–value, document, wide-column, graph. Choose by the questions you'll ask.
3. **Modeling.** Store each fact once, in the table whose rows it describes. Keys link the tables again.
4. **Asking.** Join, filter, group, sort. `LEFT JOIN` keeps rows without a match. Pass user input as a parameter, never as part of the SQL.
5. **Pages.** The database reads whole pages. What counts is how many it needs, and how many come from disk.
6. **Indexes.** A sorted structure that skips most of the table. First the columns you compare with `=`, then the one you sort by.
7. **Storage engines.** A B-tree changes pages in place. An LSM-tree collects changes, writes them in one go, and merges later.
8. **Query plans.** The planner estimates and takes the cheapest route. Compare its estimate with what really happened.
9. **Transactions.** All of the changes or none. The log is on disk before you hear "saved".
10. **Many users.** Reading, calculating, and writing back loses updates. Use one statement, or lock the row.
11. **Isolation levels.** A level says which surprises are still possible. Stricter ones answer with an error, so be ready to try again.
12. **Copies and shards.** Copies are for failures and for reading. Shards are for size. Copies can be out of date.
13. **Choosing.** Start with one relational database. Things that have to change together belong in one place.

## A query and its order

The numbers show in which order the parts take effect:

```sql
/* 5 */ SELECT c.name,
          SUM(o.total) AS spent
/* 1 */ FROM customers c
        JOIN orders o
          ON o.customer_id = c.id
/* 2 */ WHERE c.city = 'Lisbon'
/* 3 */ GROUP BY c.id, c.name
/* 4 */ HAVING SUM(o.total) > 50
/* 6 */ ORDER BY spent DESC
/* 7 */ LIMIT 10;
```

## Numbers worth knowing

- **100 nanoseconds:** a page from memory
- **100 microseconds:** a page from a solid-state drive, a thousand times as long
- **8 kB:** a page in PostgreSQL (SQLite 4, MySQL 16)
- **3 levels:** enough for a B-tree with millions of entries
- **5 indexes:** made writing about nine times slower in our test
- **W + R > N:** a read always meets the newest value

## What each level allows

| Level | Different answers to the same question | Write skew |
|---|---|---|
| **Read Committed** | Yes | Yes |
| **Repeatable Read** | No | Yes |
| **Serializable** | No | No |

PostgreSQL starts with Read Committed, MySQL with Repeatable Read, SQLite with Serializable.

## Terms that are easy to mix up

| Term | Meaning |
|---|---|
| **Primary key** | Identifies a row in its own table |
| **Foreign key** | Leads to a row in another table |
| **Full scan** | Reads the whole table |
| **Cache hit** | The page was in memory already |
| **Memtable** | New changes in memory, before they go to a file |
| **Snapshot** | The data as it was at one moment |
| **Deadlock** | Two transactions wait for each other |
| **Replica** | The same data on another machine |
| **Shard** | Different data on another machine |

## When something is slow or wrong

| What you see | Look at | Lesson |
|---|---|---|
| One query is slow | Its plan. A full scan for a few rows needs an index | 6, 8 |
| Expected and actual rows are far apart | Outdated statistics | 8 |
| It was fast until the data grew | Whether the busy pages still fit into memory | 5 |
| Everyone is waiting | A long transaction that holds a lock | 10 |
| The stock is slightly wrong | Code that reads, calculates, and writes back | 10 |
| "Could not serialize access" | Whether the code tries again | 11 |
| A new row is missing, then it appears | A read from a follower that is behind | 12 |
| The same fact has two values | A fact that is stored twice | 3, 13 |
