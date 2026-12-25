# 📍 Lesson 1 of 15 — What a Modern AI Model Is

## Definition & Framing

A **modern AI language model** is a program that has been trained to predict the next small piece of text, given the text that came before it. The prediction is not a lookup of a stored sentence. It is a probability over many possible continuations, computed by a large stack of learned numbers called **weights**.

Two moments matter, and beginners often mix them up:

- **Training** is the long, expensive process that adjusts the weights by showing the model huge amounts of text and scoring how well it predicted what actually came next.
- **Inference** is what happens when you use the product. The weights stay fixed. The model reads your prompt and emits one next piece at a time.

The mental model to keep: the product is a very strong autocomplete engine with a conversation wrapped around it. Fluency comes from good next-piece predictions. Truth, freshness, and private company facts are separate problems, and later lessons cover how products add them.

## Deep Explanation

Imagine a tiny model that has only seen a few nursery lines. After reading `The cat sat on the`, it assigns high probability to `mat` and lower probability to `moon`. It did not open a database of cat facts. It learned, from repeated examples, which continuation usually follows that pattern.

A production chat model works the same way at a much larger scale:

1. Your message is turned into pieces the model can score. Lesson 2 covers that splitting step.
2. The model computes a score for every possible next piece.
3. One piece is chosen and appended.
4. The model repeats, using the growing text as the new prompt, until it decides to stop.

That loop is why answers appear word by word when a product **streams**. Streaming is the same generation process, shown as it happens.

![A colored multilayer neural network: red input nodes, blue hidden nodes, and green output nodes (Wikimedia Commons)](assets/wikimedia/colored-neural-network.png)

> **How to read this diagram:** Read left to right. The red circles are inputs. Each blue hidden node mixes the inputs it is wired to. The green output nodes are the network’s answer. A language model is the same idea at a much larger scale: the “inputs” are the prompt pieces, and the outputs are scores for possible next pieces.

### Training changes weights; using the model does not

During training, the model predicts the next piece of a known document. If it was wrong, a training algorithm nudges the weights so the correct piece would have scored higher next time. After billions of such nudges, the weights encode statistical patterns: grammar, common facts that appeared often in training text, writing styles, and code shapes.

During inference, none of that nudging happens. A chat reply does not teach the public model your private note. The note can still be stored by the product, logged, or retrieved later, so privacy is a product decision. The weights themselves do not update just because you typed a message.

### What the model knows, and what it only sounds like it knows

Because training text contains many true statements, a model can repeat true things. Because training text also contains fiction, outdated pages, and confident mistakes, the model can repeat those too. The output is selected for “what usually comes next,” not for “what a librarian has verified.”

That is why a beginner-friendly rule is useful on day one:

- Use the model for drafting, explaining, transforming, and brainstorming.
- Do not treat a fluent answer as a source of record unless the product also shows evidence, retrieval, or a tool result. Those features arrive in Lessons 7, 8, and 12.

```diagram-flow
Prompt -> Score every next piece -> Choose one piece -> Append it -> Repeat until stop
caption: Inference is a loop of next-piece predictions. The weights stay fixed while the reply is written.
```

```diagram-compare
CARD: Training | Weights change | Needs huge example sets | Happens before the product ships
GOOD: Inference | Weights stay fixed | Uses your current prompt | Happens every time you chat
caption: If the weights are not changing, the model is using what it already learned.
```

### Where you already see this

- A writing assistant finishes your sentence because the next words are probable, not because it filed your draft into its weights.
- A coding assistant continues a function the same way, using patterns from public code in its training data.
- A customer-support bot can sound helpful and still invent a refund rule. Sounding like support text and knowing your current policy are different skills.

## Interactive Sandbox Lab

```sandbox
type: ai-next-token
title: Live Lab — Train a Tiny Next-Word Model
prompt: Show the toy model a few example continuations, then ask it to predict the next word. Notice that it only counts what it has seen.
```

## Real-World Code Snippet

This sketch is not a real model. It shows the inference loop every chat feature wraps: score, choose, append, stop.

```js
// Toy inference loop. A real model returns scores for a huge vocabulary.
function continueText(prompt, maxSteps = 8) {
  let text = prompt;
  for (let step = 0; step < maxSteps; step++) {
    const scores = scoreNextPieces(text);       // fixed weights, current prompt
    const next = choosePiece(scores);           // Lesson 4 covers this choice
    if (next === '<stop>') break;
    text += next;
  }
  return text;
}
```

The important line is `scoreNextPieces(text)`. Everything the model “knows” during a chat has to show up in those scores, computed from the prompt and the frozen weights.

## Gotchas / Common Misconceptions

- **“The model looked that up.”** During a plain chat, it predicted text. Lookup is a separate feature called retrieval or tool use.
- **“Chatting with it trains it on my data.”** Inference does not update public model weights. Storage, logging, and fine-tuning are separate product choices.
- **“If the sentence is fluent, the fact is reliable.”** Fluency measures how likely the wording is. It does not measure whether the claim is true.

## Active Recall Check

1. What is the difference between training and inference, and which one happens when you send a chat message?
2. Why can a model write a confident sentence about a company policy it was never shown?

## Model Answer

1. **Training** adjusts the model's weights by having it predict huge amounts of text and correcting its mistakes. **Inference** uses those fixed weights to predict the next piece of text. Sending a chat message is inference, so it doesn't change the weights.
2. The model picks words that are likely to come next, not words that have been checked. It has seen plenty of text that sounds like a company policy, so it can write a convincing one without ever seeing yours. Fluent wording tells you nothing about whether the claim is true.
