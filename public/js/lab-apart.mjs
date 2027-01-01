/**
 * Chromium, lesson 2: one page on its way from text to the screen. The learner pulls it from step to step, turns it,
 * and then keeps it moving while it has far too much to do. The second half is in lab-frames.mjs.
 */
import { PAGE, RULES, layout, paint, parse, styleOf } from './chromium-engine.mjs?v=1';
import { busyScene, framesScene } from './lab-frames.mjs?v=2';
import { showIf } from './lab-pieces.mjs?v=3';
import { asButton, asSlider, backRoom, between, clamp, easeInOut, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 392;
const STOPS = ['Text', 'Tree', 'Boxes', 'Sheets', 'Screen'];
const STEPS = ['parse', 'style, layout', 'paint', 'composite'];
const [TEXT, TREE, BOXES, SHEETS, SCREEN] = STOPS.keys();

const SIZE = { width: 180, height: 224 }; // the page, in its own pixels
const ZOOM = 1.18;
const MIDDLE = { x: 180, y: 176 };
const LETTER = 7.8;
const LINE = 24;
const PAPER = { x: 44, y: 46, width: 272, top: 62, left: 62 };
const LIFT = 70; // how far a sheet of its own floats above the page
const TURNED = 18; // degrees from which one can see between the sheets
const RAIL = { x: 36, y: 352, step: 72 };

const elements = parse(PAGE);
const boxes = layout(elements);
const sheetOf = new Map(paint(elements, boxes).map(({ id, sheet }) => [id, sheet]));
const nameOf = ({ tag, className }) => (className ? `${tag}.${className}` : tag);
const HEADING = elements.find(({ tag }) => tag === 'h1').id;
const HIDDEN = elements.find(({ id }) => !boxes[id]).id;
const LIFTED = elements.find(({ id }) => sheetOf.get(id)).id;

/** 0 until `t` reaches `from`, 1 from `to` on, and a soft way between. */
const rise = (t, from, to) => {
  const part = clamp((t - from) / (to - from), 0, 1);
  return part * part * (3 - 2 * part);
};
const wave = (t, [from, full, until, gone]) => rise(t, from, full) * (1 - rise(t, until, gone));

/* ---------- Where an element is at each stop, measured from the middle of the picture ---------- */

const children = elements.filter(({ parent }) => parent === 0);
const inTree = ({ id, parent }) => (parent === null ? [180, 58] : parent === 0 ? [44 + children.findIndex((child) => child.id === id) * 68, 146] : [44, 234]);

function stopsOf(element) {
  const [nodeX, nodeY] = inTree(element);
  const box = boxes[element.id];
  const text = { x: PAPER.left + element.indent * LETTER, y: PAPER.top + element.line * LINE, w: element.source.length * LETTER, h: LINE - 2, z: 0, seen: 1 };
  const node = { x: nodeX - 31, y: nodeY - 15, w: 62, h: 30, z: 0, seen: 1 };
  const placed = box
    ? { x: MIDDLE.x + (box.x - SIZE.width / 2) * ZOOM, y: MIDDLE.y + (box.y - SIZE.height / 2) * ZOOM, w: box.w * ZOOM, h: box.h * ZOOM, z: element.depth * 16, seen: 1 }
    : { ...node, y: node.y + 130, seen: 0 }; // without a box it drops out of the tree
  return [text, node, placed, { ...placed, z: sheetOf.get(element.id) ? LIFT : 0 }, { ...placed, z: 0 }].map((stop) => ({ ...stop, x: stop.x - MIDDLE.x, y: stop.y - MIDDLE.y }));
}

/* ---------- What an element looks like once it's painted ---------- */

const PAINTED = {
  body: () => [shape('rect', { width: SIZE.width, height: SIZE.height, class: 'apart-page' })],
  header: ({ w, h }) => [shape('rect', { width: w, height: h, class: 'apart-header' })],
  h1: ({ w, h }, words) => [label(words, w / 2, h / 2 + 6, { class: 'apart-heading' })],
  img: ({ w, h }) => [
    shape('rect', { width: w, height: h, class: 'apart-photo' }),
    shape('path', { d: `M0 ${h - 18}H${w}V${h}H0z`, class: 'apart-table' }),
    shape('path', { d: 'M60 26q-5-6 0-11t0-11M78 24q-5-6 0-11t0-11M96 26q-5-6 0-11t0-11', class: 'apart-steam' }),
    shape('path', { d: 'M38 38h80q-3 34-27 36H65Q41 72 38 38z', class: 'apart-bowl' }),
    shape('ellipse', { cx: 78, cy: 38, rx: 40, ry: 8, class: 'apart-soup' }),
    shape('path', { d: 'M62 37h7M80 41h8M90 35h6', class: 'apart-onion' }),
  ],
  p: ({ h }, words) => [label(words, 0, h / 2 + 5, { class: 'apart-words', 'text-anchor': 'start' })],
  button: ({ w, h }, words) => [shape('rect', { width: w, height: h, class: 'apart-button' }), label(words, w / 2, h / 2 + 5, { class: 'apart-words', 'text-anchor': 'middle' })],
};

/** A line of HTML, with its tags lighter than its words. */
const sourceText = (text, attrs) =>
  shape(
    'text',
    { class: 'apart-source', textLength: (text.length * LETTER).toFixed(1), ...attrs },
    ...text.split(/(<[^>]*>)/).filter(Boolean).map((part) => shape('tspan', part.startsWith('<') ? { class: 'is-tag' } : {}, part))
  );

/* ---------- The first three tasks: take the page apart ---------- */

function pageScene(room, stage, { addTools }) {
  let t = TEXT;
  let yaw = 0;
  let pitch = 0;
  let followed = null;
  let passed = new Set();
  let move = 0;

  const lines = PAGE.split('\n');
  const paper = group(
    { class: 'apart-paper' },
    shape('rect', { x: PAPER.x, y: PAPER.y, width: PAPER.width, height: lines.length * LINE + 30 }),
    ...lines.map((text, i) => (text.trim().startsWith('</') ? sourceText(text.trim(), { x: PAPER.left + (text.length - text.trimStart().length) * LETTER, y: PAPER.top + i * LINE + 15 }) : null))
  );
  const rules = RULES.map(({ selector, property, value }) => ({ selector, el: label(`${selector} { ${property}: ${value} }`, 116, 0, { class: 'apart-rule', 'text-anchor': 'start' }) }));
  rules.forEach(({ el }, i) => set(el, { y: 246 + i * 20 }));
  const sheet = group({ class: 'apart-paper' }, shape('rect', { x: 102, y: 212, width: 248, height: 66 }), label('CSS', 116, 228, { class: 'apart-rule is-title', 'text-anchor': 'start' }), ...rules.map(({ el }) => el));
  const threads = elements.filter(({ parent }) => parent !== null).map((element) => ({ element, el: shape('path', { class: 'thread' }) }));

  const pieces = elements.map((element) => {
    const box = boxes[element.id];
    const stops = stopsOf(element);
    const isLeaf = !elements.some(({ parent }) => parent === element.id);
    const parts = {
      node: shape('rect', { class: 'apart-node' }),
      edge: shape('rect', { class: 'apart-box' }),
      source: sourceText(element.source, { x: 0, y: 15 }),
      name: label(nameOf(element), 31, 19, { class: 's-small' }),
      size: box && isLeaf ? label(`${box.w} × ${box.h}`, (box.w * ZOOM) / 2, (box.h * ZOOM) / 2 + 4, { class: 's-small' }) : null,
      paint: box ? group({ transform: `scale(${ZOOM})` }, ...PAINTED[element.tag](box, element.words)) : null,
      ring: shape('rect', { class: 'apart-ring', fill: 'none' }),
      touch: shape('rect', { fill: 'transparent' }),
    };
    const el = group({ 'data-id': element.id, class: 'apart-piece' }, ...Object.values(parts));
    asButton(el, nameOf(element), () => pick(element.id));
    return { element, stops, parts, el };
  });
  // The place a lifted button leaves behind, the pins it floats on, and the names of the two sheets.
  const gap = shape('rect', { class: 'apart-gap' });
  const pins = shape('path', { class: 'apart-pin' });
  const signs = [1, 2].map((number) => group({ class: 'apart-sign' }, shape('rect', { width: 54, height: 17 }), label(`sheet ${number}`, 27, 12.5, { class: 's-small' })));
  const frame = group(
    { class: 'apart-window' },
    shape('path', { d: `M-2 -24H${SIZE.width * ZOOM + 2}V${SIZE.height * ZOOM + 2}H-2zM0 0V${SIZE.height * ZOOM}H${SIZE.width * ZOOM}V0z`, 'fill-rule': 'evenodd' }),
    ...[10, 22, 34].map((cx) => shape('circle', { cx, cy: -12, r: 3.5 })),
    shape('rect', { x: 48, y: -19, width: 164, height: 14, class: 'apart-address' }),
    label('thekettle.example', 56, -8.5, { class: 's-tiny', 'text-anchor': 'start' })
  );
  // Something to get hold of beside the page, too.
  const ground = shape('rect', { x: 0, y: 0, width: 360, height: 322, fill: 'transparent' });
  const [lifted] = pieces.splice(LIFTED, 1);
  const model = group({}, ground, paper, sheet, ...threads.map(({ el }) => el), ...pieces.map(({ el }) => el), gap, frame, pins, lifted.el, ...signs);
  pieces.push(lifted);

  /* The rail at the bottom, with a stop for each thing the page turns into. */
  const knob = group({ class: 'apart-knob' }, shape('rect', { x: -12, y: -16, width: 24, height: 32, class: 'tool-brass' }), shape('path', { d: 'M-4 -8v16M4 -8v16', class: 'tool-lines' }));
  const names = STOPS.map((name, i) => label(name, RAIL.x + i * RAIL.step, 384, { class: 's-small' }));
  const rail = group(
    {},
    shape('rect', { x: 0, y: 326, width: 360, height: 66, fill: 'transparent' }),
    shape('rect', { x: RAIL.x - 6, y: RAIL.y - 4, width: RAIL.step * 4 + 12, height: 8, class: 'apart-lane' }),
    ...STOPS.map((_, i) => shape('circle', { cx: RAIL.x + i * RAIL.step, cy: RAIL.y, r: 6, class: 'apart-stud' })),
    ...STEPS.map((name, i) => label(name, RAIL.x + (i + 0.5) * RAIL.step, 334, { class: 's-tiny' })),
    ...names,
    knob
  );
  const showStop = asSlider(rail, { name: 'How far the page has come', min: TEXT, max: SCREEN, read: (value) => STOPS[value], change: (value) => goTo(value) });

  const scene = group({}, model, rail);
  stage.append(scene);

  /* Turning only makes sense once there is something to see behind the front. */
  const slant = () => {
    const share = rise(t, 1.3, BOXES);
    return [((yaw * share) / 180) * Math.PI, ((pitch * share) / 180) * Math.PI];
  };
  const isTurned = () => Math.hypot(yaw, pitch) >= TURNED;

  /** A flat thing at `x`, `y` and height `z` above the page, as it looks from here. */
  function plane(x, y, z) {
    const [a, b] = slant();
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const left = x * ca + z * sa;
    const top = y * cb + x * sa * sb - z * ca * sb;
    return [[ca, sa * sb, 0, cb, MIDDLE.x + left, MIDDLE.y + top].map((value) => value.toFixed(3)).join(' '), MIDDLE.x + left, MIDDLE.y + top];
  }

  function placeOf(stops) {
    const from = Math.min(SCREEN - 1, Math.floor(t));
    const share = easeInOut(t - from);
    return Object.fromEntries(Object.keys(stops[0]).map((key) => [key, between(stops[from][key], stops[from + 1][key], share)]));
  }

  const clear = (el, opacity) => el && set(el, { opacity: opacity.toFixed(2), display: opacity < 0.01 ? 'none' : 'inline' });

  function draw() {
    const asText = 1 - rise(t, 0.1, 0.55);
    const asNode = wave(t, [0.35, 0.8, 1.15, 1.6]);
    const asBox = wave(t, [1.4, 1.9, 2.15, 2.7]);
    const isPainted = rise(t, 2.15, 2.8);
    const places = new Map();
    for (const { element, stops, parts, el } of pieces) {
      const at = placeOf(stops);
      places.set(element.id, at);
      set(el, { transform: `matrix(${plane(at.x, at.y, at.z)[0]})`, 'aria-hidden': at.seen < 0.5 ? 'true' : null, tabindex: at.seen < 0.5 ? -1 : 0 });
      clear(el, at.seen);
      const size = { width: at.w.toFixed(1), height: at.h.toFixed(1) };
      for (const part of [parts.node, parts.edge, parts.ring]) set(part, size);
      set(parts.touch, { width: size.width, height: Math.max(24, at.h).toFixed(1) });
      set(parts.name, { x: at.w / 2, y: at.h / 2 + 4 });
      clear(parts.source, asText);
      clear(parts.node, asNode);
      clear(parts.name, asNode);
      clear(parts.edge, asBox);
      clear(parts.size, asBox);
      clear(parts.paint, isPainted);
      el.classList.toggle('is-followed', element.id === followed);
    }
    for (const { element, el } of threads) {
      const [from, to] = [places.get(element.parent), places.get(element.id)];
      set(el, { d: `M${MIDDLE.x + from.x + from.w / 2} ${MIDDLE.y + from.y + from.h}L${MIDDLE.x + to.x + to.w / 2} ${MIDDLE.y + to.y}` });
      clear(el, asNode * to.seen);
    }
    clear(paper, asText);
    clear(sheet, asNode);
    const chosen = followed === null ? {} : styleOf(elements[followed]);
    for (const { selector, el } of rules) el.classList.toggle('is-used', RULES.some((rule) => rule.selector === selector && rule.property in chosen));

    /* What only shows from the side. */
    const at = places.get(LIFTED);
    const apart = rise(t, 2.2, 2.9) * (1 - rise(t, 3.1, 3.8));
    const seenApart = apart * rise(Math.hypot(yaw, pitch), 6, TURNED);
    set(gap, { width: at.w, height: at.h, transform: `matrix(${plane(at.x, at.y, 0)[0]})` });
    clear(gap, seenApart);
    const corners = [[0, 0], [at.w, 0], [0, at.h], [at.w, at.h]].map(([dx, dy]) => [plane(at.x + dx, at.y + dy, 0), plane(at.x + dx, at.y + dy, at.z)]);
    set(pins, { d: corners.map(([[, x1, y1], [, x2, y2]]) => `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`).join('') });
    clear(pins, seenApart);
    const page = places.get(0);
    set(signs[0], { transform: `matrix(${plane(page.x, page.y - 17, 0)[0]})` });
    set(signs[1], { transform: `matrix(${plane(at.x + at.w - 54, at.y - 17, at.z)[0]})` });
    for (const sign of signs) clear(sign, seenApart);
    set(frame, { transform: `matrix(${plane(page.x, page.y, 0)[0]})` });
    clear(frame, rise(t, 3.3, 3.9));

    const now = Math.round(t);
    set(knob, { transform: `translate(${(RAIL.x + t * RAIL.step).toFixed(1)} ${RAIL.y})` });
    names.forEach((name, i) => name.classList.toggle('is-lit', i === now));
    showStop(now);
  }

  /** Go to `to`, and remember every stop on the way for whoever is being followed. */
  function pull(to) {
    for (let stop = Math.ceil(Math.min(t, to)); stop <= Math.max(t, to); stop += 1) passed.add(stop);
    t = to;
    draw();
  }

  async function goTo(stop) {
    move += 1;
    const [mine, from] = [move, t];
    const isNew = Math.round(t) !== stop || t !== stop;
    await glide(Math.abs(stop - from) * 420, (share) => mine === move && pull(between(from, stop, share)));
    if (mine !== move) return;
    if (isNew) room.sound('tick');
    furnish();
    if (room.task() === 0 && followed === HEADING && stop === SCREEN && passed.size === STOPS.length) {
      room.say('There it is. The same heading was a line of text, then a branch of the tree, then a box, then a drawing. Every page you open goes this way.', 'is-good');
      room.reach(0);
    } else tell();
  }

  function pick(id) {
    followed = id;
    passed = new Set([Math.round(t)]);
    room.sound('select');
    draw();
    if (room.task() === 1 && !room.isMet(1)) judgeHidden(id);
    else if (room.task() === 2 && !room.isMet(2)) judgeLifted(id);
    else tell();
  }

  function judgeHidden(id) {
    if (id === HIDDEN) {
      room.say('That’s the one. The CSS says display: none, so it stays in the tree, where querySelector finds it. Layout gives it no box, and nothing is painted.', 'is-good');
      room.reach(1);
    } else room.say(`${nameOf(elements[id])} ends up on the screen. Drag slowly from the tree to the boxes. Which one drops out?`);
  }

  function judgeLifted(id) {
    const name = nameOf(elements[id]);
    if (Math.round(t) !== SHEETS) room.say(t < SHEETS ? 'There are no sheets yet. Drag the brass handle on to Sheets.' : 'Here everything is one picture again. Go back to Sheets.');
    else if (id !== LIFTED) room.say(`${name} is drawn on the big sheet, together with the rest. ${isTurned() ? 'Which one floats above it?' : 'Turn the page, and look at it from the side.'}`);
    else if (!isTurned()) room.say('From the front, nobody can tell. Turn the page to be sure.');
    else {
      room.say('The button has a sheet to itself, because the CSS says will-change: transform. When it moves, nothing is painted again. The graphics chip only shifts that sheet.', 'is-good');
      room.reach(2);
    }
  }

  /** What there is to see at this stop, about the element that was tapped or about the whole page. */
  function tell() {
    const stop = Math.round(t);
    const element = elements[followed];
    if (!element) {
      room.say(
        [
          'This is what arrives: text. Tap the heading, and then drag the brass handle.',
          'Parsing made a tree of it. Each element hangs below the one it’s inside of.',
          'Every box has a place and a size now. Drag the page to turn it, and you’ll see what is inside of what.',
          'The boxes are painted. Drag the page to turn it.',
          'One picture, put together from the sheets. This is what you see in a browser.',
        ][stop]
      );
      return;
    }
    const [name, box] = [nameOf(element), boxes[element.id]];
    const style = Object.entries(styleOf(element)).map(([property, value]) => `${property}: ${value}`).join(', ');
    const inside = element.parent === null ? 'is the top of the tree' : `hangs below ${nameOf(elements[element.parent])}`;
    room.say(
      !box && stop >= BOXES
        ? `${name} has no box. Its style is ${style}.`
        : [
            `${name} is still only line ${element.line + 1} of the text.`,
            `${name} ${inside}.${style ? ` The CSS gives it ${style}.` : ''}`,
            `${name} is ${box?.w} wide and ${box?.h} high, ${box?.x} from the left and ${box?.y} from the top.`,
            `${name} is painted on ${sheetOf.get(element.id) ? 'a sheet of its own' : 'the big sheet'}.`,
            `${name} is part of the finished picture.`,
          ][stop]
    );
  }

  /* Hands on it: the rail, and the page itself. */
  const stopAt = (x) => clamp((x - RAIL.x) / RAIL.step, TEXT, SCREEN);
  onDrag(stage, rail, {
    start: ({ x }) => {
      move += 1;
      if (Math.abs(stopAt(x) - t) < 0.35) pull(stopAt(x));
    },
    move: ({ x }) => pull(stopAt(x)),
    end: ({ x }) => goTo(Math.round(stopAt(x))),
  });
  let began = null;
  onDrag(stage, model, {
    start: (at, event) => {
      began = { yaw, pitch, id: event.target.closest('[data-id]')?.dataset.id };
    },
    move: ({ x, y }, { from }) => {
      if (t < 1.5) return;
      turn(began.yaw + (x - from.x) * 0.5, began.pitch - (y - from.y) * 0.35);
    },
    end: (at, { hasMoved }) => {
      if (!hasMoved && began.id) pick(Number(began.id));
      else if (hasMoved && t < 1.5) room.say('There’s nothing behind it yet. Drag the brass handle below to go on.');
      else if (hasMoved && room.task() === 2 && !room.isMet(2) && isTurned()) room.say(Math.round(t) === SHEETS ? 'Now you can see between them. Tap the part with a sheet of its own.' : 'You’re looking at it from the side. Is this already the stop with the sheets?');
    },
  });

  let dial = null;
  function turn(toYaw, toPitch = pitch) {
    yaw = clamp(toYaw, -60, 60);
    pitch = clamp(toPitch, -30, 30);
    dial?.show(Math.round(yaw));
    draw();
  }

  /** The dial under the picture does the same as a finger on the page, for keys and for precision. */
  function furnish() {
    const isNeeded = t >= BOXES;
    if (isNeeded === Boolean(dial)) return;
    room.bench.clear();
    dial = isNeeded
      ? room.bench.slide({ name: 'Turn the page', min: -60, max: 60, step: 5, value: Math.round(yaw), read: (value) => (value ? `${Math.abs(value)}° ${value < 0 ? 'left' : 'right'}` : 'from the front'), change: (value) => turn(value) })
      : null;
    addTools();
  }

  return {
    show(task) {
      showIf(scene, true);
      dial = null;
      room.bench.clear();
      furnish();
      if (task > 0) followed = null;
      if (task === 2) turn(0, 0);
      draw();
      if (room.isMet(task)) tell();
      else if (task === 1) room.say('The page had seven elements when it arrived. Go back to the tree, and watch them on their way to the boxes.');
      else if (task === 2) room.say('Painting can use more than one sheet. From the front you don’t notice. Drag the page to turn it.');
      else tell();
    },
    hide() {
      move += 1;
      t = Math.round(t);
      dial = null;
      showIf(scene, false);
    },
  };
}

/* ---------- The lab ---------- */

const SCENE_OF = [0, 0, 0, 1, 2, 2];

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A page on its way from text to the screen' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 150, 250] }));
  room.stage.append(stage);
  const makers = [pageScene, framesScene, busyScene];
  const scenes = [];
  let open = null;

  function enter(index, task) {
    if (open !== null && open !== index) scenes[open].hide();
    scenes[index] ||= makers[index](room, stage, { addTools });
    open = index;
    scenes[index].show(task);
    addTools();
  }

  /** Once everything is done, the way back to each part of the lab stands under it. */
  function addTools() {
    room.bench.el.querySelector('.apart-again')?.remove();
    if (!SCENE_OF.every((_, goal) => room.isMet(goal))) return;
    const { el } = room.bench.choice({
      name: 'Go back to',
      options: [['0', 'The steps'], ['1', 'The menu'], ['2', 'The lanterns']],
      value: String(open),
      pick: (index) => enter(Number(index), SCENE_OF.lastIndexOf(Number(index))),
    });
    el.classList.add('apart-again');
  }

  room.onTask = (task) => enter(SCENE_OF[task], task);
  enter(0, 0);
}

export const apartLab = {
  title: 'A Page, Taken Apart',
  invite: 'Pull a page from text to screen, turn it to see its layers, and keep it moving while it’s busy.',
  emblem: () =>
    group(
      {},
      ...[
        ['apart-page', -4, 30],
        ['apart-photo', 0, 0],
        ['apart-button', 4, -30],
      ].map(([look, x, y]) => shape('path', { d: 'M-46 8L10 -18L46 -4L-10 22z', transform: `translate(${x} ${y})`, class: look })),
      shape('path', { d: 'M-46 38V-22M46 26V-34M-10 52V-8', class: 'apart-pin' })
    ),
  goals: [
    'Follow the heading all the way from the text to the screen.',
    'One element is in the tree, but never on the screen. Tap it.',
    'Turn the page, and tap the part that has a sheet of its own.',
    'With 3,000 elements or more, drag the menu without dropping a frame.',
    'JavaScript gets busy. Tap the lantern that will keep moving, and try it.',
    'Tap Order while JavaScript is busy, and never wait longer than 200 ms.',
  ],
  build,
};
