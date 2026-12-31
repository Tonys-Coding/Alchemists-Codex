# 📍 Lesson 6 of 12 — Commits, Branches & Pull Requests

When several people change the same program, someone has to combine their work, and someone has to be able to say what changed, when, and why. That's what **version control** is for. Nearly everyone uses **Git**.

## A commit is a step with a reason

A **commit** saves the state of all files at one moment, along with who saved it, when, and a message. A project's history is a chain of commits, and you can go back to any of them.

The code shows **what** changed. The message is the only place that says **why**:

| Message | A year later |
|---|---|
| `fix` | You know nothing |
| `Change 5000 to 6000` | The code says that already |
| `Raise free shipping to $60, as decided for spring` | You know whether you can change it back |

Commit whenever one small thing works. If the next idea fails, you're one step away from a good state.

## A branch is a line of its own

A **branch** lets you work on a copy of the history without disturbing anyone. The shared one is usually called `main`, and it should always work.

```bash
git switch main
git pull
git switch -c free-shipping-60

# change something, then look at it
git diff
git add shipping.js shipping.test.js
git commit -m 'Raise free shipping to $60'
git push -u origin free-shipping-60
```

`git diff` deserves a moment every time. It shows exactly what you're about to save, including the line you added for debugging and forgot.

## How two branches come together

To **merge** two branches, Git looks at three versions: yours, theirs, and the one where both began, called the **base**. It compares them piece by piece:

| Compared with the base | Result |
|---|---|
| Nobody changed it | Stays |
| Only you changed it | Yours |
| Only they changed it | Theirs |
| Both made the same change | That change |
| Both changed it differently | **Conflict**: a person decides |

Without the base, Git couldn't know whether a line is new in one version or deleted in the other.

A conflict isn't an error. It's a question. Git marks the place in the file:

```text
<<<<<<< HEAD
const FREE_FROM = 6000;
=======
const FREE_FROM = 4000;
>>>>>>> main
```

Above the line is your version, and below it is theirs. You replace all of it with what should be there. That might be one of the two, or a third. If you don't know why they changed it, ask.

In the lab, you merge line by line.

```sandbox
type: ship-split-pr
```

## No conflict doesn't mean correct

Git compares text. It doesn't know what the text means:

```js
// You renamed the function.
const priceOf = (item) => item.cents;

// They added a line that uses the old name.
const sum = (items) => items
  .reduce((all, one) => all + costOf(one), 0);

try {
  sum([{ cents: 4000 }]);
} catch (error) {
  console.log(error.message);
}
// costOf is not defined
```

The two changes are in different places, so Git merges them without a word, and the result is broken. Each branch worked on its own. So the tests have to run again on the **merged** code. Lesson 8 automates that.

The longer a branch lives, the more of this collects. Bring the newest `main` into your branch often, and merge your work back within a day or two.

## A pull request asks for a second look

A **pull request**, or PR, says: here's a branch, please check it and take it in. GitLab calls it a **merge request**. It shows the difference, and people and automatic checks can comment on it.

A good description answers three questions:

```markdown
Raises free shipping from $50 to $60.

**Why:** decided for spring.
**Checked:** new tests at $59.99
and $60.00.
**Look closely at:** gift cards. They
count toward the $60 now, and I'm
not sure that's right.
```

The last one is the most useful. You know better than anyone where you were unsure.

## Keep it small

| Lines changed | What happens |
|---|---|
| Up to about 100 | Someone reads it properly, today |
| 200 to 400 | About as much as one person can check with care |
| 1,000 | People skim it and approve |

These are rough numbers. A renamed function can touch 1,000 lines and be easy to check, while 20 lines of payment code may take an hour.

A large task becomes small pull requests if you cut it so that **the app works after every one**:

1. Tidy up first, without changing what the program does.
2. Add the new column or table. Nothing uses it yet.
3. Add the rule, with its tests. Nothing calls it yet.
4. Connect it to the page.

Each can be checked by itself. And if step 4 causes trouble, you take back only step 4.

## Never commit a secret

Passwords and API keys don't belong in Git. Deleting one in the next commit doesn't help, because the history keeps the old version, and everyone with a copy has it. If it happens, **change the key right away**. Cleaning up the history comes second.

```quiz
title: Bringing work together

# pick
You changed line 12. A colleague changed line 40. Neither touched the other's line. What does Git do?
- It reports a conflict, since both changed the same file | Files don't matter here. It compares piece by piece.
* It takes both changes | For each piece, only one side differs from the base.
- It keeps the newer of the two versions | Git doesn't go by time when it merges.

# pick
Two branches merge without a conflict. What does this tell you?
- That the combined code works | Git compares text and doesn't run anything.
- That they changed different files | They may well have changed the same file.
* That no piece of text was changed in two different ways | Whether the parts still fit together is up to the tests.

# order
A discount needs a new column, a rule, and a field on the page. In which order do you merge the parts so that the app always works?
1. The new column, which nothing uses yet
2. The rule and its tests, which nothing calls yet
3. The field on the page, connected to the rule
= Each part only relies on what's already there. The other way around, the page would ask for something that doesn't exist.

# pick
You notice that you committed an API key yesterday and pushed it. What do you do first?
- Delete the line and commit again | The key is still in yesterday's commit.
- Rewrite the history so that it's gone | That's worth doing, but copies may already exist.
* Get a new key and switch off the old one | From then on, it doesn't matter who has it.
```
