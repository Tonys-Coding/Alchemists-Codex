# 📍 Lesson 1 of 3 — Filling the Gap

You type `const total =`, and gray text finishes the line. Copilot, Cursor, and most editors with AI do this. It looks as if the model only guessed what comes next. But your cursor is hardly ever at the end.

## Between before and after

A language model adds to the end of a text. In the middle of a file, that isn't enough: the lines below your cursor say as much about what's missing as the lines above.

```chalk
code-gap
```

So code models get a special exercise. Take a finished file, cut a piece out of the middle, and move it to the end. Now "what comes next" *is* the missing piece. This is called **fill-in-the-middle**, or FIM.

Your editor does the same with your file. For the open model Qwen3-Coder, a request looks like this:

```js
"<|fim_prefix|>" +
"const free = " +
"<|fim_suffix|>" +
";\nreturn (mugs - free) * 3;" +
"<|fim_middle|>"
```

The code before the cursor is the **prefix**, and the code after it is the **suffix**. The model answers with the middle, and stops.

Here, the suffix tells it a lot. `free` gets subtracted, so it must be a number. With the prefix alone, it could just as well be `true`.

## What it gets to see

The answer has to be there before you type on. So the editor sends only a little: the code around the cursor, and parts of other open files. The rest of your project, the model has to guess. That's why small things help:

| You | The model knows |
|---|---|
| Call it `freeMugs`, not `x` | What the value means |
| Write the imports first | Which libraries you use |
| Put the rule in a comment | "Every fifth", not just any number |
| Keep a similar file open | How it's done in this project |

## The next edit

You rename a parameter, and the editor offers to change a line further down that still has the old name. That's a **next edit suggestion**. The model also sees what you've just changed, and answers with a change *and* its place. In VS Code, the first Tab takes you there, and the second one accepts.

## Names that don't exist

A model that has never seen the real name writes one that could be real. With a function, your editor complains. With a package, it can get dangerous:

```js
import { split } from "bill-split";
```

Is there such a package? In a study from 2024, 16 models wrote 576,000 pieces of code. About 5% of the packages that commercial models named were made up, and about 22% with open models. In 2026, a repeat with five newer models still found 4.6% to 6.1%.

Many of these names come up again and again. So an attacker can publish a package under such a name and wait. This is called **slopsquatting**. Before you install a package that you don't know, look it up: who publishes it, since when, and is it really the one you want?

```quiz
title: What belongs in the gap?

# pick
You write a new line above `if (isOpen) {`, and the editor suggests `const isOpen = hour > 8;`. How did it know the name?
* It saw the code after the cursor | The suffix uses the name, so something has to define it.
- It ran the program first | A suggestion comes from text. Nothing is run for it.
- Most programs have that variable | Then you'd get it everywhere, and not just here.

# guess
Say 5% of the packages that a model names are made up. Your project gets 40 new ones. How likely is it that at least one of them doesn't exist?
scale: 0 to 100
unit: percent
answer: 87
within: 10
= All 40 have to be real. That's 0.95 multiplied by itself 40 times, or 13%.

# pick
Your team uses `date-fns`, but in a new file, every suggestion uses `moment`. What do you do first?
- Turn down each suggestion until it learns | It doesn't learn from that while you type.
* Import `date-fns` at the top of the file | Now the name is in the prefix.
- Close all other files, so nothing distracts it | They may be the only place where it sees `date-fns`.

# order
How does a file become an exercise for filling gaps?
1. Take a file that's finished
2. Cut a piece out of the middle
3. Move that piece to the end
4. Let the model continue up to there
= To the model, it's still "what comes next".
```
