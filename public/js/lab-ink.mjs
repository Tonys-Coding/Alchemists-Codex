/** Encryption, lesson 3: change one letter, pull it through AES, and watch the change spread like ink. */
import { AES_STEPS, aesStages, countBits, expandKey } from './cipher-core.mjs?v=1';
import { backRoom, between, fromText, glide, group, isCalm, label, makeStage, onTap, pause, randomBytes, shape } from './lab-scene.mjs?v=1';

const MESSAGE = 'MEET AT THE MILL';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const TILE = 50;
const GRID = { x: 22, y: 108 };
const LAST = 40;
const GEARS = { swap: 'Swap', slide: 'Slide', mix: 'Mix', key: 'Key' };
const WORDS = {
  swap: 'Swap: every tile is traded for another by a fixed table.',
  slide: 'Slide: each row moves along by a different amount.',
  mix: 'Mix: the four tiles of a column are blended together.',
  key: 'Key: a fresh piece of the secret key is laid over everything.',
};
const BLOT = 'M0 -19c8 -3 15 1 18 8c4 7 1 13 0 17c-3 9 -11 14 -19 13c-9 1 -16 -4 -18 -12c-3 -7 -1 -14 3 -19c4 -5 10 -8 16 -7z';

const gearPath = (reach) => {
  const points = Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2;
    const far = i % 4 < 2 ? reach : reach * 0.78;
    return `${(Math.cos(angle) * far).toFixed(1)} ${(Math.sin(angle) * far).toFixed(1)}`;
  });
  return `M${points.join('L')}z`;
};

function build(room) {
  const stage = makeStage({ height: 330, name: 'A message of sixteen letters above a grid of sixteen tiles, with four gears beside it' });
  const lettersLayer = group({});
  const tilesLayer = group({ 'clip-path': 'url(#ink-grid)' });
  const gearsLayer = group({});
  const count = label('', GRID.x + TILE * 2, 324, { class: 's-label' });
  stage.append(
    shape('clipPath', { id: 'ink-grid' }, shape('rect', { x: GRID.x, y: GRID.y, width: TILE * 4, height: TILE * 4 })),
    backRoom({ height: 330, light: [122, 200, 190] }),
    label('Tap a letter to change it', 180, 24, { class: 's-small' }),
    lettersLayer,
    shape('rect', { x: GRID.x - 5, y: GRID.y - 5, width: TILE * 4 + 10, height: TILE * 4 + 10, class: 'ink-frame' }),
    tilesLayer,
    gearsLayer,
    count
  );
  room.stage.append(stage);

  const roundKeys = expandKey(randomBytes(16));
  const missing = new Set();
  let changed = null; // which letter is different, and what it became
  let before = [];
  let after = [];
  let place = 0;
  let playing = 0;

  const tiles = Array.from({ length: 16 }, () => {
    const blot = shape('path', { d: BLOT, class: 'ink-blot', transform: 'scale(0)' });
    const text = label('', 0, 4.5, { class: 'ink-text' });
    const el = group({}, shape('rect', { x: -TILE / 2 + 1, y: -TILE / 2 + 1, width: TILE - 2, height: TILE - 2, class: 'ink-tile' }), blot, text);
    tilesLayer.append(el);
    return { el, blot, text };
  });

  const gears = Object.entries(GEARS).map(([id, name], i) => {
    const wheel = shape('path', { d: gearPath(21), class: 'ink-gear' });
    const el = group(
      { class: `gear is-${id}`, transform: `translate(262 ${130 + i * 52})` },
      shape('circle', { r: 4, class: 'ink-peg' }),
      wheel,
      shape('circle', { r: 5, class: 'ink-peg' }),
      label(name, 31, 5, { 'text-anchor': 'start' })
    );
    const canMove = id === 'slide' || id === 'mix';
    if (canMove) {
      el.append(shape('rect', { x: -25, y: -25, width: 118, height: 50, fill: 'transparent' }));
      onTap(el, name, () => takeOut(id));
    }
    gearsLayer.append(el);
    return { id, el, wheel };
  });

  const letters = [...MESSAGE].map((letter, i) => {
    const text = label(letter, 0, 6, { class: 'ink-letter' });
    const el = group({ transform: `translate(${30 + i * 20} 58)` }, shape('rect', { x: -9.5, y: -20, width: 19, height: 40, class: 'ink-card' }), text);
    if (letter !== ' ') onTap(el, `Change ${letter}`, () => change(i));
    lettersLayer.append(el);
    return { el, text };
  });

  const slider = room.bench.slide({
    name: 'Pull it through',
    min: 0,
    max: LAST,
    value: 0,
    read: (at) => (at ? `Round ${Math.ceil(at / 4)}, ${GEARS[AES_STEPS[(at - 1) % 4]].toLowerCase()}` : 'The start'),
    change: (to) => {
      playing += 1;
      moveTo(to);
    },
  });
  const [play] = room.bench.buttons([['Run all ten rounds', run, 'is-main']]);

  const inked = (stageIndex) => before[stageIndex].filter((byte, i) => byte !== after[stageIndex][i]).length;

  function calculate() {
    const other = [...MESSAGE];
    if (changed) other[changed.at] = changed.to;
    before = aesStages(fromText(MESSAGE), roundKeys, [...missing]);
    after = aesStages(fromText(other.join('')), roundKeys, [...missing]);
  }

  /** Draw any moment, also one between two steps. */
  function draw(at) {
    place = at;
    const from = Math.min(LAST - 1, Math.floor(at));
    const part = at - from;
    const step = AES_STEPS[from % 4];
    const isRunning = part > 0 && part < 1;
    const isOut = missing.has(step) || (step === 'mix' && from === LAST - 2);
    tiles.forEach(({ el, blot, text }, i) => {
      const [column, row] = [Math.floor(i / 4), i % 4];
      const bits = (index) => countBits([before[index][i]], [after[index][i]]) / 8;
      let x = column;
      let ink;
      let shown = part < 0.5 ? from : from + 1;
      if (step === 'slide' && !isOut && isRunning) {
        // Tiles keep their ink while they move, and take their new places at the end.
        x = (column - row * part + 4) % 4;
        if (x > 3.5) x -= 4;
        ink = bits(from);
        shown = from;
      } else {
        ink = between(bits(from), bits(from + 1), part);
      }
      const squeeze = step === 'mix' && !isOut && isRunning ? 1 - Math.sin(part * Math.PI) * 0.22 : 1;
      const lift = step === 'mix' && !isOut && isRunning ? Math.sin(part * Math.PI) * (1.5 - row) * 14 : 0;
      el.setAttribute('transform', `translate(${(GRID.x + (x + 0.5) * TILE).toFixed(1)} ${(GRID.y + (row + 0.5) * TILE + lift).toFixed(1)}) scale(1 ${squeeze.toFixed(3)})`);
      blot.setAttribute('transform', `rotate(${i * 47}) scale(${(ink ? 0.55 + ink * 1.35 : 0).toFixed(2)})`);
      const value = after[shown][i];
      text.textContent = at === 0 ? String.fromCharCode(after[0][i] ^ roundKeys[0][i]) : value.toString(16).padStart(2, '0');
      text.classList.toggle('is-wet', ink > 0.3);
    });
    const settled = Math.round(at);
    count.textContent = changed ? `${countBits(before[settled], after[settled])} of 128 bits differ` : 'Both messages are the same';
    const running = AES_STEPS[(Math.ceil(at) - 1) % 4];
    for (const gear of gears) {
      gear.el.classList.toggle('is-turning', at > 0 && gear.id === running);
      if (gear.id === running) gear.wheel.setAttribute('transform', `rotate(${(at * 90) % 360})`);
    }
  }

  function settle() {
    if (!changed) {
      room.say('Both copies of the message are the same, so there’s no difference to follow yet. Tap a letter.');
      return;
    }
    const spread = inked(place);
    const bits = countBits(before[place], after[place]);
    if (!place) {
      room.say(`${MESSAGE[changed.at]} became ${changed.to}. Two messages, one letter apart. Pull the slider and follow the ink.`);
      return;
    }
    const step = AES_STEPS[(place - 1) % 4];
    const lead = missing.has(step) ? `${GEARS[step]} is out, so nothing happens here.` : place === LAST - 1 ? 'The last round skips the mixing.' : WORDS[step];
    if (missing.size) {
      if (place >= 12 && spread < 16) {
        room.reach(1);
        room.say(`Ten rounds, and the ink still sits in ${spread === 1 ? 'one tile' : `${spread} tiles`}. A thief could now attack a small piece by itself.`, 'is-good');
        return;
      }
      room.say(`${lead} ${spread} of 16 tiles inked.`);
      return;
    }
    if (spread === 16) room.reach(0);
    if (room.isMet(1) && place >= 8 && bits > 52 && bits < 76) {
      room.reach(2);
      room.say(`${bits} of 128, about half. That is what a coin flip for every bit would give, so nothing here points back to the letter you changed.`, 'is-good');
      return;
    }
    if (spread === 16) room.say(`${lead} Every tile is inked${place > 8 ? ', and has been since round 2' : ', and this is only round 2 of 10'}.`, 'is-good');
    else room.say(`${lead} ${spread} of 16 tiles inked.`);
  }

  async function moveTo(to, ms = 160) {
    const mine = playing;
    const from = place;
    await glide(ms, (t) => mine === playing && draw(from + (to - from) * t));
    if (mine !== playing) return;
    draw(to);
    settle();
  }

  async function run() {
    if (!changed) {
      room.say('Change a letter first, so there’s something to follow.');
      return;
    }
    const mine = (playing += 1);
    play.disabled = true;
    if (place === LAST) draw(0);
    const from = Math.round(place);
    for (let at = from + 1; at <= LAST && mine === playing; at += 1) {
      const isEarly = at <= 12;
      const began = place;
      if (!isCalm()) await glide(isEarly ? 420 : 110, (t) => mine === playing && draw(began + (at - began) * t));
      if (mine !== playing) break;
      draw(at);
      slider.show(at);
      if (isEarly || at === LAST) settle();
      if (isEarly) await pause(180);
    }
    play.disabled = false;
  }

  function change(i) {
    playing += 1;
    const isSame = changed?.at === i;
    const now = isSame ? changed.to : MESSAGE[i];
    let next = LETTERS[(LETTERS.indexOf(now) + 1) % 26];
    if (next === MESSAGE[i]) next = LETTERS[(LETTERS.indexOf(next) + 1) % 26];
    changed = { at: i, to: next };
    letters.forEach(({ el, text }, at) => {
      el.classList.toggle('is-changed', at === i);
      text.textContent = at === i ? next : MESSAGE[at];
    });
    room.sound('tick');
    calculate();
    slider.show(0);
    draw(0);
    settle();
  }

  function takeOut(id) {
    playing += 1;
    if (missing.has(id)) missing.delete(id);
    else missing.add(id);
    const gear = gears.find((item) => item.id === id);
    const isOut = missing.has(id);
    gear.el.classList.toggle('is-out', isOut);
    gear.el.setAttribute('aria-label', isOut ? `Put ${GEARS[id]} back` : `Take ${GEARS[id]} out`);
    room.sound('crack');
    calculate();
    draw(Math.round(place));
    if (isOut) room.say(`${GEARS[id]} is out. Pull the message through again and see how far the ink gets.`);
    else settle();
  }

  for (const id of ['slide', 'mix']) gears.find((item) => item.id === id).el.setAttribute('aria-label', `Take ${GEARS[id]} out`);
  room.onTask = (index) => {
    if (index === 1) room.say('Slide and Mix lift off. Tap one of them, then pull the slider again.');
    if (index === 2) room.say(missing.size ? 'Tap the empty peg to put the gear back, then look for the halfway point.' : 'Now watch the count under the tiles.');
  };
  calculate();
  draw(0);
  settle();
}

const emblem = () =>
  group(
    { transform: 'translate(-36 -30)' },
    ...Array.from({ length: 9 }, (_, i) => {
      const [x, y] = [(i % 3) * 25, Math.floor(i / 3) * 25];
      const ink = [0, 0.3, 0, 0.5, 1, 0.6, 0.2, 0.7, 0.4][i];
      return group({ transform: `translate(${x + 11} ${y + 11})` }, shape('rect', { x: -11.5, y: -11.5, width: 23, height: 23, class: 'ink-tile' }), shape('path', { d: BLOT, class: 'ink-blot', transform: `rotate(${i * 50}) scale(${ink * 0.6})` }));
    })
  );

export const inkLab = {
  title: 'One drop of ink',
  sign: 'The locksmith’s bench',
  invite: 'Change a single letter, run it through a real AES lock, and see how far the change gets.',
  emblem,
  goals: ['Change one letter and pull it through until every tile is inked', 'Take out a gear so that the ink gets stuck', 'Put the gear back and find where half the bits differ'],
  build,
};
