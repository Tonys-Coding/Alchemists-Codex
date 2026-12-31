/** Encryption, lesson 2: encrypt with a Caesar wheel, then break ciphers by trying keys and by counting letters. */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { ALPHABET, ENGLISH, fitToEnglish, letterShares, shiftText } from './cipher-core.mjs?v=2';
import { asSlider, backRoom, glide, group, label, makeStage, onDrag, pickOne, set, shape } from './lab-scene.mjs?v=1';

const PLAIN = 'HELLO';
const FIRST_KEY = 3;
export const MESSAGES = [
  PLAIN,
  'A CIPHER WITH TWENTY FIVE KEYS KEEPS NOTHING SECRET FOR LONG',
  'THE MOST COMMON LETTER IN ENGLISH TEXT IS E FOLLOWED BY T AND A SO COUNTING THE LETTERS OF A CIPHERTEXT SHOWS THE KEY BEFORE ANYONE HAS READ A SINGLE WORD',
  'A REPEATED KEY ONLY LOOKS SAFE EVERY THIRD LETTER WAS MOVED BY THE SAME SHIFT SO EACH OF THE THREE GROUPS IS JUST ANOTHER CAESAR CIPHER AND THE LETTER FREQUENCIES OF A GROUP GIVE AWAY ITS PART OF THE KEY THE LONGER THE MESSAGE IS THE EASIER THE COUNTING BECOMES',
];
export const KEYWORDS = ['KEY', 'FOX', 'SUN', 'OWL', 'ICE', 'GEM'];
const MIDDLE = { x: 180, y: 126 };
const STEP = 360 / 26;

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
  const stage = makeStage({ height: 372, name: 'A cipher wheel with two alphabets, above a chart of letter frequencies' });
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
  // Task 1 shows its five letters where the chart goes later.
  const pairs = [...PLAIN].map((letter, i) => {
    const cipher = label('', 0, 92, { class: 'ink-letter' });
    const el = group(
      { transform: `translate(${116 + i * 40} 262)` },
      shape('rect', { x: -16, y: 0, width: 32, height: 32, class: 'ink-card' }),
      label(letter, 0, 22, { class: 'ink-letter' }),
      shape('path', { d: 'M0 40v18m-6 -7l6 7l6 -7', class: 'pair-arrow' }),
      shape('rect', { x: -16, y: 70, width: 32, height: 32, class: 'ink-card is-cipher' }),
      cipher
    );
    return { el, cipher };
  });
  const pairsLayer = group({}, ...pairs.map(({ el }) => el), label('Plaintext', 86, 283, { class: 's-small', 'text-anchor': 'end' }), label('Ciphertext', 86, 353, { class: 's-small', 'text-anchor': 'end' }));
  stage.append(
    backRoom({ height: 372, light: [180, 120, 210] }),
    label('Outer ring', 8, 20, { class: 's-tiny', 'text-anchor': 'start' }),
    label('ciphertext', 8, 34, { class: 's-tiny is-lit', 'text-anchor': 'start' }),
    label('Inner ring', 352, 20, { class: 's-tiny', 'text-anchor': 'end' }),
    label('plaintext', 352, 34, { class: 's-tiny is-lit', 'text-anchor': 'end' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y + 4, r: 119, class: 'wheel-shadow' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 119, class: 'wheel-iron' }),
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 107, class: 'wheel-outer' }),
    ...teeth,
    ...ringOf(letters, 95, 'wheel-letter is-outer'),
    inner,
    shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 21, class: 'wheel-hub' }),
    reading,
    skyline,
    pairsLayer
  );
  room.stage.append(stage);

  const dials = room.bench.part('room-dials');
  room.bench.buttons([
    ['Key − 1', () => turnTo(settings[ring] - 1)],
    ['Key + 1', () => turnTo(settings[ring] + 1)],
  ]);
  const [decryptButton] = room.bench.buttons([['Decrypt with this key', decrypt, 'is-main']]);
  const note = room.bench.part('room-note');

  let task = 0;
  let secret = [];
  let locked = '';
  let settings = [0];
  let ring = 0; // which letter of the key is being turned
  let isCovered = false;
  let angle = 0;
  let turning = 0;

  const isVigenere = () => secret.length > 1;
  const shares = () => letterShares(locked, { every: secret.length, from: ring });
  const fit = () => Math.round(100 * Math.max(0, fitToEnglish(shares(), settings[ring])));
  const isSolved = () => settings.every((setting, i) => setting === secret[i]);
  const announce = asSlider(inner, {
    name: 'Inner ring',
    min: 0,
    max: 25,
    read: (value) => `key ${value}`,
    change: (value) => turnTo(value),
  });

  function drawAngle(degrees) {
    angle = degrees;
    inner.setAttribute('transform', `rotate(${degrees.toFixed(2)} ${MIDDLE.x} ${MIDDLE.y})`);
    // The chart slides with the ring, a fraction of a letter at a time.
    const at = degrees / STEP;
    shares().forEach((share, i) => {
      const place = (((i - at) % 26) + 26) % 26;
      const height = tall(share);
      set(bars[i], { x: barX(place > 25.5 ? place - 26 : place).toFixed(1), y: (-height).toFixed(1), height: height.toFixed(1) });
    });
  }

  function drawNote() {
    const opened = shiftText(locked, settings.map((setting) => -setting));
    if (!isVigenere()) {
      note.innerHTML = `<small>${isCovered ? 'Ciphertext' : `Decrypted with key ${settings[0]}`}</small><p>${escapeHtml(isCovered ? locked : opened)}</p>`;
      return;
    }
    // Letters moved by a part of the key that has been found are dark, and the rest are faint.
    let at = 0;
    const marked = [...opened].map((char) => {
      if (char === ' ') return ' ';
      const from = at++ % 3;
      return `<span class="${settings[from] === secret[from] ? 'is-known' : from === ring ? 'is-current' : ''}">${char}</span>`;
    });
    note.innerHTML = `<small>Every third letter, underlined, uses key letter ${ring + 1}</small><p class="is-long">${marked.join('')}</p>`;
  }

  function showEncrypting() {
    const key = settings[0];
    const cipher = shiftText(PLAIN, [key]);
    pairs.forEach((pair, i) => {
      pair.cipher.textContent = cipher[i];
    });
    if (key !== FIRST_KEY) {
      room.say(key ? `Key ${key}: every letter moves ${key} place${key === 1 ? '' : 's'}. Find H on the inner ring, and the letter outside it is ${cipher[0]}.` : 'Key 0: nothing moves, so nothing is hidden. Drag the inner ring to 3.');
      return;
    }
    room.reach(0);
    room.say('Key 3: H became K, and HELLO became KHOOR. To decrypt, go the other way, from the outer ring to the inner one.', 'is-good');
  }

  function show() {
    const setting = settings[ring];
    announce(setting);
    reading.textContent = isVigenere() ? ALPHABET[setting] : setting;
    if (task === 0) {
      showEncrypting();
      return;
    }
    const isMatch = setting === secret[ring];
    skyline.classList.toggle('is-match', isMatch);
    drawNote();
    for (const [i, button] of [...dials.querySelectorAll('button')].entries()) {
      button.textContent = `Letter ${i + 1}: ${settings[i] ? ALPHABET[settings[i]] : '?'}`;
      button.setAttribute('aria-pressed', String(i === ring));
      button.classList.toggle('is-done', settings[i] === secret[i]);
    }
    const match = `The chart is ${fit()}% like English.`;
    if (isMatch && isSolved() && !isCovered) finish();
    else if (isMatch) room.say(isCovered ? `${match} The bars and the outline have the same shape. Decrypt with this key.` : `${match} That’s letter ${ring + 1} of the key: ${ALPHABET[setting]}. Now the next one.`, 'is-good');
    else if (task === 1) room.say(setting ? `Key ${setting} gives nonsense. ${25 - setting ? 'Keep going.' : 'That was the last one, so start again.'}` : 'You have the ciphertext, and not the key. Go through the keys until you can read it.');
    else if (!setting) room.say(isVigenere() ? 'The bars count only every third letter. Turn the ring until they match the outline, and you have one letter of the key.' : 'The bars count the letters of this ciphertext. The outline is normal English. Turn the ring until they line up.');
    else room.say(`${isVigenere() ? `Letter ${ALPHABET[setting]}` : `Key ${setting}`}. ${match}`);
  }

  function finish() {
    room.reach(task);
    const words = {
      1: `The key was ${settings[0]}. There are only 25 useful keys, so trying them all is quick. That’s a brute-force attack.`,
      2: `The key was ${settings[0]}, and you found it before reading a word. The letters changed, but how often each one appears did not. That’s frequency analysis.`,
      3: `The key is ${settings.map((setting) => ALPHABET[setting]).join('')}. Because it repeats, the cipher fell apart into three Caesar ciphers, and each was easy to break.`,
    };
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

  function decrypt() {
    if (settings[0] === secret[0]) {
      isCovered = false;
      decryptButton.parentElement.hidden = true;
      show();
      return;
    }
    const opened = shiftText(locked, [-settings[0]]);
    room.say(`Key ${settings[0]} gives “${opened.slice(0, 15)}…”, which isn’t it. Line up the tallest bar with the tallest part of the outline, at E.`, 'is-bad');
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
    secret = index === 3 ? [...pickOne(KEYWORDS)].map((letter) => ALPHABET.indexOf(letter)) : [index ? randomShift() : FIRST_KEY];
    settings = secret.map(() => 0);
    locked = shiftText(MESSAGES[index], secret);
    isCovered = index === 2;
    decryptButton.parentElement.hidden = !isCovered;
    note.hidden = index === 0;
    pairsLayer.setAttribute('display', index ? 'none' : 'inline');
    skyline.setAttribute('display', index ? 'inline' : 'none');
    dials.hidden = index !== 3;
    dials.innerHTML = index === 3 ? '<button type="button"></button>'.repeat(3) : '';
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

export const lettersLab = {
  title: 'Breaking ciphers',
  invite: 'Encrypt a word with a Caesar wheel, then break three messages without being given the key.',
  emblem,
  goals: ['Encrypt HELLO with the key 3', 'Break a Caesar cipher by trying every key', 'Find the key from letter frequencies alone', 'Find a Vigenère key, one letter at a time'],
  build,
};
