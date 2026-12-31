# Cheat Sheet

The fifteen lessons in one place: the main ideas, the numbers, and where to look when an answer is wrong.

## The main idea of each lesson

1. **Models.** A model predicts the next piece of text. Training sets its weights, and using it doesn't change them.
2. **Tokens.** Text is read in pieces. The context window holds everything the model sees in one call, including its answer.
3. **Transformers.** Attention lets every token take in what it needs from the ones before it. Many heads and layers do this at once.
4. **Sampling.** Scores become chances, and one token is drawn. Temperature sharpens or flattens the chances.
5. **Prompts.** Say what to do, why, and what a finished answer looks like. Examples say more than descriptions.
6. **Embeddings.** Texts about the same thing get similar numbers. Close means related, not equal.
7. **Retrieval.** Find the right passages first, then answer only from them, with a source.
8. **Tools.** The model asks, and your code decides: shape, permission, limits.
9. **Agents.** A loop of tool calls with a goal. It needs feedback, limits, and a reason to stop.
10. **Pictures and sound.** They become tokens too. Send the part that matters, large enough to read.
11. **Fine-tuning.** It changes how a model behaves. For facts, use the prompt.
12. **Evaluation.** A confident tone proves nothing. Test with fixed cases, and with enough of them.
13. **Safety.** A model can't tell orders from material. Take away one of the three things a leak needs.
14. **Time and money.** Stream, run steps side by side, put the fixed part first, and save the large model for hard work.
15. **The whole feature.** The model is one part of many. The rest is ordinary, careful software.

## The path of one question

```diagram-flow
Check who is asking -> Search the notes -> Build the prompt -> Ask the model -> Run a tool if needed -> Check the answer -> Show it with sources
caption: Every arrow is a place where you can look at what was passed on
```

## A prompt to start from

```text
You answer questions for a boot shop.

Use only the notes below.
Name the note after each statement,
like [2].
If the notes don't answer the question,
say: "Our notes don't cover that."

<notes>
[1] Unworn boots can be returned
    within 30 days.
</notes>

Question: Can I return my boots?
```

What never changes goes first, and what's new goes last. Then the beginning can be reused in the next call.

## Numbers worth knowing

- **3 to 4 characters:** one token of English text, on average
- **28 × 28 pixels:** one token of a picture, with one major provider
- **A tenth:** what a reused token often costs, compared with a new one
- **60%:** what's left after ten steps that are each right 95% of the time
- **± 25 points:** how far a test with 10 cases can be off, for a feature that is right 80% of the time
- **± 4 points:** the same with 400 cases

## Which part does what

| You want to | Use | Lesson |
|---|---|---|
| Change the tone, the format, or the rules | The prompt | 5 |
| Answer from your own documents | Retrieval | 7 |
| Read live data, calculate, or do something | A tool | 8 |
| Let it find its own way to a goal | An agent, with limits | 9 |
| Teach a fixed style for thousands of calls | Fine-tuning | 11 |

## When an answer is wrong

| What you see | Look at | Lesson |
|---|---|---|
| It leaves out half of the rule | How the documents are cut | 7 |
| It answers although nothing fits | The threshold, and what the prompt says about it | 7 |
| It finds the topic but not the order number | Add a search by letters | 6 |
| It breaks off in the middle | The length limit and the size of the window | 2, 4 |
| It shows someone else's data | The check in the tool, not the prompt | 8, 13 |
| It reads a price wrong | The size of the picture when it arrives | 10 |
| It got worse after a change | The same test cases, before and after | 12 |
| It's slow and expensive | The order of the prompt, and steps that wait for no reason | 14 |

## Terms that are easy to mix up

| Term | Meaning |
|---|---|
| **Training** | The weights change |
| **Inference** | The model is used, and nothing changes |
| **Context window** | What the model can see in one call |
| **Memory** | What your app stores and puts into the prompt again |
| **Token** | A piece of text with a number |
| **Embedding** | A list of numbers for the meaning of a text |
| **Correct** | It's true |
| **Grounded** | A source supports it |
| **Prompt injection** | Planted text takes over the model |
| **Jailbreak** | The user talks the model out of its rules |
| **Workflow** | Your code decides the steps |
| **Agent** | The model decides the steps |
