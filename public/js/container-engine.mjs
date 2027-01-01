/**
 * A very small model of images and containers for the Containers and Docker course: it builds with a cache, looks down
 * through layers, and lets containers write. Times and sizes are made up, but their proportions are typical.
 */

/* ---------- Building, with a cache ---------- */

/** The lines of the lab's Dockerfile. `copies` are the files a line brings in, and `needs` one it can't do without. */
export const LINES = {
  base: { text: 'FROM node:26-slim', seconds: 9 },
  list: { text: 'COPY package*.json ./', copies: ['package.json'], seconds: 0.1 },
  packages: { text: 'RUN npm ci', needs: 'package.json', seconds: 40 },
  code: { text: 'COPY . .', copies: ['package.json', 'server.js'], seconds: 0.3 },
};

/**
 * Build the lines in `order`. `files` has a version for each file, and `cache` the keys of all layers built so far.
 * A layer's key contains the key of the layer below it, so the first new one makes all the others new as well.
 */
export function build(order, files, cache = new Set()) {
  const steps = [];
  const inside = new Set();
  let below = '';
  for (const id of order) {
    const { copies = [], needs, seconds } = LINES[id];
    if (needs && !inside.has(needs)) return { steps, seconds: total(steps), stoppedAt: id, starts: false };
    const key = `${below}/${[id, ...copies.map((name) => `${name}@${files[name]}`)].join(' ')}`;
    const isCached = cache.has(key);
    steps.push({ id, key, isCached, seconds: isCached ? 0 : seconds });
    copies.forEach((name) => inside.add(name));
    below = key;
  }
  return { steps, seconds: total(steps), stoppedAt: null, starts: order.includes('packages') && order.includes('code') };
}

const total = (steps) => steps.reduce((sum, { seconds }) => sum + seconds, 0);

/* ---------- Looking down through the layers ---------- */

/** An image, from the bottom up. A file that is null is a note that says "not here". */
export const IMAGE = [
  { line: 'FROM node', files: { node: 'version 26' } },
  { line: 'RUN npm ci', files: { node_modules: '212 packages' } },
  { line: 'COPY . .', files: { 'server.js': 'the code', 'menu.json': 'Soup $5', '.env': 'API_KEY' } },
  { line: 'COPY winter/ .', files: { 'menu.json': 'Soup $6' } },
  { line: 'RUN rm .env', files: { '.env': null } },
];

/** The uppermost layer that says anything about `name`, or -1. */
export const layerOf = (layers, name) => layers.findLastIndex(({ files }) => name in files);

/** What a container gets when it opens `name`. Nothing, if the file isn't there or was deleted further up. */
export const read = (layers, name) => layers[layerOf(layers, name)]?.files[name] ?? null;

/** All the layers that hold a file of this name, whether a container can see it or not. */
export const layersWith = (layers, name) => layers.flatMap(({ files }, i) => (files[name] ? [i] : []));

/* ---------- Two stages: what goes into the final image? ---------- */

export const SLIM = 230; // megabytes of node:26-slim
export const LIMIT = 300;

export const GOODS = {
  tools: { names: ['compilers'], size: 870 },
  dev: { names: ['dev packages'], size: 260 },
  run: { names: ['express', 'pg'], size: 60 },
  dist: { names: ['dist/'], size: 3 },
  src: { names: ['src/'], size: 2 },
};

export const weigh = (taken) => [...taken].reduce((sum, id) => sum + GOODS[id].size, SLIM);

/** What Node.js says when the container starts `dist/server.js`, or null if it runs. */
export function complaint(taken) {
  const has = new Set(taken);
  if (!has.has('dist')) return 'Cannot find module ‘/app/dist/server.js’';
  if (!has.has('run')) return 'Cannot find package ‘express’';
  return null;
}

/* ---------- Containers: one image, and a layer for each ---------- */

/** A new container: nothing but an empty layer on top of `image`. */
export const start = (image) => ({ image, own: { files: {} } });
export const readIn = ({ image, own }, name) => read([...image, own], name);
/** Writing never touches the image. The container's own layer gets a changed copy. */
export const writeIn = ({ image, own }, name, text) => ({ image, own: { files: { ...own.files, [name]: text } } });
export const hasWritten = ({ own }) => Object.keys(own.files).length > 0;
