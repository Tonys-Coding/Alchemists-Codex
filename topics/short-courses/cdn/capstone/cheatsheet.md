# Cheat Sheet

## The parts

| | What it is |
|---|---|
| Origin | Your server, with the original |
| Edge | The CDN's servers, close to readers |
| Hit | Answered from a copy |
| Miss | The edge had to ask the origin |
| Purge | Throwing copies away at the edge |

## Why it's fast

- A first visit takes three round trips: connect, encrypt, ask.
- Every 1,000 kilometers add at least 10 milliseconds to each of them.

## How long to keep what

```text
# HTML: browsers ask, the edge keeps
Cache-Control: no-cache
CDN-Cache-Control: max-age=60,
  stale-while-revalidate=600

# files with a fingerprint
Cache-Control: max-age=31536000,
  immutable

# anything behind a sign-in
Cache-Control: no-store
```

In a real header, each of them is one line.

## See what happens

```bash
curl -sI https://example.com
```

- `age`: how many seconds old the copy is
- `cf-cache-status`, `x-vercel-cache`, `x-cache`: hit or miss
- `DYNAMIC` on Cloudflare: not even looked for

## The cache key

- It holds the whole address, unless you change it.
- **Too much in it**, such as `utm_source`: few hits.
- **Too little in it**, such as no language: wrong pages.

## Before you put one in front

- Is everything behind a sign-in sent with `no-store`?
- Does your server answer `404` for addresses that don't exist?
- Does your server let in the CDN only?
- Is your code close to its data?
