# 📍 Lesson 2 of 3 — From a Request to a Change

"The back button should remember where I was." Which file is that about? Claude Code, Codex, and Cursor find it, and change only a few lines.

## Finding the place

A model can't open files. The program around it does that, and it's called the **harness**. The model asks it to search, read, or edit, and gets to see what came out.

```chalk
code-search
```

Most projects are too large to read as a whole. So the model searches first, in two ways:

- **Search by text** finds `backButton` wherever it's written exactly like that. The classic program for it is `grep`.
- **Search by meaning** finds code about going back, even if it never says "back". It needs an index first. Cursor makes one when you open a project.

Then it reads what was found, follows names into other files, and searches again. Only then does it write.

So names matter here, too. A search for "back" never finds `handleClick2`.

## What isn't in the code

How do you run the tests? Which folder is off limits? The code doesn't say, so you write it down once, in a file called **AGENTS.md**. It goes along with every request. Codex, Copilot, Cursor, and many others read it. Claude Code reads its own CLAUDE.md, or AGENTS.md if there's none.

Good lines are short and can be checked: "Run `npm test` after every change." "Never edit `dist/`." Keep the file short, too. The longer it gets, the less of it is followed.

## Changing only a few lines

Writing the whole file again would be slow, and something else might change along the way. So most of the time, the model only sends an **edit**. With Anthropic's editor tool, it looks like this:

```json
{
  "command": "str_replace",
  "path": "menu.js",
  "old_str": "const SOUP = 4;",
  "new_str": "const SOUP = 5;"
}
```

A line number would be wrong as soon as someone adds a line further up. So the old text marks the place. It has to match exactly, down to every space:

| Found | What happens |
|---|---|
| Once | The text is replaced |
| Never | An error. The model remembered it wrong, or the file has changed |
| Several times | An error. The model has to include more of the lines around it |

After an error, nothing has changed, and the model tries again. An edit in the wrong place would be worse.

## Reading the diff

In the end, you get a **diff**. Lines with a minus are gone, and lines with a plus are new, as on GitHub. Read it with three questions:

1. Is everything there that I asked for?
2. Is there anything that I didn't ask for?
3. Could I explain each line to someone?

Once you accept it, it's your code. That's why small requests are better. "Add a date to the receipt" makes a diff of ten lines. "Clean up the project" makes one that nobody reads to the end.

```quiz
title: Right place, right lines?

# line
Only the mail server should get five tries. The text `retries: 3` is there three times. Which line must the old text include, so that it fits only once?
| connect({ host: "data",
|   retries: 3 });
> connect({ host: "mail",
|   retries: 3 });
| connect({ host: "files",
|   retries: 3 });
= Together with its next line, it's there only once.

# pick
The model read a file ten minutes ago. Now its edit fails, because the old text was never found. What's the most likely reason?
- The file is too long for an edit | The length doesn't matter, only the match.
* You've changed the file since then | It still goes by what it read. It has to read the file again.
- The text is there more than once | Then the message would name several places.

# pick
"People get logged out too early." In the code, this is called `endSession`. Which search finds it?
- A search for the text "logged out" | The code doesn't say that.
- None, unless you name the file | There's a way that doesn't depend on words.
* A search by meaning | Ending a session and logging out are close in meaning.

# pick
Which line belongs in AGENTS.md?
* "Prices are in cents, never in euros" | It's true for every task, and easy to get wrong.
- "Fix the typo on the start page" | That's for today. This file goes along every time.
- "These are all 214 functions we have" | It can search for them, and the list is soon out of date.
```
