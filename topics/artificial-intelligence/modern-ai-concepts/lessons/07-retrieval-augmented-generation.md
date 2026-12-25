# 📍 Lesson 7 of 15 — Retrieval-Augmented Generation

## Definition & Framing

**Retrieval-augmented generation (RAG)** means the product first searches a document collection, then asks the language model to answer using the retrieved passages. The model still predicts tokens. The difference is that the prompt now contains evidence the weights may never have memorized.

RAG is the usual way to ground answers in private handbooks, recent policies, and documents that change often. Updating the document store updates what the next question can retrieve. The model weights stay the same.

## Deep Explanation

### The two-step habit

1. **Retrieve**: turn the question into a search, using keywords, embeddings, or both.
2. **Generate**: place the top passages in the prompt and ask the model to answer from them, with citations.

If retrieval returns the wrong passages, generation cannot invent the missing source and still be grounded. Many “the model hallucinated” failures are actually retrieval failures: the right paragraph never entered the context window.

![An information-retrieval flow: documents and queries are represented, matched, and the found documents are evaluated (Wikimedia Commons)](assets/wikimedia/information-retrieval.png)

> **How to read this diagram:** The labels are German. `Dokumente` are documents, `Anfragen` are queries, and `Abgleich wird durchgeführt` means the match is carried out. `gefundene Dokumente` are the found documents. RAG adds one more step after this classic search loop: a language model writes an answer from the found documents.

### Chunking

Long documents are split into **chunks** before embedding. Chunks that are too large waste context and mix several topics. Chunks that are too small lose the sentence that made the paragraph understandable. A practical starting point is a short section with a little overlap, plus the document title so the model knows where the passage came from.

### Citations and refusal

A grounded answer should point back to the passage it used. The prompt should also say what to do when the passages do not contain the answer: refuse, or say the notes are insufficient. Without that instruction, the model may fill the gap with a fluent guess.

```diagram-sequence
User -> App: question
App -> Index: search
Index -> App: top chunks
App -> Model: question + chunks + citation rules
Model -> User: answer grounded in those chunks
caption: RAG puts retrieved evidence into the prompt before generation starts.
```

### Freshness and permissions

The index must respect the same permissions as the documents. A retrieval system that ignores access control can leak another team’s notes into a chat answer. The index also needs updates. A deleted policy that remains in the index can be cited after it is no longer true.

## Interactive Sandbox Lab

```sandbox
type: ai-rag
title: Live Lab — Retrieve Passages, Then Answer
prompt: Ask a refund question and read the ranked passages. Then try a question about support hours and see which note rises to the top.
```

## Real-World Code Snippet

```js
async function answerWithRag(question, index, model) {
  const chunks = await index.search(question, { limit: 4 });
  const evidence = chunks.map((chunk, i) => `[${i + 1}] ${chunk.title}: ${chunk.text}`).join('\n');
  return model.complete([
    { role: 'system', content: 'Answer only from the evidence. Cite chunk numbers. If the evidence is insufficient, say so.' },
    { role: 'user', content: `Evidence:\n${evidence}\n\nQuestion: ${question}` },
  ]);
}
```

The model call is ordinary generation. The new engineering is the search, the chunk text, and the instruction to stay inside that evidence.

## Gotchas / Common Misconceptions

- **“RAG means the model searched the database by itself.”** The application searched. The model only saw the passages the application inserted.
- **“If we retrieve something, the answer is grounded.”** The model can ignore the passages or cite them loosely. Prompts, citations, and evals still matter.
- **“More chunks always improve the answer.”** Extra chunks consume context and can bury the relevant paragraph.

## Active Recall Check

1. What are the two main steps of RAG, and which step usually causes a missing fact?
2. Why should a RAG prompt say what to do when the retrieved passages do not contain the answer?

## Model Answer

1. **Retrieve** the relevant passages, then **generate** an answer from them. A missing fact is usually a retrieval failure: the right passage never reached the context window, so the model had nothing to work from.
2. Without that instruction, the model tends to fill the gap with a fluent guess. Telling it to say the notes don't cover the question turns a made-up answer into an honest one.
