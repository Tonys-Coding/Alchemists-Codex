/** The Clouded Mirror, with one picture in it: a crank that clears up the noise, and a finger that paints noise in one place. */
import { lanternShape } from './lab-history.mjs?v=1';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, clamp, group, isCalm, label, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';
import { SIZE, STEPS, advance, closest, drawing, levelAt, noiseOf, settled } from './picture-engine.mjs?v=1';

const BRUSH = 3.4; // how far the lamp, or a finger, reaches, in pixels of the picture
const SPOTS = SIZE * SIZE;

/* ---------- Pieces for all parts of this lab ---------- */

let canvas = null;
/** A picture as an address that an <image> can show. Noise goes far beyond black and white, so it's drawn a bit paler. */
function addressOf(pixels, level) {
  canvas ||= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const pen = canvas.getContext('2d');
  const data = pen.createImageData(SIZE, SIZE);
  for (let spot = 0; spot < SPOTS; spot += 1) {
    for (let k = 0; k < 3; k += 1) data.data[spot * 4 + k] = (pixels[spot * 3 + k] / (1 + 0.8 * level) + 1) * 127.5;
    data.data[spot * 4 + 3] = 255;
  }
  pen.putImageData(data, 0, 0);
  return canvas.toDataURL();
}

/** A mirror on the wall, `size` wide inside. `show` puts a picture in it. */
export function mirror(x, y, size, look = '') {
  const picture = shape('image', { class: 'is-pixels', width: size, height: size });
  const edge = size > 90 ? 6 : 3;
  const el = group(
    { class: `fog-mirror ${look}`, transform: `translate(${x} ${y})` },
    shape('rect', { x: -edge, y: -edge, width: size + 2 * edge, height: size + 2 * edge, rx: 2, class: 'fog-frame' }),
    shape('rect', { x: -1, y: -1, width: size + 2, height: size + 2, class: 'fog-inner' }),
    picture
  );
  return { el, x, y, size, show: (pixels, level = 0) => set(picture, { href: addressOf(pixels, level) }) };
}

/** What a picture shows, in words, for whoever can't see it. */
const SKY = { day: 'by day', sunset: 'at sunset', night: 'at night' };
export const inWords = ({ thing, sky }) => `a ${thing} ${SKY[sky]}`;

/**
 * Go through all steps, one after the other, for as long as `isOn` says so. Each is worked out in its own turn, so that a
 * slow phone can still draw and listen in between. `draw` shows where things are. With reduced motion, only the end is shown.
 */
export async function runSteps({ step, draw, isOn, ms = 34 }) {
  for (let done = 0; done < STEPS; done += 1) {
    const began = performance.now();
    step(done);
    if (!isCalm() || done === STEPS - 1) draw(levelAt(done + 1));
    await new Promise((resolve) => setTimeout(resolve, isCalm() ? 0 : Math.max(0, ms - (performance.now() - began))));
    if (!isOn()) return false;
  }
  return true;
}

/**
 * Let a finger paint in a mirror. Keys move a ring, and the space bar paints there. `paint` gets the column and the row, and
 * `begin` and `done` hear when the finger comes and goes.
 */
function paintIn(stage, glass, { name, begin, paint, done }) {
  const scale = glass.size / SIZE;
  const ring = shape('circle', { r: BRUSH * scale, class: 'fog-brush' });
  const at = [8, 8];
  const follow = () => set(ring, { cx: (at[0] + 0.5) * scale, cy: (at[1] + 0.5) * scale });
  const go = (x, y) => {
    at[0] = clamp(Math.floor((x - glass.x) / scale), 0, SIZE - 1);
    at[1] = clamp(Math.floor((y - glass.y) / scale), 0, SIZE - 1);
    follow();
  };
  glass.el.append(ring);
  follow();
  /** A quick finger leaves gaps between two places, so the way between them is painted too. */
  const stroke = (from, to) => {
    const count = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (scale * 1.5)) || 1;
    for (let i = 1; i <= count; i += 1) {
      go(from.x + ((to.x - from.x) * i) / count, from.y + ((to.y - from.y) * i) / count);
      paint(at);
    }
  };
  onDrag(stage, glass.el, {
    start: (from) => {
      begin();
      stroke(from, from);
    },
    move: (to, { last }) => stroke(last, to),
    end: () => done(),
  });
  asButton(glass.el, name, () => {
    begin();
    paint(at);
    done();
  });
  glass.el.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[event.key];
    if (!by) return;
    event.preventDefault();
    at[0] = clamp(at[0] + by[0], 0, SIZE - 1);
    at[1] = clamp(at[1] + by[1], 0, SIZE - 1);
    follow();
  });
}
const reached = ([column, row], visit) => {
  for (let spot = 0; spot < SPOTS; spot += 1) if (Math.hypot((spot % SIZE) - column, Math.floor(spot / SIZE) - row) <= BRUSH) visit(spot);
};

/* ---------- From noise to a picture ---------- */

const PER_TURN = 8; // steps for one full turn of the crank
const PER_SMALL = 4; // steps from one small mirror to the next
const CRANK = { x: 302, y: 196, r: 44 };
const HOOK = [222, 249];
const GLOW = [0.5, 0.5, 0.35];
const PARTS = { sky: 'the sky', disc: 'the place of the sun or moon', thing: 'what stands there', x: 'where it stands', tone: 'its color' };
const listed = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);
const discOf = ({ sky }) => (sky === 'night' ? 'moon' : 'sun');

/** All steps from one picture on. Each is worked out when it's first needed, together with the guess it goes by. */
function makeWay(start, from = 0) {
  const steps = [];
  return (done) => {
    while (steps.length <= done - from) {
      const picture = steps.length ? steps.at(-1).next : start;
      const at = from + steps.length;
      steps.push({ picture, ...(at < STEPS ? advance(picture, at) : { best: picture }) });
    }
    return steps[done - from];
  };
}

export function noiseScene(room, stage) {
  let seed = 14;
  let plain = makeWay(noiseOf(seed));
  /** Where the lamp was held to the noise: { step, column, row, way }. */
  let light = null;
  let turned = 0;
  let furthest = 0;
  let task = 0;
  const layer = group({});
  const [glass, hint] = [mirror(14, 16, 224), mirror(254, 32, 96, 'is-small')];
  const plate = label('', 14, 264, { class: 's-tiny is-lit', 'text-anchor': 'start' });
  const count = label('', CRANK.x, 262, { class: 's-small' });
  const arm = group(
    {},
    shape('path', { d: `M0 0V${-CRANK.r + 12}`, class: 'fog-arm' }),
    shape('circle', { cy: -CRANK.r + 12, r: 9, class: 'fog-knob' })
  );
  const crank = group(
    { class: 'fog-crank', transform: `translate(${CRANK.x} ${CRANK.y})` },
    shape('circle', { r: CRANK.r + 6, fill: 'transparent' }),
    shape('circle', { r: CRANK.r, class: 'fog-wheel' }),
    ...Array.from({ length: PER_TURN }, (_, i) => shape('path', { d: `M0 ${-CRANK.r + 1}v5`, transform: `rotate(${(i * 360) / PER_TURN})`, class: 'fog-notch' })),
    arm,
    shape('circle', { r: 5, class: 'fog-hub' })
  );
  const scale = glass.size / SIZE;
  const ring = shape('circle', { r: BRUSH * scale, class: 'fog-spot' });
  glass.el.append(ring);
  const lamp = sprite(group({ class: 'fog-lamp' }, shape('rect', { x: -22, y: -16, width: 44, height: 44, fill: 'transparent' }), group({ transform: 'scale(1.25)' }, lanternShape())), ...HOOK);
  const strip = Array.from({ length: STEPS / PER_SMALL }, (_, i) => mirror(18 + i * 55.2, 286, 48, 'is-small'));
  layer.append(glass.el, label('Best guess', 302, 20, { class: 's-small' }), hint.el, plate, crank, count, ...strip.map(({ el }) => el), lamp.el);
  stage.append(layer);

  const at = () => Math.floor(turned + 1e-6);
  const stateAt = (done) => (light && done >= light.step ? light.way(done) : plain(done));

  function draw() {
    const done = at();
    const { picture, best } = stateAt(done);
    furthest = Math.max(furthest, done);
    glass.show(picture, levelAt(done));
    hint.show(best);
    set(arm, { transform: `rotate(${(turned / PER_TURN) * 360})` });
    count.textContent = `Step ${done} of ${STEPS}`;
    plate.textContent = `seed ${seed}${light ? `, lamp at step ${light.step}` : ''}`;
    showIf(ring, light && done >= light.step && done < STEPS);
    if (light) set(ring, { cx: (light.column + 0.5) * scale, cy: (light.row + 0.5) * scale });
    strip.forEach((small, i) => {
      const isThere = i * PER_SMALL <= furthest;
      small.el.classList.toggle('is-empty', !isThere);
      small.el.classList.toggle('is-now', Math.floor(done / PER_SMALL) === i);
      const guess = isThere && stateAt(i * PER_SMALL).best;
      if (guess && small.guess !== guess) small.show(guess);
      small.guess = guess;
    });
    wheel(done);
  }

  function judge() {
    const item = closest(stateAt(STEPS).picture).item;
    const ends = `The noise is gone: ${inWords(item)}.`;
    if (task === 0) {
      room.say(`${ends} Nobody asked for that. This noise led there, and seed 14 always ends here. The small mirrors show how the guess got sharper.`, 'is-good');
      room.reach(0);
      return;
    }
    if (!light) {
      room.say(`${ends} The ${discOf(item)} is where this noise puts it. Turn back, and hold the lamp to the noise.`);
      return;
    }
    const old = closest(plain(STEPS).picture).item;
    const where = light.column < SIZE / 2 ? 'left' : 'right';
    if (Math.abs(item.disc - light.column) < 6 && light.row < 10) {
      const isSame = ['thing', 'tone', 'sky'].every((part) => item[part] === old[part]);
      room.say(`The ${discOf(item)} came up on the ${where}, right where your lamp was. The noise was only a bit brighter there, and the guess took that for a ${discOf(item)}.${isSame ? ` The ${item.thing} is the same as before.` : ''}`, item.disc < SIZE / 2 ? 'is-good' : '');
      if (item.disc < SIZE / 2) room.reach(1);
      offer();
    } else if (light.row < 10 && item.disc === old.disc) {
      room.say(`At step ${light.step}, the place of the ${discOf(item)} was already settled. So your light was cleared away like any other noise. Turn back further.`, 'is-bad');
    } else {
      room.say(`The ${discOf(item)} is still on the ${item.disc < SIZE / 2 ? 'left' : 'right'}. In all the pictures this model knows, it’s near the top. Turn back, and hold the lamp up there.`, 'is-bad');
    }
  }

  function tell() {
    const done = at();
    if (done === STEPS) {
      judge();
      return;
    }
    if (done === 0 && !light) {
      room.say(
        task === 0
          ? 'Nothing but noise, made from the seed 14. Turn the crank, and watch the small mirror too: it shows the best guess at what’s behind the noise.'
          : 'Carry the lamp to the noise, and let go where you want the moon. Then turn the crank.'
      );
      return;
    }
    if (light && done === light.step) {
      room.say('The noise is a bit brighter there now. Turn the crank.');
      return;
    }
    const sure = settled(stateAt(done).picture, levelAt(done)).map((part) => PARTS[part]);
    if (!sure.length) room.say('The guess is a blur: every sky at once, and four moons. Anything can still come of it.');
    else if (sure.length === Object.keys(PARTS).length) room.say('Everything is settled. From here on, only the noise goes away.');
    else room.say(`Settled so far: ${listed(sure)}. The rest is still open.`);
  }

  function turnTo(value) {
    const before = at();
    turned = clamp(value, 0, STEPS);
    if (at() !== before) room.sound('tick');
    draw();
    if (at() !== before) tell();
  }
  const wheel = asSlider(crank, { name: 'Crank', min: 0, max: STEPS, big: 4, read: (value) => `Step ${value} of ${STEPS}`, change: turnTo });
  const angleAt = ({ x, y }) => Math.atan2(y - CRANK.y, x - CRANK.x);
  onDrag(stage, crank, {
    move: (to, { last }) => {
      let by = angleAt(to) - angleAt(last);
      if (by > Math.PI) by -= 2 * Math.PI;
      if (by < -Math.PI) by += 2 * Math.PI;
      turnTo(turned + (by / (2 * Math.PI)) * PER_TURN);
    },
  });
  strip.forEach((small, i) => onTap(small.el, `Go to step ${i * PER_SMALL}`, () => i * PER_SMALL <= furthest && turnTo(i * PER_SMALL)));

  /** Hold the lamp to the noise as it is now. Without a place, the light goes away again. */
  function shine(place) {
    const step = Math.min(at(), STEPS - 1);
    light = null;
    if (place) {
      const picture = Float32Array.from(plain(step).picture);
      reached(place, (spot) => GLOW.forEach((glow, k) => (picture[spot * 3 + k] += glow * levelAt(step))));
      light = { step, column: place[0], row: place[1], way: makeWay(picture, step) };
    }
    turned = step;
    furthest = step;
    draw();
  }
  const placeAt = ({ x, y }) => {
    const [column, row] = [Math.floor((x - glass.x) / scale), Math.floor((y - glass.y) / scale)];
    return column >= 0 && column < SIZE && row >= 0 && row < SIZE ? [column, row] : null;
  };
  onDrag(stage, lamp.el, {
    move: (to) => {
      lamp.jump(to.x, to.y);
      shine(placeAt(to));
    },
    end: () => {
      lamp.to(...HOOK);
      tell();
    },
  });
  const spot = [16, 5];
  asButton(lamp.el, 'Lamp. Arrow keys hold it to another place in the noise.', () => {
    shine(spot);
    tell();
  });
  lamp.el.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[event.key];
    if (!by) return;
    event.preventDefault();
    by.forEach((steps, i) => (spot[i] = clamp(spot[i] + steps, 0, SIZE - 1)));
    shine(spot);
    tell();
  });

  const restart = () => {
    light = null;
    turned = 0;
    furthest = 0;
    draw();
    tell();
  };
  function offer() {
    room.bench.clear();
    if (!room.isMet(1)) return;
    room.bench.buttons([
      [
        'Other noise',
        () => {
          seed = (seed % 99) + 1;
          plain = makeWay(noiseOf(seed));
          restart();
        },
      ],
    ]);
  }

  return {
    show(now) {
      task = now;
      showIf(layer, true);
      showIf(lamp.el, task > 0);
      offer();
      restart();
    },
    hide: () => showIf(layer, false),
  };
}

/* ---------- Noise in one place only ---------- */

const OLD = { thing: 'cat', tone: 0, x: 20, sky: 'night', disc: 5 };
const differs = (a, b, spot) => [0, 1, 2].some((k) => Math.abs(a[spot * 3 + k] - b[spot * 3 + k]) > 0.08);

export function patchScene(room, stage) {
  const old = drawing(OLD);
  const empty = drawing({ ...OLD, x: -40 });
  const isCat = Array.from({ length: SPOTS }, (_, spot) => differs(old, empty, spot));
  const noise = noiseOf(9);
  const isOpen = new Uint8Array(SPOTS);
  let turn = 0;
  const layer = group({});
  const [glass, before] = [mirror(14, 58, 224), mirror(254, 74, 96, 'is-small')];
  const marks = group({ transform: `translate(${glass.x} ${glass.y})`, 'aria-hidden': 'true' });
  layer.append(
    glass.el,
    marks,
    label('Before', 302, 62, { class: 's-small' }),
    before.el,
    label('Asked for', 302, 208, { class: 's-small' }),
    group({ class: 'fog-sign is-lit', transform: 'translate(302 232)' }, shape('rect', { x: -46, y: -14, width: 92, height: 28, rx: 2, class: 'fog-board' }), label('a tower', 0, 4, { class: 's-small fog-word' })),
    label('Without noise,', 302, 266, { class: 's-tiny' }),
    label('nothing changes.', 302, 280, { class: 's-tiny' })
  );
  stage.append(layer);
  before.show(old);

  const mixed = () => old.map((value, i) => (isOpen[Math.floor(i / 3)] ? noise[i] * 0.55 : value));
  const share = () => isOpen.reduce((sum, value) => sum + value, 0) / SPOTS;

  function reset() {
    turn += 1;
    isOpen.fill(0);
    marks.replaceChildren();
    glass.show(mixed());
    room.say('Paint noise over the cat with your finger. Then let the model clear it up.');
  }

  /** Outline what should be different, but wasn't under the noise. */
  function mark(spots) {
    const cell = glass.size / SIZE;
    redraw(marks, ...spots.map((spot) => shape('rect', { x: (spot % SIZE) * cell, y: Math.floor(spot / SIZE) * cell, width: cell, height: cell, class: 'fog-leftover' })));
  }

  async function clear() {
    if (!share()) {
      room.say('There’s no noise yet, so there’s nothing to clear up. Paint over the cat first.');
      return;
    }
    turn += 1;
    const mine = turn;
    marks.replaceChildren();
    const options = { words: { thing: 'tower' }, strength: 3, keep: { picture: old, noise, isOpen } };
    let picture = noise;
    const isOver = await runSteps({
      step: (done) => {
        picture = advance(picture, done, options).next;
      },
      draw: (level) => glass.show(old.map((value, i) => (isOpen[Math.floor(i / 3)] ? picture[i] / (1 + 0.8 * level) : value))),
      isOn: () => mine === turn,
    });
    if (isOver) judge(picture);
  }

  function judge(result) {
    const { item } = closest(result);
    const wanted = drawing(item);
    const left = Array.from({ length: SPOTS }, (_, spot) => spot).filter((spot) => !isOpen[spot] && differs(old, wanted, spot));
    const cat = left.filter((spot) => isCat[spot]);
    if (item.sky !== OLD.sky || item.disc !== OLD.disc) {
      room.say(`You got ${inWords(item)}, and the rest has changed as well. So much was under noise that little had to stay. Start over, and cover less.`, 'is-bad');
    } else if (item.thing !== 'tower') {
      room.say('Most of the cat can still be seen, and that weighs more than your words. Cover all of it.', 'is-bad');
      mark(cat);
    } else if (cat.length) {
      room.say('There’s the tower. But a part of the cat wasn’t under the noise, so it had to stay. Cover that too.', 'is-bad');
      mark(cat);
    } else if (left.length) {
      room.say('There’s the tower. But it’s cut off where your noise ended. Cover a little more around it.', 'is-bad');
      mark(left);
    } else {
      room.say('The cat is a tower now, in the same moonlight. The moon and the sky around it are still the old pixels.', 'is-good');
      room.reach(3);
    }
  }

  paintIn(stage, glass, {
    name: 'Picture. Arrow keys move the brush, and the space bar paints noise.',
    begin: () => {
      turn += 1;
      marks.replaceChildren();
    },
    paint: (place) => {
      reached(place, (spot) => {
        isOpen[spot] = 1;
      });
      glass.show(mixed());
    },
    done: () => room.say(share() > 0.6 ? 'That’s most of the picture. What’s under noise can change, and that includes the moon.' : 'Under the noise, everything is open again. Clear it up when the whole cat is covered.'),
  });

  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      room.bench.buttons([
        ['Clear it up', clear, 'is-main'],
        ['Start over', reset],
      ]);
      reset();
    },
    hide() {
      turn += 1;
      showIf(layer, false);
    },
  };
}
