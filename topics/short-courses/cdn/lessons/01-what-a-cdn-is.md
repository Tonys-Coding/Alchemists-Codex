# 📍 Lesson 1 of 3 — What a CDN Is

When you run `npm install`, the packages don't come from npm's own server. They come from a **content delivery network**, or CDN: servers in hundreds of cities that keep copies, and hand them out to whoever is close.

## See who answered

Ask npm about React, and look at the headers only:

```bash
curl -sI \
  https://registry.npmjs.org/react
```

```text
server: cloudflare
cf-ray: a72dfb387f0b2377-FRA
cf-cache-status: HIT
age: 279
cache-control: public, max-age=300
```

`FRA` is Frankfurt, where this answer came from. You'll probably see another city. `HIT` means that there was a copy, and `age` is how many seconds old it is. npm's own server never heard of this request.

## Distance is time

```chalk
cdn-trips
```

Light in a glass fiber covers about 200 kilometers in a millisecond. From Sydney to Virginia and back, that takes 160 milliseconds at best, and about 200 in practice, since cables take detours. A browser makes this **round trip** three times before the first byte arrives: to connect, to agree on encryption, and to ask. HTTP/3 does the first two in one.

A faster server doesn't help with that. Only a closer one does.

## Edge and origin

```chalk
cdn-parts
```

- The **origin** is your server. It has the original.
- The **edge** is all the places where the CDN has servers. Cloudflare is in more than 300 cities, and they all share the same IP addresses. The network leads each reader to one that's close, which is called **anycast**.
- A **hit** is answered from a copy. On a **miss**, the edge asks the origin, and keeps a copy for the next reader.

A miss is still faster than no CDN. The three round trips are short, and only one long one is added, over a connection that's already open. And when a thousand readers ask for the same page at once, the edge can send a single request for all of them.

## You may have one already

Sites on Vercel, Netlify, and GitHub Pages are delivered by one. For a server of your own, you point its domain at a CDN, and tell the CDN where the origin is. Each of them says in a header whether it had a copy:

| | Header | With a copy |
|---|---|---|
| Cloudflare | `cf-cache-status` | `HIT` |
| Vercel | `x-vercel-cache` | `HIT` |
| Fastly | `x-cache` | `HIT` |
| CloudFront | `x-cache` | `Hit from cloudfront` |

On Cloudflare, you'll often see `DYNAMIC` for your pages. That means it didn't even look for a copy. Unless you say otherwise, it keeps images, CSS, and JavaScript, but no HTML and no JSON.

```quiz
title: Near or far?

# guess
An edge server in Tokyo is 5 milliseconds from a reader, there and back, and it has a copy. How long does a first visit take until the first byte, with three round trips?
scale: 1 to 1000 log
unit: milliseconds
answer: 15
within: 1.15
= 3 × 5 is 15. Your server may be 140 milliseconds away, but nobody has to go there.

# pick
The same reader opens a page that isn't at the edge yet. Your server is 140 milliseconds from Tokyo, there and back. How long until the first byte, if your server answers at once?
- 420 milliseconds | That's three long trips, as without a CDN.
* 155 milliseconds | Three short trips, and one long one: 15 + 140.
- 435 milliseconds | The edge doesn't have to connect and encrypt again. Its connection is already open.

# pick
In Sydney, your page takes 600 milliseconds to begin. Next to your server, it takes 20. What helps in Sydney?
- A server with twice as many cores | It would answer faster, but it only needs 20 milliseconds now.
- A faster connection for the readers | More data at once doesn't make the way shorter.
* A copy in Sydney | The time goes into the distance, three times over.

# line
Your blog runs behind Cloudflare, and your server still gets every single request. Which line gives the reason away?
| server: cloudflare
| cf-ray: a72e01c94be1d3f2-SYD
> cf-cache-status: DYNAMIC
| content-type: text/html
| content-encoding: br
= Cloudflare didn't look for a copy, because it doesn't keep HTML by itself. A cache rule changes that.
```
