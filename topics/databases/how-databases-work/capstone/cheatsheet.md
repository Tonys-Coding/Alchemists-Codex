# Curriculum Cheat Sheet: How Databases Work

A 5-minute recap of all 13 lessons, handy before you design a table, fix a slow page, or choose a database.

1. **What a database is for:** A plain file loses data when two people save at once, breaks when the power fails, and accepts nonsense. A database handles overlap, crashes, rules, and fast searches for you.
2. **The main families:** Relational links tables. Key-value looks things up by name. Document keeps a whole record together. Wide-column suits a flood of writes. Graph follows connections. Choose by the questions you ask.
3. **Modeling data:** Store each fact once and point to it with a key. Let the database enforce the rules. In a document database, nest what you read together and link what is shared or keeps growing.
4. **Asking for data:** Describe the result, not the steps. Join, filter, group, then sort. Use `LEFT JOIN` to keep rows that have no match, and never paste user input into a query.
5. **Data on disk:** A database reads whole pages, never single rows. Memory is far faster than disk, so a warm cache matters. Row stores suit apps, and column stores suit totals.
6. **Indexes:** A sorted, separate structure that skips most of the table. In a combined index, the first column matters most. Every index makes writes slower, so add one for a reason.
7. **Storage engines:** A B-tree updates in place and reads predictably. An LSM-tree appends, then merges later, so it takes in writes quickly and does more work when reading.
8. **Query plans:** The planner compares routes using statistics and picks the cheapest guess. Read the plan from the inside out, and look for big gaps between expected and actual rows.
9. **Transactions and recovery:** All of the changes or none. The log reaches the disk before "confirmed" does, so a committed change survives a crash. Keep transactions short.
10. **Many users at once:** Two people who read and then write can undo each other's work. Use one atomic update or lock the row. Lock in a fixed order. Old row versions let readers carry on while others write.
11. **Isolation levels:** Each level allows certain surprises. The defaults differ, and so does the meaning of the names. Stricter levels stop unsafe work, so your code must be ready to try again.
12. **Replicas, shards, consistency:** Copies help with reads and failures, but they lag. Splits add room, but the key decides whether one machine gets all the work. When the network breaks, choose between refusing and being out of date.
13. **Choosing:** Start with one relational database. Add another only for a problem you have measured. Things that must change together belong in one database.

## When something is slow
1. **Look at the plan** before you change anything. (Lesson 8)
2. **Full scan for a few rows?** Add or fix an index. (Lesson 6)
3. **Same answer, thousands of times?** Cache it. (Lesson 13)
4. **Heavy reports next to live checkouts?** Move them to a replica or a column store. (Lessons 5 and 12)
5. **Everyone waiting?** Look for a long transaction holding a lock. (Lessons 9 and 10)

## When something is wrong
1. **Count too low after a busy day?** Look for read-then-write code. (Lesson 10)
2. **A new order is missing, then appears?** It was read from a replica that is behind. (Lesson 12)
3. **Two systems disagree?** Look for two saves with no outbox. (Lesson 13)
4. **The same fact has two values?** It is stored in more than one place. (Lesson 3)

## What's Next
- **One database in depth:** pick PostgreSQL or SQLite and learn its tools, settings, and backups properly.
- **Database security:** permissions, encryption at rest, and keeping secrets out of your code.
- **Search and vector databases:** finding things by relevance or by meaning. The Modern AI course covers embeddings.
