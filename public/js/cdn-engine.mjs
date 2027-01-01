/** The rules behind the CDN lab: distance and waiting, copies over time, and which requests may share one. No page code. */

/* ---------- Distance ---------- */

// Longitude and latitude.
export const ORIGIN = { name: 'Virginia', at: [-77.5, 39] };
export const READERS = [
  { name: 'Sydney', at: [151.2, -33.9] },
  { name: 'Tokyo', at: [139.7, 35.7] },
  { name: 'Mumbai', at: [72.9, 19.1] },
  { name: 'Lagos', at: [3.4, 6.5] },
  { name: 'London', at: [-0.1, 51.5] },
  { name: 'São Paulo', at: [-46.6, -23.5] },
];

/** Where a real CDN would have servers as well. It's still only a part of them. */
export const MORE = [
  [151, -33.6], [115.9, -31.9], [174.8, -36.9], [139.8, 36], [135.5, 34.9], [127, 37.5], [121, 31.2], [114.2, 22.6], [121, 14.6], [103.8, 1.6], [106.8, -6.6], [100.5, 13.8],
  [88.4, 22.9], [73.1, 19.3], [77.2, 28.6], [55.3, 24.9], [46.7, 24.7], [29, 41.2], [37.6, 55.7], [30, 31], [36.8, -1.3], [28, -26.2], [18.6, -33.7], [3.6, 6.8],
  [-17.3, 14.7], [-7.5, 33.5], [-3.7, 40.4], [0, 51.7], [8.7, 50.1], [18, 59.5], [-43.4, -22.7], [-46.8, -23.3], [-58.4, -34.5], [-70.7, -33.4], [-74.1, 4.6], [-99.1, 19.4],
  [-80.3, 26], [-87.7, 41.8], [-97, 32.9], [-122.2, 37.5], [-123, 49.3], [-79.4, 43.8],
];

const rad = (degrees) => (degrees * Math.PI) / 180;

/** Kilometers between two places, over the surface of the Earth. */
export function distance([lonA, latA], [lonB, latB]) {
  const h = Math.sin(rad(latB - latA) / 2) ** 2 + Math.cos(rad(latA)) * Math.cos(rad(latB)) * Math.sin(rad(lonB - lonA) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Light in glass covers about 200 km in a millisecond, so there and back is 100. Cables take detours.
const DETOUR = 1.3;
export const roundTrip = (from, to) => 2 + (distance(from, to) * DETOUR) / 100;

export const closest = (place, servers) => servers.reduce((best, server) => (distance(place, server.at) < distance(place, best.at) ? server : best));

/**
 * What a first visit takes: three round trips to the closest server, which are to connect, to encrypt, and to ask.
 * Without a copy, the server asks the origin, over a connection that is already open.
 */
export function visit(place, edges) {
  const server = closest(place, [...edges, ORIGIN]);
  const near = roundTrip(place, server.at);
  const far = server === ORIGIN || server.hasCopy ? 0 : roundTrip(server.at, ORIGIN.at);
  return { server, near, far, total: near * 3 + far };
}

/* ---------- Time ---------- */

export const SPAN = 300; // seconds
export const CHANGES = [0, 94, 214]; // when the price at the origin became what it is
export const PRICES = ['$6', '$8', '$7'];

/** When readers come: about every six seconds, with a quiet time in between. */
export const VISITS = (() => {
  const out = [];
  for (let at = 3, i = 0; at < SPAN; i += 1, at += 4 + ((i * 7) % 5)) if (at < 138 || at > 172) out.push(at);
  return out;
})();

const versionAt = (time) => CHANGES.findLastIndex((from) => from <= time);

/**
 * Five minutes at one edge server. `maxAge` and `stale` are in seconds, and `purges` says when its copy is thrown away.
 * Each visit says what the reader got, whether they had to wait, and whether that price was out of date.
 * `worst` is how old a price can get, whenever it changes.
 */
export function watch({ maxAge, stale = 0, purges = [] }) {
  const copies = [];
  const visits = [];
  const fetches = [];
  let copy = null;
  const fetchAt = (time, isQuiet) => {
    if (copy) copy.until = Math.min(copy.until, time);
    copy = { from: time, freshUntil: time + maxAge, staleUntil: time + maxAge + stale, until: Infinity, version: versionAt(time) };
    copies.push(copy);
    fetches.push({ at: time, isQuiet });
  };
  const left = [...purges].sort((a, b) => a - b);
  for (const time of VISITS) {
    while (left.length && left[0] <= time) {
      const purge = left.shift();
      if (copy) copy.until = Math.min(copy.until, purge);
      copy = null;
    }
    const isFresh = copy && time < copy.freshUntil;
    const isUsable = copy && time < copy.staleUntil;
    if (!isUsable) fetchAt(time, false);
    const { version } = copy;
    visits.push({ at: time, version, waits: !isUsable, isOld: version !== versionAt(time) });
    if (isUsable && !isFresh) fetchAt(time, true);
  }
  return { copies, visits, fetches, asked: fetches.length, waited: visits.filter(({ waits }) => waits).length, old: visits.filter(({ isOld }) => isOld).length, worst: maxAge + stale };
}

/* ---------- What may share a copy ---------- */

export const PARTS = ['path', 'campaign', 'language', 'cookie'];
export const REQUESTS = [
  { reader: 'Anna', path: '/menu', campaign: 'mail', language: 'de', cookie: 'anna' },
  { reader: 'Ben', path: '/menu', campaign: '', language: 'en', cookie: 'ben' },
  { reader: 'Cleo', path: '/menu', campaign: 'ad', language: 'en', cookie: 'cleo' },
  { reader: 'Dora', path: '/menu', campaign: '', language: 'de', cookie: 'dora' },
  { reader: 'Emil', path: '/menu', campaign: 'mail', language: 'en', cookie: 'emil' },
  { reader: 'Hugo', path: '/hours', campaign: 'mail', language: 'en', cookie: 'hugo' },
  { reader: 'Iris', path: '/hours', campaign: '', language: 'en', cookie: 'iris' },
  { reader: 'Finn', path: '/account', campaign: '', language: 'en', cookie: 'finn' },
  { reader: 'Gwen', path: '/account', campaign: '', language: 'en', cookie: 'gwen' },
];

/** What the origin would send for a request. Only some parts of it make a difference. */
export const pageFor = ({ path, language, cookie }) => (path === '/account' ? `${path} ${language} ${cookie}` : `${path} ${language}`);

/**
 * Put the requests in piles. All in one pile get the page that was made for the first of them.
 * Paths in `unkept` are never stored, so those requests all go to the origin.
 */
export function pile(key, unkept = []) {
  const piles = new Map();
  for (const request of REQUESTS) {
    const isKept = !unkept.includes(request.path);
    const name = isKept ? key.map((part) => request[part]).join(' ') : `${request.reader} alone`;
    if (!piles.has(name)) piles.set(name, { name, isKept, page: pageFor(request), first: request, readers: [] });
    const mine = piles.get(name);
    mine.readers.push({ request, isRight: pageFor(request) === mine.page });
  }
  const all = [...piles.values()];
  const wrong = all.flatMap(({ first, readers }) => readers.filter(({ isRight }) => !isRight).map(({ request }) => ({ request, first })));
  return { piles: all, asked: all.length, wrong, leak: wrong.find(({ first }) => first.path === '/account') ?? null };
}
