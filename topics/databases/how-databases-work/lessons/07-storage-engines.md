# 📍 Lesson 7 of 13 — Storage Engines: B-Trees vs. LSM-Trees

The **storage engine** is the part of a database that writes data to disk and reads it back. Two designs dominate, and they disagree about one thing: what to do when a value changes.

- A **B-tree** engine finds the page and **changes it where it is**.
- An **LSM-tree** engine never touches old files. It **writes the new value somewhere else and tidies up later**. LSM stands for *log-structured merge*.

## Changing the page where it is

The B-tree from the last lesson can hold more than an index. Many databases keep the table itself in one. To change an order, the engine walks to its page, changes it in memory, and later writes the page back to the same spot.

That makes reading easy: each key has exactly one place. Writing costs more. If a hundred changed orders are on a hundred pages, a hundred pages have to be written, scattered over the disk. And a page is always written whole, even if only one number on it changed.

## Collecting changes, then writing them in one go

An LSM engine collects changes in memory, already sorted, and writes them out in bulk:

```timeline
1 | Log | The change is added to the end of a log file, so that a crash can't lose it.
2 | Memtable | It goes into a sorted list in memory, the **memtable**. Now the write counts as done.
3 | Flush | When the memtable is full, it's written to disk as one sorted file, an **SSTable** (*sorted string table*). That file never changes again.
4 | Compaction | In the background, several files are merged into one, and outdated values are left out.
```

Whoever is waiting for the write waits for the first two steps only: one short line in a log and a change in memory. The flush is fast too, because the disk writes one long piece instead of many scattered ones.

## Reading: newest first

The same key can now be in several places: the memtable, yesterday's file, last week's file. The engine looks from **newest to oldest** and stops at the first match. An older file may contain the key as well, but with an outdated value.

The worst case is a key that doesn't exist, because then every file has to be checked. A **Bloom filter** helps with that. It's a small summary of each file that answers "is this key in here?" with either *definitely not* or *maybe*. All files that say "definitely not" are skipped without opening them.

## Deleting is a kind of writing

If files never change, how do you delete anything? You write a marker that says "this key is gone", a **tombstone**. A reader meets it first, because it's newer, and stops there.

The old value and the tombstone disappear when their files are merged. Until then they take up space, so deleting data can make an LSM database *larger* for a while.

In the lab you are the engine: you write, flush, look things up, and merge.

```sandbox
type: db-lsm-lab
```

## Both designs pay, at different times

| | B-tree | LSM-tree |
|---|---|---|
| A write | Changes a page in place | Goes to memory, then to disk in bulk |
| A read | One path to one place | May have to check several files |
| Extra writing | A whole page for a small change | The same data again with every merge |
| Extra space | Pages are never quite full | Old values wait to be merged away |
| Behaves | Steadily | Very fast writes, with work in the background |

Writing more than was changed is called **write amplification**. Reading more places than necessary is **read amplification**. No engine avoids both, so each one chooses which it can live with.

B-tree engines are in PostgreSQL, MySQL's InnoDB, SQLite, and MongoDB, databases that have to do a bit of everything. LSM engines are in Cassandra, ScyllaDB, HBase, and RocksDB, which were built to take in an endless stream of writes: messages, clicks, measurements.

The engine is independent of the family from lesson 2. MongoDB stores documents, and it does so in B-trees.

PostgreSQL has a habit of its own. When a row changes, it writes a new version of the row and leaves the old one for a while. The pages are still changed in place, though. Lesson 10 explains what the versions are for.

## A working LSM engine in 40 lines

Real engines add the log, Bloom filters, and a great deal of care. The idea fits on one screen:

```js
const GONE = Symbol('tombstone');

class TinyLsm {
  memtable = new Map();
  files = []; // newest first

  set(key, value) {
    this.memtable.set(key, value);
    if (this.memtable.size > 2) this.flush();
  }

  delete(key) {
    this.set(key, GONE);
  }

  flush() {
    const sorted = [...this.memtable]
      .sort(([a], [b]) => a - b);
    this.files.unshift(new Map(sorted));
    this.memtable = new Map();
  }

  get(key) {
    // Newest first, stop at the first match
    for (const place of
      [this.memtable, ...this.files]) {
      if (!place.has(key)) continue;
      const value = place.get(key);
      if (value !== GONE) return value;
      return undefined;
    }
  }

  compact() {
    // Oldest first, so newer values win
    const all = this.files.toReversed()
      .flatMap((file) => [...file]);
    const live = [...new Map(all)]
      .filter(([, value]) => value !== GONE)
      .sort(([a], [b]) => a - b);
    this.files = [new Map(live)];
  }
}
```

`get` never asks which file is right. Reading from newest to oldest is the whole rule.

```quiz
title: Two ways to save a change

# order
Put the steps of a write in an LSM engine in order.
1. Add it to the log
2. Put it in the memtable
3. Flush the full memtable to a sorted file
4. Merge that file with older ones
= The writer waits for the first two only. The rest happens later.

# pick
Key 1001 is in the memtable and in two files, each time with a different value. Which one counts?
- The one in the largest file | Size says nothing about age.
- The one in the oldest file, because it was saved first | It was the first value, and it has been changed since.
* The one in the memtable | It's the newest place, so its value is the latest.

# pick
After you delete many rows from an LSM database, it takes up more space than before. Why?
* Every delete adds a tombstone, and the old values are still there | Both go away when the files are merged.
- The deleted rows are moved into a backup | There is no backup. They're still in the old files.
- The files have to be padded with empty space | Files aren't changed after they're written, so nothing is padded.

# pick
A Bloom filter answers "maybe" for a file. What does the engine know?
- The key is in the file | "Maybe" isn't a promise. Sometimes the key isn't there.
- The key was in the file and has been deleted | A filter knows nothing about deletes.
* It has to look in the file to find out | Only "definitely not" saves the trip.
```
