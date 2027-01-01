# 📍 Lesson 2 of 3 — How Long a Copy Stays

You change a price, and the edge still hands out the old one. A copy is only as good as the rule that says how long it lasts, and that rule comes from you, in a header.

## Fresh, then stale

```chalk
cdn-fresh
```

With `max-age=60`, a copy is **fresh** for 60 seconds. For that long, the edge doesn't ask you. So an old price can last a minute, and each edge server asks you about once a minute, for any number of readers.

Then the copy is **stale**, and the next reader has to wait while the edge asks again. With `stale-while-revalidate`, they don't. The edge hands out the stale copy at once, and gets a new one in the background.

If nothing has changed, your server only says `304 Not Modified`. It can tell by the `ETag`, a short mark for the content that the edge sends along.

## Browsers keep copies, too

Those you can't take back. The ones at the edge you can, so give them more time. This is how it looks in Express:

```js
const edge = [
  'max-age=60',
  'stale-while-revalidate=600'
];
res.set('Cache-Control', 'no-cache');
res.set('CDN-Cache-Control',
  edge.join(', '));
```

The first header is for browsers. `no-cache` means: keep it, but ask before each use. The second is for the edge, and Cloudflare, Vercel, and Netlify follow it. On Fastly, it's called `Surrogate-Control`.

To take copies back, you **purge** them, by address or by tag. Tag every page that shows product 42, and purge that tag when its price changes. In Next.js, `revalidateTag` does this.

## A year, for names that change

Vite turns `main.js` into something like `main-B7f2kQ9x.js`. The end is a **fingerprint** of the content, so a new version gets a new name, and nobody can have an old copy of it. Such files may stay for a year, with `Cache-Control: max-age=31536000, immutable`. Only the HTML, which mentions those names, needs a short time.

## What counts as the same

The edge looks for copies by a **cache key**. Usually, that's the whole address, with everything after the `?`. So `/menu?utm_source=mail` and `/menu` are two copies of one page. Leave such parts out of the key, and more readers share a copy.

Leaving out too much is worse. If your server picks the language by the `Accept-Language` header, and the key doesn't contain it, everyone gets the language of whoever came first. There's a header for this, `Vary`, but Cloudflare ignores it by default. An address such as `/de/menu` works everywhere.

Now try all of it, on a map, on a timeline, and on the key itself:

```sandbox
type: cdn-keeper
```

```quiz
title: How long, and for whom?

# guess
A page has `max-age=120`. At one edge server, 500 readers open it every minute. About how many requests reach your server in an hour?
scale: 1 to 30000 log
unit: requests
answer: 30
within: 1.25
= One every 120 seconds makes 30. With ten times the readers, it's still 30.

# pick
Nobody should wait for a price, and no price may be more than about a minute old. Which rule fits?
- `max-age=60` | Once a minute, somebody waits for your server.
- `max-age=30, stale-while-revalidate=600` | After a quiet time, a price can be ten minutes old.
* `max-age=30, stale-while-revalidate=30` | Old for a minute at most, and refreshed in the background.

# pick
You send a newsletter, and every link in it ends in its own `?id=…`. Suddenly, your server is overloaded. What happened?
- The copies were purged by the newsletter | Nothing in a link can do that.
* Every link was a page of its own for the edge | Each address is a new key, so each click was a miss.
- The edge can't handle so many readers | It can. But it had to ask you about each of them.
```
