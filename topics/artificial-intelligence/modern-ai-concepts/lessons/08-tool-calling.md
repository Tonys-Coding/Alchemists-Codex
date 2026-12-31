# 📍 Lesson 8 of 15 — Tool Calling

A model can only write text. It can't look into your database, send an email, or check the time. With **tool calling**, it can ask for those things: it writes a request in a fixed format, your program carries it out, and the model continues with the result.

The most important word is *your program*. The model never runs anything itself. Every action goes through code that you wrote, and that's where you stay in control.

## One round trip

```diagram-sequence
App -> Model: Question, and a list of tools
Model -> App: Please run lookup_order with 1001
App -> Database: Check, then look up
Database -> App: Shipped on Monday
App -> Model: The result
Model -> App: It shipped on Monday
caption: Two calls to the model for one answer
```

After its request, the model stops. The stop reason says "wants to use a tool", and nothing happens until your app calls again with the result. As always, it sends the whole conversation along.

A tool call therefore costs a second call. Three tools in a row mean four calls.

## Describing a tool

The model knows a tool only by its description. It has three parts, and the third is a **JSON schema**, a standard way to describe the shape of data:

```js
const lookupOrderTool = {
  name: 'lookup_order',
  description:
    'Status and delivery date of one ' +
    'order. Use it when the customer ' +
    'asks about an order and you have ' +
    'its number. No payment details.',
  input_schema: {
    type: 'object',
    properties: {
      order_id: {
        type: 'string',
        description: '4 digits, like 1001',
      },
    },
    required: ['order_id'],
  },
};
```

The description is a prompt. It's worth as much care as any other:

| Weak | Better |
|---|---|
| "Gets order." | Says what comes back, when to use it, and what it can't do |
| `id` | `order_id`, with an example of a valid value |
| One tool with 14 options | Two or three tools with one clear purpose each |
| Two tools that do almost the same | One, or a sentence on when to use which |

Every tool takes up tokens in every call, whether it's used or not. With dozens of tools, the model also picks the wrong one more often. Give it only those it needs for the task.

## A request is a proposal

The model fills in the values. It can invent a number, forget a field, or use the number of an order that belongs to someone else, because the user asked it to. So treat a request the way you would treat input from a web form:

```js
const session = { customerId: 1 };
const orders = new Map([
  ['1001',
    { customerId: 1, status: 'shipped' }],
  ['1002', { customerId: 2, status: 'packing' }],
]);

function lookupOrder({ order_id }) {
  if (!/^\d{4}$/.test(order_id))
    return { error: 'order_id: four digits' };
  const order = orders.get(order_id);
  if (order?.customerId !== session.customerId)
    return { error: 'No such order for you' };
  return { status: order.status };
}

console.log(lookupOrder({ order_id: '1002' }));
// { error: 'No such order for you' }
```

- **Shape:** is this a valid request at all? Strict modes can enforce the shape, but not whether a value makes sense.
- **Permission:** may this person see this? The customer's identity comes from the session. It's never a value the model fills in.
- **Limits:** is the amount, the number, or the address within what's allowed?

The checks need this order, because you can't ask whose order it is before you know that it's a number at all.

In the lab, requests arrive on a belt, and you put up the gates.

```sandbox
type: ai-tool-call
```

## Good error messages help the model

When something goes wrong, return the error as a result. The model reads it and can correct itself, if the message says how.

| Result | What the model does with it |
|---|---|
| `Error 400` | Tries the same thing again, or gives up |
| `order_id: four digits, like 1001` | Fixes the value, or asks the customer for it |
| `Timeout. Safe to try again.` | Tries once more |
| `[]` | Can't tell whether there's nothing there or something broke |

Keep results short as well. If a tool returns 4,000 lines, all of them land in the context window. Return the fields that matter, and a note on how to get more.

## Reading and changing things

| Kind of tool | Example | How to handle it |
|---|---|---|
| **Reads** | Look up an order | Run it after the checks |
| **Changes, can be undone** | Draft an email, add a note | Run it, show it, offer to undo it |
| **Changes, can't be undone** | Pay out money, send, delete | Ask a person first, and show exactly what will happen |

A call can also arrive twice, for example when the connection breaks and your app tries again. For anything that changes something, use an **idempotency key**: a unique number for the request. If the same number comes again, the tool returns the first result and doesn't do it a second time.

## Several at once

If two requests don't depend on each other, the model can make them together, and your app can run them at the same time. The weather in three cities takes as long as the slowest of the three. If one needs the result of the other, they have to wait their turn.

## A standard plug: MCP

Every app used to connect every tool in its own way. The **Model Context Protocol**, or MCP, is an open standard for this. A program that offers tools, an **MCP server**, can be used by any app that speaks the protocol. One server for your calendar then works in several assistants.

It makes connecting easy. It doesn't decide whether you should. An MCP server that someone else runs gets to see what's sent to it, and its descriptions and results end up in your prompt. Choose servers as carefully as you choose libraries.

## Tool or retrieval?

Both bring information into the prompt. The difference is who decides, and what kind of information it is:

- **Retrieval** suits text that explains something, such as policies and manuals. The app usually searches before every answer.
- **Tools** suit exact, current values, such as an order's status, and anything that should *do* something. The model decides whether it needs one.

They also combine well. Many products offer the search itself as a tool, and the model can then search again with better words.

```quiz
title: Requests from a model

# pick
Who runs the database query when a model uses `lookup_order`?
- The model, inside the provider's data center | It only wrote a request. It has no access to your data.
* Your program | It gets the request, checks it, runs it, and sends back the result.
- The JSON schema | It describes the shape of a request. It doesn't do anything.

# pick
A tool has the parameters `customer_id` and `order_id`. The model fills in both. What's the problem?
- Two parameters are too many for one tool | Two are fine.
* The user can get the model to use another customer's number | Take the identity from the session, and leave that parameter out.
- The model might swap the two numbers | It could, but there's a much bigger problem.

# order
In what order do you check a request for a refund?
1. Is it valid data in the right shape?
2. Does the order belong to this customer?
3. Is the amount within the limit?
4. Pay it out, with an idempotency key
= Each check relies on the one before it. The action comes last, and the key makes sure it only happens once.

# pick
A tool returns `[]` when the database can't be reached. What's likely to happen?
- The model tries again a moment later | It has no reason to. This looks like a normal result.
- The app crashes | An empty list is valid data.
* The model says there are no orders | It can't tell "nothing there" from "couldn't look". Return an error that says which it was.

# pick
What needs a person's approval first?
- Looking up opening hours | This only reads, and anyone may know it.
* Sending an email to a customer | It can't be taken back. Show the exact text before it goes out.
- Saving a draft of an email | Nobody gets it, and it can be deleted.
```
