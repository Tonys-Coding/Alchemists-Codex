# 📍 Lesson 14 of 15 — Latency, Cost, and Model Routing

## Definition & Framing

**Latency** is how long the user waits. **Cost** is what the product pays for tokens, retrieval, and tools. **Model routing** is the decision of which model, cache, or fallback should handle a request.

Beginners often send every request to the largest model with the longest prompt. That can work in a demo and fail in production: the bill grows, the wait grows, and a single provider timeout takes the feature down.

## Deep Explanation

### Where the time goes

A chat request usually spends time on:

1. Retrieval or a tool call, if the feature uses them
2. Waiting for the model to start generating
3. Generating the answer one token at a time
4. Any output checks before the UI shows the result

**Streaming** sends tokens to the screen as they are produced. The total generation time may be similar, but the user sees progress sooner. Streaming does not reduce token cost.

### Where the money goes

Input tokens, output tokens, embedding calls, and tool calls can all be billed. The expensive habits are:

- Pasting large documents when retrieval could send four chunks
- Using a frontier model for a classification that a small model handles
- Regenerating the same FAQ answer on every visit
- Letting an agent loop call the model many times without a budget

### Caching

A **cache** stores a result so the next identical request can reuse it. For AI features, the cached object might be an embedding, a retrieved chunk list, or a full answer to a repeated question. Cached answers need a freshness rule. A cached refund policy from last month can be fast and wrong.

![A basic cache: a small tagged store sits in front of a larger data store (Wikimedia Commons)](assets/wikimedia/cache-basic.png)

> **How to read this diagram:** The left table is the larger store, addressed by index. The right table is the cache: each row keeps a tag and the data. A hit means the needed item is already in the small store, so the system skips the slower lookup. Prompt and answer caches use the same idea at the application layer. This drawing is a hardware cache, and the lesson borrows its hit-or-miss structure.

### Routing and fallbacks

A simple router can:

- Serve a cache hit for a repeated FAQ
- Send a short classification to a small, cheap model
- Send a hard multi-step question to a stronger model
- Fall back to the smaller model, or to a safe apology, if the stronger call times out

```diagram-flow
Request -> Cache lookup -> Hit: return cached answer
Request -> Cache miss -> Choose model -> Stream answer -> Store if reusable
Request -> Timeout -> Fallback model or safe failure
caption: Routing picks the cheapest reliable path. A fallback keeps the feature available when one call fails.
```

### Measure before you optimize

Log token counts, cache hits, tool time, and model time separately. If users complain about wait, find which stage is slow. Cutting the system prompt will not help if the real delay is a tool call.

## Interactive Sandbox Lab

```sandbox
type: ai-routing
title: Live Lab — Route a FAQ and a Hard Question
prompt: Route a repeated FAQ, then route a hard question. Compare the cache hit with the stronger-model path and its fallback.
```

## Real-World Code Snippet

```js
async function route(request) {
  const cached = cache.get(request.cacheKey);
  if (cached && request.kind === 'faq') return cached;

  const model = request.kind === 'hard' ? strongModel : smallModel;
  try {
    return await model.complete(request, { timeoutMs: 8000, stream: true });
  } catch (error) {
    if (model === strongModel) return smallModel.complete(request, { timeoutMs: 5000 });
    throw error;
  }
}
```

The fallback should still obey the same grounding and safety rules. A cheaper model is not allowed to skip the citation check.

## Gotchas / Common Misconceptions

- **“Streaming makes the model cheaper.”** Streaming changes when the user sees tokens. Billing still follows tokens.
- **“The largest model is the safe default for every step.”** Easy steps can use a smaller model if evals show the quality holds.
- **“A cache hit is always correct.”** A cache is only as fresh as its invalidation rule.

## Active Recall Check

1. Which stages of an AI request can add latency besides token generation?
2. When should a product fall back to a smaller model, and what rules must the fallback still obey?

## Model Answer

1. **Retrieval**, **tool calls**, the wait before the model starts generating, and any **output checks** before the answer is shown.
2. When the stronger model times out or fails. The fallback must follow the same **grounding and safety rules**, including citation checks, permissions, and refusing when evidence is missing. If it can't, show a safe apology instead.
