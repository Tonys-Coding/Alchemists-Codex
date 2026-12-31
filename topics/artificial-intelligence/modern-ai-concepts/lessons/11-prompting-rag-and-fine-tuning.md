# 📍 Lesson 11 of 15 — Prompting, RAG, and Fine-Tuning

There are three ways to fit a general model to your task. You can change what it's **told**, what it can **look up**, or what it **is**:

| Method | What changes | Takes effect | To undo it |
|---|---|---|---|
| **Prompting** | The instructions | At once | Change the text back |
| **RAG and tools** | The information in the prompt | As soon as a document is stored | Delete the document |
| **Fine-tuning** | The weights | After a training run | Go back to the old model |

They solve different problems. Most disappointments come from using one for a problem that belongs to another.

## Start from the symptom

| What you see | What helps |
|---|---|
| It doesn't know our prices | Retrieval or a tool |
| It knows them, but they're from last year | Retrieval, and an index that is up to date |
| It answers in the wrong format | A clearer prompt, or structured outputs |
| It misunderstands what "urgent" means here | Definitions and examples in the prompt |
| It does it well, but only with 3,000 tokens of examples in every call | Fine-tuning |
| It can't solve the problem, even with everything in front of it | A stronger model, more thinking, or smaller steps |

## What fine-tuning does

**Fine-tuning** continues the training of a finished model with your own examples. It's the same process as in lesson 1: predict, compare, nudge the weights. It just doesn't start from random numbers.

The training data is a list of inputs with the answer you'd like to see:

```json
{"input": "Heel broke after 2 weeks",
 "output": "repair"}
{"input": "Too small, what now?",
 "output": "return"}
```

A few hundred good examples can be enough. Quality matters more than quantity, because the model imitates everything in them, including the mistakes.

## What happens in the weights

The small network from lesson 1 can write plant names. Now it's trained further on the names of just eight stars: *aldebaran, alcor, algol, altair, alhena, alphard, alnitak, alnilam*. These are measured results:

| Passes | Loss on the 8 names | Loss on 12 other stars | Loss on plants | Names copied |
|---|---|---|---|---|
| 0 | 2.77 | 3.03 | 1.85 | 0% |
| 20 | 1.63 | 2.53 | 2.14 | 0% |
| 100 | 0.79 | 2.63 | 2.75 | 6% |
| 400 | 0.39 | 3.09 | 3.51 | 44% |

- **After 20 passes,** it has the style. It writes *alnite* and *alger*, which aren't real stars but sound like it. It's also better at star names it has never seen.
- **After 400 passes,** almost half of what it writes is copied from the eight names. It's worse at other stars than it was at the beginning. That's **overfitting**: it has learned the examples instead of what they have in common.
- **All along,** it gets worse at plants. This is called **catastrophic forgetting**. What isn't practiced gets overwritten.

The loss on the training examples only ever falls. It can't tell you when to stop. For that you need examples that are never trained on, a **validation set**. When its loss stops falling, you're done.

In the lab, you train this network and look for the right moment to stop.

```sandbox
type: ai-adaptation
```

## Why it's a poor way to add facts

It seems natural to train a model on your handbook. But facts taught this way have four weaknesses:

- **They're unreliable.** One sentence, seen a few times, hardly changes a trillion weights. If you repeat it often enough to stick, you risk overfitting.
- **They have no source.** The model can't show where a statement comes from.
- **They get old.** When the price changes, you have to train again.
- **They belong to everyone.** Weights have no permissions. Whoever uses the model may get to see anything it learned.

Fine-tuning teaches *how* to answer. Retrieval supplies *what* is in the answer.

## Changing only a small part

Training all weights of a large model is expensive, and you'd have to store a complete copy of it. **LoRA** is a common shortcut. It freezes the original weights and trains two small tables next to each large one:

```js
const size = 4096;
const rank = 8;
const full = size * size;
const lora = 2 * size * rank;
console.log(full, lora);
// 16777216 65536
console.log(lora / full);
// 0.00390625
```

That's 0.4% of the numbers. Such an add-on is a small file, and one model can switch between many of them. It also forgets less, because the original stays untouched.

Two related methods come up often:

- **Distillation:** a large model writes the examples, and a small one is trained on them. The result is a cheap model that's good at one task. Many providers don't allow this with their models without permission, so read the terms first.
- **Preference tuning:** instead of one right answer, you give two and say which is better. That's useful for tone and style.

## An order that works

1. **Build a test set.** Without one, you can't tell whether anything helped (lesson 12).
2. **Improve the prompt.** It takes minutes, and many projects are finished here.
3. **Add retrieval or tools** if information is missing.
4. **Try a stronger model.** If it can't do the task either, fine-tuning a weaker one is unlikely to help.
5. **Fine-tune** if the task is clear, stays the same, and comes up often enough to be worth it.

Step 5 has costs that don't show up at first. Someone has to collect the examples, check them, and test the result. And when the base model is retired, you do it all again with the next one.

## Used together

The three don't exclude each other. A support assistant can be fine-tuned on the company's tone, find the current rules by retrieval, and get its task for today from the prompt. Each part does what it's good at, and each can be changed without the others.

```quiz
title: Told, looked up, or trained

# pick
Prices change every Monday. How does the assistant learn the new ones?
- Fine-tune it every Monday | Slow, expensive, and it may still say last week's price.
* Look them up when someone asks | The new price counts as soon as it's stored.
- Write in the prompt that prices change | Then it knows that they change. It still doesn't know what they are.

# pick
The loss on your training examples keeps falling. The loss on the validation set has been rising for a while. What do you do?
- Keep training, because the first number improves | It would improve even if the model only learned the examples by heart.
- Add the validation set to the training data | Then you have nothing left to measure with.
* Go back to where the second number was lowest | After that point, the model learned the examples and not the pattern.

# pick
What is fine-tuning best suited for?
* A fixed style in a hundred thousand messages a day | A clear, stable task that comes up often. The long examples in the prompt go away.
- An internal handbook with rules for each team | It changes, needs sources, and not everyone may see all of it.
- A task that no model has managed so far | If a stronger model can't do it, a few hundred examples rarely change that.

# order
In what order do you try to improve a feature?
1. Build a test set
2. Improve the prompt
3. Add missing information by retrieval
4. Fine-tune
= Measure first, then go from cheap and quick to undo to expensive and slow.

# pick
A model was fine-tuned on short product texts. Now it writes worse emails than before. Why?
- It ran out of space for more knowledge | The number of weights is fixed, but that isn't how it works.
- The learning went too slowly | Then hardly anything would have changed.
* Emails weren't among the examples | What isn't practiced gets overwritten. Mix in other tasks, or use LoRA and switch it off for emails.
```
