# 📍 Lesson 12 of 13 — Replicas, Shards & Consistency

One machine can fail, and one machine can become too small. There is an answer to each, and they are easy to confuse:

- **Replication** keeps *the same data* on several machines. It helps when a machine fails, and it spreads the reading.
- **Sharding** puts *different data* on different machines. It helps when the data or the writes are too much for one.

Large systems do both: they divide the data into shards and keep several copies of each.

## Replication: one leader, several followers

Usually one machine is the **leader**, also called the *primary*. All writes go there. It sends its log from lesson 9 to the **followers**, or *replicas*, and they replay it. Reads can go to any of them.

When does the leader report "saved"?

| | It waits for | Gain | Cost |
|---|---|---|---|
| **Synchronous** | At least one follower | The change is safe on two machines | Every write takes longer |
| **Asynchronous** | Nobody | Writes are fast | Followers are a little behind |

Being behind is called **replication lag**. Usually it's a fraction of a second. Under heavy load, it can be minutes.

With lag, you can save something, read it back from a follower, and not find it. That's a **stale read**. Nothing is lost, but it looks that way. A common remedy is **read your own writes**: after someone changes something, their reads go to the leader for a few seconds.

## When the leader fails

Then a follower takes its place. This is a **failover**, and two things can go wrong:

- **Missing writes.** With asynchronous replication, the new leader may never have received the last few changes.
- **Split brain.** The old leader comes back and still thinks it's in charge. Now two machines accept writes, and their data drifts apart.

To prevent the second, a **majority** has to agree on the leader. That's why such groups have three or five machines. With two, one of them is no majority.

## Asking more than one copy

Some databases have no single leader. Cassandra, for example, lets you decide how many copies must confirm a write (*W*) and how many are asked in a read (*R*). With *N* copies in total, there's one simple rule:

```text
W + R > N   →  a read always meets
               the newest value
```

With three copies, writing to two and reading from two always works: any two groups of two have at least one machine in common. Such a group is called a **quorum**. Writing to one and reading from one is faster, but you may get an old value.

## Sharding: which row goes where?

For sharding, you need a rule that turns each row into a machine. The column it uses is the **shard key**. It has two jobs:

1. **Spread the work evenly.** A machine that gets most of it is a **hot shard**, and adding more machines doesn't help.
2. **Keep together what you ask for together.** A question that needs only one shard is fast. One that needs all of them is as slow as the slowest.

A date sounds sensible, but all of *today's* orders would go to the same machine. Usually you take a **hash** of an ID, a number that looks random but is always the same for the same input:

```js
import { createHash } from 'node:crypto';

function shardFor(customerId, shards) {
  const hash = createHash('sha256')
    .update(String(customerId)).digest();
  return hash.readUInt32BE(0) % shards;
}
```

In the lab, you try to read an old value from copies, and then look for a shard key that does both jobs.

```sandbox
type: db-replicas-shards
```

## Adding a machine

With `hash % 4`, a fifth machine is a problem. `hash % 5` gives a different result for four out of five rows, so 80% of the data would have to move.

**Consistent hashing** avoids that. Imagine the hash values on a circle. Every machine has a place on it, and each row belongs to the next machine clockwise. A new machine takes over only the piece just before it, and everything else stays where it is.

Even so, sharding is hard to undo. Joins and transactions across shards are slow and complicated. So do it late, when one machine really isn't enough anymore.

## What CAP really says

The **CAP theorem** is often quoted as "consistency, availability, partition tolerance: pick two". That's misleading, because one of them isn't a choice.

A **partition** means that machines can't reach each other, for example because a cable is cut. That happens, whether you want it or not. The real question is what they should do *until it's repaired*:

| Choice | What the cut-off machine does | You get |
|---|---|---|
| **Consistency** | Refuses requests | Errors, but nothing wrong |
| **Availability** | Answers with what it has | Answers, some of them outdated |

While the network works, you can have both. And the choice depends on what a wrong answer costs. An account balance should rather refuse. A shopping cart can answer and sort things out later.

## Strong and eventual consistency

**Strong consistency** means that every read sees the latest saved write, as if there were only one copy. **Eventual consistency** means that copies may differ for a while but end up the same once nothing new arrives.

If two copies accept different changes to the same row, somebody has to win. Cassandra keeps the one with the latest timestamp and drops the other without a message.

One last thing: a replica is not a backup. Delete a table by mistake, and a moment later it's gone from every copy.

```quiz
title: Copies and pieces

# pick
Reads are slow because too many people are reading. The data fits easily on one machine. What helps?
* More replicas | Each one has all the data and can take part of the reading.
- More shards | Dividing the data makes everything more complicated and solves a different problem.
- A larger page size | That changes how rows are packed, not how many readers there are.

# pick
You save a comment, reload the page, and it's missing. A minute later it's there. What happened?
- The comment was lost, and then restored from the log | It was safe the whole time.
- The database rolled it back at first | A rollback would have removed it for good.
* The page was read from a follower that was behind | A stale read. Reading from the leader for a few seconds would prevent it.

# guess
There are five copies, and each write is confirmed by three of them. From how many copies do you have to read to be sure of the newest value?
scale: 1 to 5
unit: copies
answer: 3
within: 0
= 3 + 3 is more than 5, so the two groups share at least one copy. With two, they could miss each other.

# pick
Orders are divided over four machines by order date. What's wrong with that?
- Dates can't be turned into a shard | They can, one range of dates for each machine.
* All new orders go to one machine | The others hold only old orders. That is a hot shard.
- A customer can't have orders on several days | They can, and their orders would then be spread out as well.

# pick
The connection between two groups of machines is cut. A bank's database refuses requests on the smaller side. What did it choose?
- Availability | Then it would answer, perhaps with an old balance.
- Partition tolerance | That isn't a choice. The partition is already there.
* Consistency | Better no answer than a wrong one.
```
