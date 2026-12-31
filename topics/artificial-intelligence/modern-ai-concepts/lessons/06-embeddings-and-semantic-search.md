# 📍 Lesson 6 of 15 — Embeddings and Semantic Search

An **embedding model** turns a text into a list of numbers, called an **embedding** or a vector. It does this so that texts with a similar meaning get similar numbers.

That makes meaning something you can calculate with. You can search a thousand notes for the ones that are *about* a question, even if they don't share a single word with it.

In lesson 3, each token had an embedding inside the model. Here, one list stands for a whole word, sentence, or paragraph, and you get it as a result to use yourself.

## Measuring how close two texts are

Think of each list as an arrow. If two arrows point the same way, the texts are similar. The usual measure is **cosine similarity**: 1 means the same direction, and 0 means they have nothing to do with each other.

These are real values, from English word vectors with 300 numbers each:

| Pair | Closeness |
|---|---|
| kitten, cat | 0.79 |
| violin, piano | 0.76 |
| nurse, doctor | 0.70 |
| refund, receipt | 0.55 |
| violin, hammer | 0.25 |
| kitten, invoice | 0.05 |

The calculation is short:

```js
const dot = (a, b) =>
  a.reduce((s, x, i) => s + x * b[i], 0);

const closeness = (a, b) =>
  dot(a, b) /
  Math.sqrt(dot(a, a) * dot(b, b));

console.log(closeness([3, 1], [6, 2]));
// 1: same direction, other length
```

The length of the arrows drops out. A long text and a short one about the same thing can still be close.

## Where the numbers come from

No one decides what the numbers mean. An embedding model learns them from pairs of texts that belong together, such as a question and its answer. In training, each pair is pulled closer and all the others are pushed apart.

An older method learns from neighbors: words that appear in the same surroundings end up with similar numbers. *Violin* and *piano* both stand next to *play*, *concert*, and *lesson*.

## Close doesn't mean equal

Surroundings also explain a result that surprises most people:

| Pair | Closeness |
|---|---|
| happy, glad | 0.66 |
| happy, sad | 0.61 |
| happy, angry | 0.47 |

*Happy* and *sad* are opposites, and yet they're close, because both are about how someone feels. An embedding tells you what a text is **about**. It's weak at telling you which side it's on. "Returns are allowed" and "Returns are not allowed" get very similar numbers.

The value also has no fixed scale. With one model, 0.5 may be a good match, and with another, 0.8 may be a weak one. Where to draw the line is something you find out with your own texts.

In the lab, you put words on a map of meaning and search it with a word that isn't there.

```sandbox
type: ai-embeddings
```

## Searching by meaning

**Semantic search** has two parts. The first happens once for every document, the second for every question.

```diagram-flow
Documents -> Cut into pieces -> Embed each piece -> Store the numbers -> Embed the question -> Take the closest pieces
caption: The first four steps are done in advance
```

Say someone searches for *feline*, and the word isn't in any of your texts:

| Search | Finds |
|---|---|
| By letters | nothing |
| By meaning | cat (0.81), kitten (0.74), dog (0.66) |

Three rules follow from the way it works:

- **Use the same model for documents and questions.** Two models have different numbers for the same text, even if the lists are equally long. If you switch, you have to embed everything again.
- **Embed again when a text changes.** The old numbers stay until you replace them, and the search keeps finding what's no longer there.
- **Embed pieces, not books.** One list for fifty pages is an average of everything in them, and close to nothing in particular.

## When letters win

A search by meaning is bad at anything that has no meaning. To an embedding, order number `B-1002` looks almost the same as `B-1003`. The same goes for error codes, product numbers, and rare names. There, you want an exact match.

| | By letters | By meaning |
|---|---|---|
| *feline* finds *cat* | no | yes |
| `B-1002` finds only `B-1002` | yes | no |
| Tolerates typos | hardly | mostly |
| Shows why it matched | yes, the shared words | no, only a number |

So many products use both, and that's called **hybrid search**. Both searches run, and their result lists are merged. The classic method for the letters part is **BM25**. It gives more weight to rare words than to common ones.

If the order of the results matters a lot, a **reranker** can follow. It's a model that reads the question and one result together and scores how well they fit. It's more exact than comparing two lists of numbers, but far too slow for a million texts. So the fast search picks fifty, and the reranker sorts those.

## Millions of vectors

Comparing a question with every single text works for tens of thousands. Beyond that, it takes too long. A **vector index** groups vectors that lie close together and searches only the promising groups. It's very fast, and now and then it misses a good result. That's why it's called **approximate** nearest neighbor search.

Storage adds up too. A million pieces with 1,536 numbers of four bytes each are about 6 GB, often more than the text itself.

You don't always need a special vector database. PostgreSQL can do it with an extension, and for a few thousand pieces, a list in memory is enough.

## Other uses for the same numbers

- **Finding duplicates:** two support requests with a very high closeness are probably about the same thing.
- **Grouping:** collect ten thousand comments into topics without naming the topics first.
- **Recommending:** show articles close to the one someone is reading.
- **Sorting:** give a new message the category of its closest neighbors.

All of these are far cheaper than asking a language model about each text.

```quiz
title: Meaning in numbers

# pick
A customer types the error code `E-4471`. The search by meaning returns help pages for other codes. What's the best fix?
- A bigger embedding model | Codes have no meaning for it to capture, whatever its size.
* Add a search for exact text | That's what letters are good at. Merge both results.
- Return more results | The right page may come up somewhere, among many wrong ones.

# pick
You switch to a better embedding model for questions and leave the stored documents as they are. What happens?
- The search improves for new questions | The numbers no longer mean the same thing on both sides.
- Nothing, as long as both lists have 1,536 numbers | The same length doesn't make them comparable.
* The results become useless | Each model has its own arrangement. Embed the documents again too.

# pick
"The shop is open on Sunday" and "The shop is closed on Sunday" have a closeness of 0.93. Why?
* Both are about the same thing | Closeness shows the topic. It hardly shows whether something is affirmed or denied.
- The model made an error | It works as designed. That's why something has to read the results afterwards.
- They have the same number of words | Length has no influence on the direction.

# order
In what order does a search with a reranker work?
1. Embed the question
2. Take the 50 closest pieces from the index
3. Let the reranker score each piece with the question
4. Keep the best 5
= The fast step goes first and narrows things down. The exact, slow step works on what's left.

# pick
An 80-page manual was embedded as one list of numbers. Searches rarely find it. Why?
- 80 pages are too many to store | A list of numbers is the same size for any text.
* Its numbers are an average of all its topics | It's a little close to many questions and very close to none. Cut it into pieces.
- Long texts have longer arrows and score worse | Cosine similarity leaves out the length.
```
