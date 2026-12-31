# 📍 Lesson 1 of 15 — What a Modern AI Model Is

A **language model** is a program that reads some text and predicts what comes next. It answers with a chance for every possible next piece. After `The kettle is`, a model might give these:

| Next word | Chance |
|---|---|
| boiling | 55% |
| hot | 25% |
| empty | 11% |
| singing | 5% |
| old | 3% |
| purple | 0.6% |

That's all the model itself does. Chatting, translating, writing code, and answering questions all come from making this one prediction again and again.

## One piece at a time

To write a sentence, a program picks one of the likely pieces, adds it to the text, and asks the model again:

```js
let text = 'The kettle is';
while (!isFinished(text)) {
  const chances = model(text);
  text += pick(chances);
}
```

Each piece is a word or part of a word, called a **token**. You can watch this loop at work in any chat app, where the answer appears bit by bit. Two things follow from it:

- The model has no finished answer in mind that it then types out. The answer comes into being as it's written.
- Every piece it writes becomes part of the text it reads next. An early mistake is something the rest of the answer builds on.

## The smallest model that works

You can build a language model by counting. This one looks at a single letter and remembers what came after it:

```js
const text = 'tea then the teapot';
const next = {};
for (let i = 1; i < text.length; i++) {
  const letter = text[i - 1];
  next[letter] ??= [];
  next[letter].push(text[i]);
}
console.log(next.t);
// [ 'e', 'h', 'h', 'e' ]
```

After `t`, it gives `e` and `h` a chance of 50% each. It has learned something true about this text.

Counting stops working when you want to look back further. There are too many possible sentences, and nearly every one of them is new. Modern models use a **neural network** instead: a long calculation with adjustable numbers in it. It can give sensible chances for text that nobody has ever written before.

## Weights are what it knows

The adjustable numbers are called **weights**, or parameters. The text goes in as numbers, gets multiplied and added with the weights in many layers, and comes out as chances.

| Model | Weights |
|---|---|
| The network in this lesson's lab | 2,029 |
| GPT-2, smallest version (2019) | 124 million |
| The largest open models today | about a trillion |

A model doesn't have a database of facts inside. There's no row for "Paris is the capital of France". The fact is spread over a great many weights, in the form of "after these words, that word is likely". That's why you can't look a fact up in a model, or delete it cleanly.

## Training: guess, compare, adjust

At first, all weights are random. **Training** changes them, one small step at a time:

1. Take a piece of text and hide what comes next.
2. Let the model predict it.
3. Measure how wrong the prediction was. This number is called the **loss**.
4. Work out for every weight whether a little more or a little less would have made the loss smaller, and nudge it that way.

Step 4 is called **gradient descent**. No one tells the model any rules of grammar. It gets the same correction over and over, and rules are what helps it to be less wrong.

Here's the network from the lab, learning from a list of 226 plant names. It reads three letters and predicts the fourth:

| Steps | Loss | What it writes |
|---|---|---|
| 0 | 3.30 | salatlmdfnebsl, uwirgrnvn |
| 250 | 2.50 | panarin, tetrgod, hire |
| 1,000 | 2.29 | panarim, persemarmroar |
| 4,000 | 1.63 | pandine, elder, finke |

*Pandine* and *finke* aren't in the list. The network made them up, and they sound right.

In the lab, you train this network yourself. It really learns, in your browser.

```sandbox
type: ai-next-token
```

## From a predictor to an assistant

A model that has only read text continues text. If you ask it a question, it may answer with three more questions, because lists of questions are common too. It takes two stages to get an assistant:

| Stage | What it learns from | What it gains |
|---|---|---|
| **Pretraining** | A huge amount of text, code, and pictures | Language, facts, and patterns |
| **Post-training** | Example conversations, people's ratings of answers, and tasks whose results can be checked | Following instructions, a manner, working through problems |

Post-training often uses **reinforcement learning**. The model tries something, gets a score, and becomes more likely to do what scored well. When the score comes from what people prefer, that's called **RLHF**, reinforcement learning from human feedback.

## Using it: nothing changes anymore

Running a finished model is called **inference**. The weights stay exactly as they are.

| | Training | Inference |
|---|---|---|
| **When** | Before release, for weeks or months | Every time you ask |
| **Weights** | Change at every step | Stay the same |
| **Your text** | Not involved | Read once, for this answer |

- **A model doesn't learn from your chat.** If you correct it, the correction helps only as long as it's in the text the model can see. An app that "remembers" you has saved some text and shows it to the model again.
- **A model knows nothing about recent events** by itself. What it learned ends at its **training cutoff**. Anything newer has to be put in front of it.

## Likely isn't the same as true

Training rewards text that is likely. For things that many people wrote about, likely and true mostly match. For the birthday of a little-known person or the exact number in a contract, the model has little to go on, and it still produces something that sounds right. It uses the same process and the same confident tone for both.

So a product that needs to be right gives the model something to work with: documents to read, tools that look things up, and checks on what comes out. Most of this course is about those.

```quiz
title: What a model does

# order
What happens in one step of training?
1. The model reads a piece of text
2. It gives a chance to everything that could come next
3. The chance is compared with what really came next
4. Every weight is nudged a little
= The comparison gives the loss. The nudges are what makes the next guess a bit better.

# pick
You tell a chatbot that your name is Mara. A week later, in a new chat, it still knows. How?
- Its weights changed when you told it | Weights stay the same while a model is being used.
* The app saved your name and added it to the text | The model sees "The user's name is Mara" at the start of the new chat.
- The model keeps a table of users inside | There are no tables in a model, only weights.

# pick
Where is "Paris is the capital of France" stored in a model?
- In a row that was added during training | A model has no rows. That would be a database.
- In the one weight that is responsible for Paris | No single weight holds a fact.
* Across many weights, as a tendency | That's why a fact can't simply be looked up or removed.

# pick
The loss goes from 3.3 to 1.6. What does that tell you?
* The true next piece surprises the model less | It gives higher chances to what really comes next.
- Half of the answers are correct now | Loss measures how good the predictions are. It isn't a share of right answers.
- The model has fewer weights than before | The number of weights stays the same. Only their values change.

# pick
Why does a model give a wrong birthday in the same confident tone as a right one?
- It wants to seem helpful, so it hides its doubt | There's no separate voice that knows better and stays silent.
- The birthday was deleted from its memory | It may never have had a clear pattern for it.
* Both come from the same process: likely words | The tone is likely text too. It says nothing about whether the date is right.
```
