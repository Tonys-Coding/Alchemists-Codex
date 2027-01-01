/** The Talking Mask, with one sound at a time: a mouth that makes vowels, and a word that hides in noise. */
import { showIf } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, clamp, group, isCalm, label, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';
import { HISS_ENDS, MOST_GAP, ROWS, VOWELS, VOWEL_SECONDS, WORD_SECONDS, addNoise, hearVowel, hearWord, picture, sayWord, shapeOf, sing, vowelColumn } from './voice-engine.mjs?v=1';
import { holdVowel, playSound, toggleVoice } from './voice-player.mjs?v=1';

/* ---------- Pieces for all parts of this lab ---------- */

const HEAT = [[0, [24, 15, 12]], [0.3, [74, 24, 20]], [0.55, [176, 52, 28]], [0.78, [238, 150, 52]], [1, [255, 240, 190]]];
function colorOf(value, row) {
  const t = clamp((value + row * 0.12 + 5) / 12.5, 0, 1);
  const i = Math.max(1, HEAT.findIndex(([at]) => at >= t));
  const [[from, a], [to, b]] = [HEAT[i - 1], HEAT[i]];
  return a.map((part, k) => part + ((b[k] - part) * (t - from)) / (to - from));
}

/** A picture of sound in a brass frame. `show` takes its columns, each with its rows from low to high. */
export function roll(x, y, width, height, look = '') {
  const canvas = document.createElement('canvas');
  const picture = shape('image', { class: 'is-pixels', width, height, preserveAspectRatio: 'none' });
  const over = group({});
  const el = group(
    { class: `mask-roll ${look}`, transform: `translate(${x} ${y})` },
    shape('rect', { x: -5, y: -5, width: width + 10, height: height + 10, rx: 2, class: 'mask-frame' }),
    shape('rect', { x: -1, y: -1, width: width + 2, height: height + 2, class: 'mask-inner' }),
    picture,
    over
  );
  const show = (columns) => {
    Object.assign(canvas, { width: columns.length, height: ROWS });
    const pen = canvas.getContext('2d');
    const data = pen.createImageData(columns.length, ROWS);
    columns.forEach((rows, column) => {
      for (let row = 0; row < ROWS; row += 1) data.data.set([...colorOf(rows[row], row), 255], ((ROWS - 1 - row) * columns.length + column) * 4);
    });
    pen.putImageData(data, 0, 0);
    set(picture, { href: canvas.toDataURL() });
  };
  return { el, over, x, y, width, height, show };
}

/** A leaf that grows from 0, 0 upward. */
const leaf = (length, width) =>
  `M0 0C${width * 0.6} ${-length * 0.25} ${width * 0.6} ${-length * 0.65} 0 ${-length}C${-width * 0.6} ${-length * 0.65} ${-width * 0.6} ${-length * 0.25} 0 0zM0 ${-length * 0.12}V${-length * 0.82}`;
/** Leaves all around an ellipse, each one pointing outward. */
const wreath = (count, [rx, ry], [length, width], look) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    const turn = (Math.atan2(Math.sin(angle) * ry, Math.cos(angle) * rx) * 180) / Math.PI + 90;
    return shape('path', { d: leaf(length, width), class: `mask-leaf ${look}`, transform: `translate(${(Math.cos(angle) * rx).toFixed(1)} ${(Math.sin(angle) * ry).toFixed(1)}) rotate(${turn.toFixed(1)})` });
  });

/** A Green Man, as on an old tavern sign: a carved face of leaves, with a brass mouth that moves. `pose` gets `open` and `wide`, from 0 to 1. */
export function face(x, y, size = 1) {
  const [ring, mouth] = [shape('ellipse', { class: 'mask-ring' }), shape('ellipse', { class: 'mask-mouth' })];
  const corner = shape('circle', { r: 9, class: 'mask-corner' });
  const jaw = group({ class: 'mask-jaw', transform: 'translate(0 44)' }, shape('rect', { x: -74, y: -34, width: 148, height: 84, fill: 'transparent' }), ring, mouth, corner);
  const at = (left, top, turn, length, width, look) => shape('path', { d: leaf(length, width), class: `mask-leaf ${look}`, transform: `translate(${left} ${top}) rotate(${turn})` });
  const head = group(
    {},
    ...wreath(18, [54, 80], [30, 28], 'is-back'),
    shape('path', { d: 'M0 -86C34 -86 58 -66 64 -34C70 4 66 46 48 70C36 88 18 94 0 94C-18 94 -36 88 -48 70C-66 46 -70 4 -64 -34C-58 -66 -34 -86 0 -86z', class: 'mask-green' }),
    ...[-1, 1].flatMap((side) => [at(side * 8, -40, side * 68, 50, 24, 'is-lit'), at(side * 20, 4, side * 112, 38, 24, 'is-lit'), at(side * 6, -60, side * 30, 30, 20, 'is-lit')]),
    at(0, 14, 0, 56, 24, 'is-nose'),
    ...[-32, 32].map((left) => group({ transform: `translate(${left} -24)` }, shape('ellipse', { rx: 13, ry: 8, class: 'mask-socket' }), shape('circle', { r: 5.5, class: 'mask-eye' }))),
    jaw
  );
  const el = group({ class: 'mask-face', transform: `translate(${x} ${y})` }, head);
  const pose = ({ open, wide, big = 1 }) => {
    const [w, h] = [12 + wide * 46, 4 + open * 36];
    set(ring, { rx: w + 4, ry: h + 4 });
    set(mouth, { rx: w, ry: h });
    set(corner, { cx: w * 0.86 + 2, cy: h * 0.6 + 2 });
    set(head, { transform: `scale(${size * big})` });
  };
  pose({ open: 0, wide: 0.4 });
  return { el, jaw, pose, showCorner: (isShown) => showIf(corner, isShown) };
}

/** A strip of parchment with what the ear has understood. */
export function note(x, y, width, height = 50) {
  const [head, text, line] = [label('', 10, 16, { class: 's-tiny mask-note-head', 'text-anchor': 'start' }), label('', width / 2, 0, { class: 'mask-said' }), label('', width / 2, height - 11, { class: 's-tiny mask-note-head' })];
  const el = group({ transform: `translate(${x} ${y})` }, shape('rect', { width, height, rx: 2, class: 'mask-note' }), head, text, line);
  return {
    el,
    write: (title, said, more = '') => {
      head.textContent = title;
      line.textContent = more;
      text.replaceChildren(...[said].flat());
      set(text, { y: height / 2 + (more ? 7 : 13) });
    },
  };
}

/** A grip on a rail, `width` long. */
export function rail(stage, { x, y, width, name, title, ends, min, max, step, value, read, change, done = () => {} }) {
  let at = value;
  const reading = label('', width / 2, -12, { class: 's-small' });
  const grip = group({ class: 'mask-grip' }, shape('rect', { x: -24, y: -22, width: 48, height: 44, fill: 'transparent' }), shape('rect', { x: -9, y: -11, width: 18, height: 22, rx: 2, class: 'mask-knob' }), shape('path', { d: 'M-4 -4h8M-4 0h8M-4 4h8', class: 'mask-ridge' }));
  const el = group({ transform: `translate(${x} ${y})` }, shape('path', { d: `M0 0H${width}`, class: 'mask-rail' }), reading, label(ends[0], 0, 20, { class: 's-tiny', 'text-anchor': 'start' }), label(ends[1], width, 20, { class: 's-tiny', 'text-anchor': 'end' }), grip);
  const draw = () => {
    set(grip, { transform: `translate(${((at - min) / (max - min)) * width} 0)` });
    reading.textContent = `${title}: ${read(at)}`;
    tell(at);
  };
  const go = (next, isLast) => {
    const rounded = Number((Math.round(clamp(next, min, max) / step) * step).toFixed(4));
    if (rounded !== at) {
      at = rounded;
      draw();
      change(at);
    }
    if (isLast) done(at);
  };
  const tell = asSlider(grip, { name, min, max, step, big: step * 4, read, change: (next) => go(next, true) });
  let from = 0;
  onDrag(stage, grip, {
    start: () => {
      from = at;
    },
    move: (to, { from: began }) => go(from + ((to.x - began.x) / width) * (max - min)),
    end: () => done(at),
  });
  draw();
  return { el, get value() { return at; }, set: (next) => { at = next; draw(); } };
}

/** Go along with a sound that's being played: `draw` gets the seconds since it began. Resolves with whether it got to the end. */
export function follow(seconds, draw, isOn) {
  return new Promise((resolve) => {
    const began = performance.now();
    const look = () => {
      const now = (performance.now() - began) / 1000;
      if (!isOn()) resolve(false);
      else if (now >= seconds) resolve(true);
      else {
        if (!isCalm()) draw(now);
        setTimeout(look, 30);
      }
    };
    look();
  });
}

/** Whatever makes a sound has to stop once nobody's in the room. */
export const whenLeft = (stage, quiet) => stage.closest('dialog')?.addEventListener('close', quiet);

/* ---------- The mouth ---------- */

const COLUMNS = 64;
const GUEST = { pitch: 88, size: 1.2 };
const MINE = { pitch: 176, size: 0.95 };
const WANTED = ['ah', 'ee', 'oo'];
const WHY = {
  ee: 'One band is low, and the other one is high. Far apart like this, it’s an “ee”.',
  oo: 'Both bands are at the bottom, and there’s hardly anything above. That’s an “oo”.',
  ah: 'The two bands are close together in the middle. That’s an “ah”.',
  eh: 'The bands have moved a bit closer. That’s an “eh”, as in “bed”.',
  a: 'Both bands are high up. That’s the sound in “hat”.',
  aw: 'The two bands nearly touch. That’s the sound in “law”.',
};

export function mouthScene(room, stage) {
  let task = 0;
  let voiceName = 'Turn the voice off';
  const mouth = { open: 0.36, wide: 0.66 };
  const voice = { ...MINE };
  const found = new Set();
  let hasCopied = false;
  let columns = [];
  let heard = null;
  let steady = 0;
  let told = ''; // the sound that the text below is about
  let voiceOn = null;
  let playing = null;
  let timer = 0;
  const layer = group({});
  const mask = face(90, 118);
  const screen = roll(186, 18, 160, 192);
  const ear = note(186, 226, 160, 52);
  const half = screen.width / 2;
  const seam = group(
    {},
    shape('path', { d: `M${half} 0V${screen.height}`, class: 'mask-seam' }),
    label('Guest', half / 2, 14, { class: 's-tiny is-lit' }),
    label('You', half * 1.5, 14, { class: 's-tiny is-lit' })
  );
  screen.over.append(seam);
  const tags = WANTED.map((name, i) => {
    const el = group({ class: 'mask-tag', transform: `translate(${14 + i * 113} 296)` }, shape('rect', { width: 106, height: 34, rx: 2, class: 'mask-board' }), label(`${name}, as in ${VOWELS[name].as}`, 53, 22, { class: 's-tiny mask-word' }));
    return { name, el };
  });
  const change = () => {
    draw();
    voiceOn?.change(sound());
    judge(false);
  };
  const pitch = rail(stage, { x: 20, y: 308, width: 146, name: 'Pitch of your voice', title: 'Pitch', ends: ['deep', 'high'], min: 70, max: 230, step: 2, value: voice.pitch, read: (at) => `${at}`, change: (at) => { voice.pitch = at; change(); }, done: burst });
  const size = rail(stage, { x: 194, y: 308, width: 146, name: 'Length of your throat', title: 'Throat', ends: ['short', 'long'], min: 0.85, max: 1.3, step: 0.01, value: voice.size, read: (at) => `${Math.round(17 * at * 10) / 10} cm`, change: (at) => { voice.size = at; change(); }, done: burst });
  const rails = group({}, pitch.el, size.el);
  layer.append(mask.el, screen.el, ear.el, ...tags.map(({ el }) => el), rails);
  stage.append(layer);

  const bands = () => shapeOf(mouth.open, mouth.wide);
  const sound = () => ({ bands: bands(), ...voice });
  const isCopied = () => Math.abs(Math.log(voice.pitch / GUEST.pitch)) < 0.06 && Math.abs(voice.size - GUEST.size) < 0.045;

  /** Draw the mouth and the picture. While a sound goes on, the picture moves along with it. */
  function draw(isNew = true) {
    const mine = vowelColumn(bands(), voice);
    if (isNew) heard = hearVowel(mine);
    mask.pose({ ...mouth, big: task ? 0.9 + (voice.size - 0.95) * 0.35 : 1 });
    if (task === 0) {
      if (columns.length < COLUMNS) columns = Array.from({ length: COLUMNS }, () => mine);
      columns = [...columns.slice(1), mine];
      screen.show(columns);
    } else {
      const guest = vowelColumn(VOWELS.ah.bands, GUEST);
      screen.show(Array.from({ length: COLUMNS }, (_, i) => (i < COLUMNS / 2 ? guest : mine)));
    }
    ear.write('The ear hears', [`“${heard.name}”`, shape('tspan', { class: 'mask-beside', dx: 6 }, `as in “${VOWELS[heard.name].as}”`)]);
  }

  function judge(isHeld) {
    if (task === 0) {
      steady = isHeld ? steady + 1 : 0;
      if (steady === 7 && WANTED.includes(heard.name) && heard.off < 1.1 && !found.has(heard.name)) {
        found.add(heard.name);
        room.sound('confirm');
        mark();
        if (found.size === WANTED.length) {
          told = heard.name;
          room.say('Three mouths, three pictures. A model reads the letters from these bands, and it never sees a mouth.', 'is-good');
          room.reach(0);
          return;
        }
      }
      if (steady === 7 && heard.name !== told) {
        told = heard.name;
        room.say(WHY[told], found.has(told) ? 'is-good' : '');
      }
      return;
    }
    if (isCopied()) {
      if (!hasCopied) {
        hasCopied = true;
        room.sound('confirm');
      }
      if (heard.name === 'ee') {
        room.say('That’s the guest’s voice, with a sound the guest never made. The voice stayed in two settings, and the mouth did the rest. A real model keeps a voice in hundreds of numbers, and gets them from a few seconds of speech.', 'is-good');
        room.reach(1);
      } else room.say('The two halves match: that’s the guest’s voice. Now leave it as it is, and change the mouth to an “ee”.', 'is-good');
      return;
    }
    const isAh = heard.name === 'ah';
    const pitchOff = Math.log(voice.pitch / GUEST.pitch);
    if (Math.abs(pitchOff) >= 0.06) room.say(`Your voice is too ${pitchOff > 0 ? 'high' : 'deep'}. Look at the stripes at the bottom: the deeper the voice, the closer they are.`);
    else room.say(`The stripes match. But your throat is too ${voice.size < GUEST.size ? 'short, so all of your bands are higher' : 'long, so all of your bands are lower'} than the guest’s.${isAh ? '' : ' It’s easier to compare while you say “ah”, too.'}`);
  }
  const mark = () => tags.forEach(({ name, el }) => el.classList.toggle('is-lit', found.has(name)));

  function start() {
    quiet();
    voiceOn = holdVowel(sound());
    steady = 0;
    timer = setInterval(() => {
      draw();
      judge(true);
    }, 50);
  }
  function quiet() {
    clearInterval(timer);
    timer = 0;
    voiceOn?.stop();
    voiceOn = null;
    playing?.stop();
    playing = null;
  }
  /** A short sound, for keys, and after a change of the voice. */
  function burst() {
    if (voiceOn) return;
    quiet();
    playing = playSound(hold(bands(), voice));
    draw();
    for (let i = 0; i < 7; i += 1) judge(true);
    steady = 0;
  }
  const hold = ([one, two], { pitch: high, size: long }) => sing({ seconds: 0.5, pitch: [[0, high], [0.5, high * 0.96]], first: [[0, one]], second: [[0, two]], voiced: [[0, 0], [0.04, 1], [0.4, 0.9], [0.5, 0]], size: long });

  let from = null;
  onDrag(stage, mask.jaw, {
    start: () => {
      from = { ...mouth };
      start();
    },
    move: (to, { from: began }) => {
      mouth.wide = clamp(from.wide + (to.x - began.x) / 58, 0, 1);
      mouth.open = clamp(from.open + (to.y - began.y) / 46, 0, 1);
      heard = hearVowel(vowelColumn(bands(), voice));
      mask.pose({ ...mouth, big: task ? 0.9 + (voice.size - 0.95) * 0.35 : 1 });
      voiceOn?.change(sound());
      steady = Math.min(steady, 6);
    },
    end: () => {
      quiet();
      draw();
      judge(false);
    },
  });
  asButton(mask.jaw, 'Mouth. Arrow keys make it wider, narrower, open, or closed', burst);
  mask.jaw.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[event.key];
    if (!by) return;
    event.preventDefault();
    mouth.wide = clamp(mouth.wide + by[0], 0, 1);
    mouth.open = clamp(mouth.open + by[1], 0, 1);
    draw();
    burst();
  });
  whenLeft(stage, quiet);

  return {
    show(next) {
      task = next;
      showIf(layer, true);
      room.bench.clear();
      showIf(rails, task === 1);
      showIf(seam, task === 1);
      tags.forEach(({ el }) => showIf(el, task === 0));
      Object.assign(voice, task === 1 && !room.isMet(1) ? MINE : voice);
      if (task === 1) {
        Object.assign(mouth, { open: 0.9, wide: 0.12 });
        pitch.set(voice.pitch);
        size.set(voice.size);
        room.bench.buttons([
          ['Hear the guest', () => { quiet(); playing = playSound(hold(VOWELS.ah.bands, GUEST)); }, 'is-main'],
          ['Hear yours', burst],
        ]);
        room.say('The guest holds an “ah” on the left, and you hold one on the right. Make your half look like the other one.');
      } else {
        told = '';
        const [voiceButton] = room.bench.buttons([[voiceName, () => {
          voiceName = toggleVoice() ? 'Turn the voice on' : 'Turn the voice off';
          voiceButton.textContent = voiceName;
        }]]);
        room.say('Put a finger on the mouth, and move it while the mask sings. Hold still for a moment to let the ear decide.');
      }
      mark();
      draw();
    },
    hide() {
      quiet();
      showIf(layer, false);
    },
  };
}

/* ---------- A word ---------- */

const SENTENCES = [
  { start: 'Please', end: 'with us.', often: { say: 0.04, stay: 0.96, 's, day': 0.001 } },
  { start: 'What did you', end: '?', often: { say: 0.97, stay: 0.03, 's, day': 0.001 } },
];
const PER_SECOND = 332 / WORD_SECONDS;

export function wordScene(room, stage) {
  let task = 2;
  let gap = 0;
  let loud = 0;
  let sentence = null;
  let playing = null;
  let turn = 0;
  let isDue = false;
  let result = null;
  const layer = group({});
  const screen = roll(14, 18, 332, 128);
  const head = shape('path', { d: `M0 0V${screen.height}`, class: 'mask-head' });
  const grip = group({ class: 'mask-part' }, shape('rect', { width: VOWEL_SECONDS * PER_SECOND, height: screen.height, class: 'mask-part-edge' }), shape('path', { d: 'M8 54l-6 8l6 8M20 54l6 8l-6 8', class: 'mask-pull' }));
  const bracket = shape('path', { class: 'mask-bracket' });
  screen.over.append(grip, head);
  const [hissName, gapName, vowelName] = ['s', '', 'ay'].map((text) => label(text, 0, 168, { class: 's-small' }));
  const ear = note(14, 180, 332, 52);
  const meters = ['say', 'stay'].map((name, i) => {
    const bar = shape('rect', { x: 44, y: -8, height: 10, class: 'mask-fill' });
    const share = label('', 158, 1, { class: 's-tiny', 'text-anchor': 'end' });
    return { name, bar, share, el: group({ transform: `translate(${14 + i * 174} 250)` }, label(name, 0, 1, { class: 's-small', 'text-anchor': 'start' }), shape('rect', { x: 44, y: -8, width: 78, height: 10, class: 'mask-meter' }), bar, share) };
  });
  const noise = rail(stage, { x: 24, y: 303, width: 124, name: 'Noise in the tavern', title: 'Noise', ends: ['quiet', 'loud'], min: 0, max: 1, step: 0.05, value: 0, read: (at) => `${Math.round(at * 100)}%`, change: (at) => { loud = at; later(); }, done: () => speak() });
  const signs = SENTENCES.map((item, i) => {
    const el = group({ class: 'mask-tag', transform: `translate(172 ${263 + i * 39})` }, shape('rect', { width: 174, height: 36, rx: 2, class: 'mask-board' }), label(`${item.start} … ${item.end}`.replace(' ?', '?'), 87, 22, { class: 's-tiny mask-word' }));
    onTap(el, `Sentence: ${item.start} blank ${item.end}`, () => {
      sentence = sentence === item ? null : item;
      room.sound('select');
      update();
      judge();
    });
    return { item, el };
  });
  const wire = shape('path', { class: 'mask-wire' });
  const raw = group({ transform: 'translate(14 286)' }, shape('rect', { width: 332, height: 44, class: 'mask-inner' }), wire, label('The sound itself', 332, -5, { class: 's-tiny', 'text-anchor': 'end' }));
  const extras = group({}, noise.el, ...signs.map(({ el }) => el));
  layer.append(screen.el, bracket, hissName, gapName, vowelName, ear.el, ...meters.map(({ el }) => el), raw, extras);
  stage.append(layer);

  const word = () => addNoise(sayWord(gap), loud);
  const inWords = () => Object.entries(result).sort((a, b) => b[1] - a[1])[0];

  function update() {
    isDue = false;
    const sound = word();
    const columns = picture(sound);
    screen.show(columns);
    const each = sound.length / 332;
    set(wire, {
      d: Array.from({ length: 332 }, (_, i) => {
        const most = sound.slice(i * each, (i + 1) * each).reduce((top, value) => Math.max(top, Math.abs(value)), 0);
        return `M${i + 0.5} ${(22 - Math.sqrt(most) * 20 - 0.5).toFixed(1)}V${(22 + Math.sqrt(most) * 20 + 0.5).toFixed(1)}`;
      }).join(''),
    });
    result = hearWord(columns, sentence?.often);
    const [best] = inWords();
    const vowelAt = (HISS_ENDS + gap) * PER_SECOND;
    set(grip, { transform: `translate(${vowelAt} 0)` });
    tellGap(Math.round(gap * 1000));
    const [from, to] = [14 + HISS_ENDS * PER_SECOND, 14 + vowelAt];
    set(bracket, { d: gap ? `M${from} 150v5H${to}v-5` : 'M0 0' });
    set(hissName, { x: from - 26 });
    set(vowelName, { x: to + 56 });
    set(gapName, { x: (from + to) / 2 });
    gapName.textContent = gap >= 0.1 ? `${gap.toFixed(2)} s` : '';
    const said = shape('tspan', { class: 'mask-guess' }, best);
    ear.write(sentence ? 'The ear writes' : 'The ear writes, without knowing the sentence', sentence ? [`${sentence.start} `, said, sentence.end === '?' ? '?' : ` ${sentence.end}`] : [said]);
    for (const { name, bar, share } of meters) {
      set(bar, { width: Math.max(0.5, 78 * result[name]) });
      share.textContent = `${Math.round(result[name] * 100)}%`;
    }
    for (const { item, el } of signs) {
      el.classList.toggle('is-lit', item === sentence);
      set(el, { 'aria-pressed': String(item === sentence) });
    }
  }
  const later = () => {
    if (isDue) return;
    isDue = true;
    requestAnimationFrame(update);
  };

  function judge() {
    if (isDue) update();
    const [best, share] = inWords();
    const isSure = share > 0.8;
    if (task === 2) {
      if (gap === 0) room.say('An “s”, and right after it an “ay”. Pull the “ay” away from the “s”, and listen.');
      else if (best === 'say') room.say(`A gap of ${Math.round(gap * 1000)} milliseconds is too short to notice. Pull a little further.`);
      else if (best === 'stay') {
        room.say(`A “t”, out of nothing. For ${Math.round(gap * 1000)} milliseconds there’s no sound at all, and that’s just how a “t” looks. So silence counts, and a model has to look at many columns together.`, 'is-good');
        room.reach(2);
      } else room.say('Now the gap is so long that the word falls apart: an “s”, and then something like “day”. Push it back a bit.', 'is-bad');
      return;
    }
    if (gap > 0.04) {
      room.say('Now the voice really says something else. Push the “ay” back to the “s”. The ear should get it wrong all by itself.', 'is-bad');
    } else if (best === 'stay' && isSure) {
      room.say(`The voice says “say”, and the ear writes “stay”. It’s ${Math.round(share * 100)}% sure of it. Under that much noise, the two words look the same, so the sentence decides. That’s how a transcript gets words that nobody said.`, 'is-good');
      room.reach(3);
    } else if (sentence === SENTENCES[0] && loud < 0.6) room.say('“Stay” would fit this sentence much better. But the sound is clear, and the ear believes it.');
    else if (sentence === SENTENCES[1]) room.say('“Say” fits the sound, and it fits this sentence, too. So the ear has no reason to write anything else.');
    else if (!sentence && loud > 0.75) room.say('The noise covers the word, and the ear is nearly tossing a coin. Something else has to tip it.');
    else if (!sentence && loud > 0) room.say('The noise covers a part of the word, but enough of it is left.');
    else if (sentence) room.say('It’s nearly at the point where the sentence wins. A bit more noise.');
    else room.say('The voice clearly says “say”. You have noise, and two sentences that the word could stand in.');
  }

  async function speak() {
    if (isDue) update();
    judge();
    playing?.stop();
    turn += 1;
    const mine = turn;
    playing = playSound(word());
    showIf(head, !isCalm());
    await follow(WORD_SECONDS, (now) => set(head, { transform: `translate(${now * PER_SECOND} 0)` }), () => mine === turn);
    if (mine === turn) showIf(head, false);
  }
  const quiet = () => {
    turn += 1;
    playing?.stop();
    playing = null;
    showIf(head, false);
  };
  const setGap = (next) => {
    gap = clamp(Math.round(next * 100) / 100, 0, MOST_GAP);
    later();
  };
  const tellGap = asSlider(grip, { name: 'The ay. Pull it away from the s', min: 0, max: MOST_GAP * 1000, step: 10, big: 50, read: (at) => `${at} milliseconds after the s`, change: (at) => { setGap(at / 1000); update(); speak(); } });
  let began = 0;
  onDrag(stage, grip, {
    start: () => {
      began = gap;
      quiet();
    },
    move: (to, { from }) => setGap(began + (to.x - from.x) / PER_SECOND),
    end: speak,
  });
  whenLeft(stage, quiet);

  return {
    show(next) {
      task = next;
      showIf(layer, true);
      showIf(extras, task === 3);
      showIf(raw, task === 2);
      if (task === 3 && !room.isMet(3)) gap = 0;
      if (task === 2) {
        loud = 0;
        sentence = null;
      }
      noise.set(loud);
      room.bench.clear();
      room.bench.buttons([['Hear it', speak, 'is-main']]);
      update();
      judge();
    },
    hide() {
      quiet();
      showIf(layer, false);
    },
  };
}
