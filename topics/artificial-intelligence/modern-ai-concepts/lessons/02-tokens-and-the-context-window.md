# 📍 Lesson 2 of 15 — Tokens and the Context Window

## Definition & Framing

A **token** is the small piece of text a language model actually reads and writes. The model does not see a sentence the way you do. A **tokenizer** splits the prompt into tokens, and each token is replaced by an integer ID.

The **context window** is the maximum number of tokens the model can consider at once. Your system instructions, the conversation so far, retrieved documents, and the reply being written all share that same budget.

This matters because length, price, and memory are counted in tokens. A short-looking prompt with rare names, code, or another language can use more tokens than a plain English paragraph of the same character count.

## Deep Explanation

### Why not just use words?

If every word were one token, the vocabulary would explode. New names, typos, and technical terms would be unknown. If every character were a token, sequences would become very long and the model would spend its budget on spelling.

Modern tokenizers use **subword** pieces. Common words often stay whole. Rare words break into smaller pieces. `unbelievable` might become `un`, `believ`, and `able`, depending on the tokenizer. The exact split is a property of that model’s tokenizer, not a universal rule of English.

### From pieces to vectors

After splitting, each token ID looks up a vector in an embedding table. Position is added so the model knows order. Lesson 3 starts from those vectors. For this lesson, the important fact is simpler: **the model’s working memory is a list of token slots**.

![BERT input embeddings: input tokens, token embeddings, position embeddings, and segment embeddings (Wikimedia Commons)](assets/wikimedia/bert-input-embeddings.png)

> **How to read this diagram:** The top row is the tokenized input, including special markers such as `[CLS]` and `[SEP]`. Each token becomes a token embedding. A position embedding is added so order is visible. A segment embedding marks which sentence a token belongs to. Chat models differ in the special markers they use, but they still turn tokens plus position into the vectors the network reads.

### What fills the window

A typical chat request spends tokens on:

1. Hidden or visible **system instructions**
2. Earlier **user and assistant** turns
3. Any **retrieved documents** or tool results the product inserts
4. The **new answer**, as it is generated

If the total would exceed the window, the product must drop something: old turns, the middle of a document, or part of the new question. That drop is why a long chat can “forget” an instruction from the beginning.

```diagram-flow
Raw text -> Tokenizer -> Token IDs -> Context window -> Model
caption: The model never sees raw characters directly. It sees a bounded list of token IDs.
```

### Cost and latency follow tokens

Providers usually bill input tokens and output tokens separately. A long retrieved handbook can cost more than the user’s one-line question. Streaming makes the wait feel shorter, but the model still generates the answer one token at a time, so a long answer takes longer.

As a beginner rule: put the task and the must-keep facts in the prompt, and do not paste an entire archive “just in case.” Lesson 7 shows how retrieval selects the useful slice instead.

## Interactive Sandbox Lab

```sandbox
type: ai-tokenizer
title: Live Lab — Split a Prompt and Test a Tiny Window
prompt: Tokenize a sentence, then lower the context budget until some tokens fall outside the window. This splitter is a teaching toy, not a production tokenizer.
```

## Real-World Code Snippet

```js
// Production code uses the model's own tokenizer library.
// The shape of the check is what matters here.
function fitContext(tokens, windowSize, reservedForAnswer) {
  const budget = windowSize - reservedForAnswer;
  if (tokens.length <= budget) return tokens;
  // Keep the newest tokens, including the latest question.
  return tokens.slice(tokens.length - budget);
}
```

The reserved space matters. If the prompt already fills the entire window, the model has no room left to write the answer.

## Gotchas / Common Misconceptions

- **“One word equals one token.”** Common words often do. Rare words, code, and other languages often do not.
- **“A bigger window means the model remembers everything equally.”** A larger window holds more tokens. The model can still miss a detail buried in the middle.
- **“Deleting spaces makes the prompt cheaper in a meaningful way.”** Tokenizers already account for ordinary spaces. Cutting useful instructions to save a few tokens usually hurts more than it helps.

## Active Recall Check

1. Why do modern models split text into subword tokens instead of whole words or single characters?
2. Name three kinds of text that compete for space in the same context window during a chat.

## Model Answer

1. With whole words, the vocabulary would be enormous, and new names or typos would be unknown. With single characters, sequences would get very long and waste the model's budget on spelling. **Subwords** sit in between: common words stay whole, and rare words are built from smaller pieces.
2. Any three of these: system instructions, earlier turns of the conversation, retrieved documents, tool results, your new question, and the reply being written.
