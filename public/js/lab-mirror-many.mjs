/** The Clouded Mirror, with many pictures at once: four kinds of noise that hear the same words, and the frames of a clip. */
import { inWords, mirror, runSteps } from './lab-mirror-one.mjs?v=1';
import { showIf } from './lab-pieces.mjs?v=4';
import { asSlider, clamp, group, isCalm, label, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';
import { FRAMES, SIZE, advance, advanceClip, closest, drawing, film, noiseOf } from './picture-engine.mjs?v=1';

/* ---------- Words ---------- */

const SEEDS = [16, 34, 40, 20];
const MOST = 8;
const RAIL = { left: 34, right: 326, y: 304 };
const SIGNS = [['thing', 'cat'], ['thing', 'tower'], ['thing', 'boat'], ['sky', 'day'], ['sky', 'sunset'], ['sky', 'night']];

export function wordsScene(room, stage) {
  const words = {};
  let strength = 1;
  let turn = 0;
  const layer = group({});
  const glasses = SEEDS.map((_, i) => mirror(14 + (i % 2) * 122, 16 + Math.floor(i / 2) * 122, 110, 'is-small'));
  const signs = SIGNS.map(([part, word], i) => {
    const el = group(
      { class: 'fog-sign', transform: `translate(304 ${40 + i * 33 + (i > 2 ? 10 : 0)})` },
      shape('path', { d: 'M-30 -19v6M30 -19v6', class: 'fog-chain' }),
      shape('rect', { x: -44, y: -13, width: 88, height: 26, rx: 2, class: 'fog-board' }),
      label(word, 0, 4, { class: 's-small fog-word' })
    );
    onTap(el, `Ask for: ${word}`, () => {
      words[part] = words[part] === word ? undefined : word;
      room.sound('select');
      start();
    });
    return { el, part, word };
  });
  const reading = label('', 180, 286, { class: 's-small' });
  const placeOf = (value) => RAIL.left + ((RAIL.right - RAIL.left) * value) / MOST;
  const knob = group({ class: 'fog-lever' }, shape('rect', { x: -20, y: -20, width: 40, height: 40, fill: 'transparent' }), shape('rect', { x: -8, y: -12, width: 16, height: 24, rx: 2, class: 'fog-grip' }), shape('path', { d: 'M-3 -5h6M-3 0h6M-3 5h6', class: 'fog-notch' }));
  layer.append(
    ...glasses.map(({ el }) => el),
    ...signs.map(({ el }) => el),
    reading,
    shape('path', { d: `M${RAIL.left} ${RAIL.y}H${RAIL.right}`, class: 'fog-rail' }),
    ...Array.from({ length: MOST + 1 }, (_, i) => shape('path', { d: `M${placeOf(i)} ${RAIL.y + 10}v6`, class: 'fog-tick' })),
    label('ignored', RAIL.left - 8, RAIL.y + 30, { class: 's-tiny', 'text-anchor': 'start' }),
    label('nothing else counts', RAIL.right + 8, RAIL.y + 30, { class: 's-tiny', 'text-anchor': 'end' }),
    knob
  );
  stage.append(layer);

  const lever = asSlider(knob, {
    name: 'How much the words count',
    min: 0,
    max: MOST,
    big: 2,
    read: String,
    change: (value) => {
      pull(value);
      start();
    },
  });
  function pull(value) {
    if (Math.round(value) !== strength) room.sound('tick');
    strength = Math.round(value);
    set(knob, { transform: `translate(${placeOf(strength)} ${RAIL.y})` });
    reading.textContent = `How much the words count: ${strength}`;
    lever(strength);
  }
  onDrag(stage, knob, {
    move: ({ x }) => pull(clamp(((x - RAIL.left) / (RAIL.right - RAIL.left)) * MOST, 0, MOST)),
    end: () => start(),
  });

  async function start() {
    turn += 1;
    const mine = turn;
    for (const { el, part, word } of signs) {
      el.classList.toggle('is-lit', words[part] === word);
      set(el, { 'aria-pressed': String(words[part] === word) });
    }
    const options = { words: { ...words }, strength };
    let pictures = SEEDS.map((seed) => noiseOf(seed));
    const isOver = await runSteps({
      step: (done) => {
        pictures = pictures.map((picture) => advance(picture, done, options).next);
      },
      draw: (level) => glasses.forEach((glass, i) => glass.show(pictures[i], level)),
      isOn: () => mine === turn,
    });
    if (isOver) judge(pictures.map((picture) => closest(picture).item));
  }

  function judge(items) {
    glasses.forEach((glass, i) => set(glass.el, { role: 'img', 'aria-label': inWords(items[i]) }));
    const { thing, sky } = words;
    const asked = [thing && `a ${thing}`, sky && { day: 'by day', sunset: 'at sunset', night: 'at night' }[sky]].filter(Boolean).join(' ');
    const hits = items.filter((item) => (!thing || item.thing === thing) && (!sky || item.sky === sky));
    const kinds = new Set(hits.map((item) => `${item.thing} ${item.tone} ${item.sky}`)).size;
    if (!asked) room.say('Four mirrors, each with noise of its own. Without words, each ends somewhere else. Tap the signs to ask for something.');
    else if (strength === 0) room.say('At 0, your words don’t count at all. These are the same four pictures as without them.');
    else if (!hits.length) room.say(`You asked for ${asked}, and no mirror shows it. Your words pull too weakly.`);
    else if (hits.length < 4) room.say(`You asked for ${asked}, and ${hits.length === 1 ? 'one of the mirrors shows' : `${hits.length} of 4 mirrors show`} it. The others weren’t pulled hard enough to leave their way.`);
    else if (kinds === 1) room.say(`All four show ${asked}, and it’s the same one each time. The words are so loud that the noise has no say anymore.`, 'is-bad');
    else room.say(`All four show ${asked}, and they aren’t all alike. The words decide what it is, and the noise decides the rest.`, 'is-good');
    if (thing === 'cat' && sky === 'night' && hits.length === 4 && kinds > 1 && strength) room.reach(2);
  }

  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      pull(strength);
      start();
    },
    hide() {
      turn += 1;
      showIf(layer, false);
    },
  };
}

/* ---------- A clip ---------- */

const PLACES = [5, 10, 16, 21, 26];
const GIVEN = { thing: 'boat', tone: 0, sky: 'sunset', disc: 16 };
const STRIP = { left: 8, y: 212, size: 38, step: 43.6 };
const middleOf = (frame) => STRIP.left + frame * STRIP.step + STRIP.size / 2;
const CORD = 270;

export function clipScene(room, stage) {
  const noise = Array.from({ length: FRAMES }, (_, frame) => noiseOf(3200 + frame));
  const ends = [2, 2];
  let frames = noise;
  let level = 1;
  let tied = 1;
  let task = 4;
  let turn = 0;
  let shown = 0;
  let held = null;
  let clock = 0;
  let isOpen = false;
  const layer = group({});
  const player = mirror(116, 34, 128);
  const strip = Array.from({ length: FRAMES }, (_, frame) => mirror(STRIP.left + frame * STRIP.step, STRIP.y, STRIP.size, 'is-small'));
  const [first, last] = [mirror(12, 50, 84, 'is-small is-given'), mirror(264, 50, 84, 'is-small is-given')];
  const given = group({}, label('First frame', 54, 38, { class: 's-small' }), label('Last frame', 306, 38, { class: 's-small' }), first.el, last.el, label('drag the boat', 54, 152, { class: 's-tiny' }), label('drag the boat', 306, 152, { class: 's-tiny' }));
  const reading = label('', 180, 186, { class: 's-small' });
  const cord = shape('path', { class: 'fog-cord' });
  const rest = shape('path', { class: 'fog-cord is-loose' });
  const knots = Array.from({ length: FRAMES }, (_, frame) => group({ transform: `translate(${middleOf(frame)} ${CORD})` }, shape('path', { d: `M0 ${STRIP.y + STRIP.size + 4 - CORD}V0`, class: 'fog-string' }), shape('circle', { r: 4, class: 'fog-knot' })));
  const hook = group({ class: 'fog-hook' }, shape('rect', { x: -22, y: -20, width: 44, height: 56, fill: 'transparent' }), shape('circle', { r: 11, class: 'fog-knob' }), shape('path', { d: 'M-4 -4l4 4l-4 4M1 -4l4 4l-4 4', class: 'fog-mark' }));
  const tip = label('', 180, CORD + 36, { class: 's-tiny' });
  layer.append(player.el, given, reading, ...strip.map(({ el }) => el), rest, cord, ...knots, hook, tip);
  stage.append(layer);

  const isGiven = () => task === 5;
  const pictures = () => ends.map((place) => drawing({ ...GIVEN, x: PLACES[place] }));
  const groupsOf = () => [Array.from({ length: tied }, (_, i) => i), ...Array.from({ length: FRAMES - tied }, (_, i) => [tied + i])];

  function play() {
    const frame = held ?? shown;
    const isFixed = isGiven() && (frame === 0 || frame === FRAMES - 1);
    player.show(frames[frame], isFixed ? 0 : level);
    strip.forEach(({ el }, i) => el.classList.toggle('is-now', i === frame));
    reading.textContent = held === null ? 'Your clip' : `Frame ${frame + 1}, held`;
  }
  function draw() {
    strip.forEach((small, i) => small.show(frames[i], isGiven() && (i === 0 || i === FRAMES - 1) ? 0 : level));
    play();
  }
  function tie(count) {
    if (count !== tied) room.sound('tick');
    tied = count;
    set(cord, { d: `M${middleOf(0)} ${CORD}H${middleOf(tied - 1)}` });
    set(rest, { d: `M${middleOf(tied - 1)} ${CORD}H${middleOf(FRAMES - 1)}` });
    set(hook, { transform: `translate(${middleOf(tied - 1)} ${CORD})` });
    knots.forEach((knot, i) => knot.classList.toggle('is-tied', tied > 1 && i < tied));
    tip.textContent = tied === 1 ? 'Pull the cord along the frames.' : tied === FRAMES ? 'All frames see each other.' : `Frames 1 to ${tied} see each other.`;
    reach(tied);
  }
  const reach = asSlider(hook, {
    name: 'Cord. Frames tied together',
    min: 1,
    max: FRAMES,
    big: 3,
    read: (value) => (value === 1 ? 'None' : `Frames 1 to ${value}`),
    change: (value) => {
      tie(value);
      start();
    },
  });
  onDrag(stage, hook, {
    move: ({ x }) => tie(clamp(Math.round((x - middleOf(0)) / STRIP.step) + 1, 1, FRAMES)),
    end: () => start(),
  });

  const sliders = [first, last].map((glass, i) => {
    const name = i ? 'Boat in the last frame' : 'Boat in the first frame';
    const where = ['at the left edge', 'left of the middle', 'in the middle', 'right of the middle', 'at the right edge'];
    const slide = asSlider(glass.el, { name, min: 0, max: 4, big: 4, read: (value) => where[value], change: (value) => { put(value); start(); } });
    function put(value) {
      if (value !== ends[i]) room.sound('tick');
      ends[i] = value;
      glass.show(pictures()[i]);
      slide(value);
    }
    onDrag(stage, glass.el, {
      start: ({ x }) => put(nearest(x)),
      move: ({ x }) => put(nearest(x)),
      end: () => start(),
    });
    const nearest = (x) => {
      const column = ((x - glass.x) / glass.size) * SIZE;
      return PLACES.reduce((best, place, at) => (Math.abs(place - column) < Math.abs(PLACES[best] - column) ? at : best), 0);
    };
    return put;
  });
  strip.forEach(({ el }, i) =>
    onTap(el, `Frame ${i + 1}`, () => {
      held = held === i ? null : i;
      play();
    })
  );

  async function start() {
    turn += 1;
    const mine = turn;
    held = null;
    const fixed = isGiven() ? { 0: pictures()[0], [FRAMES - 1]: pictures()[1] } : {};
    const groups = groupsOf();
    frames = noise;
    level = 1;
    const isOver = await runSteps({
      step: (done) => {
        frames = advanceClip(frames, done, groups, fixed);
      },
      draw: (now) => {
        level = now;
        draw();
      },
      isOn: () => mine === turn,
      ms: 24,
    });
    if (isOver) judge(frames.map((picture) => closest(picture, film()).item));
  }

  function judge(items) {
    const same = (count) => items.slice(0, count).every(({ sky, tone, disc }) => sky === items[0].sky && tone === items[0].tone && disc === items[0].disc);
    if (isGiven()) {
      const [from, to] = ends;
      if (tied < FRAMES) room.say('The first and the last frame are fixed. Pull the cord to the end, so that the frames between can see them.');
      else if (from === 4 && to === 0) {
        room.say('The boat sails all the way across. You gave two frames, and the six between came out of the noise, each in its place.', 'is-good');
        room.reach(5);
      } else if (from === to) room.say('Both frames have the boat in the same place, so it stays there. Drag it in the first and in the last frame.');
      else room.say(`The boat goes from ${from > to ? 'right to left' : 'left to right'} now. Let it start at the right edge, and arrive at the left one.`);
      return;
    }
    if (tied === FRAMES && same(FRAMES)) {
      room.say('One boat, one sky, and an even speed. The noise is the same as before, but now all frames agree on what’s behind it.', 'is-good');
      room.reach(4);
    } else if (tied === 1) room.say('Eight frames, each cleared up by itself. Every one is a fine picture, and together they’re a mess. Tap a frame to hold it.');
    else room.say(`Frames 1 to ${tied} show the same boat now. ${FRAMES - tied === 1 ? 'The last one goes' : 'The others go'} on as before.`);
  }

  room.keepMoving((seconds) => {
    if (!isOpen || held !== null) return;
    clock += seconds;
    if (clock < 0.17) return;
    clock = 0;
    shown = (shown + 1) % FRAMES;
    play();
  });

  return {
    show(now) {
      task = now;
      isOpen = true;
      showIf(layer, true);
      showIf(given, isGiven());
      room.bench.clear();
      tie(isGiven() ? FRAMES : room.isMet(4) ? tied : 1);
      if (isGiven()) sliders.forEach((put, i) => put(ends[i]));
      room.say(isCalm() ? 'Tap a frame to see it in the mirror.' : 'Clearing up eight frames.');
      start();
    },
    hide() {
      turn += 1;
      isOpen = false;
      showIf(layer, false);
    },
  };
}
