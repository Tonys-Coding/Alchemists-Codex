# 📍 Lesson 1 of 3 — Blobs, Trees, and Commits

Your files, every older version of them, and every branch: all of it sits in one folder named `.git`. Two commands are enough to open anything in there.

## The content makes the name

```bash
echo 'Soup $6' > menu.txt
git hash-object menu.txt
```

The answer is `b6dea5b4189f5b8ccb2d6b0e1a7d5d4d86d19f05`, on your computer as on any other.

Git runs the content through a hash function, SHA-1, and stores it under the result. The same content always gets the same name, and one changed letter gives a completely different one. What's stored is called a blob. It has no file name and no date.

So two equal files are stored once. Git sees that a file hasn't changed by comparing two names. And if a disk damages an object, it no longer fits its name.

## Three kinds of objects

```chalk
git-objects
```

`git cat-file -p` prints any of them. `HEAD` is the commit you're on:

```bash
git cat-file -p HEAD
```

```text
tree 83638d6e…
parent 30ae0081…
author Ada <ada@example.com> …
committer Ada <ada@example.com> …

Raise the price
```

| | What it holds |
|---|---|
| **Blob** | The content of one file |
| **Tree** | A folder: names, each with the hash of a blob or another tree |
| **Commit** | The hash of the top folder, the hash of the commit before it (its **parent**), and who made it, when, and why |

File names are in the trees. Rename a file, and its blob stays the same.

## A commit is a whole picture

A commit doesn't hold changes. It leads to every file of the project, as it was at that moment. The **diff** you see on GitHub or in VS Code is worked out when you look, by comparing two trees.

```chalk
git-shared
```

That sounds wasteful, but it isn't. Say you change `css/site.css`. The file gets a new name, so the folder `css`, which lists that name, changes, too. So does the top folder, and then the commit. That makes four new objects. Everything else is used again, however large the project is.

## One name for everything

A commit's name depends on its tree and on its parent. The parent's name depends on its own parent, and so on. So 40 characters stand for every file, and for the whole history before it. Change anything in the past, and the newest commit has another name. A structure like this is called a **Merkle tree**.

That's why a hash is safer than a version number. In GitHub Actions, `actions/checkout@v7` follows a tag, and a tag can be moved to other code. A full hash can't. Docker images can be named by a hash of their content for the same reason.

And on GitHub, press `y` while you look at a file. The branch in the address turns into a hash, and the link will show the same lines forever.

SHA-1 is getting old. Git 3.0 is planned to use SHA-256 for new repositories, which makes names of 64 characters.

```quiz
title: What's in a name?

# guess
A project has 2,000 files. You change one of them, in `src/pages/`, and commit. How many new objects does Git make?
scale: 1 to 5000 log
unit: objects
answer: 5
within: 1.1
= The blob, the folders `pages` and `src`, the top folder, and the commit.

# pick
You rename `menu.txt` to `food.txt`, change nothing in it, and commit. What does Git store?
- A new blob, a new tree, and a commit | The content is the same, so the blob has the same name. It's there already.
* A new tree and a commit | The name is in the tree, and the commit leads to that tree.
- Only a commit, with a note about the new name | A commit has no such note. Tools work out a rename by comparing trees.

# pick
Two computers have exactly the same files, but their newest commits have different hashes. What could be the reason?
- One of the branches has another name | The branch isn't part of a commit.
- One of them stores its files in another order | Trees are always sorted in the same way.
* One of the commits was made a minute later | The time is part of a commit, so it's part of its name.

# line
Which of these links may show you something else next week?
| /shop/blob/2bdd243a/menu.txt
| /shop/commit/28a7eba1
> /shop/blob/main/menu.txt
| /shop/tree/61c10b4e/css
= `main` moves with each commit. The others lead to one commit, and its content can't change.
```
