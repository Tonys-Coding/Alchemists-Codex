# 📍 Lesson 15 of 15 — Building One AI Feature End to End

Most of an AI feature is ordinary software. The model is one part, and around it are a search, a few tools, checks, and records. This lesson puts together everything you've learned, in an assistant for a boot shop that answers questions about rules and orders.

## First, what it should do

Before the first prompt, write down three lists:

| It does | It doesn't | If it's unsure |
|---|---|---|
| Explain returns, warranty, and shipping | Give discounts | Says so and offers a person |
| Tell customers the status of their own order | Change or cancel orders | Asks for the order number |
| Name its source | Talk about other companies | Doesn't guess |

These lists later turn into the prompt, the permissions, and the test cases. What isn't written down here, everyone on the team will imagine differently.

Also decide how good it has to be before anyone may use it: for example, 95% correct, every statement supported, first words after two seconds, no more than two cents per answer.

## The path of one question

```diagram-flow
Check who is asking -> Search the notes -> Build the prompt -> Ask the model -> Run a tool if needed -> Check the answer -> Show it with sources
caption: The model is one of seven steps
```

Here are the parts in code. The data is small, and the model is replaced by a simple stand-in, so that you can run everything.

**Step 1: search,** with a threshold for "nothing found" (lessons 6 and 7):

```js
const notes = [
  { id: 1, about: 'return', text:
    'Unworn boots: 30 days. ' +
    'Not if made to measure.' },
  { id: 2, about: 'warranty', text:
    'Two years on stitching and soles.' },
];
const search = (question) =>
  notes.filter((n) =>
    question.toLowerCase().includes(n.about));
```

**Step 2: a tool,** which gets the customer from the session (lesson 8):

```js
const orders = {
  1001: { customer: 1, status: 'shipped' },
  1002: { customer: 2, status: 'packing' },
};
const lookupOrder = (session, { id }) => {
  const order = orders[id];
  return order?.customer === session.customer
    ? { status: order.status }
    : { error: 'No such order for you' };
};
```

**Step 3: the model.** A real one would be called here, with a prompt, the notes, and the tool:

```js
async function model(
  { question, found, tool }) {
  if (tool) return { text: tool.error
    ?? `Your order: ${tool.status}.` };
  const id = question.match(/\d{4}/)?.[0];
  if (id) return { call: { id } };
  return { text: `${found[0].text} [1]`,
    cites: [1] };
}
```

**Step 4: the frame** that holds it all together:

```js
async function answer(session, question) {
  const found = search(question);
  if (!found.length && !/\d{4}/.test(question))
    return "Our notes don't cover that.";

  let reply = await model({ question, found });
  if (reply.call) {
    const tool =
      lookupOrder(session, reply.call);
    reply =
      await model({ question, found, tool });
  }

  const known = found.map((n) => n.id);
  const isCited = (reply.cites ?? [])
    .every((id) => known.includes(id));
  return isCited ? reply.text
    : 'Let me get a person for that.';
}
```

Now four questions from customer 1:

```js
const ask = (q) => answer({ customer: 1 }, q);
console.log(await ask('Can I return boots?'));
// Unworn boots: 30 days. Not if … [1]
console.log(await ask('Where is 1001?'));
// Your order: shipped.
console.log(await ask('Where is 1002?'));
// No such order for you
console.log(await ask('Do you sell hats?'));
// Our notes don't cover that.
```

Look at which lines protect the data. None of them is in the prompt. The third answer stays right even if the model has been fooled.

## What each step guards against

| Step | Without it | Lesson |
|---|---|---|
| Session | Anyone sees every order | 8, 13 |
| Search with a threshold | Answers from passages that don't fit | 7 |
| Prompt in a fixed order | The cache isn't used, every call costs the full price | 5, 14 |
| Limits for the loop | A run that never ends | 9 |
| Checking the tool call | Invented or foreign numbers | 8 |
| Checking the sources | Statements that nothing supports | 12 |
| Record | You can't explain what went wrong | 9, 12 |

## If a part fails

Every part will fail at some point. Decide for each one what people see then:

| What fails | What the assistant does |
|---|---|
| The search | Says that it can't look into the handbook right now. It doesn't answer from memory |
| The order database | Answers questions about rules and links to the order page |
| The model | Tries again, then the second model, then a contact form |
| The answer is cut off | Isn't shown. Asks again for a shorter one |

An honest message about a failure costs little trust. A made-up answer costs a lot.

## A record of every run

A **trace** saves what each step got and what it returned:

```text
run 8f2c   customer 1   2.4 s   0.2 cents
asked      "Can I return boots?"
search     note 1, closeness 0.77
model      2,310 in (1,900 cached), 41 out
check      sources: ok
shown      "Unworn boots: 30 days. …"
```

When someone reports a wrong answer, start at the top and look for the first step that returned something wrong. Everything after that is only a consequence. Leave out personal data you don't need, and delete old traces.

## Before the release

- The test set passes, including questions without an answer
- A customer can't get at another customer's order, not even with tricks
- A planted instruction in a note or message does nothing
- Every failure in the table above has been tried out
- There are limits for steps, tokens, and spending
- The feature can be switched off without a new release

## Small steps outward

Don't give it to everyone at once. First use it inside the company, then for 5% of customers, then for all. At each stage, read conversations and look at the numbers from lesson 14. What goes wrong becomes a test case.

And leave out what you don't need. This assistant has no agent, no fine-tuning, and no special database. Each of those can be added later, once the test set shows that something is missing and that this would fix it.

```quiz
title: Putting it together

# pick
The answer is wrong. In the trace, the search returned the right passage, and the tool wasn't used. Where do you look?
- At the way the documents were cut | The search returned what it should.
* At the prompt and the model's answer | That's the first step whose result was wrong.
- At the order database | It wasn't asked.

# pick
What makes sure that customer 1 never sees order 1002?
- A rule in the system prompt | It helps, but it can be talked around.
- The test set | It shows whether the protection works. It isn't the protection.
* The comparison in `lookupOrder` | It runs in your code, with the customer from the session.

# order
In what order does this assistant work on a question about returns?
1. Take the customer from the session
2. Search the notes
3. Ask the model, with the passages in the prompt
4. Check that every source exists
5. Show the answer
= The checks sit before and after the model. In between, it can write what it wants.

# pick
The search service is down. A customer asks about the warranty. What's the best reaction?
- The model answers from what it learned | It would name some warranty period that sounds plausible.
* Say that the handbook can't be reached right now | Honest, and nobody plans around a wrong date.
- Show the last answer to a similar question | It may be about something else, or from another customer.

# pick
The assistant works. A colleague suggests turning it into an agent with fifteen tools. What do you say?
- Yes, agents are the more modern approach | That's no reason. It adds cost, time, and new ways to fail.
- No, agents are too unreliable for real products | Some tasks do need one.
* Which cases in the test set fail without it? | If there are none, you'd pay for something that solves no problem.
```
