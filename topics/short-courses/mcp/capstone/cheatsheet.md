# Cheat Sheet

## The parts

| | What it is | What it sees |
|---|---|---|
| **Host** | Your app, such as Claude Code | Everything |
| **Model** | Picks tools, runs nothing | The conversation, descriptions, results |
| **Server** | A program with tools | Only the calls sent to it |

## What a server offers

- **Tools:** the model starts them.
- **Resources:** you or the app add them, as in `@github:issue://123`.
- **Prompts:** you start them, often with a slash.

## One call

1. `tools/list`: what is there?
2. The model gets your question and the tools.
3. It writes a call. The app checks it, and may ask you.
4. `tools/call`: the server does it.
5. The model reads the result.

- Something went wrong: `isError: true`, and how to do it better.
- The server needs more: `input_required`, and the app asks you.

## Adding a server

```bash
# remote: a name and an address
claude mcp add --transport http \
  notion https://mcp.notion.com/mcp

# local: a name and a command
claude mcp add stock \
  -- node stock.mjs
```

- For the whole team: add `--scope project`, and commit `.mcp.json`.
- In a local server, use `console.error`, and never `console.log`.
- To try one out: `npx @modelcontextprotocol/inspector`.

## Before you allow it

- Who made it? What is the whole command?
- Never all three: **strangers' text**, **private data**, and **a way out**.
- Read-only, if that's enough. `ask` for whatever sends something.
- A local server can do all that you can.
