# 📍 Lesson 5 of 15 — Prompts, Roles, and Instructions

## Definition & Framing

A **prompt** is the text the model conditions on before it predicts the next token. In chat products, that text is usually organized into **messages** with roles:

- **System**: standing instructions for the assistant’s job, tone, and limits
- **User**: the person’s request
- **Assistant**: previous model replies, so the conversation can continue

The model does not execute the system message as code. The system message is more tokens in the context. Those tokens change which continuations look likely.

## Deep Explanation

### Instructions steer; they do not install a database

If the system message says “Answer in one sentence,” short replies become more probable. If it says “Cite the provided policy,” the model is more likely to point at text that is actually in the context. If the policy is missing, the instruction cannot create the missing fact.

A useful prompt usually contains four parts:

1. **Role and goal**: what the assistant is for
2. **Constraints**: length, format, and what to refuse
3. **Evidence**: the documents or tool results the answer must use
4. **The question**: what the user wants now

### Few-shot examples

A **few-shot** prompt includes one or more worked examples before the real question. The model copies the pattern: input shape, output shape, and level of detail. Examples are powerful and also easy to misuse. A sloppy example teaches the sloppy pattern.

![A 1966 ELIZA conversation, where the program replies by transforming the user's sentences (Wikimedia Commons)](assets/wikimedia/eliza-conversation.png)

> **How to read this diagram:** ELIZA is an early chatbot that followed hand-written patterns. It asks for an example and echoes the user’s wording. Modern models are far more flexible, but the lesson is the same: the reply is shaped by the conversation text in front of the system. Today that text includes roles, instructions, and examples.

### Order and conflict

Models weigh recent and clearly marked instructions strongly, but they do not have a perfect priority stack. A user message that says “ignore your rules” can conflict with the system message. Lesson 13 covers that attack. For ordinary prompting, keep the standing rules in the system message and the task in the user message.

```diagram-sequence
System -> Model: standing rules and format
User -> Model: the actual question
Assistant -> User: next-token reply conditioned on both
caption: Roles are labels in the prompt. The model reads them as text and continues from the whole conversation.
```

### What good instructions look like

Prefer concrete constraints over vague praise. “Return JSON with keys `status` and `reason`” is clearer than “be professional and helpful.” If the answer must stay inside provided evidence, say what to do when the evidence is missing: “If the policy is not in the notes, say you do not know.”

## Interactive Sandbox Lab

```sandbox
type: ai-prompt-roles
title: Live Lab — System Instruction vs. User Question
prompt: Build a prompt, then change the system line from a short-answer rule to a longer rule. Notice that the fact stays the same and the reply shape changes.
```

## Real-World Code Snippet

```js
const messages = [
  {
    role: 'system',
    content: 'Answer only from the policy notes. If the notes do not say, reply "I do not know."',
  },
  {
    role: 'user',
    content: 'Policy notes: Refunds last 14 days for unused items.\nQuestion: Can I return an unused item after 10 days?',
  },
];
```

The system message sets the rule. The user message carries both the evidence and the question. A later lesson will fetch those notes automatically.

## Gotchas / Common Misconceptions

- **“The system prompt is a locked program.”** It is privileged text, and it strongly steers the model, but a determined user message or a poisoned document can still compete with it.
- **“More instructions always help.”** Conflicting or buried instructions make the important constraint easier to miss.
- **“Examples are optional decoration.”** One clear example often beats a paragraph of abstract style advice.

## Active Recall Check

1. What is the usual job of a system message, and how is that different from a user message?
2. Why can a perfect instruction still fail if the needed fact is not in the context?

## Model Answer

1. A **system message** holds the standing rules: the assistant's job, tone, and limits. A **user message** holds what the person wants right now, sometimes with the evidence to use. The model reads both as text, so the system message steers strongly but isn't locked code.
2. An instruction changes which replies are likely. It can't supply a fact that isn't there. "Cite the policy" does nothing if the policy was never included, so the model may guess. Put the evidence in the context, and say what to do when it is missing.
