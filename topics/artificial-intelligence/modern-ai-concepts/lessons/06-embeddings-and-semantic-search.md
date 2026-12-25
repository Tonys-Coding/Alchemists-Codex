# 📍 Lesson 6 of 15 — Embeddings and Semantic Search

## Definition & Framing

An **embedding** is a vector that represents a piece of text by meaning rather than by exact spelling. Texts with similar meaning land near each other in that vector space. Texts about unrelated topics land farther apart.

**Semantic search** uses those vectors to find passages that match a question even when they do not share the same keywords. A user can ask “Can I get my money back?” and still retrieve a note that says “Refunds are issued within 14 days.”

Keyword search still matters. Embeddings are the tool for meaning. Exact IDs, SKUs, and error codes are often better handled by ordinary filters.

## Deep Explanation

### Vectors you can compare

An embedding model reads text and returns a list of numbers, often hundreds or thousands of them. The useful operation is comparison. **Cosine similarity** measures whether two vectors point in a similar direction. A higher score means the model treated the two texts as more alike.

The embedding model is trained so that related sentences score higher than unrelated ones. It is not the same object as the chat model, although some products use related technology for both.

![Word embeddings place related words so that country-capital pairs share a similar direction (Wikimedia Commons)](assets/wikimedia/word-embedding.svg)

> **How to read this diagram:** France and Germany sit in one region, Paris and Berlin in another. The arrows show a similar offset from country to capital. Real embedding spaces have many more dimensions than this sketch. The idea to keep is that geometry stands in for relatedness.

### How embeddings are learned

One classic training idea is **skip-gram**: predict nearby words from a center word. Words that appear in similar neighborhoods get similar vectors. Modern sentence embedding models use transformers and are trained on pairs of related texts, but the destination is the same: a vector you can store and compare.

![Skip-gram training: a center word predicts surrounding words in a sentence (Wikimedia Commons)](assets/wikimedia/skip-gram.svg)

> **How to read this diagram:** The center word is `loves`. The surrounding words `the`, `man`, `his`, and `son` are the prediction targets. Training that neighborhood task is one historical way word vectors learned which words keep similar company.

### A search pipeline

1. Split documents into passages.
2. Embed each passage and store the vector with the passage text.
3. Embed the user’s question with the **same** embedding model.
4. Rank passages by similarity.
5. Return the top passages to the user, or to a later generation step.

```diagram-flow
Documents -> Chunk -> Embed and store -> Embed the question -> Rank by similarity -> Top passages
caption: Semantic search compares vectors. It returns passages; it does not write the final answer by itself.
```

### Where semantic search fails

- The question and the document use different languages or private nicknames the embedding model never learned well.
- The right passage is similar in topic but answers a different question, such as shipping time versus refund time.
- The collection is huge and the product returns only the top few hits, missing a relevant passage ranked sixth.

Lesson 7 connects these hits to answer generation.

## Interactive Sandbox Lab

```sandbox
type: ai-embeddings
title: Live Lab — Rank Words by Toy Meaning Vectors
prompt: Search for “kitten”, then try “invoice”. The vectors are tiny teaching values, but the ranking step is the same idea as semantic search.
```

## Real-World Code Snippet

```js
function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function rank(queryVector, passages) {
  return passages
    .map((passage) => ({ ...passage, score: cosine(queryVector, passage.vector) }))
    .sort((left, right) => right.score - left.score);
}
```

Always embed the query and the passages with the same model and the same normalization. Mixing two embedding models makes the scores meaningless.

## Gotchas / Common Misconceptions

- **“Semantic search understands the question.”** It finds nearby passages. Understanding and answering come later, and only if the product adds them.
- **“A high similarity score means the passage is correct.”** It means the texts are related. Related and correct are different.
- **“Embeddings replace keyword search.”** Exact identifiers, filters, and permissions still belong in the search layer.

## Active Recall Check

1. Why can semantic search retrieve a refund policy when the user asked about “getting money back”?
2. What goes wrong if the documents and the question are embedded with two different models?

## Model Answer

1. An **embedding** represents meaning rather than exact words. "Getting money back" and "refund" land close together in that space, so the passage scores as similar even though the wording differs.
2. Each model builds its own vector space, so positions in one mean nothing in the other. The similarity scores become meaningless and the wrong passages rank first. Embed the documents and the question with the same model, and embed the documents again if you change it.
