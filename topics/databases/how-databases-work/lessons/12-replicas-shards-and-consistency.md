# 📍 Lesson 12 of 13 — Replicas, Shards & Consistency

**Quick Recall (from Lessons 9–11):**
1. *Why can a database replay a confirmed order after a crash?* → The write-ahead log reached the disk before the order was confirmed.
2. *What is the simplest way to stop the last lamp being sold twice?* → One statement that checks and changes the stock together.

**Recap:** Everything so far has happened on one machine. One machine can fail, and one machine has a limit. Today the store grows past both.

## Definition & Framing

There are two ways to use more machines, and they solve different problems.

- **Replication** keeps **copies of the same data** on several machines. It helps when a machine fails and when you have lots of reads.
- **Sharding** **splits the data** so that each machine holds a different part. It helps when there is too much data, or too many writes, for one machine.

Think of a popular cookbook. Replication is printing more copies, so more people can read at once and losing one is no disaster. Sharding is splitting the encyclopedia into volumes A–F, G–M, and so on, because one shelf can't hold it all.

```diagram-compare
CARD: Replication | Every machine has all the data | More readers, and a spare if one fails | Doesn't give you more room for writes
CARD: Sharding | Each machine has part of the data | More room for data and writes | Questions across shards get harder
caption: Large systems often do both, with several copies of each shard.
```

## Deep Explanation

### Replication: one leader, several followers

The usual setup has one **leader**, also called the *primary*. All writes go there. It sends its log, the one from Lesson 9, to the **followers**, or *replicas*, and they replay it. Reads can go to any of them.

The big question is: **does the leader wait for the followers before it says "saved"?**

- **Synchronous:** it waits. A confirmed order is on at least two machines. But each write takes longer, and a slow follower slows everyone down.
- **Asynchronous:** it doesn't wait. Writes are quick, but the followers are slightly behind. That gap is **replication lag**. It is usually a fraction of a second, and it can grow to minutes under heavy load.

Asynchronous is a common default, including in PostgreSQL and Redis.

### Reading old data

Lag causes a very common complaint: "I just placed an order and it isn't in my list!"

```diagram-sequence
Ana -> Leader: place order 1006
Leader -> Ana: saved
Ana -> Follower: show my orders
Follower -> Ana: 1001 and 1003
Leader -> Follower: here is order 1006
caption: The order is safe. Ana asked a follower that hadn't heard about it yet.
```

This is a **stale read**. Nothing was lost, but Ana thinks it was, and she may order again. A simple fix is to send people's reads to the leader for a short time after they write something. That is called **reading your own writes**. Pages where a short delay does no harm, such as product reviews, can use followers all the time.

### When the leader fails

If the leader dies, a follower takes over. That is a **failover**. Two things can go wrong:

- **Lost writes.** With asynchronous replication, the new leader may never have received the last few orders.
- **Split brain.** The old leader comes back and still thinks it's in charge. Now two machines accept writes, and their data drifts apart. Good systems need a majority of machines to agree on who leads, which is why you often see three or five rather than two.

### Sharding: choosing how to split

To split the orders over four machines, you need a rule that says which machine holds which order. The column that decides is the **shard key**, and it's the most important choice in this lesson.

![Three ways to choose a shard key, and how evenly today's orders spread over four machines](assets/shard-keys.svg)

> **How to read this diagram:** Each group of bars is one way to split the same orders over four machines, and the height shows how many of *today's* orders land on each. Splitting by date sends every new order to the last machine. Splitting by country is uneven, because most customers live in one place. Splitting by a hash of the customer ID spreads them evenly.

A **hash** turns any value into a number that looks random but is always the same for the same input. Hashing the customer ID spreads customers evenly, and all of Ana's orders still end up together.

A machine that gets far more than its share is a **hot shard**. Adding machines won't help if one key sends everything to the same place.

A good shard key does two jobs:

1. It **spreads** the work evenly.
2. It keeps together the data you **ask for together**.

With customer ID as the key, "Ana's orders" goes to one machine. "Total sales today" has to ask all four and add up the answers. And a transaction that touches two customers may now involve two machines, which is slower and more complicated. So shard late, once one machine really isn't enough. It's hard to undo.

Growing is awkward too. If the rule is `hash % 4` and you add a fifth machine, most of the orders suddenly belong somewhere else. **Consistent hashing** solves this. It places machines and keys around a circle, so adding a machine moves only a small share of the data.

![Consistent hashing: keys and servers sit on one circle, and each key belongs to the next server along (Wikimedia Commons, CC BY-SA 4.0, by WikiLinuz)](assets/wikimedia/consistent-hashing.png)

> **How to read this diagram:** Five servers sit around one circle, at 74, 139, 220, 310, and 360. A file ("BLOB") hashes to 111, so it sits between 74 and 139. Follow the arrow clockwise: it belongs to the next server, 139. If you add a server at 120, only the files between 74 and 120 move to it. Everything else stays where it is.

### Strong or eventual?

**Strong consistency** means every read sees the latest confirmed write, as if there were only one copy. **Eventual consistency** means the copies may disagree for a while, but will match once the writes stop and everything has caught up.

Some databases let you choose for each request. Cassandra commonly keeps **three** copies of each row. You can ask for a write to reach a majority, two of them, and for a read to ask two as well. Any two groups of two out of three must **share at least one copy**, so the read meets the newest value. As a rule: *copies written + copies read > total copies*. Asking for one of each is faster, and it may give you old data.

### What the CAP theorem really says

CAP is often summed up as "Consistency, Availability, Partition tolerance: pick two". That is misleading.

A **partition** is a broken connection between machines. You don't get to choose whether networks break. They do. So the real question is narrower: **while two groups of machines can't talk to each other, what should they do?**

- **Refuse** requests they can't be sure about. The data stays correct, and some people see errors. This is choosing **consistency**.
- **Answer anyway** with what they have. Everyone gets a reply, and some replies are out of date. This is choosing **availability**.

![The popular CAP picture: consistency, availability, and partition tolerance as three overlapping shapes (Wikimedia Commons, CC BY-SA 4.0, by JamieMcCarthy)](assets/wikimedia/cap-venn.png)

> **How to read this diagram:** You'll see this picture everywhere, so it's worth knowing its flaw. It suggests three equal pairs to pick from: CA, CP, and AP. But broken networks aren't optional once you have more than one machine, so CA isn't really on offer. Read it as: *when the network breaks*, choose CP (refuse) or AP (answer anyway). When the network is fine, you can have both.

A bank balance should refuse. A shopping cart can answer anyway and sort it out later. The right choice depends on **what a wrong answer costs**.

## Interactive Sandbox Lab

```sandbox
type: db-replicas-shards
title: Live Lab — Copies That Lag, Splits That Lean
prompt: In the first tab, place an order and read it back too soon, then cut the network. In the second, choose a shard key and see where today's orders land.
```

## Real-World Code Snippet

Two small pieces of routing code that many larger systems contain in some form:

```js
import { createHash } from 'node:crypto';

// 1. Which shard holds this customer? The same input always gives the same answer.
export function shardFor(customerId, shardCount) {
  const digest = createHash('sha256').update(String(customerId)).digest();
  return digest.readUInt32BE(0) % shardCount;
}

// 2. After someone writes, read from the leader for a few seconds.
const lastWrite = new Map();
const STICKY_MS = 5_000;

export function noteWrite(customerId, now = Date.now()) {
  lastWrite.set(customerId, now);
}

export function pickDatabase(customerId, { leader, followers }, now = Date.now()) {
  const wroteRecently = now - (lastWrite.get(customerId) ?? -Infinity) < STICKY_MS;
  if (wroteRecently || followers.length === 0) return leader;
  return followers[Math.floor(Math.random() * followers.length)];
}

const counts = [0, 0, 0, 0];
for (let id = 1; id <= 10_000; id += 1) counts[shardFor(id, 4)] += 1;
console.log(counts); // four numbers, each close to 2,500

noteWrite('ana', 1_000);
const machines = { leader: 'leader', followers: ['follower 1'] };
console.log(pickDatabase('ana', machines, 2_000)); // leader       (she just wrote)
console.log(pickDatabase('ana', machines, 9_000)); // follower 1   (long enough ago)
```

In a real system the time of the last write would be stored somewhere all app servers can see, such as the user's session.

## Gotchas / Common Misconceptions

- **"A replica is a backup."** Delete a table by mistake, and every replica deletes it too, within moments. You still need real backups from earlier points in time.
- **"Sharding makes everything faster."** It helps questions that stay on one shard. Questions that need every shard are as slow as the slowest one.
- **"Eventual consistency means the data might be wrong forever."** It means *temporarily* behind. But if two machines accept different changes to the same thing, there must be a rule for choosing a winner. Cassandra keeps the one with the latest timestamp, and the other is silently dropped.

## Active Recall Check

1. Ana places an order, reloads the page, and the order is missing. A minute later it appears. What happened, and how would you prevent it?
2. Why is the order date a poor shard key for a busy store, and why is customer ID usually better?

## Model Answer

1. Her order was saved on the **leader**, but her next read went to a **follower** that hadn't received it yet. That is replication lag causing a stale read. For a short time after someone writes, send their reads to the leader.
2. All of today's orders share today's date, so every new write goes to **one hot shard** while the others sit idle. A hash of the customer ID **spreads** the writes evenly, and it also keeps each customer's orders **together**, so an order history needs only one machine.
