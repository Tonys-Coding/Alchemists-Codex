# 📍 Lesson 3 of 15 — Inside the Transformer

## Definition & Framing

A **transformer** is the neural-network design behind modern language models. Its central trick is **attention**: when the model is working on one token, it can look back at other tokens in the context and decide which ones matter for the next prediction.

Older sequence models read text mostly in order, passing a running summary from left to right. A transformer can relate distant tokens in one layer, which is why a pronoun near the end of a sentence can depend on a noun near the beginning.

You do not need the matrix algebra to use AI features. You do need the picture: tokens become vectors, attention mixes information across the context, and stacked layers repeat that mixing until the model can score the next token.

## Deep Explanation

### From token IDs to vectors

A token ID is just an integer. The model looks that integer up in an **embedding table** and gets a vector: a list of numbers that places the token in a learned space. Similar uses of a word tend to land in similar regions after training. Lesson 6 reuses this idea for search.

Position matters too. `dog bites man` and `man bites dog` contain the same tokens. The model adds **position information** so the same token in slot 2 is not treated as identical to that token in slot 7.

### Attention, in plain language

For each token, attention builds three roles:

- a **query**: what this token is looking for
- a **key**: what this token offers as a match
- a **value**: the information this token will contribute if selected

The query is compared with every key in the allowed context. High matches get more weight. The token’s new representation is a weighted mix of the values. In a decoder-only chat model, a token may attend to itself and earlier tokens, not to future tokens that have not been generated yet.

![Scaled multi-head attention: several attention heads run in parallel, then their results are concatenated (Wikimedia Commons)](assets/wikimedia/multihead-attention.png)

> **How to read this diagram:** The bottom boxes are the incoming vectors. They are projected into queries, keys, and values. Several **heads** run the same attention calculation in parallel, each free to focus on a different relationship. Their outputs are concatenated and mixed by one more linear layer. “Multi-head” means several relationship-finders, not several separate chatbots.

### Why many layers

One attention layer can connect tokens. Stacking layers lets the model build richer patterns: first local phrases, then sentence structure, then longer dependencies across the prompt. Between attention blocks, each token also passes through a small feed-forward network that transforms that token’s own vector.

![The original transformer encoder-decoder architecture, with attention, feed-forward layers, and output probabilities (Wikimedia Commons)](assets/wikimedia/transformer-architecture.png)

> **How to read this diagram:** The left stack is the **encoder**, which reads the input. The right stack is the **decoder**, which writes the output and also attends to the encoder. Many chat models today use a decoder-only stack, but they keep the same attention and feed-forward ideas. The top of the diagram turns the final vector into output probabilities. That is the next-token score from Lesson 1.

```diagram-sequence
Token -> Embedding + position: becomes a vector
Token -> Attention: mixes in other tokens that match its query
Token -> Feed-forward layer: rewrites its own vector
Stack -> Next-token scores: repeat across many layers
caption: A transformer layer relates tokens, then rewrites each token. Many layers make the next-token scores usable.
```

### What this explains in products

- A long prompt can change the answer because later tokens attend back to earlier instructions.
- A detail buried in the middle can be missed if the model’s attention does not use it strongly. Putting the key constraint near the instruction often helps.
- The model is not “reading a database row.” It is mixing vectors inside the context window from Lesson 2.

## Interactive Sandbox Lab

```sandbox
type: ai-attention
title: Live Lab — Toy Attention on One Sentence
prompt: Click the word “it” and read which earlier words receive the most attention. The scores are a teaching toy, not a real model dump.
```

## Real-World Code Snippet

```js
// Conceptual attention for one token. Real models use large learned matrices.
function attend(query, keys, values) {
  const scores = keys.map((key) => dot(query, key));
  const weights = softmax(scores); // turn scores into weights that sum to 1
  return weightedSum(values, weights);
}
```

`dot(query, key)` is high when that earlier token matches what the current token is looking for. `softmax` makes those matches compete. The result is a blend of `values`, which is how information moves from one token to another.

## Gotchas / Common Misconceptions

- **“Attention means the model understands the sentence like a person.”** Attention is a learned weighting mechanism. It can track useful relations and still miss the point of the task.
- **“More heads means the model searches the internet.”** Heads only look inside the current context, plus whatever the product retrieved into that context.
- **“The encoder-decoder picture means every chatbot translates.”** The 2017 diagram is the general transformer. Chat models reuse its parts even when they only generate a reply.

## Active Recall Check

1. In one sentence each, what are a query, a key, and a value doing during attention?
2. Why does a transformer need position information in addition to token embeddings?

## Model Answer

1. The **query** is what the current token is looking for. The **key** is what each token offers as a match. The **value** is the information a token passes along when it is matched.
2. An embedding says which token it is, not where it sits. Without position information, `dog bites man` and `man bites dog` would look like the same set of tokens.
