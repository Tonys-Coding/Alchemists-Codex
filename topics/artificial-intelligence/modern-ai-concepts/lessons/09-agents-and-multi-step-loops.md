# 📍 Lesson 9 of 15 — Agents and Multi-Step Loops

An **agent** is a model that uses tools in a loop and decides for itself what to do next. You give it a goal. After each step it looks at the result, and it goes on until the goal is reached or a limit stops it.

There's no new kind of model behind this. It's tool calling from the last lesson, repeated, with one difference: you no longer know in advance which steps it will take.

## The whole loop

This is a complete agent. The model is replaced by three prepared answers, so that you can run it:

```js
const replies = [
  { tool: 'readFile', input: 'cart.js' },
  { tool: 'runTests' },
  { text: 'Fixed. All tests pass.' },
];
const model = () => replies.shift();
const tools = {
  readFile: (name) => `code of ${name}`,
  runTests: () => '12 passed',
};

function runAgent(goal, maxSteps = 10) {
  const history = [goal];
  for (let i = 0; i < maxSteps; i++) {
    const reply = model(history);
    if (reply.text) return reply.text;
    const run = tools[reply.tool];
    history.push(reply, run(reply.input));
  }
  return 'Stopped at the step limit.';
}
console.log(runAgent('Fix the cart test'));
```

Everything else about agents is about making this loop reliable, affordable, and safe.

## Observe, choose, act, record

| Phase | What happens | In the code |
|---|---|---|
| **Observe** | The model reads the goal and all results so far | `model(history)` |
| **Choose** | It asks for a tool or says that it's done | `reply` |
| **Act** | Your program checks the request and runs it | `run(reply.input)` |
| **Record** | The request and its result are added to the history | `history.push(…)` |

The history is all the agent knows about its own work. If a result isn't in there, then for the model it never happened.

## The history grows with every step

Each step adds a request and a result, and each new call reads everything again. Say the start has 3,000 tokens and every step adds 2,000:

| Step | Tokens read in this step | Read in total |
|---|---|---|
| 1 | 3,000 | 3,000 |
| 5 | 11,000 | 35,000 |
| 10 | 21,000 | 120,000 |
| 20 | 41,000 | 440,000 |

Twice as many steps cost almost four times as much. Prompt caching takes away a large part of that, because the beginning stays the same. But the window still fills up, and the important things get harder to find among old results. There are three ways to deal with that:

- **Compaction:** the model summarizes the history, and the loop goes on with the summary.
- **Notes:** the agent writes decisions and open tasks to a file and reads it again later. This also works across several days.
- **Subagents:** a second agent gets one small task and a window of its own. It might read forty files and give back only half a page.

## Small errors multiply

If every step is right 95% of the time, that sounds good. But all of them have to be right:

| Right per step | 5 steps | 10 steps | 20 steps |
|---|---|---|---|
| 99% | 95% | 90% | 82% |
| 95% | 77% | 60% | 36% |
| 90% | 59% | 35% | 12% |

This holds if no error is ever noticed. An agent gets much better when the world tells it that something went wrong: a test that fails, a page that doesn't load, a total that doesn't add up. Then it can correct itself, and an error costs a step instead of the result.

So the first question for any agent is: **how does it find out that it made a mistake?** Agents for programming work well because code can be run and tested. Without that kind of feedback, an agent simply becomes more and more sure.

## A fixed path is often enough

If you know the steps in advance, write them down in code. That's called a **workflow**. The model works on the separate steps, and your program decides the order.

| Pattern | How it works | Example |
|---|---|---|
| **Chain** | One step after another | Outline, then text, then translation |
| **Router** | Sort first, then send it to the right place | Order, return, or repair |
| **Parallel** | Several at once, then put together | Check a contract for five risks |
| **Writer and checker** | One writes, one checks, until it's good enough | A translation with strict terms |

A workflow costs about the same every time, is easy to test, and shows you where it failed. An agent is for tasks where nobody can say beforehand how many steps there will be, such as "Find out why this test fails."

Start with a single call. If that isn't enough, use a workflow. Use an agent if a workflow can't do it.

## Reasons to stop

An agent that only stops when it thinks it's done may never stop. Give it firm limits, checked by your code:

- **Steps, tokens, and time:** a maximum for each run
- **No progress:** the same call with the same input three times in a row
- **Questions:** a way to ask a person when something is unclear

Also decide what happens then. A good ending says what was done, what's still missing, and what it got stuck on. "Something went wrong" helps nobody.

## Room to work safely

The more an agent may do, the more useful it is, and the more it can break. These three allow a lot without risking much:

- **A sandbox.** It works in a closed-off copy, with only the files and network access it needs.
- **Approval for what can't be undone.** Reading and trying things out is free. For sending, paying, and deleting, it has to ask.
- **A record.** Every call with its input and result is saved. Without it, you can't explain afterwards why it did something.

## Is an agent the right choice?

1. Is the way to the goal really unknown in advance?
2. Is the result worth more than many calls to a model?
3. Can the agent tell whether a step worked?
4. Can you undo a mistake, or catch it in time?

With four times yes, it's worth trying. With one no, choose something simpler.

```quiz
title: Loops with a goal

# guess
An agent needs 10 steps, and each one is right 95% of the time. No error is ever noticed. How often is the whole run right?
scale: 0 to 100
unit: %
answer: 60
within: 8
= 0.95 multiplied by itself ten times is 0.60. With 20 steps, it's only 36%.

# pick
Which of these needs an agent the most?
- Translate a text and then check the terms | Two known steps. That's a workflow.
- Sort incoming emails into five folders | One call per email is enough.
* Find out why a website has been slow since Tuesday | What to look at next depends on what was found so far.

# pick
An agent has been going in circles for 40 steps and keeps running the same search. What was missing?
- A better goal | It could help, but you'd still have no protection.
* A limit in the code that notices no progress | The loop has to be stopped from outside. The model may think it's getting closer.
- A larger context window | Then it could go in circles for longer.

# pick
Why can agents for programming work on their own for so long?
* Tests show them when something is wrong | They get feedback from outside and can correct their own errors.
- Code is easier to write than normal text | Easier or not, without feedback the errors would add up here too.
- They use a special kind of model | It's a language model with tools in a loop, like any other agent.

# line
Which line makes sure that this loop ends, whatever the model does?
| const history = [goal];
> for (let i = 0; i < maxSteps; i++) {
|   const reply = model(history);
|   if (reply.text) return reply.text;
|   history.push(reply, run(reply));
= The fourth line ends it only if the model says that it's done. The limit doesn't depend on the model.
```
