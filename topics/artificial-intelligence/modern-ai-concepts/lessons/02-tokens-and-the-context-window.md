# 📍 Lesson 2 of 15 — Tokens and the Context Window

Models calculate with numbers, so text has to be turned into numbers first. It's cut into pieces called **tokens**, and every piece has a number, its **token ID**. A program called a **tokenizer** does the cutting, before the model sees anything.

Tokens decide how much a model can read, what a call costs, and how long you wait. They also explain a few odd mistakes.

## Why not letters or words?

| Pieces | Advantage | Problem |
|---|---|---|
| Letters | A short list covers everything | A text becomes very long, and a letter means little by itself |
| Whole words | Each piece has a meaning | Millions of words, and a new one or a typo has no number |
| **Parts of words** | Common words stay whole, rare ones are put together | None that matters much |

So modern models use parts of words. Their list of known pieces, the **vocabulary**, usually has between 50,000 and a few hundred thousand entries.

## Building the pieces by joining pairs

The most common method is called **byte-pair encoding**, or BPE. It starts with single characters and does one thing again and again: find the two neighbors that stand together most often, and join them everywhere.

Take these eight words: *sing, singing, sting, string, strings, bring, bringing, king*.

| Join | Seen | New piece | Pieces in total |
|---|---|---|---|
| | | | 46 |
| `i` + `n` | 10 times | `in` | 36 |
| `in` + `g` | 10 times | `ing` | 26 |
| `r` + `ing` | 4 times | `ring` | 22 |
| `s` + `t` | 3 times | `st` | 19 |

After four joins, the text is less than half as long. And `ing`, a real part of English grammar, was found by counting alone.

The joins are then used on new text, in the same order. After eight joins:

```text
ringing    ring|ing
stringing  string|ing
swing      s|w|ing
zither     z|i|t|h|e|r
```

The more a word looks like what the tokenizer learned from, the fewer pieces it needs.

In the lab, you make the joins yourself, try them on words of your own, and then pack a context window.

```sandbox
type: ai-tokenizer
```

## What you notice as a user

- **Length.** In English, a token is roughly 3 to 4 characters. A thousand words are about 1,300 to 2,000 tokens. The exact number depends on the model, because each one has its own tokenizer. Providers offer a way to count.
- **Languages.** Text in languages that were rarer in the tokenizer's training text needs more tokens for the same meaning. It costs more and fills the window faster.
- **Odd strings.** Order numbers, code, and long digits fall into many small pieces.
- **Letters.** A model that reads `straw` and `berry` as two numbers doesn't see the letters in them. That's why counting letters or spelling backwards is harder for it than it looks.

## The context window

The **context window** is the largest number of tokens a model can work with in one call. Many current models have room for 200,000 tokens, and some for a million or more.

Everything the model should take into account has to be inside:

- the instructions from the developer
- descriptions of the tools it may use
- the conversation so far
- documents and search results
- the new question
- **the answer itself**, including any thinking the model does first

The last one is easy to forget. Input and output share the window. If you fill it with input, the answer gets cut off in the middle.

## The model forgets everything between calls

A model is **stateless**: it keeps nothing from one call to the next. A chat works because the app sends the whole conversation again each time.

```js
const messages = [];
let sent = 0;
for (let turn = 1; turn <= 20; turn++) {
  messages.push(150); // question
  sent += messages.reduce((a, b) => a + b);
  messages.push(350); // answer
}
console.log(sent); // 98000
```

Twenty short exchanges are 10,000 tokens of text. But the app sent 98,000, because the early messages went along every time. In a long chat, this is where most of the cost comes from.

When the conversation gets too long, the app has to choose:

| Method | How it works | What you lose |
|---|---|---|
| **Drop the oldest** | Remove the first messages | What was agreed at the start |
| **Summarize** | Replace old messages with a short version, often called compaction | Exact wording and small details |
| **Store and look up** | Save it elsewhere and fetch what fits the question | Whatever the search doesn't find |

## A full window works less well

A million tokens of space doesn't mean that you should use it. Tests on many models found that answers become less reliable as the input grows, especially when it contains passages that look similar to the right one. This is sometimes called **context rot**.

So choose what goes in. Three passages that fit the question usually do better than a hundred pages that might.

## Paying by the token

Providers charge per token, and an output token often costs about five times as much as an input token. There's a technical reason: the input is read in one go, and the output is written one token at a time.

That also decides how long you wait. A long input adds a little time before the first word. A long output adds time for every single token. If you want a faster answer, asking for a shorter one helps the most.

```quiz
title: Tokens and windows

# pick
A tokenizer knows the pieces `ing`, `ring`, `st`, and all single letters. How does it split `string`, if it joins `ring` before `st`?
- `string` | It never learned the whole word.
* `st` and `ring` | Two known pieces cover it.
- `s`, `t`, `r`, and `ing` | It would stop too early. Both `st` and `ring` can still be joined.

# pick
A chat has gone on for an hour. Each new question is short, but each call costs more than the last. Why?
* The app sends all earlier messages again | The model keeps nothing between calls, so the text it reads grows with every turn.
- The model needs longer to remember the start | It doesn't remember anything. It reads.
- Tokens cost more later in a conversation | The price per token is the same. There are just more of them.

# guess
How many tokens does an English text of 3,000 words have, roughly?
scale: 500 to 50000 log
unit: tokens
answer: 5000
within: 1.6
= About 1,300 to 2,000 for every thousand words, so 4,000 to 6,000. The exact number depends on the model's tokenizer.

# pick
The window holds 200,000 tokens. You send 199,000, and the answer breaks off in the middle of a sentence. What should you change?
- Ask the model to write in complete sentences | It would like to. There's just no space left.
- Send the same request again | It'll be cut off again in about the same place.
* Send less input | Input and output share the window. The answer needs room too.

# pick
You have 400 pages of manuals and a window that could hold them all. What usually gives the better answer?
- All 400 pages, so nothing can be missing | It fits, but similar passages compete with the right one, and you pay for all of it.
* The few passages that fit the question | Less to be distracted by, and far cheaper.
- A summary of all 400 pages | The detail you need may not be in the summary.
```
