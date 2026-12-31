# AI Feature Decision Guide

For the moment when you have an idea and wonder what it needs. Start at the top, and stop as soon as something is good enough.

## Does it need a model at all?

| If | Then |
|---|---|
| A rule, a filter, or a form does it | Use that. It's cheaper, faster, and always right in the same way |
| A mistake would be serious, and nobody would notice it | Don't let a model decide alone |
| The input is free text, pictures, or speech | A model is a good fit |
| Several answers would be fine | A model is a good fit |

## What kind of problem is it?

| Need | Start with | Watch out for |
|---|---|---|
| **Tone, format, or rules** | A clear prompt with two or three examples | Wishes that no one can check, such as "be accurate" |
| **Answers from your own documents** | Retrieval, with a source for each statement | Permissions, old versions, and questions without an answer |
| **A few documents that rarely change** | Put all of them into the prompt | Cost per call. Keep them at the beginning, so they can be reused |
| **Live data or calculations** | A tool | Whose data it is. Take the identity from the session |
| **Changes in the real world** | A tool, with a person who approves | Requests that arrive twice |
| **Known steps in a fixed order** | A workflow in code | Making an agent out of it anyway |
| **Unknown steps toward a goal** | An agent with limits | Whether it can notice its own mistakes |
| **Pictures or scans** | Cut out the part that matters | Small print. Allow `null` for what can't be read |
| **The same style, thousands of times** | Fine-tuning, after a good prompt | Facts. They don't belong in the weights |

## Which model?

1. Begin with a strong one, and find out whether the task can be done at all.
2. Write test cases while you do.
3. Then try smaller ones with the same cases. Take the smallest that passes.
4. If only some requests are hard, send only those to the large one.

## Before anyone uses it

| Question | A good answer |
|---|---|
| How do you know that it works? | A few hundred cases, run after every change |
| What does it say when it doesn't know? | A fixed sentence and a way to reach a person |
| Can it read strangers' text, see private data, and send something out? | At most two of the three |
| What can it change, and who approves it? | A short list, with limits in the code |
| What happens when the model or a tool fails? | A second try, then a simpler answer, then a person |
| What does one answer cost, and how long does it take? | Measured, with a limit |
| Can you see afterwards what happened? | A record of what each part got and passed on |
