# 📍 Lesson 9 of 15 — Agents and Multi-Step Loops

## Definition & Framing

An **agent** is a loop that uses a model to pursue a goal across several steps. At each step the model looks at the goal and the latest observations, chooses an action, and the application carries that action out. The result comes back as a new observation, and the loop continues until the goal is met, a limit is hit, or a person takes over.

A single tool call answers one lookup. An agent is what you get when the product allows a sequence of lookups, decisions, and checks. The model still predicts the next action. The application still owns permissions, stop conditions, and the real side effects.

## Deep Explanation

### Plan, act, observe

A simple agent loop looks like this:

1. **Observe** the goal and the current state.
2. **Choose** the next action: answer, call a tool, or ask the user.
3. **Act** by running that action in the application.
4. **Record** the result in the working memory for the next step.

The loop needs a budget: a maximum number of steps, a timeout, and a list of actions that require human approval. Without those limits, a confused model can call tools repeatedly and still not finish.

![A reinforcement-learning loop: the agent acts on the environment and receives a new state and a reward (Wikimedia Commons)](assets/wikimedia/rl-agent-loop.svg)

> **How to read this diagram:** The agent sends an **Action** to the environment. The environment returns a **State** and a **Reward**, and an interpreter turns that feedback into what the agent sees next. A product agent is not always trained by reward, but it uses the same cycle: act, observe the result, and decide again. The maze stands for the environment the agent is trying to get through.

### Memory

Agents need somewhere to keep what already happened. The cheapest memory is the conversation itself: prior tool results stay in the context window. That memory is limited by Lesson 2. Longer jobs store a short summary or a structured checklist outside the prompt and reinsert only what the next step needs.

Memory is not the same as training. Saving a note for the next step does not change the model weights.

```diagram-flow
Goal -> Choose action -> Run tool or ask user -> Observe result -> Update memory -> Stop or repeat
caption: An agent is a controlled loop around the model, not a separate kind of intelligence.
```

### When an agent is the wrong tool

If the task is one question with one document search, a RAG call is simpler and easier to evaluate. Use an agent when the next step genuinely depends on the previous result, such as “find the order, then check the refund window, then draft the reply.”

## Interactive Sandbox Lab

```sandbox
type: ai-agent-loop
title: Live Lab — Step Through a Refund Agent
prompt: Run the loop one step at a time. Watch the agent look up the order, read the policy, and stop only after both observations are in hand.
```

## Real-World Code Snippet

```js
async function runAgent(goal, { maxSteps = 6 } = {}) {
  const memory = [];
  for (let step = 0; step < maxSteps; step++) {
    const decision = await model.decide({ goal, memory });
    if (decision.type === 'final') return decision.text;
    if (decision.type === 'ask_user') return decision;
    const observation = await runApprovedTool(decision.toolCall);
    memory.push({ decision, observation });
  }
  return { type: 'stopped', reason: 'step budget exhausted' };
}
```

`runApprovedTool` is where allowlists, user permissions, and audit logs belong. The model’s decision is a proposal.

## Gotchas / Common Misconceptions

- **“An agent can be left alone because it has a goal.”** Goals without step limits, tool allowlists, and approval gates are how loops run away.
- **“The agent remembers the task the way a person does.”** It only sees what the application puts back into memory or context.
- **“More autonomy is always a better feature.”** Many products are safer and clearer when the model drafts and a person confirms the irreversible step.

## Active Recall Check

1. What four stages repeat in a simple agent loop?
2. Why does an agent need a step budget even if each individual tool call is allowed?

## Model Answer

1. **Observe** the goal and current state, **choose** the next action, **act** by having the application run it, and **record** the result for the next step.
2. Every call can be allowed and the loop can still go nowhere, repeating lookups while time and cost add up. A **step budget** guarantees that it ends, either with an answer or by handing over to a person.
