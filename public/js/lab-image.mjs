/**
 * Containers and Docker, lesson 2: an image, from the Dockerfile to running containers. The learner builds it with a
 * cache, and tilts a stack of glass to see what its layers hide. The second half is in lab-running.mjs.
 */
import { IMAGE, LINES, build, layerOf, read } from './container-engine.mjs?v=1';
import { runningScene, stagesScene } from './lab-running.mjs?v=2';
import { showIf } from './lab-pieces.mjs?v=3';
import { asButton, backRoom, between, clamp, easeInOut, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 392;
const radians = (degrees) => (degrees * Math.PI) / 180;
const rise = (t, from, to) => easeInOut(clamp((t - from) / (to - from), 0, 1));
const time = (seconds) => `${seconds && seconds < 1 ? seconds.toFixed(1) : Math.round(seconds)} s`;
const atLeft = (text, x, y, look = 's-small') => label(text, x, y, { class: look, 'text-anchor': 'start' });
const atRight = (text, x, y, look = 's-small') => label(text, x, y, { class: look, 'text-anchor': 'end' });

/* ---------- Task 1: a Dockerfile whose lines can be moved, and the layers it builds ---------- */

const ROW = { x: 14, y: 14, width: 332, height: 29, step: 33 };
const PLATE = { x: 104, y: 356, reach: 84, lean: 23, thick: 8, step: 35 };
const HOLDS = { base: 'Node.js', list: 'package.json', packages: 'node_modules', code: 'your code' };
const END = 'end'; // the dashed line, and lines below it aren't used

function buildScene(room, stage) {
  let order = ['base', 'code', 'packages', END, 'list'];
  const files = { 'package.json': 1, 'server.js': 1 };
  const cache = new Set();
  const changed = new Set();
  let held = null;
  let isBusy = false;
  let lastOrder = '';
  let move = 0;
  let shown = []; // the plates on the stack: { step, el, state }

  const inUse = () => order.slice(0, order.indexOf(END));
  const rowY = (i) => ROW.y + i * ROW.step;

  /* The rows. */
  const rows = new Map(
    order.map((id) => {
      if (id === END) {
        const el = group({ class: 'pane-end' }, shape('path', { d: `M${ROW.x} 14h92M${ROW.x + 240} 14h92` }), label('not used', 180, 18, { class: 's-small' }));
        return [id, { id, el, y: 0 }];
      }
      const note = atRight('', ROW.width - 12, 19, 's-small');
      const el = group(
        { class: 'pane-row', 'data-line': id },
        shape('rect', { width: ROW.width, height: ROW.height, class: 'pane-board' }),
        shape('rect', { x: 1, y: 1, width: 24, height: ROW.height - 2, class: `pane-tone is-${id}` }),
        id === 'base' ? null : shape('path', { d: 'M8 9.500h10M8 14.500h10M8 19.500h10', class: 'pane-grip' }),
        atLeft(LINES[id].text, 35, 19, 'pane-code'),
        note
      );
      if (id !== 'base') makeMovable(id, el);
      return [id, { id, el, note, y: 0 }];
    })
  );
  const clock = atRight('', 346, 214, 's-big');
  const stack = group({});
  const scene = group(
    {},
    shape('rect', { x: 6, y: 6, width: 348, height: ROW.step * 5 + 12, class: 'pane-sheet' }),
    ...[...rows.values()].map(({ el }) => el),
    atLeft('the last build took', 14, 212),
    clock,
    stack
  );
  stage.append(scene);

  const put = (row, y) => {
    row.y = y;
    set(row.el, { transform: `translate(${row.id === END ? 0 : ROW.x} ${y.toFixed(1)})` });
  };

  /** Everything that isn't in someone's hand slides to its place. */
  function settle(ms = 170) {
    move += 1;
    const mine = move;
    const from = new Map([...rows].map(([id, { y }]) => [id, y]));
    order.forEach((id, i) => {
      const row = rows.get(id);
      const isUsed = i < order.indexOf(END);
      row.el.classList.toggle('is-unused', id !== END && !isUsed);
      if (row.note) row.el.setAttribute('aria-label', `${LINES[id].text}. ${isUsed ? `Line ${i + 1}` : 'Not used'}. Move it with the arrow keys.`);
    });
    return glide(ms, (t) => {
      if (mine !== move) return;
      order.forEach((id, i) => id !== held && put(rows.get(id), between(from.get(id), rowY(i), t)));
    });
  }

  function shift(id, to) {
    const from = order.indexOf(id);
    if (to === from || to < 1 || to >= order.length) return false;
    order.splice(from, 1);
    order.splice(to, 0, id);
    note();
    settle();
    room.sound('tick');
    return true;
  }

  function makeMovable(id, el) {
    set(el, { tabindex: 0, role: 'button' });
    el.addEventListener('keydown', (event) => {
      const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!by) return;
      event.preventDefault();
      if (!isBusy && shift(id, order.indexOf(id) + by)) tellOrder();
    });
    let grip = 0;
    let began = '';
    onDrag(stage, el, {
      start: ({ y }) => {
        if (isBusy) return false;
        held = id;
        grip = y - rows.get(id).y;
        began = order.join();
        el.classList.add('is-lifted');
        return true;
      },
      move: ({ y }) => {
        put(rows.get(id), clamp(y - grip, rowY(1) - 6, rowY(order.length - 1) + 6));
        shift(id, clamp(Math.round((rows.get(id).y - ROW.y) / ROW.step), 1, order.length - 1));
      },
      end: () => {
        held = null;
        el.classList.remove('is-lifted');
        settle();
        if (order.join() !== began) tellOrder();
      },
    });
  }

  /** What stands at the right end of a row: how its layer came about, or that its files have changed since. */
  function note(steps = null, stoppedAt = null) {
    for (const [id, row] of rows) {
      if (!row.note) continue;
      const step = steps?.find((item) => item.id === id);
      const isChanged = LINES[id].copies?.some((name) => changed.has(name));
      const [text, look] = id === stoppedAt ? ['stops', 'is-late'] : step ? (step.isCached ? ['cached', 'is-cached'] : [time(step.seconds), 'is-late']) : isChanged ? ['changed', 'is-late'] : ['', ''];
      row.note.textContent = text;
      row.note.setAttribute('class', `s-small pane-note ${look}`);
    }
  }

  /* The stack. */
  const plateY = (i) => PLATE.y - i * PLATE.step;
  function plate({ id }) {
    const { reach, lean, thick } = PLATE;
    const state = atLeft('', 208, 14, 's-tiny');
    return {
      state,
      el: group(
        { class: `pane-plate is-${id}` },
        shape('path', { d: `M${PLATE.x - reach} 0v${thick}l${reach} ${lean}l${reach} -${lean}v-${thick}l-${reach} ${lean}z`, class: 'pane-side' }),
        shape('path', { d: `M${PLATE.x - reach} 0l${reach} -${lean}l${reach} ${lean}l-${reach} ${lean}z`, class: 'pane-top' }),
        atLeft(HOLDS[id], 208, 0),
        state
      ),
    };
  }
  const drop = (el, i, height, seen) => set(el, { transform: `translate(0 ${(plateY(i) - height).toFixed(1)})`, opacity: seen.toFixed(2) });

  async function run() {
    if (isBusy) return;
    isBusy = true;
    buildButton.disabled = true;
    const used = inUse();
    const plan = build(used, files, cache);
    const isNewOrder = lastOrder !== used.join();
    const edits = new Set(changed);
    note([]);
    clock.textContent = time(0);

    // Whatever isn't the same any more comes off, from the first change up.
    const same = shown.findIndex(({ step }, i) => step.key !== plan.steps[i]?.key);
    const off = same < 0 ? [] : shown.splice(same);
    await glide(off.length ? 260 : 0, (t) => off.forEach(({ el }, i) => drop(el, same + i, t * 46, 1 - t)));
    off.forEach(({ el }) => el.remove());

    let spent = 0;
    for (const [i, step] of plan.steps.entries()) {
      const isOld = i < shown.length;
      const item = isOld ? shown[i] : { step, ...plate(step) };
      item.state.textContent = step.isCached ? 'from the cache' : `built, ${time(step.seconds)}`;
      item.state.setAttribute('class', `s-tiny pane-note ${step.isCached ? 'is-cached' : 'is-late'}`);
      if (!isOld) {
        stack.append(item.el);
        shown.push(item);
      }
      const before = spent;
      await glide(step.isCached ? 150 : clamp(step.seconds * 42, 260, 1700), (t) => {
        if (!isOld) drop(item.el, i, (1 - t) * 40, Math.min(1, t * 2));
        clock.textContent = time(before + step.seconds * t);
      }, (t) => t);
      spent += step.seconds;
      cache.add(step.key);
      note(plan.steps.slice(0, i + 1));
      room.sound('tick');
    }
    clock.textContent = plan.stoppedAt ? 'stopped' : time(plan.seconds);
    if (!plan.stoppedAt) {
      changed.clear();
      lastOrder = used.join();
    }
    note(plan.steps, plan.stoppedAt);
    isBusy = false;
    buildButton.disabled = false;
    judge(plan, edits, isNewOrder);
  }

  function judge(plan, edits, isNewOrder) {
    const isCheap = plan.starts && plan.seconds < 5;
    if (plan.stoppedAt) room.say('npm ci stops, because no line before it has brought package.json. Which one could?', 'is-bad');
    else if (!plan.starts) room.say(`It builds, but it can’t start: ${inUse().includes('code') ? 'its packages are' : 'your code is'} missing. That line is below the dashes.`, 'is-bad');
    else if (!plan.seconds) room.say('0 seconds. Nothing has changed, so every layer came from the cache. Edit server.js first.');
    else if (isCheap && edits.has('server.js') && !edits.has('package.json')) {
      room.say(`${time(plan.seconds)}. Only the layer with your code is new. package.json is the same as before, so all packages came from the cache.`, 'is-good');
      room.reach(0);
    } else if (isNewOrder) room.say(`${time(plan.seconds)}. With a new order, everything from the first difference on is new. Now edit server.js, and build once more.`);
    else if (edits.has('package.json')) room.say(`${time(plan.seconds)}. The list of packages has changed, so npm ci had to run again. That’s the time when it should.`);
    else room.say(`${time(plan.seconds)} for one changed file. COPY . . comes before npm ci, so all packages were installed again. Drag the lines into a better order.`, 'is-bad');
  }

  function tellOrder() {
    const used = inUse();
    const [list, packages, code] = ['list', 'packages', 'code'].map((id) => used.indexOf(id));
    if (packages < 0 || code < 0) room.say('Lines below the dashes are left out. The app needs its packages and your code.');
    else if (list >= 0 && list < packages && packages < code) room.say('Now npm ci only depends on package.json. Build it once, edit server.js, and build again.');
    else room.say('Press Build to see what this order does.');
  }

  function edit(name) {
    if (isBusy) return;
    files[name] += 1;
    changed.add(name);
    note();
    room.say(name === 'server.js' ? 'server.js has changed. A line that copies it makes a new layer in the next build.' : 'package.json lists one more package. Both COPY lines would bring it.');
  }

  let buildButton = null;

  // It was built once before, in the order in which most people would write it.
  const first = build(inUse(), files, cache);
  first.steps.forEach((step, i) => {
    cache.add(step.key);
    const item = { step, ...plate(step) };
    shown.push(item);
    stack.append(item.el);
    drop(item.el, i, 0, 1);
  });
  lastOrder = inUse().join();
  clock.textContent = time(first.seconds);
  settle(0);

  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      [, , buildButton] = room.bench.buttons([['Edit server.js', () => edit('server.js')], ['Add a package', () => edit('package.json')], ['Build', run, 'is-main']]);
      if (room.isMet(0)) room.say('Move the lines, change a file, and build.');
      else room.say('Each line makes one layer. Press Edit server.js, then Build, and watch the clock.');
    },
    hide: () => showIf(scene, false),
  };
}

/* ---------- Tasks 2 and 3: five sheets of glass, seen from above or from the side ---------- */

const GLASS = { width: 188, height: 132, step: 58, tile: 88, tall: 38 };
const SLOTS = { 'server.js': [-47, -44], node: [47, -44], '.env': [47, 0], 'menu.json': [-47, 44], node_modules: [47, 44] };
const SIDE = 0.6; // from here on one can see between the sheets
const MENU = 'menu.json';
const SECRET = '.env';
const UPPER = layerOf(IMAGE, MENU);
const LEAK = IMAGE.findIndex(({ files }) => files[SECRET]);

function glassScene(room, stage) {
  let tilt = 0; // 0 from above, 1 from the side
  let picked = null;
  let hasTilted = false;
  let move = 0;

  const tiles = [];
  const sheets = IMAGE.map(({ line, files }, layer) => {
    const flat = group({}, shape('rect', { x: -GLASS.width / 2, y: -GLASS.height / 2, width: GLASS.width, height: GLASS.height, class: 'pane-glass' }), shape('path', { d: 'M-84 30L-40 -56M-70 34L-32 -40', class: 'pane-glint' }));
    const upright = group({});
    for (const [name, text] of Object.entries(files)) {
      const [u, v] = SLOTS[name];
      const tile = shape('rect', { x: u - GLASS.tile / 2, y: v - GLASS.tall / 2, width: GLASS.tile, height: GLASS.tall, class: `pane-tile ${text ? '' : 'is-gone'}` });
      const words = text ? label(text, 0, 15, { class: 's-tiny is-inked' }) : null;
      const title = label(text ? name : `no ${name}`, 0, 4, { class: `s-small pane-name ${text ? 'is-inked' : 'is-gone'}` });
      const signs = group({}, shape('rect', { x: -40, y: -13, width: 80, height: 26, fill: 'transparent' }), title, words);
      const el = group({ class: 'pane-file', 'data-tile': tiles.length }, tile);
      const item = { name, layer, text, u, v, el, tile, signs, title, words };
      tiles.push(item);
      asButton(el, text ? `${name} in the layer of ${line}` : `The note of ${line}: no ${name} here`, () => pick(item));
      signs.dataset.tile = el.dataset.tile;
      flat.append(el);
      upright.append(signs);
    }
    const name = atLeft(line, 8, 0);
    return { layer, flat, upright, name, el: group({}, flat, upright) };
  });
  const beam = shape('path', { class: 'pane-beam' });
  const eye = group({ class: 'pane-eye' }, shape('path', { d: 'M-15 0Q0 -14 15 0Q0 14 -15 0z' }), shape('circle', { r: 5 }));
  const caption = label('', 180, 382, { class: 's-small' });
  const ground = shape('rect', { width: 360, height: HEIGHT, fill: 'transparent' });
  const model = group({}, ground, ...sheets.map(({ el }) => el), ...sheets.map(({ name }) => name), beam, eye, caption);
  const scene = group({}, model);
  stage.append(scene);

  /** Where a point of sheet `layer` is in the picture. */
  function project(u, v, layer) {
    const [yaw, pitch, zoom] = [radians(34 * tilt), radians(90 - 69 * tilt), between(1.52, 1, tilt)];
    const [across, down] = [Math.cos(yaw) * u - Math.sin(yaw) * v, (Math.sin(yaw) * u + Math.cos(yaw) * v) * Math.sin(pitch)];
    return [between(180, 234, tilt) + across * zoom, between(176, 206, tilt) + down * zoom - (layer - 2) * GLASS.step * Math.cos(pitch)];
  }

  function draw() {
    const [isApart, isSplit] = [rise(tilt, 0.1, 0.4), rise(tilt, 0.45, 0.85)];
    for (const { layer, flat, name } of sheets) {
      const [[x, y], [ux, uy], [vx, vy]] = [project(0, 0, layer), project(1, 0, layer), project(0, 1, layer)];
      set(flat, { transform: `matrix(${[ux - x, uy - y, vx - x, vy - y, x, y].map((n) => n.toFixed(4)).join(' ')})` });
      set(name, { y: (y + 5).toFixed(1), opacity: isSplit.toFixed(2) });
    }
    for (const item of tiles) {
      const [x, y] = project(item.u, item.v, item.layer);
      const isCovered = layerOf(IMAGE, item.name) !== item.layer;
      const seen = item.name === SECRET ? isApart : 1;
      set(item.signs, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, opacity: seen.toFixed(2), display: seen < 0.02 ? 'none' : 'inline' });
      set(item.el, { opacity: seen.toFixed(2), display: seen < 0.02 ? 'none' : 'inline', tabindex: tilt < 0.3 && (isCovered || item.name === SECRET) ? -1 : 0 });
      set(item.title, { y: between(-1, 4, isSplit).toFixed(1) });
      if (item.words) set(item.words, { opacity: (1 - isSplit).toFixed(2) });
      item.el.classList.toggle('is-picked', item === picked);
    }
    // The line of sight goes down until it meets the first sheet that says anything about the file.
    const [u, v] = picked ? [picked.u, picked.v] : [0, 0];
    const [x, top] = project(u, v, IMAGE.length - 1);
    const end = picked ? project(u, v, layerOf(IMAGE, picked.name))[1] - 8 : top - 16;
    set(beam, { d: `M${x.toFixed(1)} 34V${end.toFixed(1)}`, opacity: isSplit.toFixed(2) });
    set(eye, { transform: `translate(${x.toFixed(1)} 22)`, opacity: isSplit.toFixed(2) });
    caption.textContent = tilt < 0.5 ? 'From above: what a container sees' : 'From the side: what the image holds';
  }

  function look(to) {
    tilt = clamp(to, 0, 1);
    dial?.show(Math.round(tilt * 100));
    draw();
    if (tilt >= SIDE && !hasTilted) {
      hasTilted = true;
      if (!room.isMet(1)) room.say('Now you can see between them. Each sheet only holds what its line has changed, and two of them have a menu.json.');
    }
  }

  async function swing(to) {
    move += 1;
    const [mine, from] = [move, tilt];
    await glide(700, (t) => mine === move && look(between(from, to, t)), easeInOut);
  }

  function pick(item) {
    picked = item;
    room.sound('select');
    draw();
    const { name, layer, text } = item;
    const isCovered = layerOf(IMAGE, name) !== layer;
    if (name === MENU && !isCovered) {
      if (!hasTilted) room.say('That’s what it reads. But is it the only menu.json in there? Drag the picture down, and look from the side.');
      else {
        room.say('Right. Looking down, the container meets this one first: Soup $6. The older file below is still there, but covered.', 'is-good');
        room.reach(1);
      }
    } else if (name === MENU) room.say('This is the older one, Soup $5. The line of sight ends one sheet higher, at a file with the same name.');
    else if (name === SECRET && layer === LEAK) {
      room.say('There it is. rm only put a note on top, and the key is as readable as before. Whoever downloads the image has it, so get a new key, and list .env in .dockerignore.', 'is-good');
      room.reach(2);
    } else if (name === SECRET) room.say('This is only the note that rm left: no .env here. It stops the container from looking further down. You don’t have to stop.');
    else room.say(`${name}, ${text}. It came with ${IMAGE[layer].line}, and nothing above covers it.`);
  }

  let began = null;
  onDrag(stage, model, {
    start: (at, event) => {
      move += 1;
      began = { tilt, tile: event.target.closest('[data-tile]')?.dataset.tile };
    },
    move: ({ y }, { from }) => look(began.tilt + (y - from.y) / 150),
    end: (at, { hasMoved }) => {
      if (!hasMoved && began.tile) pick(tiles[began.tile]);
    },
  });

  let dial = null;
  return {
    show(task) {
      showIf(scene, true);
      room.bench.clear();
      dial = room.bench.slide({
        name: 'Look at it',
        min: 0,
        max: 100,
        step: 10,
        value: Math.round(tilt * 100),
        read: (value) => (value <= 20 ? 'from above' : value >= 80 ? 'from the side' : 'at an angle'),
        change: (value) => {
          move += 1;
          look(value / 100);
        },
      });
      picked = null;
      draw();
      if (room.isMet(1) && room.isMet(2)) room.say('Drag the picture up or down, and tap a file.');
      else if (task === 1) room.say('This is an image of five layers, seen from above. Drag the picture down to look from the side.');
      else room.say('From above, there’s no .env. The last line was RUN rm .env. So where is it?');
      if (task === 2 && !room.isMet(2)) swing(0);
    },
    hide() {
      move += 1;
      showIf(scene, false);
    },
  };
}

/* ---------- The lab ---------- */

const SCENE_OF = [0, 1, 1, 2, 3, 3];
const SCENES = [['The build', buildScene], ['The glass', glassScene], ['The scale', stagesScene], ['The signs', runningScene]];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'An image, its layers, and the containers made from it' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 170, 250] }));
  room.stage.append(stage);
  const scenes = [];
  let open = null;

  function enter(index, task) {
    if (open !== null && open !== index) scenes[open].hide();
    scenes[index] ||= SCENES[index][1](room, stage);
    open = index;
    scenes[index].show(task);
    addWays();
  }

  /** Once everything is done, the way back to each part of the lab stands under it. */
  function addWays() {
    if (!SCENE_OF.every((_, goal) => room.isMet(goal))) return;
    room.bench.choice({
      name: 'Go back to',
      options: SCENES.map(([name], i) => [String(i), name]),
      value: String(open),
      pick: (index) => enter(Number(index), SCENE_OF.lastIndexOf(Number(index))),
    });
  }

  const { reach } = room;
  room.reach = (goal) => {
    const isNew = !room.isMet(goal);
    reach(goal);
    if (isNew) addWays();
  };
  room.onTask = (task) => enter(SCENE_OF[task], task);
  enter(0, 0);
}

export const imageLab = {
  title: 'Glass Layers',
  invite: 'Build an image in the right order, look through its glass layers, and run containers from it.',
  emblem: () =>
    group(
      {},
      ...['is-base', 'is-packages', 'is-code'].map((look, i) =>
        group({ class: `pane-plate ${look}`, transform: `translate(0 ${40 - i * 24})` }, shape('path', { d: 'M-46 0v7l46 17l46 -17v-7l-46 17z', class: 'pane-side' }), shape('path', { d: 'M-46 0l46 -17l46 17l-46 17z', class: 'pane-top' }))
      ),
      group({ class: 'pane-eye', transform: 'translate(0 -44)' }, shape('path', { d: 'M-15 0Q0 -14 15 0Q0 14 -15 0z' }), shape('circle', { r: 5 }))
    ),
  goals: [
    'Edit server.js, and build again in less than 5 seconds.',
    'Two layers have a menu.json. Tap the one that a container reads.',
    'A container can’t see .env, but the image still has it. Find it, and tap it.',
    'Put together an image of less than 300 MB that still starts.',
    'Give one container a new price, and leave the other two as they are.',
    'Get the old price back in that place, without writing anything.',
  ],
  build: buildLab,
};
