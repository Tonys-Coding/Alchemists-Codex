# Database Decision Guide

Use this page when you are choosing a database, looking for the same idea under a different name, or tracking down a problem.

## Which family fits?

| You mostly need to... | Prefer | Avoid |
|---|---|---|
| **Link records and answer new questions** | Relational (PostgreSQL, MySQL, SQLite) | Designing around a single page of the app |
| **Look things up by a known key, very fast** | Key-value (Redis) | Using it as the only copy of data you can't lose |
| **Load a whole record that varies in shape** | Document (MongoDB) | Nesting lists that never stop growing |
| **Take in a constant flood of writes** | Wide-column (Cassandra) | Asking questions you didn't design a table for |
| **Follow connections many steps deep** | Graph (Neo4j) | Using it for simple lists and totals |
| **Add up millions of rows** | Column store (DuckDB, ClickHouse) | Using it for single-order updates |
| **Store data inside one app or device** | Embedded (SQLite) | Many machines writing to one file |

## The same idea, different names

| Idea | PostgreSQL | MySQL (InnoDB) | MongoDB | Cassandra |
|---|---|---|---|---|
| **A record** | Row | Row | Document | Row |
| **A group of records** | Table | Table | Collection | Table |
| **Combine two groups** | `JOIN` | `JOIN` | `$lookup` | Not supported |
| **See how it ran** | `EXPLAIN ANALYZE` | `EXPLAIN ANALYZE` | `explain()` | `TRACING ON` |
| **Full scan** | Seq Scan | `type: ALL` | `COLLSCAN` | `ALLOW FILTERING` |
| **Crash log** | WAL | Redo log | Journal | Commit log |
| **Copies** | Standby | Replica | Secondary | Replica |

## Defaults worth knowing

| Database | By default | One thing that surprises people |
|---|---|---|
| **PostgreSQL** | Read Committed isolation | Foreign keys aren't indexed automatically |
| **MySQL (InnoDB)** | Repeatable Read isolation | A read followed by a write can still lose an update |
| **SQLite** | Serializable isolation | Foreign keys are off until you turn them on |
| **MongoDB** | Single-document writes are all-or-nothing | One document can't be larger than 16 MB |
| **Redis** | Commands run one at a time | By default, a crash can lose the most recent writes |
| **Cassandra** | You choose per request | When two writes clash, the latest timestamp wins |

## Symptom, then first check

| What you see | Check first |
|---|---|
| **One page is slow** | Its query plan. Look for a full scan that returns few rows |
| **Everything is slow at once** | A long-running transaction, or too few connections in the pool |
| **It was fast last month** | Whether the table grew and the statistics are out of date |
| **Stock or balances are slightly wrong** | Code that reads a number, changes it, and writes it back |
| **"Deadlock detected"** | Whether two parts of the code lock the same rows in a different order |
| **"Could not serialize access"** | Whether the code runs the transaction again |
| **New data is missing, then appears** | Whether the read went to a replica that is behind |
| **One shard is overloaded** | Whether the shard key is a date or a rising number |

## Release questions

1. What are the ten most common questions this app will ask, and does each one have an index?
2. Which changes must succeed or fail together, and are they in one transaction?
3. What happens if two people do this at the same moment?
4. When was a backup last restored, and how long did it take?
5. If a copy of the data is out of date, who notices, and what does it cost?
