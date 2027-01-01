# Cheat Sheet

## Who has which part

| Product | Takes |
|---|---|
| Edge, Brave, Opera, Comet | All of Chromium |
| Slack, Discord, VS Code | The content layer, through Electron |
| Node.js | V8 |
| Chrome on iPhones | None of it. It runs on WebKit |

`document` and CSS come from Blink. `Array` and `JSON` come from V8.

## What a change repeats

| You change | The browser repeats |
|---|---|
| `width`, `left`, `top` | Layout, paint, composite |
| `color`, `box-shadow` | Paint, composite |
| `transform`, `opacity` | Composite |

- There are 16.7 milliseconds for each picture, at 60 a second.
- JavaScript, style, layout, and paint share the main thread. Compositing doesn't.
- `display: none` means in the tree, but without a box.

## Who may do what

- **Browser process:** files, network, camera. There is one.
- **Renderer process:** one site each, in a sandbox. It can only ask.
- **Same site:** the same scheme, and the same registered name.

## Before you ship

- Test in WebKit and Firefox too. Chrome, Edge, and Opera are one engine.
- Animate with `transform` and `opacity`.
- In Electron, leave `sandbox` on and `nodeIntegration` off, and keep it up to date.
- Give an AI agent a browser profile of its own.
