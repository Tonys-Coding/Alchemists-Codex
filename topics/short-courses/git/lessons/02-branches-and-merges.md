# 📍 Lesson 2 of 3 — Branches and Merges

A new branch takes no time, even in a project with a million files, because nothing is copied. A branch is a small note with one hash on it.

## A branch is 41 bytes

```bash
cat .git/refs/heads/main
cat .git/HEAD
```

```text
30ae0081d6953503eb8182b91aace7…
ref: refs/heads/main
```

Forty characters and a line break: that's the whole branch. Such a note is called a **ref**. **HEAD** is one as well, and says which branch you're on. If the first file isn't there, Git has packed its refs into one file, and `git rev-parse main` shows you the same.

When you commit, Git makes the commit, with the old one as its parent, and writes the new hash on the note. A tag is a note that stays where it is. And `origin/main` says where `main` was on the server when you last asked.

## Three ways to bring work together

```chalk
git-merges
```

- **Fast-forward:** `main` has nothing of its own since you began. So the note moves ahead, and no commit is made.
- **Merge commit:** both sides have something new. Git makes a commit with two parents, and both histories stay as they were.
- **Rebase:** Git copies your commits, one by one, on top of `main`. The changes are the same, but the parent is another one, so every copy gets a new name.

That's why you don't rebase a branch that others are building on. Their work is tied to commits that your branch no longer has.

## What GitHub's buttons do

| Button | `main` gets | Your commits |
|---|---|---|
| Create a merge commit | A commit with two parents | Are part of `main` |
| Squash and merge | One commit with all changes | Aren't in `main` |
| Rebase and merge | A copy of each commit | Aren't in `main`, only their copies |

This explains some odd moments. After a squash, `git branch -d` tells you that your branch is not fully merged. From Git's point of view that's true, since none of its commits are in `main`. With `-D`, it goes anyway.

And if you keep working on that branch, your next pull request lists the old commits again. So start a new branch after each squash.

## One history, several folders

You can have more than one branch open at a time. A **worktree** is another folder, with its own files and its own `HEAD`. Commits and branches are shared.

```bash
# by hand
git worktree add ../shop-tea -b tea

# in Claude Code
claude --worktree soup
```

This is how several AI agents work on one project without writing over each other's files. What one of them commits, the others can merge at once, without a push. Git lets only one worktree have a certain branch, so two agents can't move the same note by accident.

```quiz
title: Which note moves?

# guess
A repository has 200 branches, each in a file of its own. How many bytes do these files hold, all together?
scale: 1 to 100000000 log
unit: bytes
answer: 8200
within: 1.25
= 200 times 41. The commits are there only once, however many branches lead to them.

# pick
You made three commits on a branch. Nobody has touched `main` since. You run `git merge` on `main`. How many new commits are there?
* None | The note moves ahead to your third commit. That's a fast-forward.
- One | Git only needs a merge commit if both sides have something new.
- Three | They are the commits you already made, and nothing is copied.

# pick
You squashed a pull request on GitHub, and now you look for its first commit in `main`. What do you find?
- The commit, with the same hash | That's what "Create a merge commit" would give you.
- A copy of it, with a new hash | That's what "Rebase and merge" would give you.
* One commit with the changes of all of them | The single ones aren't part of `main`.

# pick
Two agents have a worktree each. The first one adds a file, and commits it. What does the second one have?
- Nothing, until the first one pushes | Both use the same objects, so there's nothing to send.
* The commit, but not the file in its folder | It can merge that commit whenever it wants to.
- The file, right in its own folder | Each worktree has its own files. They only change when its own branch does.
```
