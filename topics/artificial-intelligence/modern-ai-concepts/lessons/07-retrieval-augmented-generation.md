# 📍 Lesson 7 of 15 — Retrieval-Augmented Generation

**Retrieval-augmented generation**, or RAG, means: first find the passages that fit a question, then let the model answer with those passages in front of it.

It solves two problems at once. The model can use texts it was never trained on, like your handbook or this morning's notes. And because you know which passages it had, you can check the answer.

## Two jobs, done by two parts

| | Retrieval | Generation |
|---|---|---|
| **Question** | Which passages could contain the answer? | What do these passages say about it? |
| **Done by** | A search, as in lesson 6 | A language model |
| **Typical mistake** | The right passage isn't among them | The answer says more than the passage |

Keep these apart, above all when something goes wrong. If the right passage wasn't found, no prompt can help. If it was found and the answer is still wrong, a better search won't help either.

## Cutting documents into chunks

Documents are stored in pieces called **chunks**, usually a few hundred tokens long. How you cut them decides what can be found. Here's part of a shop's handbook:

```text
3  Unworn boots can be returned
   within 30 days.
4  Boots made to measure cannot
   be returned.
5  A refund goes back to the same card.
6  It arrives five days after we
   receive the boots.
```

Someone asks: **How long does a refund take to arrive?** The answer is in line 6. These are real search results for three ways of cutting:

| Chunks | Closest chunk | Closeness | Result |
|---|---|---|---|
| Every line by itself | 5 | 0.74 | Wrong line |
| Lines 4–5 and 6–7 | 4–5 | 0.78 | Half of it |
| Lines 5–6 together | 5–6 | 0.80 | All of it |

By itself, line 6 only says *it*, so the search can't tell what arrives. In the second row, the refund is separated from its date and ends up with an unrelated rule.

- **Too small,** and a chunk loses what it's about.
- **Too large,** and its numbers become an average of several topics. It also fills up the prompt.
- **Cut in the wrong place,** and a rule gets separated from its exception. The answer is then well supported and still wrong.

So cut where the topic changes: at headings, paragraphs, or list items. Two more things help. With **overlap**, each chunk repeats the last sentence or two of the one before it. And you can put a short **context line** at the top of each chunk, such as "Boot shop handbook, section Refunds", before you embed it.

In the lab, you do the cutting and see what each question finds.

```sandbox
type: ai-rag
```

## The prompt for the answer

The passages go into the prompt, each with a number:

```js
function buildPrompt(question, chunks) {
  const notes = chunks
    .map((c) => `[${c.id}] ${c.text}`)
    .join('\n');
  return `Answer from these notes only.
After each statement, name the note
it comes from, like [2].
If the notes don't answer the question,
say: "Our notes don't cover that."

<notes>
${notes}
</notes>

Question: ${question}`;
}

console.log(buildPrompt('How long?', [
  { id: 1, text: 'Refunds take 5 days.' },
]));
```

Three instructions do the work: only from the notes, name the source, and what to say if there's nothing.

## When the notes have no answer

A search by meaning always returns something. "Closest" doesn't mean "close". These are the best matches in the same handbook:

| Question | Closest chunk |
|---|---|
| Can I return my boots? | 0.77 |
| Does the warranty cover water damage? | 0.79 |
| Do you offer a student discount? | 0.56 |
| Do you sell umbrellas? | 0.54 |

There's a clear gap here. With a **threshold** of about 0.65, the last two questions find nothing, and the app can say so without even asking the model. Real collections are messier, so use the threshold together with the instruction in the prompt. Then test it with questions that you know have no answer.

An honest "Our notes don't cover that" is a correct result. Count it as one.

## Citations you can trust

A **citation** lets people check a statement. But the model writes it as text, like everything else, so it can be wrong too. Check two things in your code:

1. **Does the source exist?** The number has to be one of the chunks you sent.
2. **Does it say that?** For important answers, let a second call compare each statement with its source.

Then show the passage itself, with one click. A bare number that nobody can open creates trust without giving a reason for it.

## Who may see what

The index contains everything. The person who asks may not be allowed to see everything. So filter by permission **before** the search, with the identity your app has confirmed:

```sql
SELECT id, text
FROM chunks
WHERE team_id = 7 -- from the session
ORDER BY embedding <=> :question
LIMIT 5;
```

Don't let the model decide what to hold back. Whatever is in the prompt can end up in the answer.

It's similar with changes. When a document is updated or deleted, its chunks have to follow. If the old version stays in the index, the app will quote it, with a source and in good faith.

## Finding the broken part

| What you see | Where to look |
|---|---|
| The right passage isn't in the results | Chunks, embedding model, missing search by letters |
| It's in the results, in place 14 | Reranker, or pass on more results |
| It's in the prompt, but the answer ignores it | Too many passages, or unclear instructions |
| The answer adds something | Prompt, and a check against the source |
| The answer is right for last year | The index is out of date |

## When you don't need it

If all your texts together are shorter than about 200,000 tokens, or 500 pages, you can often put all of them into the prompt. Nothing can go missing in the search, and with prompt caching (lesson 14) it's affordable. RAG becomes worth it when the collection is larger, changes often, or isn't the same for everyone.

```quiz
title: Finding, then answering

# pick
"Returns within 30 days" is in one chunk, and "except boots made to measure" is in the next. Someone asks about returns. What's the risk?
- The model refuses to answer | It has a clear rule in front of it. It'll answer.
* An answer with a source that is still wrong | The rule was found, and the exception wasn't. Cut them into one chunk.
- Both chunks are found, and they contradict each other | That would be the good case. The model would see both.

# pick
The right passage is number 1 in the prompt, and the answer still names a different number of days. What do you change first?
- The embedding model | The search did its job. The passage was there.
- The size of the chunks | It was found, so the cut was fine.
* The instructions to the model | The mistake happened in the second part. Ask for an answer from the notes only, and check it against the source.

# line
Which line of this search is the important one for privacy?
| SELECT id, text
| FROM chunks
> WHERE team_id = 7
| ORDER BY embedding <=> :question
| LIMIT 5;
= What isn't in the results can't end up in the answer. The number has to come from the session and never from the question.

# pick
The best match for a question has a closeness of 0.54. Good matches in this collection are around 0.8. What should the app do?
* Say that the notes don't cover it | The closest passage isn't close. An honest no is a correct answer.
- Use it, since it's the best one there is | The best of nothing useful is still nothing useful.
- Search again with the same question | The result will be the same.

# pick
back: 6
Someone asks about "clause 14.2b", and the search returns clauses 14.1 and 15.2. What's missing?
- A larger context window | More space doesn't bring in the right clause.
- A lower threshold | That lets in even more passages that don't fit.
* A search for the exact text | Numbers mean little to an embedding. Combine both kinds of search.
```
