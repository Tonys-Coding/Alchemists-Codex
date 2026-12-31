# How Databases Work
Familiarity: 🟢 New
Scope: Full floor-to-ceiling 13-lesson arc for beginners—starting from why databases exist and the main families, then modeling, querying, storage, and indexes, and ending with transactions, concurrent users, scaling, and choosing the right one. The examples use the same few tables throughout (customers, products, orders) and show where databases differ.

| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | What a Database Is For | What goes wrong with plain files, what a database adds, and embedded (SQLite) vs. client-server (PostgreSQL, MySQL) designs | 🟢 | ⬜ |
| 2 | The Main Database Families | Relational, key-value, document, wide-column, and graph databases, and what each data shape makes easy or hard | 🟢 | ⬜ |
| 3 | Modeling Data | Keys, relationships, and normalization in tables, and when a document database nests the same data instead | 🟢 | ⬜ |
| 4 | Asking for Data | Filtering, joining, and grouping in SQL, and how the same questions look in MongoDB and Redis | 🟢 | ⬜ |
| 5 | How Data Sits on Disk | Pages, memory caches, and why row stores suit apps while column stores suit analytics | 🟡 | ⬜ |
| 6 | Indexes | How B-tree and hash indexes find data quickly, why column order matters, and what each index costs on writes | 🟡 | ⬜ |
| 7 | Storage Engines: B-Trees vs. LSM-Trees | Updating in place vs. appending and merging, and why PostgreSQL and Cassandra made different choices | 🟡 | ⬜ |
| 8 | Query Plans | How a database picks a route to the data, reading EXPLAIN output, and spotting the slow step | 🟡 | ⬜ |
| 9 | Transactions & Crash Recovery | All-or-nothing changes, what ACID promises, and how a write-ahead log survives a crash | 🟡 | ⬜ |
| 10 | Many Users at Once | Race conditions, locks, deadlocks, and how keeping several row versions lets readers and writers work together | 🔴 | ⬜ |
| 11 | Isolation Levels | What each level allows, lost updates and write skew, and why the default differs from one database to another | 🔴 | ⬜ |
| 12 | Replicas, Shards & Consistency | Copying data vs. splitting it, stale reads, failover, and what the CAP theorem really says | 🔴 | ⬜ |
| 13 | Choosing a Database | Matching access patterns to a family, when one database is enough, and the trade-offs of adding a second | 🔴 | ⬜ |
