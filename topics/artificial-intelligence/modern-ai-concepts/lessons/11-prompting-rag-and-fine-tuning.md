# 📍 Lesson 11 of 15 — Prompting, RAG, and Fine-Tuning

## Definition & Framing

When a product needs to behave differently, teams usually reach for one of three levers:

- **Prompting** changes the text in the context window.
- **RAG** changes which documents are retrieved into that window.
- **Fine-tuning** changes the model weights by training on additional examples.

These levers solve different problems. Prompting steers format and rules. RAG supplies facts that change. Fine-tuning teaches a stable style, format, or domain pattern that should hold even when the prompt is short.

## Deep Explanation

### Prompting

Prompting is the first lever because it is fast and reversible. You can change tomorrow’s instruction without retraining. It is the right tool for tone, output shape, refusal rules, and task framing. It is a weak tool for a large private handbook: the handbook will not fit, and pasting it every time is expensive.

### RAG

RAG keeps the facts outside the weights. The current policy document is retrieved at question time. When legal updates the policy, you update the document and the index. You do not retrain the model. RAG is the default when the answer must track a changing corpus.

### Fine-tuning

Fine-tuning continues training on examples of the desired behavior. The weights change. Afterward, the model can follow a format or domain style with a shorter prompt. Fine-tuning is a poor place to store facts that change weekly, because each change means another training run and another evaluation.

![Transfer learning: a model trained on one task is reused and adapted for a related task (Wikimedia Commons)](assets/wikimedia/transfer-learning.png)

> **How to read this diagram:** The top path is a model learned for one job. The arrow downward marks reuse. The bottom path keeps that learned starting point and adapts it to a related job. Fine-tuning is this idea applied to a pretrained language model: start from general weights, then train further on your examples.

### Overfitting the new examples

Fine-tuning on a small, narrow set can make the model excellent on those examples and worse on ordinary questions. That is **overfitting**: the learned behavior follows the training quirks instead of the real task.

![Overfitting: a wiggly curve follows noisy training points, while a smoother curve follows the underlying pattern (Wikimedia Commons)](assets/wikimedia/overfitting.png)

> **How to read this diagram:** The black curve is the broader pattern. The green curve twists to hit individual points, including noise. A fine-tune that memorizes a handful of support replies can behave like the green curve: perfect on the examples, brittle on the next real customer message.

```diagram-compare
CARD: Prompting | Changes this request | Best for rules and format | Facts must already be in context
CARD: RAG | Changes retrieved evidence | Best for current private facts | Needs chunking, permissions, citations
GOOD: Fine-tuning | Changes weights | Best for stable style or format | Needs examples, evals, and retraining when the target changes
caption: Pick the lever that matches what must change: the prompt, the documents, or the weights.
```

### A practical order

1. Write a clear prompt and measure the failures.
2. Add retrieval if the failures are missing facts.
3. Add tools if the failures need live data or actions.
4. Fine-tune only after the prompt and retrieval baselines are measured, and only for behavior that should live in the weights.

## Interactive Sandbox Lab

```sandbox
type: ai-adaptation
title: Live Lab — Prompt, RAG, or Fine-Tune a Private Policy
prompt: Click each adaptation mode and read where the private policy lives. Notice which mode can pick up a policy edit without retraining.
```

## Real-World Code Snippet

```js
function chooseAdaptation(need) {
  if (need.factsChangeOften) return 'rag';
  if (need.needsLiveLookup) return 'tool';
  if (need.stableFormat && need.hasManyExamples) return 'fine-tune';
  return 'prompt';
}
```

Real decisions can combine levers. A fine-tuned model can still receive a system prompt and retrieved documents. The function above is only the first question to ask.

## Gotchas / Common Misconceptions

- **“Fine-tuning is how you add this week’s policy.”** Policies that change belong in documents and retrieval.
- **“RAG removes the need for a good prompt.”** Retrieval supplies evidence. The prompt still has to say how to use it and when to refuse.
- **“A fine-tuned model no longer hallucinates.”** Changed weights can improve style and still produce unsupported claims.

## Active Recall Check

1. Which lever should you use for a refund policy that legal edits every month, and why?
2. What is overfitting in a fine-tune, and how can it show up in a support assistant?

## Model Answer

1. **RAG**. The current policy is looked up when the question is asked, so each edit only means updating the document and the index. With fine-tuning, every monthly edit would need another training run and another evaluation.
2. **Overfitting** is when the model learns the quirks of a small set of examples instead of the real task. A support assistant might handle questions like its training examples perfectly, then do worse on ordinary ones, such as answering a shipping question as if it were about a refund.
