# 📍 Lesson 3 of 15 — Inside the Transformer

Nearly every modern language model is a **transformer**. It's a kind of neural network with one idea at its center: every word can look at the words before it and take in what it needs from them.

It needs to, because a word by itself says little. In `Ana fed the cat because it`, the word *it* stands for the cat. You know that from the other words. **Attention** is the part of a transformer that finds this out.

## Every token starts as a list of numbers

First, each token is replaced by its **embedding**, a list of numbers that was learned in training. In real models the list has hundreds or thousands of numbers. Here we'll use two, so that you can draw them as an arrow.

An embedding doesn't know where in the text its token stands. *Dog bites man* and *man bites dog* would look the same to the model. So the **position** is worked into the numbers as well.

## Three roles for every word

From its numbers, each word gets three new lists, made with three sets of learned weights:

| List | What it says | For *it* and *cat* |
|---|---|---|
| **Query** | What I'm looking for | *it*: "a thing that was mentioned" |
| **Key** | What I can be found by | *cat*: "I'm a thing" |
| **Value** | What I pass on | *cat*: "furry, an animal, was fed" |

The words in quotation marks are only for us. In the model, all three are just numbers.

## From query to mix

One word looks back in three steps:

1. **Score.** Multiply its query with the key of every word, number by number, and add up. The more the two arrows point the same way, the higher the score. The result is divided by the square root of the list's length, so that long lists don't lead to huge scores.
2. **Share.** Turn the scores into shares that add up to 1. The function for this is called **softmax**. It favors high scores strongly.
3. **Mix.** Take that share of each word's value, and add them all up.

With the query (2, 0), which points to the right, *it* gets this:

| Word | Key | Score | Share |
|---|---|---|---|
| Ana | (0.35, 1.25) | 0.49 | 15% |
| fed | (−1.25, 0.35) | −1.77 | 2% |
| the | (−0.45, −1.15) | −0.64 | 5% |
| cat | (1.3, 0.1) | 1.84 | 59% |
| because | (0.5, −1.1) | 0.71 | 19% |

*It* now takes most of its meaning from *cat*. Make the query longer, (4, 0.3), and *cat* gets 85%. The direction decides who is chosen, and the length decides how clearly.

The whole thing in code:

```js
const dot = (a, b) =>
  a.reduce((s, x, i) => s + x * b[i], 0);

function attend(query, keys, values) {
  const root = Math.sqrt(query.length);
  const raised = keys.map((key) =>
    Math.exp(dot(query, key) / root));
  const all = raised.reduce((a, b) => a + b);
  const shares = raised.map((r) => r / all);
  return values[0].map((_, d) =>
    dot(shares, values.map((v) => v[d])));
}
```

In the lab, you hold the query arrow. Turn it, make it longer, and see what the word takes in.

```sandbox
type: ai-attention
```

## Only looking back

When a model writes, the later words don't exist yet. So in training, each word is also only allowed to see the words before it. This is called a **causal mask**: the scores of all later words are set to minus infinity, which makes their share zero.

It lets the model practice on every position of a text at the same time. A text with a thousand tokens is a thousand small exercises.

## Heads and layers

One attention step can only look for one kind of thing. So a transformer has many of them side by side, called **heads**, each with its own weights. One may link pronouns to nouns, another may find the matching bracket in code. Nobody assigns these jobs. They develop in training, and many heads do things we can't put into words.

After attention, every word goes through a small network by itself, the **feed-forward** part. It holds more than half of the weights in a typical model, and much of what the model knows seems to be there.

| Part | What it does |
|---|---|
| **Attention** | Moves information between words |
| **Feed-forward** | Works on each word with what it has collected |

The two together are one **layer**. The result is added to what was there before, so nothing gets lost along the way. Then comes the next layer, dozens of times.

```diagram-flow
Tokens -> Numbers with position -> Attention -> Feed-forward -> Next layers -> Scores for the next token
caption: The way through a transformer. Attention and feed-forward repeat in every layer
```

After the last layer, the numbers of the **last** word are turned into a score for every token in the vocabulary. Those are the chances from lesson 1, before softmax.

## The price of looking at everything

Every word is compared with all the words before it. If a text is ten times as long, that's a hundred times as many comparisons:

| Tokens | Comparisons per head and layer |
|---|---|
| 1,000 | 500 thousand |
| 10,000 | 50 million |
| 100,000 | 5 billion |

While it writes, a model would have to do most of this again for each new token. But the keys and values of the earlier words don't change, so they are kept in memory and reused. This store is called the **KV cache**. Thanks to it, one more token only needs one new row of comparisons.

It has a practical use that you'll meet in lesson 14. If two calls start with exactly the same text, a provider can reuse the store from the first one and charge you less.

```quiz
title: One word looks back

# order
How does one word take in something from the others?
1. Compare its query with every key
2. Turn the scores into shares that add up to 1
3. Take that share of every value
4. Add the parts together
= The keys only decide how much. What gets passed on are the values.

# pick
You leave out the position. Which two sentences can the model no longer tell apart?
- *The cat slept* and *The cat sleeps* | Those have different words, so different embeddings.
* *Ana paid Ben* and *Ben paid Ana* | The same words with the same numbers. Only the order differs.
- *It rained* and *It poured* | Different words again.

# pick
In *The bank by the river was steep*, can *bank* take in something from *river*?
- Yes, attention goes in both directions | In a model that writes text, each word only sees what came before it.
- No, the two words are too far apart | Distance doesn't matter. Attention can reach any earlier word in the window.
* No, but every later word can use both | At *steep*, the model can see *bank* and *river* together.

# pick
The query stays in the same direction and becomes twice as long. What changes?
- Another word gets the largest share | The direction decides that, and it's the same.
- Nothing, because softmax evens it out | Softmax does the opposite. Bigger gaps between scores lead to bigger gaps between shares.
* The largest share gets larger | All scores double, so the gaps between them double too.

# pick
A document gets ten times as long. How many comparisons does attention make when reading it?
- 10 times as many | That would be true if each word looked at a fixed number of others.
* 100 times as many | Ten times as many words, and each one has ten times as many to look at.
- The same number, with a KV cache | The cache avoids doing work twice. The first reading still has to be done.
```
