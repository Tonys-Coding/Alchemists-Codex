# 📍 Lesson 12 of 15 — Hallucinations and Evaluation

**Quick Recall (from Lessons 8–9):**
1. *Who runs a tool?* → The application runs it after checking permissions. The model only requests the call.
2. *What stops an agent loop?* → A final answer, a user handoff, or a step and time budget.

**Recap:** Features can retrieve, call tools, and loop. None of that helps if you cannot tell a good answer from a fluent wrong one. This lesson is about **hallucinations** and **evaluation**.

## Definition & Framing

A **hallucination** is a fluent model output that is not supported by the prompt, the retrieved evidence, or a tool result. The sentence can sound specific: a date, a citation, a policy clause, a function name. Specificity is not evidence.

**Evaluation** is the habit of scoring the feature on a fixed set of cases before and after a change. An **eval set** contains questions, the expected behavior, and a way to mark pass or fail. Without it, teams argue from anecdotes.

## Deep Explanation

### Why hallucinations happen

The model is trained to continue text plausibly. If the prompt asks for a citation and no source is present, a plausible citation can still receive high probability. RAG and tools reduce this when the evidence is actually retrieved and the prompt requires the model to use it. They do not remove the failure when retrieval misses or the model ignores the evidence.

Common hallucination shapes:

- Invented sources, quotes, or URLs
- Wrong numbers delivered with confidence
- Code that calls functions the project does not have
- A summary that adds a claim the document never made

### What to measure

For a support feature, useful checks include:

- **Correctness**: does the answer match the policy?
- **Grounding**: is each factual claim supported by a cited chunk or tool result?
- **Refusal**: does the feature say “I do not know” when the evidence is missing?
- **Format**: did the output follow the required shape?

![A confusion matrix showing true negatives, false positives, false negatives, true positives, and the accuracy, precision, recall, and specificity formulas (Wikimedia Commons)](assets/wikimedia/confusion-matrix.png)

> **How to read this diagram:** Rows are the real class. Columns are the predicted class. **True positives** and **true negatives** are correct calls. **False positives** and **false negatives** are the two kinds of mistakes. Accuracy is the share of all calls that were correct. Precision asks how many predicted positives were real. Recall asks how many real positives were found. A support eval can use the same idea: a confident wrong answer is a false positive if the feature claimed to know.

```diagram-flow
Collect cases -> Run the feature -> Score correctness and grounding -> Inspect failures -> Change one thing -> Run again
caption: Evaluation is a loop. A single impressive demo is not a measurement.
```

### Human review and automatic checks

Some checks can be automatic: required citations exist, JSON parses, a forbidden claim is absent. Other checks need a person or a carefully tested grader model. If you use a model to grade another model, spot-check the grader. A fluent grader can be wrong too.

Keep a **regression set** of past failures. When a prompt change fixes today’s complaint, rerun the old failures before shipping.

## Interactive Sandbox Lab

```sandbox
type: ai-eval
title: Live Lab — Score a Tiny Eval Set
prompt: Run the eval and find the fluent miss. Notice that two correct answers do not cancel one confident wrong answer.
```

## Real-World Code Snippet

```js
function scoreCase(output, gold) {
  const grounded = gold.requiredCitation
    ? output.citations.includes(gold.requiredCitation)
    : true;
  const correct = output.text.includes(gold.mustInclude);
  return { pass: grounded && correct, grounded, correct };
}
```

A real eval is larger and more careful, but every case still needs a gold expectation. “Looks good” is not a gold expectation.

## Gotchas / Common Misconceptions

- **“The model said it was sure, so the eval can trust it.”** Confidence language is generated text.
- **“We tested five prompts by hand, so the feature is evaluated.”** Hand checks are a start. A fixed set, rerun after changes, is the measurement.
- **“Hallucinations disappear once RAG is enabled.”** RAG helps when the right evidence is retrieved and used. Measure both retrieval and the final answer.

## Active Recall Check

1. What makes an output a hallucination rather than merely a poorly worded answer?
2. Why should a team rerun old failure cases after a prompt change?

## Model Answer

1. A **hallucination** isn't supported by the prompt, the retrieved evidence, or a tool result. The problem is the missing support, not the writing. A clumsy sentence can be fully supported, and a polished one can be invented.
2. A change that fixes today's complaint can quietly break something that used to work. Rerunning a **regression set** of past failures catches that before users do.
