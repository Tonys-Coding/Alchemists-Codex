/** Databases, lesson 6: walk down a B-tree, follow its leaves, and make it grow. */
import { BPlusTree } from './database-engine.mjs?v=2';
import { showIf, sprite } from './lab-pieces.mjs?v=4';
import { backRoom, group, label, makeStage, onTap, pause, shape } from './lab-scene.mjs?v=2';

/* An index on nine leaves, for finding things. */
const LEAVES = [[12, 47, 81], [104, 133, 178], [219, 246, 290], [305, 338, 371], [408, 431, 476], [502, 519, 560], [607, 655, 688], [703, 742, 788], [811, 850, 894]];
const FIND = [742, 219];
const RANGE = [431, 560];

function readyTree() {
  let id = 0;
  const node = (keys, children) => ({ id: (id += 1), leaf: !children, keys, children });
  const leaves = LEAVES.map((keys) => node(keys));
  leaves.forEach((leaf, i) => {
    leaf.next = leaves[i + 1] || null;
  });
  return node([300, 600], [node([100, 200], leaves.slice(0, 3)), node([400, 500], leaves.slice(3, 6)), node([700, 800], leaves.slice(6))]);
}
const levelsOf = (root) => {
  const levels = [];
  for (let row = [root]; row.length; row = row.flatMap((node) => node.children || [])) levels.push(row);
  return levels;
};
const wayDown = (node, key) => node.children[node.keys.filter((sign) => key >= sign).length];

const SPACE = 340;
const LEAF_TOP = { 2: 204, 3: 212 };

/** Where every page of a tree goes: leaves side by side at the bottom, and each page above the middle of its children. */
function places(root) {
  const levels = levelsOf(root);
  const at = new Map();
  const leaves = levels.at(-1);
  const step = SPACE / Math.max(leaves.length, 5);
  leaves.forEach((leaf, i) => at.set(leaf.id, [180 + (i - (leaves.length - 1) / 2) * step, LEAF_TOP[levels.length]]));
  levels.slice(0, -1).reverse().forEach((row, up) => {
    for (const node of row) {
      const xs = node.children.map((child) => at.get(child.id)[0]);
      at.set(node.id, [(xs[0] + xs.at(-1)) / 2, LEAF_TOP[levels.length] - 84 - up * 66]);
    }
  });
  return { at, levels, step };
}

function build(room) {
  const stage = makeStage({ height: 326, name: 'A B-tree: the root on top, branches below it, and leaves at the bottom' });
  const lines = group({ 'aria-hidden': 'true' });
  const layer = group({});
  const plaque = label('', 180, 20, { class: 's-label' });
  const newCard = group({ class: 's-card' }, shape('rect', { x: -46, y: -15, width: 92, height: 30, class: 'tag-paper is-lit' }), label('', 0, 5, { class: 's-ink is-strong' }));
  const incoming = sprite(newCard, 180, 48);
  stage.append(backRoom({ height: 326, light: [180, 90, 210] }), lines, layer, newCard, plaque);
  room.stage.append(stage);

  let nodes = new Map(); // id -> its picture
  let root;
  let capacity;

  function drawNode(node, step) {
    const el = group({});
    const width = node.leaf ? Math.min(44, step - 3) : 26 + node.keys.length * 30;
    const height = node.leaf ? 12 + capacity * 19 : 30;
    const sheet = shape('rect', { x: -width / 2, y: node.leaf ? 0 : -15, width, height, class: 'tag-paper' });
    el.append(sheet);
    if (node.leaf) node.keys.forEach((key, i) => el.append(label(key, 0, 20 + i * 19, { class: 's-ink', 'data-number': key })));
    else {
      node.keys.forEach((key, i) => {
        const x = (i - (node.keys.length - 1) / 2) * 30;
        el.append(shape('rect', { x: x - 14, y: -11, width: 28, height: 22, class: 'signpost' }), label(key, x, 4.5, { class: 's-ink is-strong' }));
      });
    }
    return el;
  }

  /** Draw the tree as it is now. Pages that were there before move to their new places. */
  function showTree(from = {}) {
    const { at, levels, step } = places(root);
    const before = nodes;
    nodes = new Map();
    layer.replaceChildren();
    const moves = levels.flat().map((node) => {
      const el = drawNode(node, step);
      const old = before.get(node.id) || before.get(from[node.id]);
      const picture = { node, el, ...sprite(el, ...(old ? [old.home[0], old.home[1]] : at.get(node.id))), home: at.get(node.id) };
      onTap(el, '', () => press(node));
      layer.append(el);
      nodes.set(node.id, picture);
      return picture.to(...picture.home, 380);
    });
    lines.replaceChildren(
      ...levels.slice(0, -1).flat().flatMap((node) =>
        node.children.map((child, i) => {
          const [x, y] = at.get(node.id);
          const [left, top] = at.get(child.id);
          return shape('path', { d: `M${x + (i - node.keys.length / 2) * 30} ${y + 15}L${left} ${top - (child.leaf ? 0 : 15)}`, class: 'tree-line', 'data-to': child.id });
        })
      ),
      ...levels.at(-1).slice(0, -1).map((leaf, i) => {
        const y = at.get(leaf.id)[1] + 8 + capacity * 19;
        return shape('path', { d: `M${at.get(leaf.id)[0] + 8} ${y + 9}h${step - 16}`, class: 'leaf-link' });
      })
    );
    names();
    return Promise.all(moves);
  }

  function names() {
    for (const { node, el } of nodes.values()) {
      const kind = node === root ? 'Root' : node.leaf ? 'Leaf' : 'Branch';
      const isHidden = el.classList.contains('is-closed');
      el.setAttribute('aria-label', isHidden ? `${kind} page, not read yet` : `${kind} page with ${node.keys.join(', ')}`);
    }
  }

  /* ---------- Tasks 1 and 2: finding ---------- */

  let target;
  let here; // the page being looked at
  let pagesRead;
  let found;
  let isBusy = false;

  function begin(key) {
    target = key;
    here = null;
    pagesRead = 0;
    for (const { el } of nodes.values()) el.classList.add('is-closed');
    for (const el of nodes.values()) el.el.classList.remove('is-here', 'is-done');
    for (const line of lines.querySelectorAll('.is-taken')) line.classList.remove('is-taken');
    for (const text of layer.querySelectorAll('.is-found')) text.classList.remove('is-found');
    names();
    count();
  }

  function count() {
    const goal = room.task() === 1 ? `Orders ${RANGE[0]} to ${RANGE[1]}` : `Order ${target}`;
    plaque.textContent = `${goal}: ${pagesRead} ${pagesRead === 1 ? 'page' : 'pages'} read`;
  }

  function open(node) {
    nodes.get(here?.id)?.el.classList.remove('is-here');
    lines.querySelector(`[data-to="${node.id}"]`)?.classList.add('is-taken');
    here = node;
    pagesRead += 1;
    nodes.get(node.id).el.classList.remove('is-closed');
    nodes.get(node.id).el.classList.add('is-here');
    room.sound('scroll');
    names();
    count();
  }

  /** Say why a page isn't the next one. */
  function explain(node) {
    if (!here) {
      room.say('Every search begins at the root, the page at the top.');
      return;
    }
    if (!here.leaf && here.children.includes(node)) {
      const i = here.children.indexOf(node);
      const [low, high] = [here.keys[i - 1], here.keys[i]];
      room.say(`Below that arrow are orders ${low === undefined ? `under ${high}` : high === undefined ? `from ${low} up` : `from ${low} up to ${high}`}. You’re looking for ${target}.`, 'is-bad');
      room.sound('crack');
      return;
    }
    room.say(here.leaf ? 'You’re at a leaf already. The next page is to its right.' : 'There is no arrow to that page from here. Read the signposts and follow one arrow down.');
  }

  function press(node) {
    if (isBusy) return;
    if (room.task() === 2) {
      insert(node);
      return;
    }
    if (!here ? node !== root : here.leaf || wayDown(here, target) !== node) {
      if (room.task() === 1 && here?.leaf && node === here.next) walkOn(node);
      else explain(node);
      return;
    }
    open(node);
    if (!node.leaf) {
      room.say(`This page has signposts: ${node.keys.join(' and ')}. Where does ${target} belong? Tap that page.`);
      return;
    }
    if (room.task() === 1) {
      mark(node);
      room.say(`Order ${target} is here. The range goes up to ${RANGE[1]}, and the leaves are linked. Don’t start again at the top. Go to the right.`);
      return;
    }
    layer.querySelectorAll(`[data-number="${target}"]`).forEach((text) => text.classList.add('is-found'));
    found += 1;
    if (found < FIND.length) {
      room.say(`Found, with ${pagesRead} pages instead of all ${LEAVES.length} leaves. Next to it is the row’s address. Now find order ${FIND[found]}.`, 'is-good');
      isBusy = true;
      pause(1400).then(() => {
        isBusy = false;
        if (room.task() === 0 && here?.leaf) begin(FIND[found]);
      });
      return;
    }
    room.reach(0);
    room.say('Three pages again. It’s always three, whichever order you look for. With hundreds of signposts on each page, three levels are enough for millions of orders.', 'is-good');
  }

  const mark = (leaf) => leaf.keys.filter((key) => key >= RANGE[0] && key <= RANGE[1]).forEach((key) => layer.querySelector(`[data-number="${key}"]`).classList.add('is-found'));

  function walkOn(node) {
    open(node);
    mark(node);
    if (node.keys.at(-1) < RANGE[1]) {
      room.say('More of them. Keep going.');
      return;
    }
    room.reach(1);
    room.say(`Done, with ${pagesRead} pages. You walked down once and then read on. The orders even came out sorted, without any sorting.`, 'is-good');
  }

  /* ---------- Task 3: growing ---------- */

  const START = [110, 150, 210, 240, 270, 330, 360];
  const QUEUE = [285, 255, 130, 345, 390, 300];
  let queue;
  let tree;

  function offer() {
    const key = queue[0];
    showIf(newCard, room.task() === 2 && key !== undefined);
    if (key === undefined) return;
    newCard.lastChild.textContent = `order ${key}`;
    incoming.jump(180, 48);
  }

  async function insert(node) {
    const key = queue[0];
    if (key === undefined) return;
    if (!node.leaf) {
      room.say('New orders go into a leaf. The pages above only hold signposts.');
      return;
    }
    const { leaf } = tree.find(key);
    if (leaf !== node) {
      room.sound('crack');
      room.say(`Follow the signposts: ${root.keys.join(', ')}. Where would you look for ${key}? That is where it has to go.`, 'is-bad');
      return;
    }
    isBusy = true;
    const picture = nodes.get(node.id);
    await incoming.to(picture.home[0], picture.home[1] + 40, 300);
    queue.shift();
    const { splits: pages } = tree.insert(key);
    root = tree.root;
    const from = {};
    pages.forEach((id, i) => {
      if (i % 2) from[id] = pages[i - 1];
    });
    showIf(newCard, false);
    await showTree(from);
    isBusy = false;
    offer();
    const rest = queue.length ? '' : ' That was the last one.';
    if (!pages.length) {
      room.sound('seal');
      room.say(`${key} is in its place. ${tree.find(key).leaf.keys.length === capacity ? 'This page is full now.' : 'There was room.'}${rest}`);
      return;
    }
    room.sound('confirm');
    room.reach(2);
    room.say(`The page was full, so it split in two, and a new signpost went up to the root. One new row cost three written pages. If the root ever gets too full, it splits as well, and the tree gets one level taller.${rest}`, 'is-good');
  }

  room.onTask = (task) => {
    nodes = new Map();
    showIf(newCard, task === 2);
    if (task < 2) {
      root = readyTree();
      capacity = 3;
      showTree();
      found = 0;
      begin(task ? RANGE[0] : FIND[0]);
      room.say(task ? `Read every order from ${RANGE[0]} to ${RANGE[1]}. Begin at the root and find the first one.` : `Find order ${FIND[0]}. All pages are still closed. Begin with the root, at the top.`);
      return;
    }
    capacity = 4;
    tree = new BPlusTree(capacity);
    for (const key of START) tree.insert(key);
    root = tree.root;
    queue = [...QUEUE];
    plaque.textContent = 'Four orders fit on a leaf';
    showTree();
    offer();
    room.say(`A new order has arrived: ${QUEUE[0]}. Tap the leaf where it belongs.`);
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    { transform: 'translate(0 -4)' },
    shape('path', { d: 'M0 -26L-38 26M0 -26V26M0 -26L38 26', class: 'tree-line is-taken' }),
    shape('rect', { x: -24, y: -40, width: 48, height: 24, class: 'tag-paper' }),
    ...[-38, 0, 38].map((x) => shape('rect', { x: x - 14, y: 12, width: 28, height: 32, class: 'tag-paper' })),
    shape('path', { d: 'M-14 -28h28M-46 22h16M-46 32h16M-8 22h16M-8 32h16M30 22h16M30 32h16', class: 'tool-lines' })
  );

export const treeLab = {
  title: 'Inside a B-tree',
  invite: 'Find orders by following signposts, read a whole range, and add new orders until a page is too full.',
  emblem,
  goals: ['Find two orders by following the signposts', `Read every order from ${RANGE[0]} to ${RANGE[1]}`, 'Add new orders until a page splits'],
  build,
};
