# 📍 Lesson 5 of 15 — Prompts, Roles, and Instructions

A **prompt** is everything you send to a model in one call. The model has nothing else to go on: no idea who you are, what your product does, or what you meant. A good prompt gives a capable stranger what they need to do the job.

## Three kinds of messages

A prompt for a chat model is a list of messages, and each one has a **role**:

```js
const messages = [
  {
    role: 'system',
    content: 'You answer questions ' +
      'about boots for a shop.',
  },
  {
    role: 'user',
    content: 'Are the soles glued?',
  },
];
```

| Role | Who writes it | What it's for |
|---|---|---|
| **System** | The developer | Rules that hold for the whole conversation |
| **User** | The person, or your app | The question and the material for it |
| **Assistant** | The model | Its earlier answers |

Before the model sees them, the messages are joined into one long row of tokens, with special marks between them. In training, the model learned to follow the system message over the user, and not to follow orders inside a document. That's a strong habit. It isn't a lock, and lesson 13 shows what that means.

## From vague to checkable

The most useful change to most prompts is to replace an opinion with something you could check.

| Vague | Checkable |
|---|---|
| Be brief. | At most two sentences. |
| Be careful. | If the notes don't say it, answer "I can't find that in our notes." |
| Use a good format. | Return JSON with `category` and `reason`. |
| Write for beginners. | Explain every technical term the first time you use it. |
| Don't be pushy. | Mention other products only if asked. |

Say what to do rather than what to avoid. "Write in plain paragraphs" works better than "Don't use lists", because it leaves no doubt about what should be there instead.

And give the reason. "Keep it under 20 words, because it's shown on a watch" also tells the model how to handle a case you didn't think of.

## The parts of a complete prompt

```text
You sort messages for a boot shop.

<categories>
order    where is it, change it, cancel it
return   send back, exchange, refund
repair   soles, stitching, warranty
other    everything else
</categories>

<message>
The heel came off after two weeks.
</message>

If two categories fit, choose the one
the customer has to act on first.

Answer with the category only.
```

- **Task:** what the model should do, in one sentence.
- **Context:** what it needs to know. Here, that's what the categories mean.
- **Material:** what it should work on. The tags show clearly where the message starts and ends.
- **Rules:** what to do in cases that aren't clear.
- **Format:** what the answer should look like.

The tags have no special power. They're just an easy way to say which text is what. Headings work too.

## Examples say more than descriptions

Some things are hard to describe and easy to show, such as a tone or where to draw a line. Putting a few solved cases into the prompt is called **few-shot prompting**. With none, it's **zero-shot**.

```text
Message: Where's my parcel?
Category: order

Message: It arrived, but in the wrong size.
Category: return

Message: Do you have vegan boots?
Category: other
```

Three things to pay attention to:

- **Show the hard cases.** The second example teaches more than the first, because it mentions an arrival and is still a return.
- **Cover the variety.** The model imitates everything the examples have in common, including length and mood. Five short, friendly examples lead to short, friendly answers.
- **Keep them correct.** A mistake in an example is copied faithfully.

## Room to think

A model writes one token after another, and each token can only use what's already there. If the first word has to be the result, all the work has to happen in one go. If it can write out the steps first, every step has the previous ones to build on.

Many current models do this on their own. They first write out a line of **reasoning** and then the answer. You can often choose how much of it they do. More thinking helps with math, code, and planning. For sorting a message, it mostly adds time and cost, because thinking is paid for as output.

With a model that doesn't do this by itself, you can ask for it: "First list the facts from the notes that matter. Then answer." This is known as **chain of thought**.

## When instructions disagree

A prompt grows over time, and different people add to it. Sooner or later it says two things at once:

```text
Always answer in full sentences.
...
Reply with JSON only.
```

The model will follow one of them, and not always the same one. The results look random, but the cause is in the prompt. So:

- When you add a rule, look for older ones that it touches.
- If two rules can clash, say which one goes first: "Accuracy comes before brevity."
- Don't fix a rule that is ignored by writing it in capital letters. First find out what's working against it.

## What goes first

Put what never changes at the top, and what is new at the bottom:

1. Role and rules
2. Examples
3. Documents
4. The question

With long documents, a question at the end usually gets better answers than one at the start. The order also saves money, because the unchanged beginning can be reused from call to call (lesson 14).

## Prompts are part of the program

A small change in wording can improve one case and break three others. So treat a prompt like code. Keep it in version control, build it with a function, and test it on a fixed set of cases before you release a change. Lesson 12 is about that test.

```js
const sortPrompt = (message) => `
You sort messages for a boot shop.
<message>
${message}
</message>
Answer with the category only.`.trim();

console.log(sortPrompt('My heel broke.'));
```

A better prompt can't add knowledge the model doesn't have, or give it access to your orders. For that you need the next lessons.

```quiz
title: Writing prompts

# line
Sometimes this prompt gives JSON and sometimes a paragraph. Which line causes it?
| You sort messages for a shop.
| Use one of the four categories.
| If two fit, choose the more urgent.
> Explain your choice in a sentence.
| Return JSON with the category only.
= It asks for a sentence, and the next line forbids it. Give the explanation its own field in the JSON, or leave it out.

# pick
Which instruction can you check most easily?
- Keep your answers short and to the point | How short is short? Two people would disagree.
- Try to sound friendly but professional | That's a matter of taste. An example would say more.
* End with the order number | Either it's there or it isn't.

# pick
Your three examples are all angry complaints. Now even happy messages are sorted as `return`. What helps?
- Write "Don't always choose return" | It fights the examples instead of fixing them.
* Add happy messages in other categories | The model imitates what all examples have in common. Give it more variety.
- Lower the temperature | That makes it choose the wrong category more consistently.

# pick
Why does it help with a math problem to write down the steps before the result?
- Longer answers are more accurate | Length alone does nothing. A long story before the result wouldn't help.
* Later tokens can use the steps | Each token builds on what's already written. Without steps, all the work has to fit into one.
- It gives the model time to look up the answer | It has nowhere to look things up. It only continues the text.

# pick
Is an instruction in the system message a reliable way to stop a user from seeing someone else's orders?
- Yes, the system message always wins over the user | It usually does. Usually isn't good enough for private data.
- Yes, if it's written clearly at the very top | The wording can make it likelier, but never certain.
* No, that needs a check in your own code | Following instructions is a habit from training. A permission has to be enforced outside the model.
```
