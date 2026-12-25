# 📍 Lesson 15 of 15 — Building One AI Feature End to End

## Definition & Framing

This lesson assembles the course into one feature: a support assistant that answers from current policy notes, looks up an order when needed, cites its evidence, and refuses when the evidence is missing.

No single model call is the feature. The feature is the path around the model: input checks, retrieval, optional tools, generation, guardrails, streaming, logging, and evaluation.

## Deep Explanation

### The request path

1. **Receive** the question and the signed-in user.
2. **Reject** empty or oversized input before spending tokens.
3. **Retrieve** the top policy chunks the user is allowed to see.
4. **Decide** whether a tool is required, such as `lookup_order`.
5. **Generate** an answer from the question, the chunks, and any tool result.
6. **Check** citations, injection markers, and secret leakage.
7. **Stream** the safe answer and log the trace for evals.

![A decoder-only GPT stack: input embeddings and positional encoding, repeated transformer blocks, then a linear layer and softmax (Wikimedia Commons)](assets/wikimedia/gpt-architecture.png)

> **How to read this diagram:** The left column is the whole model. Tokens become embeddings, positional information is added, and the signal passes through many transformer blocks before softmax produces next-token probabilities. The right column zooms into one block: masked multi-head attention, then a feed-forward network, with residual connections around both. Your product calls this stack. It does not replace retrieval, tools, or checks.

### What each earlier lesson contributes

| Stage | Course idea | Failure if skipped |
|---|---|---|
| Fit the prompt | Tokens and context | Old turns or huge pastes crowd out the policy |
| Retrieve notes | Embeddings and RAG | The model guesses a policy it was never shown |
| Look up the order | Tool calling | The model invents a shipping status |
| Multi-step cases | Agent loop with a budget | The feature stalls or calls tools without a stop |
| Screenshots or scans | Multimodal input | The model is asked to read a file it never received |
| Changing policy | RAG over fine-tuning | Next month’s edit requires a retrain |
| Release check | Evals | A fluent regression ships |
| Untrusted notes | Guardrails | A poisoned document steers the assistant |
| Cost and wait | Routing and cache | Every FAQ uses the largest model |

![One transformer encoder-decoder block, with self-attention, cross-attention, and feed-forward layers (Wikimedia Commons)](assets/wikimedia/transformer-block.png)

> **How to read this diagram:** The encoder reads the source sequence with self-attention. The decoder reads the tokens written so far, then uses cross-attention to look at the encoder states. Many chat models are decoder-only, but the product still has a source: the prompt you assembled. If that prompt lacks evidence, the decoder has nothing trustworthy to attend to.

```diagram-sequence
User -> App: question
App -> Retriever: allowed policy chunks
App -> Tools: lookup_order if an order ID is present
App -> Model: question + evidence + tool result
Model -> App: draft answer
App -> Checks: citations, injection, secrets
App -> User: streamed safe answer
caption: The model writes the draft. The application owns retrieval, tools, checks, and the user-visible result.
```

### A release checklist

- The eval set includes a normal answer, a missing-evidence refusal, a wrong retrieval, and an injected document.
- Tool calls are authorized for the signed-in user.
- Logs store the trace without storing secrets.
- A fallback exists if the model call times out.
- A person reviews the first real failures after launch.

## Interactive Sandbox Lab

```sandbox
type: ai-feature-pipeline
title: Live Lab — Walk One Support Request Through the Feature
prompt: Advance the pipeline one stage at a time, from the user question through retrieval, tools, checks, and the streamed answer.
```

## Real-World Code Snippet

```js
async function supportAnswer({ user, question }) {
  const chunks = await policyIndex.search(user, question, { limit: 4 });
  const orderId = extractOrderId(question);
  const order = orderId ? await lookupOrder(user, orderId) : null;
  const draft = await model.complete(buildGroundedPrompt({ question, chunks, order }));
  const verdict = checkAnswer(draft, { chunks, order });
  if (!verdict.ok) return { text: 'I cannot answer that safely from the available notes.', trace: verdict };
  return { text: draft.text, citations: draft.citations, trace: verdict };
}
```

`checkAnswer` is the guardrail. If it fails, the feature returns a safe refusal rather than streaming the unchecked draft.

## Gotchas / Common Misconceptions

- **“The demo answered one question, so the feature is done.”** The feature is done when evals, permissions, logging, and fallbacks are in place.
- **“We can add safety after launch.”** Injection, leakage, and missing citations are product behavior, not polish.
- **“The model should orchestrate everything.”** The application should orchestrate. The model proposes text and tool requests inside that path.

## Active Recall Check

1. Walk through the support feature from the user question to the streamed answer, naming where retrieval, tools, and checks happen.
2. Which failure should stop the answer even if the model’s draft sounds fluent?

## Model Answer

1. Receive the question and the signed-in user, and reject empty or oversized input. **Retrieve** the policy passages that user is allowed to see. If the question needs live data, the application runs a **tool** such as `lookup_order`. **Generate** an answer from the question, the passages, and the tool result. **Check** it for citations, injection markers, and leaked secrets. Then stream the safe answer and log the trace for evals.
2. A failed **guardrail check**, such as a missing citation, an injection marker, or a leaked secret. The feature should return a safe refusal instead of the draft.
