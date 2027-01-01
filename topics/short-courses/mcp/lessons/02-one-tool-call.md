# 📍 Lesson 2 of 3 — One Tool Call, Step by Step

You ask Claude Code, "Do we have any tea left?" It's connected to a small server named `stock`. This is all that happens:

```chalk
mcp-call
```

## The list comes first

The app asks the server what it can do. That request is called `tools/list`, and the answer describes every tool:

```json
{
  "name": "find_stock",
  "description": "Boxes in stock",
  "inputSchema": {
    "type": "object",
    "properties": {
      "item": { "type": "string" }
    },
    "required": ["item"]
  }
}
```

The **input schema** says what a call has to look like. The app hands the tools to the model, along with your question.

## The model writes, the app acts

The model can't run anything. It writes down which tool it wants, and with what. The app checks whether that's allowed, may ask you, and sends the call:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "find_stock",
    "arguments": { "item": "tea" }
  }
}
```

Every MCP message is written in this form, **JSON-RPC**. The answer has the same `id`, so the app knows what it belongs to. Left out here is `_meta`, where each request names its protocol version.

Since the version of July 2026, MCP is **stateless**: no greeting, no session, and every request brings all it needs. So a remote server can run as many copies in the cloud, and any of them can answer.

## A server of your own

This is all of `stock`. It needs two packages, `@modelcontextprotocol/server` and `zod`:

```js
// stock.mjs
import { McpServer } from
  '@modelcontextprotocol/server';
import { serveStdio } from
  '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const boxes = { tea: 12, coffee: 0 };
const say = (text) => ({
  content: [{ type: 'text', text }],
});

function buildServer() {
  const server = new McpServer({
    name: 'stock',
    version: '1.0.0',
  });
  server.registerTool('find_stock', {
    description: 'Boxes in stock',
    inputSchema: z.object({
      item: z.string(),
    }),
  }, async ({ item }) =>
    say(`${item}: ${boxes[item]}`));
  return server;
}

serveStdio(buildServer);
```

In a local server, never use `console.log`. It writes to **standard output**, which belongs to the messages. Use `console.error` instead. To try your tools without any AI, open them in the **MCP Inspector**:

```bash
npx @modelcontextprotocol/inspector \
  node stock.mjs
```

## Mistakes, and questions back

If the model asks for `teas`, this server answers `teas: undefined`. Better is a result with `isError: true` and a sentence that helps: "No item named teas. There are tea and coffee." The model reads it, and tries again.

Sometimes the server needs something from you, such as a delivery date. Then it answers `input_required`, along with a small form. The app shows you the form, and sends the call again with your reply. That's called **elicitation**. A form may never ask for a password or a key. For those, the server has to send you to a web page.

```quiz
title: What happens next?

# order
"Do we have any coffee?" Put the steps in order.
1. The app gets the list of tools from the server
2. The model reads the question and the tools
3. The model writes a call
4. The app sends it to the server
5. The model reads the result
= The app is in the middle each time. Model and server never talk to each other.

# line
This local server starts, and then the app reports broken messages. Which line is to blame?
| async ({ item }) => {
|   const left = boxes[item];
>   console.log('asked for', item);
|   return say(`${item}: ${left}`);
| }
= It writes into the stream of messages. `console.error` is safe.

# pick
Your remote server runs as five copies. The list came from copy 1, and the call arrives at copy 4. What happens?
- Copy 4 asks for the list again | It knows its own tools, and needs nothing from before.
* Copy 4 answers it | There's no session. Each request brings everything with it.
- The call fails, as copy 4 doesn't know the app | That was possible with sessions. They're gone.

# pick
`book_table` gets the date "next Fridy". What should the server send back?
- An empty text, so that nothing breaks | The model would take that for an answer.
* `isError: true`, and "Use a date like 2027-01-08" | It can repair the call, as it knows what was wrong.
- The stack trace of the error | That says where your code stopped, and not what to do.
```
