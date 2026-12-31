# 📍 Lesson 4 of 15 — From Scores to an Answer

After the last layer, a model gives every token in its vocabulary a score. These scores are called **logits**. They can be any number, even negative ones. Something still has to turn them into one next token.

That step is called **decoding**. It isn't part of the network, and it has settings that change how an answer sounds.

## Scores become chances

**Softmax** turns scores into chances that add up to 100%. It raises the number *e* to the power of each score and divides by the total. For `The kettle is`:

| Word | Score | Chance |
|---|---|---|
| boiling | 4.0 | 55% |
| hot | 3.2 | 25% |
| empty | 2.4 | 11% |
| singing | 1.6 | 5% |
| old | 1.0 | 3% |
| purple | −0.5 | 0.6% |

Only the distance between scores matters. *Boiling* is 0.8 ahead of *hot*, and that makes it a bit more than twice as likely.

## Taking the best, or drawing one

With **greedy decoding**, you always take the likeliest token. That seems like the obvious choice, and for short, exact answers it's fine. In longer text it tends to sound flat and may get stuck repeating itself.

With **sampling**, you draw a token at random, by its chance. *Boiling* comes up in about 55 of 100 draws and *purple* in fewer than one. This is why the same question can get a different answer every time.

## Temperature

**Temperature** is a number that all scores are divided by before softmax. Below 1, the distances grow and the favorite wins more often. Above 1, they shrink and the rest catches up.

| Word | 0.3 | 1 | 2 |
|---|---|---|---|
| boiling | 93% | 55% | 36% |
| hot | 6% | 25% | 24% |
| empty | 0.4% | 11% | 16% |
| singing | 0% | 5% | 11% |
| old | 0% | 3% | 8% |
| purple | 0% | 0.6% | 4% |

```js
const scores = [4, 3.2, 2.4, 1.6, 1, -0.5];

function softmax(scores, temperature) {
  const raised = scores.map((s) =>
    Math.exp(s / temperature));
  const all = raised.reduce((a, b) => a + b);
  return raised.map((r) => r / all);
}
console.log(softmax(scores, 2)[5]);
// 0.0383…
```

Temperature adds no ideas and no knowledge. It only changes how willing you are to take something the model finds less likely.

## Cutting off the tail

A real vocabulary has a hundred thousand tokens. Each unsuitable one has a tiny chance, but together they add up, and over a long text one of them will come up. Two settings remove them before the draw:

- **Top-k** keeps the *k* likeliest tokens. With *k* = 3, that's *boiling*, *hot*, and *empty*.
- **Top-p** keeps the likeliest tokens until together they reach *p*. With *p* = 0.9, it's the same three here, because 55 + 25 + 11 is 91.

What's left is scaled up to 100% again: 61%, 27%, and 12%. Top-p adapts to the situation. When the model is sure, it keeps one or two tokens. When many continuations are fine, it keeps many.

In the lab, you turn the temperature, draw words, and cut off the tail.

```sandbox
type: ai-sampling
```

## Small choices, different answers

One drawn token changes the text that the model reads next, and so all chances after it. Two answers can share the first ten words and end up with different conclusions.

Even with temperature 0 you may get two different answers to the same question. Huge numbers of calculations run in parallel, tiny rounding differences occur, and when two tokens are almost equally likely, that decides. So don't build anything that needs the exact same text every time.

## Which setting for which task

| Task | Setting | Why |
|---|---|---|
| Sort a message into a category | Close to 0 | There's one right answer |
| Take a date out of a document | Close to 0 | You want what's there |
| Answer a question from a source | Low | Stay with the source |
| Suggest ten names for a shop | About 1 | You want variety |

Several of the newest models, above all those that think before they answer, don't let you change temperature or top-p anymore. There you steer with the prompt: "Give me five very different suggestions."

When a question is hard, you can also use the randomness: draw several answers and take the one that comes up most often. It costs more, and it helps mainly with problems that have one checkable result.

## Allowing only what fits

You can also set the chance of a token to zero because it would break a rule. This is how **structured outputs** work. Before each draw, the program checks which tokens can come next in valid JSON, or in the exact shape you asked for, and blocks all others:

```js
function allowOnly(chances, isAllowed) {
  const left = chances.map((c, i) =>
    isAllowed(i) ? c : 0);
  const all = left.reduce((a, b) => a + b);
  return left.map((c) => c / all);
}
```

The result always has the right shape. That says nothing about its content. `{"total": 84}` is valid even if the bill says 48.

## Knowing when to stop

An answer can end for three reasons, and the API tells you which one it was:

- The model draws a special **end token**. It considers the answer complete.
- The answer reaches your **limit** for output tokens. It's cut off, wherever it is.
- The model wants to use a tool and waits for the result. That's lesson 8.

Always check this **stop reason**. An answer that was cut off can look finished, and half of a JSON object can't be read at all.

```quiz
title: Drawing the next token

# pick
You lower the temperature from 1 to 0.3. What happens to *purple*?
* Its chance falls to almost zero | Dividing by a small number makes the distances between scores larger.
- Its chance stays at 0.6%, but *boiling* rises | The chances always add up to 100%, so if one rises, others fall.
- It gets removed from the vocabulary | It keeps a tiny chance. Only a cut such as top-p removes it from the draw.

# guess
*Purple* has a chance of 0.6% for each draw. You draw 500 times. How often does it come up, on average?
scale: 1 to 100 log
unit: times
answer: 3
within: 1.7
= 500 × 0.006 is 3. Rare isn't never, and a long answer has many draws.

# pick
The likeliest tokens have 48%, 30%, 15%, 4%, and 3%. How many does top-p with 0.9 keep?
- Two | They reach only 78%.
* Three | 48 + 30 + 15 is 93, the first total above 90.
- Four | Three are already enough. Top-p stops as soon as the total is reached.

# pick
Structured outputs force the answer into your JSON shape. What do you still have to check?
- Whether all brackets are closed | The shape guarantees that, unless the answer hit its limit.
* Whether the values are right | Only the shape was enforced. A wrong number has the same shape as a right one.
- Whether the field names are spelled correctly | Those are part of the shape.

# pick
A summary ends in the middle of a word. What do you look at first?
- The temperature | It changes which words are drawn, not how many.
- The prompt | Possible, but there's something that tells you the cause directly.
* The stop reason | It says whether the answer hit the limit for output tokens. If so, raise the limit or ask for less.
```
