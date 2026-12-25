# 📍 Lesson 4 of 15 — From Scores to an Answer

**Quick Recall (from Lessons 1–2):**
1. *What does a language model do during a chat?* → It predicts the next token from the current prompt, using frozen weights.
2. *What fills the context window?* → Instructions, earlier turns, retrieved text, tool results, and the reply as it is written.

**Recap:** The transformer produces a score for every possible next token. This lesson is about the last step: turning those scores into one chosen token, and why the same prompt can yield different replies.

## Definition & Framing

A **logit** is the raw score the model assigns to a candidate next token. Logits can be any real number. They are not probabilities yet.

**Softmax** turns a list of logits into probabilities that sum to 1. **Sampling** then chooses one token from that distribution. **Temperature** changes how sharp or flat the distribution is before the choice.

Low temperature makes the model stick to the highest-scoring tokens. Higher temperature gives weaker candidates a better chance, which can help brainstorming and can also increase nonsense.

## Deep Explanation

### From logits to probabilities

Suppose four candidate tokens have logits `2.4`, `1.6`, `0.4`, and `0.9`. Softmax exponentiates the scores and normalizes them. The largest logit gets the largest probability, but the others are not automatically zero.

That is why greedy decoding and sampling differ:

- **Greedy decoding** always picks the current highest-probability token.
- **Sampling** draws a token according to the probabilities, so a second-place token can win.

Products also use **top-p** or **top-k** sampling, which first throw away the long tail of unlikely tokens, then sample from what remains.

![Softmax converting raw scores into probabilities for cat, dog, and horse (Wikimedia Commons)](assets/wikimedia/softmax.svg)

> **How to read this diagram:** An image model produces three raw scores: cat `35.4`, dog `38.1`, and horse `-5.0`. Softmax turns those scores into probabilities `0.06`, `0.94`, and `0.00`. A language model does the same conversion over its vocabulary of next tokens. The diagram is a classifier, but the score-to-probability step is the one this lesson needs.

### What temperature does

Temperature divides the logits before softmax. A temperature below 1 stretches the gaps, so the favorite becomes even more likely. A temperature above 1 shrinks the gaps, so the distribution flattens.

```diagram-compare
CARD: Low temperature | Favorite tokens dominate | More repeatable wording | Useful for extraction and policy answers
CARD: Higher temperature | Weaker tokens can appear | More varied wording | Useful for drafts, risky for exact facts
caption: Temperature changes how adventurous the next-token choice is. It does not add new knowledge.
```

### Why two runs can disagree

If the product samples, two runs can choose different tokens even with the same prompt. Later tokens depend on earlier choices, so the replies can diverge. If the product uses greedy decoding and the same prompt, replies are much more stable, though not always more correct.

A confident probability is also not a truth score. The model can assign high probability to a fluent but false continuation, especially when the prompt asks for a fact the context does not contain.

## Interactive Sandbox Lab

```sandbox
type: ai-sampling
title: Live Lab — Temperature and Next-Token Sampling
prompt: Move the temperature slider and sample several times. Watch the probabilities change, then notice that sampling can pick a token that is not the favorite.
```

## Real-World Code Snippet

```js
function softmax(logits, temperature = 1) {
  const scaled = logits.map((value) => value / temperature);
  const max = Math.max(...scaled);
  const exps = scaled.map((value) => Math.exp(value - max));
  const sum = exps.reduce((acc, value) => acc + value, 0);
  return exps.map((value) => value / sum);
}
```

Subtracting `max` before `Math.exp` keeps the numbers stable. It does not change the resulting probabilities.

## Gotchas / Common Misconceptions

- **“Temperature 0 means the answer is true.”** It means the model almost always takes its favorite token. The favorite can still be wrong.
- **“A different reply means the model learned something between runs.”** Sampling alone can change the wording. Weights did not update.
- **“The highest probability token is always the one you see in the product.”** Many chat products sample, or use a decoding strategy other than pure greedy choice.

## Active Recall Check

1. What is the difference between a logit and a probability?
2. Why can the same prompt produce two different answers when temperature is above zero and the product samples?

## Model Answer

1. A **logit** is the raw score for a candidate token and can be any number. A **probability** is what you get after **softmax**: every value is between 0 and 1, and together they add up to 1.
2. Sampling draws a token according to the probabilities, so the second or third choice sometimes wins. Each chosen token becomes part of the text used for the next prediction, so one different pick can send the rest of the answer another way. The weights are the same in both runs.
