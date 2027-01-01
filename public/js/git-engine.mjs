/**
 * A small Git for the lab of the Git course. It makes the same objects as the real one, and gives them the same names, so
 * everything in the lab can be checked in a terminal. No page code.
 */

/* ---------- Names ---------- */

const bytesOf = (text) => new TextEncoder().encode(text);
const turn = (word, by) => (word << by) | (word >>> (32 - by));

/** The hash function that Git uses by default, for short messages. */
export function sha1(message) {
  const length = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(length);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(length - 4, message.length * 8);
  const state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Int32Array(80);
  for (let block = 0; block < length; block += 64) {
    for (let i = 0; i < 80; i += 1) w[i] = i < 16 ? view.getInt32(block + i * 4) : turn(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, b, c, d, e] = state;
    for (let i = 0; i < 80; i += 1) {
      const [mix, add] =
        i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      [a, b, c, d, e] = [(turn(a, 5) + mix + e + add + w[i]) | 0, a, turn(b, 30), c, d];
    }
    [a, b, c, d, e].forEach((word, i) => {
      state[i] = (state[i] + word) | 0;
    });
  }
  const out = new Uint8Array(20);
  state.forEach((word, i) => new DataView(out.buffer).setInt32(i * 4, word));
  return out;
}

export const toHex = (bytes) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
export const fromHex = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
export const short = (id) => id.slice(0, 7);

const joined = (...parts) => Uint8Array.from(parts.flatMap((part) => [...part]));
const nameOf = (type, content) => toHex(sha1(joined(bytesOf(`${type} ${content.length}\0`), content)));

/* ---------- Objects ---------- */

export const blobOf = (text) => ({ type: 'blob', text, id: nameOf('blob', bytesOf(text)) });

/** The tree for some files, such as { 'menu.txt': 'Soup $6\n', 'css/site.css': '…' }. Each entry holds its own object. */
export function treeOf(files) {
  const inside = new Map();
  for (const [path, text] of Object.entries(files)) {
    const [name, ...rest] = path.split('/');
    if (!rest.length) inside.set(name, text);
    else inside.set(name, { ...inside.get(name), [rest.join('/')]: text });
  }
  const entries = [...inside].map(([name, held]) => ({ name, object: typeof held === 'string' ? blobOf(held) : treeOf(held) }));
  const order = ({ name, object }) => (object.type === 'tree' ? `${name}/` : name);
  entries.sort((a, b) => (order(a) < order(b) ? -1 : 1));
  const content = joined(...entries.flatMap(({ name, object }) => [bytesOf(`${object.type === 'tree' ? '40000' : '100644'} ${name}\0`), fromHex(object.id)]));
  return { type: 'tree', entries, id: nameOf('tree', content) };
}

const WHO = 'Ada <ada@example.com>';

/** `wrote` and `made` are the two times in a commit, in seconds: a copy keeps the first, and gets a new second one. */
export function commitOf({ files, parents = [], message, wrote, made = wrote }) {
  const tree = treeOf(files);
  const lines = [`tree ${tree.id}`, ...parents.map((id) => `parent ${id}`), `author ${WHO} ${wrote} +0000`, `committer ${WHO} ${made} +0000`, '', message, ''];
  return { type: 'commit', tree: tree.id, files, parents, message, wrote, made, id: nameOf('commit', bytesOf(lines.join('\n'))) };
}

/* ---------- A history, and the names that lead into it ---------- */

const START = 1767603600; // January 5, 2026, 9:00 in the morning
const MINUTE = 60;

export const empty = () => ({ commits: {}, refs: {}, clock: START });

const withCommit = (repo, { change, ...rest }) => {
  const files = { ...(repo.commits[rest.parents?.[0]]?.files ?? {}), ...change };
  for (const [path, text] of Object.entries(files)) if (text === null) delete files[path];
  const commit = commitOf({ wrote: repo.clock, made: repo.clock, ...rest, files });
  return { repo: { ...repo, clock: repo.clock + MINUTE, commits: { ...repo.commits, [commit.id]: commit } }, commit };
};

export const point = (repo, ref, id) => ({ ...repo, refs: { ...repo.refs, [ref]: id } });

/** A new commit on a branch. `change` holds new texts by path, and null for a file that goes. */
export function commitTo(repo, ref, message, change, parent = repo.refs[ref]) {
  const { repo: next, commit } = withCommit(repo, { parents: parent ? [parent] : [], message, change });
  return point(next, ref, commit.id);
}

/** Everything that can be reached from `starts`, by going from each commit to its parents. */
export function reach(repo, starts = Object.values(repo.refs)) {
  const seen = new Set();
  const left = [...starts];
  while (left.length) {
    const id = left.pop();
    if (seen.has(id) || !repo.commits[id]) continue;
    seen.add(id);
    left.push(...repo.commits[id].parents);
  }
  return seen;
}

/** What one commit changed, compared with the first of its parents. */
export function changeOf(repo, id, from = repo.commits[id].parents[0]) {
  const [before, after] = [repo.commits[from]?.files ?? {}, repo.commits[id].files];
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  return Object.fromEntries([...paths].filter((path) => before[path] !== after[path]).map((path) => [path, after[path] ?? null]));
}

/** The newest commit that both can reach. */
export function baseOf(repo, one, two) {
  const shared = [...reach(repo, [one])].filter((id) => reach(repo, [two]).has(id));
  return shared.sort((a, b) => repo.commits[b].made - repo.commits[a].made)[0];
}

/** The first path that `onto` holds in a form that the change doesn't expect. Git stops there, and asks. */
const clashOf = (repo, change, before, onto) =>
  Object.entries(change).find(([path, text]) => {
    const [was, is] = [before, onto].map((id) => repo.commits[id]?.files[path] ?? null);
    return is !== was && is !== text;
  })?.[0];

/** Bring commit `from` into branch `into`. If the branch has nothing of its own, it only moves ahead. */
export function merge(repo, from, into) {
  const tip = repo.refs[into];
  if (reach(repo, [tip]).has(from)) return { repo, why: 'has-it', made: [] };
  if (reach(repo, [from]).has(tip)) return { repo: point(repo, into, from), why: 'moved', made: [] };
  const base = baseOf(repo, tip, from);
  const change = changeOf(repo, from, base);
  const clash = clashOf(repo, change, base, tip);
  if (clash) return { repo, why: 'conflict', clash, made: [] };
  const { repo: next, commit } = withCommit(repo, { parents: [tip, from], message: `Merge into ${into}`, change });
  return { repo: point(next, into, commit.id), why: 'tied', made: [commit.id] };
}

/** The branch whose history goes through a commit in a straight line, with the commits from there to its end. */
function lineFrom(repo, first) {
  for (const [ref, tip] of Object.entries(repo.refs)) {
    const line = [];
    for (let id = tip; id; [id] = repo.commits[id].parents) {
      if (repo.commits[id].parents.length > 1) break;
      line.unshift(id);
      if (id === first) return { ref, line };
    }
  }
  return null;
}

/**
 * Put a commit, and all that come after it on its branch, on top of `onto`. They are copies, since another parent makes
 * another name. Copies that would change nothing are left out, as Git does.
 */
export function rebase(repo, first, onto, ref = null) {
  const found = ref ? lineFrom({ ...repo, refs: { [ref]: repo.refs[ref] } }, first) : lineFrom(repo, first);
  if (!found) return { repo, why: 'no-branch', made: [] };
  if (found.line.includes(onto)) return { repo, why: 'itself', made: [] };
  if (repo.commits[first].parents[0] === onto) return { repo, why: 'there', made: [] };
  let next = repo;
  let tip = onto;
  const made = [];
  const dropped = [];
  for (const id of found.line) {
    const { message, wrote } = repo.commits[id];
    const change = changeOf(repo, id);
    const clash = clashOf(next, change, repo.commits[id].parents[0], tip);
    if (clash) return { repo, why: 'conflict', clash, at: id, made: [] };
    const isSame = Object.entries(change).every(([path, text]) => (next.commits[tip].files[path] ?? null) === text);
    if (isSame) {
      dropped.push(id);
      continue;
    }
    const step = withCommit(next, { parents: [tip], message, change, wrote });
    next = step.repo;
    tip = step.commit.id;
    made.push(tip);
  }
  return { repo: point(next, found.ref, tip), why: 'copied', ref: found.ref, line: found.line, made, dropped };
}

/** Take one commit out of a branch: what came after it is copied onto what came before. */
export function leaveOut(repo, id, ref) {
  const found = lineFrom({ ...repo, refs: { [ref]: repo.refs[ref] } }, id);
  const [before] = repo.commits[id].parents;
  if (!found) return { repo, why: 'no-branch', made: [] };
  if (!before) return { repo, why: 'first', made: [] };
  if (found.line.length === 1) return { repo: point(repo, ref, before), why: 'copied', ref, line: [], made: [], dropped: [] };
  return rebase(repo, found.line[1], before, ref);
}

/** Throw away every commit that no name leads to. */
export function sweep(repo) {
  const kept = reach(repo);
  return { ...repo, commits: Object.fromEntries(Object.entries(repo.commits).filter(([id]) => kept.has(id))) };
}

/* ---------- What the lab starts with ---------- */

export const WORDS = ['Soup', 'Stew', 'Cake'];
export const MENU = { word: 0, price: 6 };
export const WANTED = { word: 1, price: 3 };
export const menuText = ({ word, price }) => `${WORDS[word]} $${price}\n`;

export const SITE = {
  'css/print.css': 'body { color: black }\n',
  'css/site.css': 'body { color: brown }\n',
  'img/logo.svg': '<svg></svg>\n',
  'menu.txt': 'Soup $6\n',
};
export const NEW_STYLE = 'body { color: green }\n';

/** Two branches that began at the same commit, and a `main` that has neither. */
export function twoBranches() {
  let repo = commitTo(empty(), 'main', 'Add the menu', { 'menu.txt': 'Soup $6\n' });
  repo = commitTo(repo, 'main', 'Add the hours', { 'hours.txt': '9 to 5\n' });
  const { main } = repo.refs;
  repo = commitTo(repo, 'tea', 'Add tea', { 'tea.txt': 'Tea $2\n' }, main);
  repo = commitTo(repo, 'tea', 'Raise the tea price', { 'tea.txt': 'Tea $3\n' });
  repo = commitTo(repo, 'soup', 'Cheaper soup', { 'menu.txt': 'Soup $5\n' }, main);
  return commitTo(repo, 'soup', 'Add bread', { 'bread.txt': 'Bread $1\n' });
}

/** A `main` that was moved back by two commits. The log says where it was before. */
export function afterReset() {
  let repo = commitTo(empty(), 'main', 'Add the menu', { 'menu.txt': 'Soup $6\n' });
  const log = [];
  const note = (what) => log.unshift({ id: repo.refs.main, what });
  repo = commitTo(repo, 'old', 'Try blue', { 'style.css': 'blue\n' }, repo.refs.main);
  repo = commitTo(repo, 'main', 'Add the hours', { 'hours.txt': '9 to 5\n' });
  note('commit: Add the hours');
  const safe = repo.refs.main;
  repo = commitTo(repo, 'main', 'Add tea', { 'tea.txt': 'Tea $2\n' });
  note('commit: Add tea');
  const tea = repo.refs.main;
  repo = commitTo(repo, 'main', 'Add cake', { 'cake.txt': 'Cake $4\n' });
  note('commit: Add cake');
  const draft = repo.refs.main;
  repo = commitTo(repo, 'main', 'Add cake', { 'cake.txt': 'Cake $5\n' }, tea);
  note('commit (amend): Add cake');
  const lost = repo.refs.main;
  repo = point(repo, 'main', safe);
  note('reset: moving to HEAD~2');
  const { old, ...refs } = repo.refs;
  return { repo: { ...repo, refs }, log, lost, draft, tea, old };
}

export const SECRET = '.env';

/** A key that was added by mistake, and deleted two commits later. A tag still leads to the time in between. */
export function leakedKey() {
  let repo = commitTo(empty(), 'main', 'Add the menu', { 'menu.txt': 'Soup $6\n' });
  repo = commitTo(repo, 'main', 'Add the settings', { [SECRET]: 'KEY=sk-123\n' });
  repo = commitTo(repo, 'main', 'Raise the price', { 'menu.txt': 'Soup $8\n' });
  repo = point(repo, 'v1', repo.refs.main);
  return commitTo(repo, 'main', 'Delete the settings', { [SECRET]: null });
}
export const hasSecret = ({ files }) => SECRET in files;
