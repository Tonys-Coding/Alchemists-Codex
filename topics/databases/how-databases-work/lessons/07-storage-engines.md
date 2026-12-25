# 📍 Lesson 7 of 13 — Storage Engines: B-Trees vs. LSM-Trees

**Recap:** A B-tree keeps data sorted so it can be found in a few hops, and every write has to keep it sorted. That raises a question: what if you have far more writes than reads?

## Definition & Framing

A **storage engine** is the part of a database that decides how data is written to disk and read back. Two designs dominate.

- A **B-tree** engine finds the right page and **changes it where it is**.
- An **LSM-tree** engine never changes old files. It **writes new ones and merges them later**. LSM stands for *log-structured merge*.

Picture two ways to run an office. In the first, every new letter goes straight into the correct folder in the filing cabinet. That takes a moment per letter, but finding one later is easy. In the second, letters land in a tray on the desk. When the tray is full, you sort it and put the whole bundle on a shelf. Taking in letters is very quick, but finding one means checking the tray and then the bundles.

## Deep Explanation

### B-trees: update in place

To change one order, a B-tree engine walks down the tree, loads the page, changes it in memory, and later writes that page back to the same spot on disk.

If a hundred orders change on a hundred different pages, that is a hundred separate pages to write, scattered around the disk. If a page is full, it **splits** into two, and the signpost above has to change as well.

Reading is steady and predictable. One path from top to bottom finds the answer, and each key lives in one place.

### LSM-trees: collect, then write in one go

An LSM engine handles the same changes in four steps:

1. **Write it down in a log.** The change is added to the end of a file, so it survives a crash.
2. **Put it in the memtable.** This is a sorted list kept in memory. As soon as the change is in both places, the write is done.
3. **Flush.** When the memtable is full, it is written to disk in one long sweep as a sorted file, called an **SSTable** (*sorted string table*). That file is never edited again.
4. **Compact.** In the background, several SSTables are merged into one. Old versions of the same key are thrown away.

```diagram-flow
Write arrives -> Add to the log -> Add to the memtable -> Flush a sorted file -> Merge files in the background
caption: The path of a write in an LSM engine. The person waiting only waits for the first two steps.
```

![An LSM tree on disk: small sorted files at the top are merged into fewer, larger ones below (Wikimedia Commons, CC BY-SA 4.0, by Ben Stopford)](assets/wikimedia/lsm-tree.png)

> **How to read this diagram:** Each bar is one sorted file on disk. The top row, Level 0, holds the newest files, each one a memtable that was flushed. Follow the arrows down: several small files are merged into one bigger file on the next level, so there are fewer and larger files as you go. All the arrows point one way. Nothing ever goes back to edit a file.

### The price: reading takes more looking

An order might be in the memtable, or in the newest file, or in one from last week. The engine checks from **newest to oldest** and stops at the first match, because the newest version is the correct one. A key that doesn't exist is the worst case, since every file would need checking.

A clever trick helps. Each file comes with a **Bloom filter**, a tiny summary that can answer "is this key in here?" with either **"definitely not"** or **"maybe"**. Files that say "definitely not" are skipped without being opened.

### Deleting without deleting

If files are never edited, how do you remove something? You write a marker that says "this key is gone". The marker is called a **tombstone**. Readers see it first, because it is newer, and stop there. The old value and the tombstone both disappear during a later merge. So deleting data in an LSM database can briefly make it *bigger*.

### Comparing the two

| | B-tree | LSM-tree |
|---|---|---|
| A write | Changes a page where it sits | Adds to memory, flushed in bulk later |
| A read | One short path | May check several files |
| Extra work | Rewrites a full page for a small change | Rewrites data again during merges |
| Disk space | Pages are partly empty | Compact, but old versions wait to be cleaned up |
| Feels like | Steady | Very fast writes, with background work |

The extra writing in the third row has a name: **write amplification**. Both designs have it. They just pay at different times.

### Why PostgreSQL and Cassandra chose differently

**PostgreSQL** is a general-purpose database. Its users mix reads, updates, and complex questions, and they expect steady response times. Updating pages in place suits that. MySQL's InnoDB and SQLite made the same choice. PostgreSQL adds a twist: changing a row writes a new version of it, as Lesson 10 explains. But its tables and indexes are still pages that get rewritten where they sit.

**Cassandra** was built to accept a constant flood of writes across many machines, such as messages, clicks, and sensor readings. Collecting writes in memory and flushing them in long sweeps suits that. RocksDB, ScyllaDB, and HBase work in a similar way.

One warning about labels: the engine is separate from the family in Lesson 2. MongoDB is a document database, and its default engine, WiredTiger, uses B-trees.

## Interactive Sandbox Lab

```sandbox
type: db-lsm-lab
title: Live Lab — Fill the Tray, Flush It, Merge It
prompt: Save orders until the memtable flushes to a file. Look up an old order and count the places checked. Then merge the files and look it up again.
```

## Real-World Code Snippet

This is a complete, tiny LSM engine. Real ones add logs, Bloom filters, and a lot of careful engineering, but the shape is the same:

```js
const TOMBSTONE = Symbol('deleted');

class TinyLsm {
  memtable = new Map();
  files = []; // newest first; each one is a sorted list that never changes

  constructor(limit = 3) { this.limit = limit; }

  set(key, value) {
    this.memtable.set(key, value);
    if (this.memtable.size >= this.limit) this.flush();
  }

  delete(key) { this.set(key, TOMBSTONE); } // a delete is just another write

  flush() {
    this.files.unshift([...this.memtable].sort(([a], [b]) => a - b));
    this.memtable = new Map();
  }

  get(key) {
    const places = [this.memtable, ...this.files.map((file) => new Map(file))];
    for (const place of places) { // newest to oldest, stop at the first match
      if (place.has(key)) {
        const value = place.get(key);
        return value === TOMBSTONE ? undefined : value;
      }
    }
    return undefined;
  }

  compact() {
    const merged = new Map();
    for (const file of [...this.files].reverse()) { // oldest first, so newer values win
      for (const [key, value] of file) merged.set(key, value);
    }
    const live = [...merged].filter(([, value]) => value !== TOMBSTONE);
    this.files = [live.sort(([a], [b]) => a - b)];
  }
}

const db = new TinyLsm();
db.set(1001, 'packing'); db.set(1002, 'packing'); db.set(1003, 'packing'); // flushes file 1
db.set(1001, 'shipped'); db.delete(1002); db.set(1004, 'packing');         // flushes file 2

console.log(db.get(1001), db.get(1002), db.files.length); // shipped undefined 2
db.compact();
console.log(db.files[0].map(([key]) => key));             // [ 1001, 1003, 1004 ]
```

Look at `get`. It never needs to know which file is "right". Reading from newest to oldest is enough.

## Gotchas / Common Misconceptions

- **"LSM is faster."** It is faster at taking in writes. Lookups of old or missing keys can be slower, and merging uses disk and processor time in the background. If merging falls behind, reads get slower and slower.
- **"Deleting frees space right away."** In an LSM database it adds a tombstone first. Queues that constantly add and delete rows are a well-known way to slow Cassandra down.
- **"I should pick a database by its engine."** Start with the shape of your data and your questions. The engine explains *why* a database behaves the way it does, and it matters most at very high write rates.

## Active Recall Check

1. Why can an LSM engine accept writes so quickly, and what does it have to do later to pay for that?
2. In an LSM database, how does a delete work if the files on disk are never edited?

## Model Answer

1. A write only has to be added to a **log** and a sorted list in **memory**. Later the list is written to disk in one long sweep, which avoids touching many scattered pages. The cost comes afterwards: reads may have to check **several files**, and the engine must keep **merging** files in the background to clear out old versions.
2. It writes a **tombstone**, a marker that says the key is gone. Reads go from newest to oldest, so they meet the tombstone first and report that nothing is there. The old value and the marker are both removed during a later merge.
