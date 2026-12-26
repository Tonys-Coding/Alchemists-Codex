# 📍 Lesson 6 of 12 — Commits, Branches & Pull Requests

**Recap:** Your tests now tell you, reliably, whether the code does what you expected. Next, the change has to join everyone else's work. How you package it decides how easy it will be to check, to understand, and to undo.

## Definition & Framing

Most teams keep their code in **Git**, which remembers every version of every file. Three words come up all day:

- A **commit** is a saved step, with a message that says what changed and why.
- A **branch** is a separate line of work. You can change things there without affecting anyone.
- A **pull request**, or PR, asks for your branch to be added to the main one. GitLab calls it a **merge request**.

Think of a group writing one cookbook. Each person copies a chapter, works on it at home, and brings it back. Before it goes into the book, someone reads it. **The copy is a branch, each saved draft is a commit, and "please read my chapter" is a pull request.**

## Deep Explanation

### How the history grows

The main branch is usually called `main`. It should always be in a state that you could release. You start a branch from it, make a few commits, and then **merge** them back.

![A version history: the main line runs down the middle, side branches leave it, and red arrows merge them back (Wikimedia Commons, CC BY-SA 3.0, traced by Stannered from an original by Sami Kerola)](assets/wikimedia/version-history.svg)

> **How to read this diagram:** Read from top to bottom. The green boxes are the main line, and each number is a saved version. A yellow box is work on a branch, which starts from the main line and runs beside it. A red arrow is a merge, where the branch's work comes back. The blue boxes are **tags**, which are names for important versions, such as "the one we released on Friday". The pink box at the bottom is a branch that was given up and never merged.

### Good commits tell a story

Six months from now, somebody will look at a strange line and ask why it's there. The commit message is your chance to answer. Compare these:

```diagram-compare
BAD: Messages that hide the story | fix | more changes | asdf | final version 2
GOOD: Messages that answer “why?” | Add the SAVE10 discount rule | Refuse a code that the customer has already used | Base free shipping on the price before discounts
caption: The same work, described in two ways
```

Write what the change **does**, in a short first line. If the reason isn't obvious, add a sentence below it. "Base free shipping on the price before discounts" is good. "Otherwise a $52 order costs more with the code than without it" makes it excellent.

### When two people change the same line

Git merges most work by itself. If you changed the checkout and Ben changed the footer, there is nothing to decide. But suppose you raised free shipping to $60 while Ben lowered it to $40. Git can't know who is right, so it stops and asks. This is a **merge conflict**, and it looks like this:

```text
<<<<<<< HEAD
export const FREE_SHIPPING_CENTS = 6000;
=======
export const FREE_SHIPPING_CENTS = 4000;
>>>>>>> main
```

The top part is your branch, and the bottom part is what is on `main` now. Delete the three marker lines, keep the version that is right, and commit. The important word is **right**. Don't simply keep yours. Find out why Ben changed it, because sometimes the answer is a third number.

After a merge, run the tests again, even when there was no conflict. Git compares **lines of text**. It has no idea whether the two changes make sense together. Remember the discount and the free shipping in Lesson 1: two different lines, no conflict, and a bug.

Long-lived branches cause the most conflicts. A branch that lives for a day rarely has any. One that lives for a month is a project of its own to merge.

### Why small pull requests win

Reviewers are human, and attention runs out. SmartBear studied reviews at Cisco and found that people miss more problems once a change goes beyond about **200 to 400 lines**, or once they have been reading for about an hour. (SmartBear sells review tools, so it has a reason to care. Google's own advice to its engineers points the same way: about 100 lines is usually reasonable, and 1,000 is usually too much.)

There's an old joke about this. Ask someone to review 10 lines, and they find 10 problems. Ask them to review 1,000 lines, and they say "looks good to me".

### How to split a big change

The discount code, done carelessly, could be one pull request of more than 1,000 lines. Here is how to break it up:

1. **Move the tidying out.** Renaming `price` to `priceCents` in 31 files is safe and dull. Mixed in with a new rule, it buries the lines that matter. Give it its own pull request.
2. **Send the database change first, alone.** Adding a new, empty column breaks nothing. The code that uses it can follow. (Lesson 11 explains why this order makes it safe to undo.)
3. **Add the rules and their tests.** Nothing uses them yet, and that's fine.
4. **Connect them** to the checkout, and then to the page.

Two rules keep you out of trouble. **Each pull request does one kind of thing**, and **the store still works after every merge**. That second rule means you can stop halfway, go on vacation, and nothing is broken.

What if a half-finished feature would be visible to shoppers? Hide it behind a switch until it is ready. That is a feature flag, and Lesson 9 covers it.

### A description worth reading

A reviewer opens your pull request knowing nothing. Three short parts are enough:

- **What and why.** One or two sentences.
- **How you checked it.** Which tests, and what you tried by hand.
- **Where to look.** Point at the part that you are least sure about. It feels like admitting a weakness, and it's the most useful sentence you can write.

## Interactive Sandbox Lab

```sandbox
type: ship-split-pr
title: Live Lab — Split One Huge Change Into Safe Pieces
prompt: The discount code has become one pull request of 1,068 lines. Give each piece a pull request number, so that every one is small, does one kind of thing, and leaves the store working.
```

## Real-World Code Snippet

Here is a normal day with Git, from a new branch to a pull request. The last command uses GitHub's own tool, called `gh`:

```bash
git switch main
git pull                          # start from the newest version
git switch -c discount-rules      # make a branch and move onto it

# ...write the rule and its tests, then look before you save:
git diff                          # what did I actually change?
git add discount.js discount.test.js
git commit -m "Add the SAVE10 discount rule"

git push -u origin discount-rules
gh pr create --title "Add the SAVE10 discount rule" --body-file description.md
```

And this could be `description.md`:

```markdown
Adds the rule for SAVE10: 10% off orders of $20 or more, through December 31.
Nothing uses it yet. The checkout comes in the next pull request.

**Checked:** 6 new unit tests. I broke the $20 minimum on purpose, and a test failed.

**Please look closely at:** the rounding. 10% of $25.55 is 255.5 cents, and I round
half a cent in the shopper's favor.
```

Notice `git diff` before the commit. Reading your own change first is the cheapest review there is. You'll often find a leftover `console.log`, or a file that you never meant to include.

## Gotchas / Common Misconceptions

- **"No conflict means the merge is safe."** Git only compares text. Two changes can fit together perfectly on the page and still disagree.
- **Committing secrets.** A password in a commit stays in the history after you delete the line. If it happens, change the password first, and clean up second.
- **"Small pull requests are slower."** You open more of them. But each one is reviewed today, instead of waiting a week for somebody to find an hour.

## Active Recall Check

1. Your change renames a word in 31 files, adds a database column, and adds a new discount rule. How would you split it, and why?
2. Git merged your branch with no conflicts. Why should you still run the tests?

## Model Answer

1. Make **three pull requests**: the rename alone, the new column alone, and then the rule with its tests. The rename is dull and would **hide the lines that matter**. The column goes in **before** the code that needs it, so that the store works after every merge. Each one can be reviewed quickly and undone by itself.
2. Git compares **lines of text**, not meaning. Two people can change different lines that affect each other, such as a discount and a free-shipping limit. There is no conflict, but the result can still be wrong, and only running it will show that.
