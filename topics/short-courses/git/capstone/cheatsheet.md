# Cheat Sheet

## What's in `.git`

| | What it is |
|---|---|
| Blob | The content of a file, without its name |
| Tree | A folder: names and hashes |
| Commit | One tree, its parents, who, when, and why |
| Branch | A note with one hash, which moves |
| Tag | A note that stays |
| `HEAD` | Which branch you're on |

## Look inside

```bash
# the name of any content
git hash-object menu.txt

# print a commit, tree, or blob
git cat-file -p HEAD
git cat-file -p 'HEAD^{tree}'

# the hash on a branch
git rev-parse main
```

## Ways to bring work together

- **Fast-forward:** the note moves, and nothing is made.
- **Merge commit:** one new commit with two parents.
- **Squash:** one new commit with all changes.
- **Rebase:** a copy of each commit, with a new name.

## Get work back

```bash
# where HEAD has been
git reflog

# put a name on a lost commit
git branch rescued 'HEAD@{1}'
```

- It works for about 30 days, and only on your computer.
- What you never added or committed can't be brought back.

## When a key got in

1. Revoke it, and get a new one.
2. Find it with `git log -S 'part of the key'`.
3. Rewrite the history with `git filter-repo`, if it still matters.

## Several branches at once

```bash
git worktree add ../shop-tea -b tea
git worktree list
git worktree remove ../shop-tea
```
