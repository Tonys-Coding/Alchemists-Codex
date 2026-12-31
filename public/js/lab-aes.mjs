/** Encryption, lesson 3: follow one changed letter through the rounds of real AES. */
import { AES_STEPS, aesStages, countBits, expandKey } from './cipher-core.mjs?v=2';
import { backRoom, between, fromText, glide, group, isCalm, label, makeStage, onTap, pause, randomBytes, shape } from './lab-scene.mjs?v=1';

const MESSAGE = 'SIXTEEN BYTES OK';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const TILE = 50;
const GRID = { x: 18, y: 108 };
const LAST = 40;
const STEPS = { swap: 'SubBytes', slide: 'ShiftRows', mix: 'MixColumns', key: 'AddRoundKey' };
const WORDS = {
  swap: 'SubBytes replaced every byte, using the S-box.',
  slide: 'ShiftRows moved row 2 by one place, row 3 by two, and row 4 by three.',
  mix: 'MixColumns blended the four bytes of each column.',
  key: 'AddRoundKey XORed every byte with this round’s key.',
};
/** What goes wrong in each step's absence. */
const WITHOUT = {
  swap: 'Without SubBytes the change still spreads, but everything left is simple XOR. One known message would be enough to decrypt all the others.',
  slide: 'Without ShiftRows, no byte ever leaves its column.',
  mix: 'Without MixColumns, a byte can move but never affects another byte.',
  key: 'Without AddRoundKey the change still spreads, but the rounds no longer use the key. Anyone could undo them.',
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
  const stage = makeStage({ height: 330, name: 'A block of 16 letters above the AES state, a grid of 4 by 4 bytes, with the four steps of a round beside it' });
  const lettersLayer = group({});
  const tilesLayer = group({ 'clip-path': 'url(#ink-grid)' });
  const gearsLayer = group({});
  const count = label('', GRID.x + TILE * 2, 324, { class: 's-label' });
  stage.append(
    shape('clipPath', { id: 'ink-grid' }, shape('rect', { x: GRID.x, y: GRID.y, width: TILE * 4, height: TILE * 4 })),
    backRoom({ height: 330, light: [122, 200, 190] }),
    label('One block, 16 bytes. Tap a letter to change it', 180, 24, { class: 's-small' }),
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

  const gears = Object.entries(STEPS).map(([id, name], i) => {
    const wheel = shape('path', { d: gearPath(21), class: 'ink-gear' });
    const el = group(
      { class: `gear is-${id}`, transform: `translate(248 ${130 + i * 52})` },
      shape('circle', { r: 4, class: 'ink-peg' }),
      wheel,
      shape('circle', { r: 5, class: 'ink-peg' }),
      label(name, 27, 4, { class: 's-small', 'text-anchor': 'start' })
    );
    el.append(shape('rect', { x: -25, y: -25, width: 134, height: 50, fill: 'transparent' }));
    onTap(el, `Take ${name} out`, () => takeOut(id));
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
    name: 'Step',
    min: 0,
    max: LAST,
    value: 0,
    read: (at) => (at ? `Round ${Math.ceil(at / 4)}, ${STEPS[AES_STEPS[(at - 1) % 4]]}` : 'Plaintext'),
    change: (to) => {
      playing += 1;
      moveTo(to);
    },
  });
  const [play] = room.bench.buttons([['Run all ten rounds', run, 'is-main']]);

  const changedBytes = (stageIndex) => before[stageIndex].filter((byte, i) => byte !== after[stageIndex][i]).length;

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
    count.textContent = changed ? `${countBits(before[settled], after[settled])} of 128 bits changed` : 'The state: 4 × 4 bytes';
    const running = AES_STEPS[(Math.ceil(at) - 1) % 4];
    for (const gear of gears) {
      gear.el.classList.toggle('is-turning', at > 0 && gear.id === running);
      if (gear.id === running) gear.wheel.setAttribute('transform', `rotate(${(at * 90) % 360})`);
    }
  }

  function settle() {
    if (!changed) {
      room.say(place ? `${WORDS[AES_STEPS[(place - 1) % 4]]} Change a letter to see how far one change spreads.` : 'This is one block on its way into AES. Change a letter, and AES runs twice with the same key: once for each version. Red shows where the two differ.');
      return;
    }
    const spread = changedBytes(place);
    const bits = countBits(before[place], after[place]);
    if (!place) {
      room.say(`${MESSAGE[changed.at]} became ${changed.to}, so 1 of the 16 bytes is different. Move the slider and follow the change.`);
      return;
    }
    const step = AES_STEPS[(place - 1) % 4];
    const lead = missing.has(step) ? `${STEPS[step]} is out, so nothing happens here.` : place === LAST - 1 ? 'The last round leaves out MixColumns.' : WORDS[step];
    if (missing.size) {
      const why = [...missing].map((id) => WITHOUT[id]).join(' ');
      if (place >= 12 && spread < 16 && (missing.has('slide') || missing.has('mix'))) {
        room.reach(1);
        room.say(`Round ${Math.ceil(place / 4)}, and only ${spread} of 16 bytes changed. ${why} An attacker could work on a small piece by itself.`, 'is-good');
      } else if (place >= 12) room.say(why);
      else room.say(`${lead} ${spread} of 16 bytes changed.`);
      return;
    }
    if (spread === 16) room.reach(0);
    if (room.task() === 2 && place >= 8 && bits > 52 && bits < 76) {
      room.reach(2);
      room.say(`${bits} of 128 bits changed, which is about half. A coin flip for each bit would do the same, so the result gives no hint about what you changed. This is the avalanche effect.`, 'is-good');
      return;
    }
    if (spread === 16) room.say(`${lead} All 16 bytes are different now${place > 8 ? ', and have been since round 2' : ', and this is only round 2 of 10'}.`, 'is-good');
    else room.say(`${lead} ${spread} of 16 bytes changed.`);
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
      room.say('Change a letter first, so there’s a difference to follow.');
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
    gear.el.setAttribute('aria-label', isOut ? `Put ${STEPS[id]} back` : `Take ${STEPS[id]} out`);
    room.sound('crack');
    calculate();
    draw(Math.round(place));
    if (isOut) room.say(`${STEPS[id]} is out. Go through the rounds again and see how far the change gets.`);
    else settle();
  }

  room.onTask = (index) => {
    if (index === 1) room.say('Tap a step to take it out, then go through the rounds again. Two of the four are what makes a change spread.');
    if (index === 2) room.say(missing.size ? 'Tap the missing step to put it back, then go through the rounds and watch the number of changed bits.' : 'Go through the rounds and watch the number of changed bits.');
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

export const aesLab = {
  title: 'Inside AES',
  invite: 'Change one letter of a block, go through the ten rounds, and see what each step is for.',
  emblem,
  goals: ['Change a letter, and find the round where all 16 bytes are different', 'Take out a step so that the change stops spreading', 'Put it back, and find where about half of the bits are different'],
  build,
};
