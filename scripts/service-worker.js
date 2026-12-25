/*
 * Keeps a full copy of the site on the device, so it opens with no connection.
 * The build fills in the file list and writes the result as sw.js.
 *
 * Each file is saved under the hash of its contents. An update therefore downloads only what changed,
 * and the version in use stays complete until the new one takes over.
 */
const CACHE = 'alchemists-codex';
const FILES = new Map(__FILES__);
const SCOPE = self.registration.scope;

const addressOf = (path) => new URL(path.split('/').map(encodeURIComponent).join('/'), SCOPE).href;
const savedAs = (path) => `${addressOf(path)}?saved=${encodeURIComponent(FILES.get(path))}`;

/** Download one file. The browser rejects it unless its contents match the hash. */
function download(path) {
  const options = { cache: 'no-cache', integrity: FILES.get(path) };
  // Right after a release, a server can still hand out the previous version. Its own address gets past that.
  return fetch(addressOf(path), options).catch(() => fetch(savedAs(path), options));
}

/** Save every file that isn't saved yet. Rejects if any is still missing, but keeps the ones that arrived. */
async function saveMissingFiles() {
  const cache = await caches.open(CACHE);
  const results = await Promise.allSettled(
    [...FILES.keys()].map(async (path) => {
      if (await cache.match(savedAs(path))) return;
      await cache.put(savedAs(path), await download(path));
    })
  );
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

async function removeOldFiles() {
  const cache = await caches.open(CACHE);
  const current = new Set([...FILES.keys()].map(savedAs));
  for (const request of await cache.keys()) {
    if (!current.has(request.url)) await cache.delete(request);
  }
}

/** The saved file a request is for, or undefined if it isn't one of ours. */
function findPath(url) {
  const { origin, pathname } = new URL(url);
  if (!`${origin}${pathname}`.startsWith(SCOPE)) return undefined;
  try {
    const path = decodeURIComponent(`${origin}${pathname}`.slice(SCOPE.length)).replace(/(^|\/)$/, '$1index.html');
    return FILES.has(path) ? path : undefined;
  } catch {
    return undefined; // Not a valid address.
  }
}

self.addEventListener('install', (event) => event.waitUntil(saveMissingFiles()));

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldFiles().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const path = request.method === 'GET' ? findPath(request.url) : undefined;
  if (!path) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(savedAs(path)))
      .then((saved) => saved || fetch(request))
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
  if (event.data === 'check') {
    const reply = (isSaved) => event.ports[0].postMessage(isSaved);
    event.waitUntil(saveMissingFiles().then(() => reply(true), () => reply(false)));
  }
});
