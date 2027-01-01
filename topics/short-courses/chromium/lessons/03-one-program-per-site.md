# 📍 Lesson 3 of 3 — One Program per Site

Every page you open brings code from someone you don't know. Chromium's answer is to trust none of it: each site runs in a program of its own, and that program is allowed almost nothing.

```chalk
chromium-processes
```

The **browser process** exists once. It has the windows, the files, and the connections. A **renderer process** runs Blink and V8 for a single site. If one crashes, you see an error in that tab, and the others carry on. This is also why Chrome needs so much memory, and why its task manager lists so many entries.

## The same site, or another one?

A **site** is the scheme plus the part of the name that someone registered:

| Two pages | Same site? |
|---|---|
| `https://mail.example.com` `https://docs.example.com` | Yes |
| `https://example.com` `https://example.org` | No |
| `http://example.com` `https://example.com` | No |
| `https://ana.github.io` `https://ben.github.io` | No |

In the last row, anyone can get a name that ends in `github.io`, so it counts like `.com`.

The rule also holds inside a page. An ad, a YouTube video, or a payment form in an `<iframe>` comes from another site, so on a computer it gets another process. This is **Site Isolation**. Even if an ad breaks out of V8's rules, your mail isn't in its memory. On phones, only some sites get this, to save memory.

## It has to ask

A renderer runs in a **sandbox**. It can't open a file or switch on the camera. It can only ask the browser process, which checks first. When Google Meet wants your microphone, the question that pops up comes from there and not from the page.

Electron apps have the same walls. These two settings are the default, and an app's maker can change them:

```js
new BrowserWindow({
  webPreferences: {
    sandbox: true,
    nodeIntegration: false,
  },
});
```

With `nodeIntegration: true`, every script in the window can read your files. In a chat app, one message with a hidden script would be enough.

## One hole, many doors

A mistake in V8 is a mistake in Chrome, Edge, Comet, and every Electron app. The repair shows up in Chromium's public code, where attackers can read it too. Until a product has shipped it, its users are in the **patch gap**. Chrome gets a new version every two weeks and updates itself. An Electron app waits for its maker, so if that's you, keep Electron up to date.

## When a program does the clicking

Other software can steer Chromium through the **DevTools Protocol**. Puppeteer uses it, and the Chrome DevTools server that gives AI agents a browser is built on Puppeteer. In **headless** mode there's no window at all, which suits tests on a server.

Here the fences don't help. They keep one page away from another, but to Chromium, a click by your agent is a click by you. If a page talks the agent into something, it happens with your accounts. So give an agent a browser profile of its own, without your logins.

```quiz
title: Who may do what?

# pick
A shop shows an ad from `ads.com`. The ad finds a hole in V8. What can it read on your computer?
- The whole page, since both share one tab | Sharing a tab isn't sharing a process. The ad has its own.
* What belongs to `ads.com` | Its process holds nothing else. To get further, it would need a second hole, in the sandbox.
- Every open tab | Other sites are in other processes.

# pick
Which two addresses may share a renderer process?
- `https://ana.github.io` and `https://ben.github.io` | `github.io` counts like `.com`, so these are two sites.
- `http://shop.com` and `https://shop.com` | The scheme is part of the site.
* `https://shop.com` and `https://help.shop.com` | The same scheme, and the same registered name.

# line
This Electron window shows messages from strangers. Which line is the dangerous one?
| new BrowserWindow({
|   width: 900,
|   webPreferences: {
>     nodeIntegration: true,
|   },
| });
= Now every script in the window can use Node.js, and with it your files. It also switches the sandbox off.

# pick
Your AI agent books trips in the browser profile you use every day. What protects your mail from a page that tricks the agent?
- Site Isolation, since mail is another site | It separates pages. The agent can simply open your mail in a tab.
- The sandbox, since it asks before anything happens | It asks about cameras and files, not about clicks.
* Nothing in Chromium | The agent acts as you. A separate profile without your logins helps.
```
