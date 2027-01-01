# 📍 Lesson 3 of 3 — What Stays and What Gets Lost

Some commands are said to rewrite history. None of them can. Another content would have another name, so all they do is make new commits, and move a note. The old commits are still there, for a while.

## Nothing leads there

```chalk
git-light
```

Git finds commits by starting at the notes, and going from parent to parent. A commit it can't find this way is **unreachable**. `git log` doesn't show it anymore.

| Command | New commits | The note |
|---|---|---|
| `git commit --amend` | One | Moves to it |
| `git rebase main` | A copy of each | Moves to the last copy |
| `git reset HEAD~2` | None | Moves back by two |
| `git revert HEAD` | One that undoes the last | Moves ahead |

## Getting work back

```bash
git reflog
git branch rescued 'HEAD@{1}'
```

The **reflog** lists where `HEAD` has been, with the newest on top. One of the lines is the commit before your mistake, and with a branch on it, it's reachable again. When an AI agent has "cleaned up" your branch, read the reflog before you do anything else.

It has its limits. The reflog is only on your computer, and after 30 days it forgets commits that your branch no longer leads to. Then **garbage collection** deletes them. That's `git gc`, which Git runs by itself from time to time.

And Git can only give back what it was given. After `git reset --hard`, changes that you never added or committed are gone.

## A deleted key is still there

If you delete `.env` in a new commit, the commits before it still lead to the key. This finds them:

```bash
git log -S 'sk-123' --oneline
```

After a push, any clone and any fork may have it, too. So make it useless first: revoke the key, and get a new one. Rewriting the history comes second. `git filter-repo` does that for all branches and tags, and each commit from there on gets a new name.

Better still, don't let it get that far. With **push protection**, GitHub stops many kinds of keys before they reach a public repository.

## Why the folder stays small

When there are many objects, Git puts them into a **packfile**. It keeps the newest version of a file in one piece, and the older ones as differences. Six versions of a 1 MB table can shrink from 3 MB to half a megabyte.

Videos and AI models hardly shrink, and everyone who clones gets every version. GitHub blocks files of more than 100 MiB. With **Git LFS**, they're kept elsewhere, and you commit a pointer with their hash and size.

Automatic checks rarely need the whole history, so `actions/checkout` only gets the newest commit. If a tool writes your changelog from old commits, it needs `fetch-depth: 0`.

Now take all of this apart with your own hands:

```sandbox
type: git-lanterns
```

```quiz
title: Lost, or only hidden?

# line
Which of these commands can destroy something that Git can't give back?
| git commit --amend
| git rebase main
| git branch -D tea
> git reset --hard
| git reset HEAD~2
= It writes over files that you changed but never committed. The others only leave commits behind, and the reflog knows where they are.

# pick
Five minutes ago, you pushed a key to a public repository. What comes first?
- Deleting the file, and pushing again | The commit before that one still has it.
- Rewriting the history, and a force push | Somebody may have a copy by now.
* Revoking the key | Then it doesn't matter who has a copy.

# pick
A script in GitHub Actions counts the commits of your project, and always gets 1. Why?
- The commits were squashed into one | Then you'd see one on your computer, too.
* Only the newest commit was fetched | That's the default of `actions/checkout`. Set `fetch-depth: 0`.
- Garbage collection deleted the others | It never deletes what a branch leads to.
```
