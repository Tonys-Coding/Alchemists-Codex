# Final Challenge

In the lessons you met each part of a database by itself. Here they are all in one picture: the planner, the index, locks, memory, the log, the pages on disk, and a follower on another machine.

Requests come in, and for each one you decide which part acts next. Then the power fails, and after that, the disk.

```sandbox
type: db-whole-picture
```

If you took a wrong turn, these are the lessons to go back to:

- **Memory or disk:** lesson 5
- **Index or full scan:** lessons 6 and 8
- **The log, and what "saved" means:** lesson 9
- **Locks:** lesson 10
- **Followers and failover:** lesson 12
