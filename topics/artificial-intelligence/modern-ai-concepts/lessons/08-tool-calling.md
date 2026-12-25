# 📍 Lesson 8 of 15 — Tool Calling

**Quick Recall (from Lessons 5–7):**
1. *What does a system message do?* → It adds standing instructions to the prompt. It does not install a database.
2. *What does RAG add before generation?* → Retrieved passages, so the answer can use private or current documents.

**Recap:** Retrieval brings text into the prompt. Some questions need an action instead: look up an order, calculate a total, or open a ticket. That is **tool calling**.

## Definition & Framing

**Tool calling** is a contract between the model and the application. The application describes functions the model may request, such as `lookup_order`. The model can reply with a structured request instead of a final answer. The application runs the function, puts the result back into the conversation, and asks the model to continue.

The model does not execute the function. It predicts the request. The server, with its permissions and logs, performs the action.

## Deep Explanation

### The round trip

1. The app sends the user question plus a list of tool names, descriptions, and argument schemas.
2. The model either answers directly or emits a tool call with arguments.
3. The app validates the arguments and runs the tool.
4. The app sends the tool result back as another message.
5. The model writes the user-facing answer from that result.

![The client-server model: clients send requests across the network to a server that holds the service (Wikimedia Commons)](assets/wikimedia/client-server.svg)

> **How to read this diagram:** Clients on the left talk to a server on the right through the network. In a tool-calling feature, the chat model is not the server of record. Your application server receives the tool request, calls the real order system, and returns the result. The model only sees what the application chooses to send back.

### Why descriptions matter

The model chooses a tool from the name and description. A vague description such as “does stuff with orders” causes wrong calls. A useful description says what the tool returns, what it needs, and when not to use it.

Arguments should be checked by the application. If the model invents an order ID, the server should reject it rather than trusting the JSON because it looks well formed.

```diagram-sequence
App -> Model: question + tool schemas
Model -> App: call lookup_order(A-1842)
App -> Order service: authorized lookup
Order service -> App: status shipped
App -> Model: tool result
Model -> User: Order A-1842 has shipped
caption: The model requests. The application executes and returns the result.
```

### Tools versus retrieval

Use retrieval when the answer lives in documents. Use a tool when the answer lives in a live system or requires a calculation. Many features use both: retrieve the refund policy, then call `lookup_order` for the specific purchase.

## Interactive Sandbox Lab

```sandbox
type: ai-tool-call
title: Live Lab — Request a Tool, Then Let the App Run It
prompt: Ask for order status and read the model’s tool request. Then run the lookup yourself and see the result come back as the answer.
```

## Real-World Code Snippet

```js
const tools = [{
  name: 'lookup_order',
  description: 'Return shipping status for one order ID the signed-in user owns.',
  parameters: { orderId: 'string' },
}];

async function handle(question, user) {
  const first = await model.complete({ question, tools });
  if (!first.toolCall) return first.text;
  if (first.toolCall.name !== 'lookup_order') throw new Error('Unknown tool');
  const result = await lookupOrder(user, first.toolCall.arguments.orderId);
  return model.complete({ question, tools, toolResult: result });
}
```

The permission check belongs in `lookupOrder`, using the signed-in user. The model’s arguments are input, not authority.

## Gotchas / Common Misconceptions

- **“If the model called the tool, the action is approved.”** The model only requested it. Authorization is the application’s job.
- **“Tool results can be pasted in without labels.”** Label the result as tool output so the model does not treat it as a new user instruction. Lesson 13 returns to this.
- **“More tools always make the assistant smarter.”** A large, overlapping tool list increases wrong calls. Expose the few actions the feature actually needs.

## Active Recall Check

1. Who executes a tool, the model or the application, and why does that split matter?
2. What should the application check before it runs `lookup_order` with arguments the model produced?

## Model Answer

1. The **application** executes it. The model only predicts a structured request. The split matters because the application can check permissions, reject bad arguments, and log what happened. The model's request is input, not approval.
2. It should check that the arguments have the right shape, that the order exists, and that it belongs to the **signed-in user**. Well-formed JSON can still contain an invented order ID or someone else's.
