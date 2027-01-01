# 📍 Lesson 1 of 3 — What MCP Is

A language model only writes text. To open a pull request or look into your calendar, it needs a program that does it. The **Model Context Protocol**, or MCP, is the standard way to connect such programs to AI apps. Claude, ChatGPT, VS Code, and Cursor all use it.

## One plug instead of many

```chalk
mcp-plug
```

Without a standard, every app needs code for every service. Five apps and twenty services make a hundred connectors. With MCP, each side only learns the protocol, so it's twenty-five. GitHub, Notion, and Figma each run one server, and any app that speaks MCP can connect to it.

## Host, client, and server

```chalk
mcp-parts
```

- The **host** is the app in front of you, such as Claude Code. It holds the conversation, and it talks to the model.
- A **client** is a part of the host. There's one for each server.
- A **server** is a program that can do something. It doesn't see your conversation, and it doesn't see the other servers.

The model isn't on this list, because it doesn't speak MCP. The host tells it what it can ask for, and then does the asking.

## Three things a server can offer

| | For example | Who starts it |
|---|---|---|
| **Tools** | Create an issue | The model |
| **Resources** | A file, or the columns of a table | The app, often with you |
| **Prompts** | A review, in your team's words | You |

In Claude Code, `@github:issue://123` adds a resource to your question, and `/mcp__github__pr_review 456` starts a prompt. Tools need nothing like that. The model picks them by itself, and so the next two lessons are about them.

## Next door, or far away

A **remote server** has a web address, and you usually sign in to it. This connects Claude Code to Notion:

```bash
claude mcp add --transport http \
  notion https://mcp.notion.com/mcp
```

A **local server** is a program on your own computer. The app starts it, and they talk through its standard input and output, one line of text for each message. The next lesson has one, in a file named `stock.mjs`:

```bash
claude mcp add stock \
  -- node stock.mjs
```

Everything after `--` is the command that gets started. To share a server with your team, add `--scope project`. Claude Code then writes it into `.mcp.json`, which you commit with the code. Codex keeps its list in `config.toml`. The servers themselves are the same.

```quiz
title: Which part does what?

# guess
Your company has 6 AI apps and 10 services. How many pieces of MCP code does it need, if each app and each service gets one?
scale: 1 to 100 log
unit: pieces
answer: 16
within: 1.15
= 6 + 10 is 16. Without a standard, it would be 6 × 10, and every new app would add 10 more.

# pick
Your team wrote an MCP server for its ticket system. You switch from Cursor to Claude Code. What do you have to change?
- The server, since Claude needs other tools | A server offers the same tools to every host.
* Only where the server is listed | Each app has a list of its own. The server stays as it is.
- Nothing, as both apps share one list | Each app keeps its own list of servers.

# pick
Claude Code is connected to GitHub and to Notion. You talk about a secret project. What does Notion's server learn about it?
- Everything, as it's part of the conversation | The conversation stays with the host.
- Whatever GitHub's server tells it | Servers can't see each other.
* Only what's in the calls sent to it | And it's the model that writes those, so they may say a lot.

# pick
Once a week, someone on your team wants to start the same careful release check by hand. What should your server offer?
* A prompt | People start it when they want to, often as a slash command.
- A tool | The model would decide when it runs.
- A resource | That's something to read, such as a file.
```
