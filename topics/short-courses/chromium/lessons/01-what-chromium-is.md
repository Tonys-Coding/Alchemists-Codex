# 📍 Lesson 1 of 3 — What Chromium Is

Chromium is an open-source browser. Chrome, Edge, Brave, and Opera are built from its code, and so are newer AI browsers such as Comet. Slack and VS Code run on a part of it, and Node.js on a smaller one.

## Chromium isn't quite Chrome

**Chromium** is the project: source code that anyone can read, change, and build. **Chrome** is a product that Google makes from it, with a few additions:

| | Chromium | Chrome |
|---|---|---|
| H.264 video, AAC sound | Left out | Included |
| Sync with a Google account | Needs Google's keys | Included |
| Crash and usage reports | Never sent | Only if you turn them on |

You meet the first row in automated tests. Playwright installs plain Chromium, so a video that plays in your Chrome can stay black there.

## Take the part you need

Inside, Chromium is a set of parts, and other programs don't have to take them all:

```chalk
chromium-layers
```

- **Blink** is the **rendering engine**. It turns HTML and CSS into what you see.
- **V8** is the **JavaScript engine**. It compiles your code and runs it.
- The **content layer** loads pages, and puts them into separate, locked-down processes.

Edge and Brave take everything and add their own features. **Electron** takes the content layer, leaves the browser around it out, and adds Node.js. Slack, Discord, Figma's desktop app, and VS Code are made with it. Each brings a whole copy along, which is why even a small Electron app is a big download.

Node.js takes only V8. That explains what works where:

```js
[3, 1, 2].toSorted(); // everywhere
document.title; // not in Node.js
```

The first line is JavaScript itself. `document` isn't. Blink adds it, and on your server there is no Blink.

## Ask for the engine, not the name

Three engines draw almost all of the web:

| Engine | Runs JavaScript with | Found in |
|---|---|---|
| Blink | V8 | Chrome, Edge, Brave, Samsung Internet |
| **WebKit** | JavaScriptCore | Safari, and Chrome on iPhones |
| **Gecko** | SpiderMonkey | Firefox |

The iPhone is the surprise. Chrome there is Google's buttons around Apple's engine. So if a layout breaks only on iPhones, trying it in Chrome on your laptop shows you nothing. Playwright can run your tests in all three engines for this reason.

It also means that "works in Chrome, Edge, and Opera" is one engine and not three. For a new CSS feature, look for the **Baseline** mark on MDN. It tells you whether all the big engines have it.

```quiz
title: Which part is it?

# order
Who takes the least of Chromium, and who the most?
1. Node.js
2. VS Code
3. Brave
= Node.js takes only V8. VS Code is made with Electron, so it has the content layer too. Brave is the whole browser.

# pick
A helper file uses `document.querySelector`. It works in the browser and crashes in Node.js. Why?
- Node.js runs an older version of V8 | Even the newest V8 has no `document`. It isn't part of JavaScript.
* `document` comes from Blink, and Node.js has only V8 | There's no page on a server, and nothing that could draw one.
- Node.js blocks it, to keep your files safe | Nothing is blocked. It was never there.

# pick
A menu is broken in Safari and in Chrome on an iPhone. In Chrome on Windows it's fine. Where do you look?
- In Chrome's iPhone settings | Then Safari wouldn't have the same problem.
- In V8, since both of them run your JavaScript with it | On an iPhone, neither of them has V8.
* In how WebKit handles your CSS | It draws the page in both. Test it in Safari, or in Playwright's WebKit.

# pick
You have tested a new CSS feature in Chrome, Edge, and Opera. What do you know now?
- That it works for nearly everyone | Everyone on an iPhone and in Firefox is missing.
* That it works in Blink | All three draw with the same engine, so this was one test, done three times.
- That it's part of Baseline | For that, Safari and Firefox need it as well.
```
