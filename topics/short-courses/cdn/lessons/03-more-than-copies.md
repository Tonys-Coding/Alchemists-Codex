# 📍 Lesson 3 of 3 — More Than Copies

A cart, an inbox, and a chatbot's answer are made for one person, so a copy is of no use to anyone else. The edge still has work to do there, and it can also do harm.

## What must never be kept

If the edge keeps Anna's account page, Ben gets to see it. Your server prevents that with one word in `Cache-Control`:

| | In the browser | At the edge |
|---|---|---|
| `no-store` | never kept | never kept |
| `private` | may be kept | never kept |
| `no-cache` | asks before each use | asks before each use |

For everything behind a sign-in, `no-store` is the safe choice. Without it, this can happen: an attacker sends Anna a link to `/account/cat.jpg`. Your server ignores the end, and answers with her account page. The edge goes by the ending, takes it for a picture, and keeps it. Now the attacker opens the same link. That's **web cache deception**.

So let your server answer `404` for addresses that don't exist, and don't set up a rule at the CDN that overrides your headers.

## Code at the edge

Some answers only need a small decision. An **edge function** makes it on the CDN's servers. This one, for Cloudflare Workers, sends readers to their language before your server hears of them:

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== '/') {
      return fetch(request);
    }
    const from = request.cf?.country;
    const lang =
      from === 'DE' ? 'de' : 'en';
    url.pathname = `/${lang}/`;
    return Response.redirect(url);
  }
};
```

Each Worker runs in an **isolate**, a small closed-off space in V8, the JavaScript engine of Chrome. It starts much faster than a container. That's good for redirects, for checking a sign-in, or for showing half of the readers a new design.

## Close to the reader, far from the data

```chalk
cdn-far
```

Code that asks a database five times makes five round trips. Run it in Sydney, with the database in Frankfurt, and that takes more than a second. Run it in Frankfurt, and only one trip is long.

So code belongs close to its data, and copies close to the reader. Workers can be placed near a database with a setting named Placement. Vercel now recommends Node.js functions over its own edge runtime, and in Next.js 16, `proxy.ts` runs on Node.js, too.

## A gate in front of your server

Every request passes the edge, so that's where you stop the ones you don't want. A **DDoS attack**, from a million computers at once, is spread over hundreds of cities. AI crawlers can be turned away with a rule. And behind a **web application firewall**, known attacks never reach your code.

All of this only works if nobody can go around it. Let your server accept requests from the CDN only.

It's also a matter of trust. The edge decrypts what your readers send, passwords included, and encrypts it again on the way to you. And when your CDN is down, so is your site.

```quiz
title: What belongs at the edge?

# line
Which of these answers must never be kept at the edge?
| /assets/main-B7f2kQ9x.js
| /blog/what-a-cdn-does
| /api/exchange-rates
> /api/me
| /images/logo.svg
= It's different for everyone who's signed in. Send it with `no-store`.

# pick
Your Worker runs close to each reader, and asks a database in Frankfurt four times. In Sydney, it's slow. What helps most?
- A copy of the Worker's code in more cities | It's already in Sydney. The data isn't.
* Running the Worker close to Frankfurt | Then there's one long trip, and the other four are short.
- A longer `max-age` for the Worker | It makes a new answer each time, so there's no copy.

# pick
An attack brings your server down. The CDN in front of it reports a normal day. How can that be?
- The edge had too many copies | Copies take requests off your server.
- The attack came from too many cities | Then the edge would have seen it in all of them.
* The attacker knows your server's own address | The requests went around the edge. Only let the CDN in.

# pick
After a sign-in, some users see another person's name on top of the page. What's the first thing to check?
* Whether the edge keeps that page | One reader's page is being handed to others.
- Whether the edge is too far away | Then it would be slow, and not wrong.
- Whether the browser's copy is stale | That would be an older page of their own.
```
