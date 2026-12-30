/** Encryption, lesson 2: break letter ciphers by turning a brass wheel and matching a skyline. */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { ALPHABET, ENGLISH, fitToEnglish, letterShares, shiftText } from './cipher-core.mjs?v=1';
import { asSlider, backRoom, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=1';

const NOTES = [
  'THE BREWER KEEPS THE CELLAR KEY UNDER THE THIRD STEP',
  'MEET ME WHERE THE RIVER TURNS BEFORE THE LAST BELL AND BRING THE SILVER LETTER TELL NO ONE THAT THE GATE IS LEFT OPEN EVERY EVENING',
  'THE THREE OF US TAKE THE NORTH ROAD AT SUNRISE AND SLEEP AT THE OLD MILL WHEN THE RAIN STOPS SEND THE CART THROUGH THE ORCHARD AND LEAVE THE EMPTY BARRELS NEAR THE STONE WALL SO THE GUARDS THINK THE HARVEST IS LATE AGAIN THEN WAIT FOR TWO LANTERNS BEFORE ANYONE CROSSES THE BRIDGE',
];
const MIDDLE = { x: 180, y: 126 };
const STEP = 360 / 26;
const RING_NAMES = ['First ring', 'Second ring', 'Third ring'];

const randomShift = () => 3 + Math.floor(Math.random() * 20);
const around = (index, reach) => {
  const angle = (index * STEP - 90) * (Math.PI / 180);
  return [MIDDLE.x + Math.cos(angle) * reach, MIDDLE.y + Math.sin(angle) * reach];
};

function ringOf(letters, reach, className) {
  return letters.map((letter, i) => {
    const [x, y] = around(i, reach);
    return label(letter, x.toFixed(1), y.toFixed(1), { class: className, 'dominant-baseline': 'central', transform: `rotate(${(i * STEP).toFixed(2)} ${x.toFixed(1)} ${y.toFixed(1)})` });
  });
}

function build(room) {
  const stage = makeStage({ height: 372, name: 'A brass cipher wheel above a skyline of letters' });
  const letters = [...ALPHABET];
  const teeth = letters.map((_, i) => {
    const [x, y] = around(i + 0.5, 112);
    return shape('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 1.6, class: 'wheel-stud' });
  });
  const inner = group(
    { class: 'wheel-inner' },
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 82, class: 'wheel-brass' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 55, class: 'wheel-plate' }),
    ...ringOf(letters, 68.5, 'wheel-letter is-inner'),
    ...[0, 60, 120, 180, 240, 300].map((angle) => shape('path', { d: 'M0 -20l5 -30h-10z', class: 'wheel-spoke', transform: `translate(${MIDDLE.x} ${MIDDLE.y}) rotate(${angle})` })),
    shape('path', { d: `M${MIDDLE.x} ${MIDDLE.y - 82}l-7 12h14z`, class: 'wheel-mark' })
  );
  const reading = label('', MIDDLE.x, MIDDLE.y + 6, { class: 'wheel-reading' });
  const bars = letters.map(() => shape('rect', { width: 9.4, class: 'sky-bar' }));
  const skyline = group({ class: 'skyline', transform: 'translate(17 350)' });
  const barX = (i) => i * 12.55;
  const tall = (share) => Math.min(74, share * 5.4);
  skyline.append(
    ...bars,
    shape('path', {
      class: 'sky-english',
      d: `M-1 0${ENGLISH.map((share, i) => `V${(-tall(share)).toFixed(1)}H${(barX(i + 1) - 1).toFixed(1)}`).join('')}V0`,
    }),
    shape('path', { d: 'M-4 .5H331', class: 'sky-ground' }),
    ...letters.map((letter, i) => label(letter, barX(i) + 4.7, 13, { class: 's-tiny' }))
  );
  stage.append(
    backRoom({ height: 372, light: [180, 120, 210] }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y + 4, r: 119, class: 'wheel-shadow' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 119, class: 'wheel-iron' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 107, class: 'wheel-outer' }),
    ...teeth,
    ...ringOf(letters, 95, 'wheel-letter is-outer'),
    inner,
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 21, class: 'wheel-hub' }),
    reading,
    skyline
  );
  room.stage.append(stage);

  const dials = room.bench.part('room-dials');
  const note = room.bench.part('room-note');
  room.bench.buttons([
    ['One back', () => turnTo(settings[ring] - 1)],
    ['One on', () => turnTo(settings[ring] + 1)],
  ]);
  const [liftButton] = room.bench.buttons([['Lift the cloth', lift, 'is-main']]);

  let task = 0;
  let secret = [];
  let locked = '';
  let settings = [0];
  let ring = 0;
  let isCovered = false;
  let angle = 0;
  let turning = 0;

  const best = () => Math.round(100 * Math.max(0, fitToEnglish(shares(), settings[ring])));
  const shares = () => letterShares(locked, { every: secret.length, from: ring });
  const isSolved = () => settings.every((setting, i) => setting === secret[i]);
  const announce = asSlider(inner, {
    name: 'Inner ring',
    min: 0,
    max: 25,
    read: (value) => `turned ${value} letters`,
    change: (value) => turnTo(value),
  });

  function drawAngle(degrees) {
    angle = degrees;
    inner.setAttribute('transform', `rotate(${degrees.toFixed(2)} ${MIDDLE.x} ${MIDDLE.y})`);
    // The skyline slides with the ring, a fraction of a letter at a time.
    const at = degrees / STEP;
    shares().forEach((share, i) => {
      const place = (((i - at) % 26) + 26) % 26;
      const height = tall(share);
      set(bars[i], { x: barX(place > 25.5 ? place - 26 : place).toFixed(1), y: (-height).toFixed(1), height: height.toFixed(1) });
    });
  }

  function drawNote() {
    const opened = shiftText(locked, settings.map((setting) => -setting));
    if (secret.length === 1) {
      note.innerHTML = `<p class="${isCovered ? 'is-covered' : ''}">${isCovered ? 'The note is under a cloth. The skyline is all you have.' : escapeHtml(opened)}</p>`;
      return;
    }
    // With three rings, letters under a solved ring are dark and the rest are faint.
    let at = 0;
    const marked = [...opened].map((char) => {
      if (char === ' ') return ' ';
      const from = at++ % 3;
      return `<span class="${settings[from] === secret[from] ? 'is-known' : from === ring ? 'is-current' : ''}">${char}</span>`;
    });
    note.innerHTML = `<p class="is-long">${marked.join('')}</p>`;
  }

  function show() {
    const setting = settings[ring];
    const fit = best();
    const isMatch = setting === secret[ring];
    announce(setting);
    reading.textContent = setting;
    skyline.classList.toggle('is-match', isMatch);
    drawNote();
    for (const [i, button] of [...dials.querySelectorAll('button')].entries()) {
      button.setAttribute('aria-pressed', String(i === ring));
      button.classList.toggle('is-done', settings[i] === secret[i]);
    }
    if (isMatch && isSolved() && !isCovered) return finish();
    if (isMatch) room.say(isCovered ? `The skylines lie right on top of each other: ${fit}% alike. Lift the cloth.` : 'That ring fits. Now the next one.', 'is-good');
    else room.say(setting ? `Turned ${setting}. This skyline is ${fit}% like English.` : 'Drag the inner ring. Solid blocks are this note’s letters. The outline is ordinary English.');
  }

  function finish() {
    const words = [
      'You read it. There were only 25 settings to try, so a thief needs a minute and no cleverness.',
      `You broke it without reading a word. E is common in English, so the tallest block gives the setting away.`,
      'Three rings, three skylines, and each one fell on its own. More rings only make the job longer.',
    ];
    room.reach(task);
    room.say(words[task], 'is-good');
  }

  function turnTo(value) {
    const to = ((Math.round(value) % 26) + 26) % 26;
    let target = to * STEP;
    // Go the short way round.
    while (target - angle > 180) target -= 360;
    while (target - angle < -180) target += 360;
    settings[ring] = to;
    const mine = (turning += 1);
    const from = angle;
    glide(180, (t) => mine === turning && drawAngle(from + (target - from) * t)).then(() => {
      if (mine === turning) drawAngle(to * STEP);
    });
    show();
  }

  function lift() {
    isCovered = false;
    liftButton.hidden = true;
    show();
    if (settings[0] === secret[0]) return;
    room.say('Still nonsense, so that wasn’t the setting. Line up the tallest blocks with the tallest part of the outline.', 'is-bad');
    setTimeout(() => {
      if (task !== 1 || room.isMet(1)) return;
      isCovered = true;
      liftButton.hidden = false;
      drawNote();
    }, 2600);
  }

  const angleAt = ({ x, y }) => (Math.atan2(y - MIDDLE.y, x - MIDDLE.x) * 180) / Math.PI;
  onDrag(stage, inner, {
    start: () => {
      turning += 1;
    },
    move: (at, { last }) => {
      let by = angleAt(at) - angleAt(last);
      if (by > 180) by -= 360;
      if (by < -180) by += 360;
      drawAngle(angle + by);
      const to = ((Math.round(angle / STEP) % 26) + 26) % 26;
      if (to === settings[ring]) return;
      settings[ring] = to;
      room.sound('tick');
      show();
    },
    end: (_, { hasMoved }) => hasMoved && turnTo(angle / STEP),
  });

  function setUp(index) {
    task = index;
    ring = 0;
    secret = Array.from({ length: index === 2 ? 3 : 1 }, randomShift);
    settings = secret.map(() => 0);
    locked = shiftText(NOTES[index], secret);
    isCovered = index === 1;
    liftButton.hidden = !isCovered;
    dials.hidden = index !== 2;
    dials.innerHTML = index === 2 ? RING_NAMES.map((name) => `<button type="button">${name}</button>`).join('') : '';
    drawAngle(0);
    show();
  }

  dials.addEventListener('click', (event) => {
    const chosen = [...dials.children].indexOf(event.target.closest('button'));
    if (chosen < 0) return;
    room.sound('select');
    ring = chosen;
    turning += 1;
    drawAngle(settings[ring] * STEP);
    show();
  });

  room.onTask = setUp;
  setUp(0);
}

const emblem = () =>
  group(
    { transform: 'translate(0 4)' },
    shape('circle', { r: 46, class: 'wheel-iron' }),
    shape('circle', { r: 40, class: 'wheel-outer' }),
    ...[...'AEINRTSO'].map((letter, i) => label(letter, 0, -30, { class: 'wheel-letter is-outer', transform: `rotate(${i * 45})` })),
    shape('circle', { r: 26, class: 'wheel-brass' }),
    shape('circle', { r: 9, class: 'wheel-hub' })
  );

export const wheelLab = {
  title: 'The brass wheel',
  sign: 'The thief’s chair',
  invite: 'Three locked notes and a wheel that opens all of them, if you find the setting.',
  emblem,
  goals: ['Turn the inner ring until the note makes sense', 'Break the covered note by its skyline alone', 'Find the settings of three rings used in turn'],
  build,
};
