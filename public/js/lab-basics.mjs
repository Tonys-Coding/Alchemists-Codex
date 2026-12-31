/** Encryption, lesson 1: one message, encoded, hashed, and encrypted side by side. Then the way back. */
import { asButton, backRoom, fromText, glide, group, isCalm, keyShape, label, makeStage, onDrag, onTap, pause, randomBytes, set, sha256, shape, toHex } from './lab-scene.mjs?v=1';

const SHORT = 'HELLO';
const LONG = 'HELLO WIDE WORLD';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ROWS = [
  { id: 'base64', name: 'Encoding', how: 'Base64' },
  { id: 'hash', name: 'Hashing', how: 'SHA-256' },
  { id: 'aes', name: 'Encryption', how: 'AES-256-GCM' },
];
const TOP = 96;
const TALL = 88;
const PER_LINE = 32;
const CODES = 1000;

const digits = (code) => String(code).padStart(3, '0');
const linesOf = (text) => text.match(new RegExp(`.{1,${PER_LINE}}`, 'g')) || [''];

const ICONS = {
  base64: () => group({}, shape('path', { d: 'M-24 -16q12 -7 24 0q12 -7 24 0v30q-12 -6 -24 1q-12 -7 -24 -1z', class: 'tool-page' }), label('A', -12, 5, { class: 's-small is-inked' }), label('Q', 12, 5, { class: 's-small is-inked' })),
  hash: () => group({}, shape('path', { d: 'M-7 -22a7 7 0 0 1 14 0l3 18h-20z', class: 'tool-wood' }), shape('path', { d: 'M-17 -4h34v10h-34z', class: 'tool-brass' }), shape('path', { d: 'M-14 6h28v6h-28z', class: 's-wax-edge' })),
  aes: () => group({}, shape('path', { d: 'M-9 -6v-6a9 9 0 0 1 18 0v6', class: 'wire-shackle' }), shape('path', { d: 'M-16 -6h32v22h-32z', class: 'tool-brass' }), shape('path', { d: 'M0 1a4 4 0 0 1 2 7l1.500 5h-7l1.500 -5a4 4 0 0 1 2 -7z', class: 'box-keyhole' })),
};

async function build(room) {
  const stage = makeStage({ height: TOP + TALL * 3 + 4, name: 'A message on top, and three ways to transform it below' });
  const top = group({});
  const rowsLayer = group({});
  stage.append(backRoom({ height: TOP + TALL * 3 + 4, light: [180, 60, 220] }), top, rowsLayer);
  room.stage.append(stage);

  const makeKey = () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const [rightKey, otherKey] = await Promise.all([makeKey(), makeKey()]);
  let message = SHORT;
  let box = null; // what was encrypted: { nonce, data }
  let results = {};
  let hasChanged = false;
  let hasGrown = false;

  /* ---------- Three rows ---------- */

  const rows = ROWS.map(({ id, name, how }, i) => {
    const y = TOP + i * TALL;
    const title = label(name, 47, y + 70, { class: 's-small' });
    const method = label(how, 102, y + 21, { class: 's-tiny is-inked', 'text-anchor': 'start' });
    const size = label('', 338, y + 21, { class: 's-tiny is-inked', 'text-anchor': 'end' });
    const text = group({});
    const paper = shape('path', { d: `M94 ${y + 6}h254v70h-254z`, class: 'tag-paper' });
    const icon = group({ transform: `translate(47 ${y + 34})` }, ICONS[id]());
    const el = group({ class: 'result' }, shape('rect', { x: 8, y: y + 2, width: 344, height: TALL - 8, class: 'result-board' }), icon, title, paper, method, size, text);
    onTap(el, name, () => tryBack(id));
    rowsLayer.append(el);
    return { id, y, el, title, method, size, text, icon };
  });
  const rowOf = (id) => rows.find((row) => row.id === id);

  /** Write a result in lines. Characters that differ from `before` stand out. */
  function write(row, value, before = null) {
    row.text.replaceChildren(
      ...linesOf(value).map((line, n) => {
        const el = shape('text', { x: 102, y: row.y + 41 + n * 18, class: 's-code' });
        let run = null;
        [...line].forEach((char, i) => {
          const isNew = before !== null && before[n * PER_LINE + i] !== char;
          if (!run || run.isNew !== isNew) {
            run = { isNew, el: shape('tspan', { class: isNew ? 'is-new' : '' }) };
            el.append(run.el);
          }
          run.el.append(char);
        });
        return el;
      })
    );
  }

  function answer(row, text, mood) {
    row.text.replaceChildren(label(text, 221, row.y + 52, { class: `result-answer ${mood}` }));
    row.el.classList.toggle('is-open', mood === 'is-good');
  }

  async function transform() {
    const nonce = randomBytes(12);
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, rightKey, fromText(message)));
    box = { nonce, sealed };
    return { base64: btoa(message), hash: toHex(await sha256(fromText(message))), aes: toHex(sealed.slice(0, message.length)) };
  }

  async function show({ isCompared = false } = {}) {
    const before = results;
    results = await transform();
    for (const row of rows) {
      row.el.classList.remove('is-open');
      write(row, results[row.id], isCompared ? before[row.id] : null);
      row.size.textContent = row.id === 'base64' ? `${results.base64.length} characters` : `${results[row.id].length / 2} bytes, in hex`;
      row.el.setAttribute('aria-label', `${row.title.textContent}, result ${results[row.id].slice(0, 12)}`);
    }
  }

  /* ---------- Task 1: the message ---------- */

  function drawMessage() {
    const step = message.length > 8 ? 20.5 : 34;
    const left = 180 - ((message.length - 1) * step) / 2;
    top.replaceChildren(
      label('Message. Tap a letter to change it', 180, 24, { class: 's-small' }),
      ...[...message].map((letter, i) => {
        const el = group({ transform: `translate(${left + i * step} 58)` }, shape('rect', { x: -step / 2 + 1, y: -21, width: step - 2, height: 42, class: 'ink-card' }), label(letter, 0, 6, { class: 'ink-letter' }));
        if (letter !== ' ') onTap(el, `Change ${letter}`, () => change(i));
        return el;
      })
    );
  }

  async function change(i) {
    const next = LETTERS[(LETTERS.indexOf(message[i]) + 1) % 26];
    const old = message[i];
    message = message.slice(0, i) + next + message.slice(i + 1);
    room.sound('tick');
    drawMessage();
    top.querySelectorAll('.s-press')[[...message.slice(0, i)].filter((letter) => letter !== ' ').length].focus({ preventScroll: true });
    await show({ isCompared: true });
    hasChanged = true;
    room.say(`${old} became ${next}, and red marks what changed. Base64 changed in one place. The hash is completely different. So is the ciphertext, because every encryption also uses a new random nonce.`);
    if (hasGrown) compared();
  }

  async function resize(value) {
    const isLong = value === 'long';
    message = isLong ? LONG : SHORT;
    drawMessage();
    await show();
    hasGrown ||= isLong;
    room.say(isLong ? 'A longer message. Base64 and the ciphertext grew with it. The hash is still 32 bytes.' : 'The short message again. Only the hash kept its length.');
    if (hasGrown && hasChanged) compared();
    else if (isLong) room.say('A longer message. Base64 and the ciphertext grew with it. The hash is still 32 bytes. Now change one letter.');
  }

  function compared() {
    if (room.isMet(0)) return;
    room.reach(0);
    room.say('Encoding follows the message closely. A hash has a fixed length and changes completely. Ciphertext is as long as the message, and looks random.', 'is-good');
  }

  const lengthChoice = room.bench.choice({ name: 'Message length', options: [['short', '5 letters'], ['long', '16 letters']], value: 'short', pick: resize });

  /* ---------- Task 2: the way back ---------- */

  let held = null;
  const tried = new Set();
  const KEYS = [
    { id: 'right', name: 'The right key', tone: 'is-brass', x: 100 },
    { id: 'other', name: 'Another key', tone: 'is-iron', x: 260 },
  ];

  function drawKeys() {
    top.replaceChildren(
      label('Tap a result, or drag a key onto it', 180, 24, { class: 's-small' }),
      ...KEYS.map((key) => {
        const art = group({}, group({ transform: 'scale(1.35)' }, keyShape(key.tone)));
        const el = group({ class: 'tool', transform: `translate(${key.x} 54)`, 'data-key': key.id }, shape('rect', { x: -70, y: -22, width: 140, height: 56, fill: 'transparent' }), art, label(key.name, 0, 30, { class: 's-small' }));
        const pick = () => {
          held = held === key.id ? null : key.id;
          for (const item of top.querySelectorAll('.tool')) item.classList.toggle('is-picked', item.dataset.key === held);
          room.say(held ? `You’re holding ${key.id === 'right' ? 'the right key' : 'another key'}. Tap a result to use it.` : 'You put the key down.');
        };
        asButton(el, key.name, pick);
        onDrag(stage, el, {
          move: (at, { from }) => {
            art.setAttribute('transform', `translate(${at.x - from.x} ${at.y - from.y})`);
            for (const row of rows) row.el.classList.toggle('is-aimed', isOver(row, at));
          },
          end: (at, { from, hasMoved }) => {
            for (const row of rows) row.el.classList.remove('is-aimed');
            glide(200, (t) => art.setAttribute('transform', `translate(${(at.x - from.x) * (1 - t)} ${(at.y - from.y) * (1 - t)})`));
            const row = rows.find((item) => isOver(item, at));
            if (!hasMoved) pick();
            else if (row) tryBack(row.id, key.id);
          },
        });
        return el;
      })
    );
  }
  const isOver = (row, { y }) => y > row.y && y < row.y + TALL;

  async function tryBack(id, key = held) {
    if (room.task() === 0) {
      room.say('Change the message on top, and compare the three results.');
      return;
    }
    if (room.task() !== 1) return;
    const row = rowOf(id);
    const outcomes = {
      base64: async () => {
        answer(row, atob(results.base64), 'is-good');
        return [key ? 'Decoded. The key wasn’t needed, because Base64 has no place for one.' : 'Decoded, without any key. Everyone can do this, so encoding protects nothing.', 'is-good'];
      },
      hash: async () => {
        answer(row, 'No way back', 'is-bad');
        return [`${key ? 'A key doesn’t help here. ' : ''}A hash can’t be reversed. The message isn’t inside those 32 bytes, so there’s nothing to take out.`, 'is-bad'];
      },
      aes: async () => {
        if (!key) return ['Without a key, this is all you get: bytes that look random.', 'is-bad', false];
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.nonce }, key === 'right' ? rightKey : otherKey, box.sealed).catch(() => null);
        if (!plain) return ['The wrong key doesn’t give you a wrong message. AES-GCM notices, and refuses to decrypt.', 'is-bad', false];
        answer(row, new TextDecoder().decode(plain), 'is-good');
        return ['Decrypted. With the right key you get the exact message back, and only with the right key.', 'is-good'];
      },
    };
    const [text, mood, isDone = true] = await outcomes[id]();
    room.sound(mood === 'is-good' ? 'scroll' : 'crack');
    room.say(text, mood);
    if (isDone) tried.add(id);
    if (tried.size === 3 && !room.isMet(1)) {
      room.reach(1);
      room.say(`${text} That’s all three: anyone can decode, nobody can reverse a hash, and only a key holder can decrypt.`, 'is-good');
    }
  }

  /* ---------- Task 3: guessing what was hashed ---------- */

  let secret = '';
  let guess = 0;
  let isSearching = false;

  async function setCode() {
    secret = toHex(await sha256(fromText(digits(150 + Math.floor(Math.random() * 800)))));
    guess = 0;
    top.replaceChildren(label('A 3-digit code was hashed with SHA-256.', 180, 40, { class: 's-label' }), label('Which code was it?', 180, 62, { class: 's-label' }));
    const [stored, yours, count] = rows;
    stored.title.textContent = 'Stored';
    stored.method.textContent = 'The hash you were given';
    yours.title.textContent = 'Your guess';
    count.el.setAttribute('display', 'none');
    for (const row of [stored, yours]) {
      row.size.textContent = '';
      row.el.classList.remove('is-open');
      row.icon.replaceChildren(ICONS.hash());
      set(row.el, { 'aria-disabled': 'true', tabindex: -1 });
    }
    write(stored, secret);
    await tryCode(0);
  }

  async function tryCode(code) {
    guess = code;
    const hash = toHex(await sha256(fromText(digits(code))));
    if (guess !== code) return false;
    const [, yours] = rows;
    yours.method.textContent = `The hash of ${digits(code)}`;
    write(yours, hash);
    const isFound = hash === secret;
    yours.el.classList.toggle('is-open', isFound);
    return isFound;
  }

  function found() {
    room.sound('confirm');
    room.reach(2);
    room.say(`The two hashes are equal, so the code was ${digits(guess)}. Nothing was reversed. There were only 1,000 possible inputs, and checking them all takes a moment. That is why short or common secrets need more than a plain hash.`, 'is-good');
  }

  const guessSlide = room.bench.slide({
    name: 'Your guess',
    min: 0,
    max: CODES - 1,
    value: 0,
    read: digits,
    change: async (value) => {
      if (isSearching) return;
      if (await tryCode(value)) found();
      else if (guess === value) room.say(`${digits(value)} gives a completely different hash. Nothing in it says whether you’re close.`);
    },
  });
  const [searchButton] = room.bench.buttons([['Try all 1,000 codes', search, 'is-main']]);

  async function search() {
    isSearching = true;
    searchButton.disabled = true;
    for (let code = 0; code < CODES; code += 1) {
      if (await tryCode(code)) break;
      if (code % 12 === 0) {
        guessSlide.show(code);
        if (!isCalm()) await pause(16);
      }
    }
    guessSlide.show(guess);
    isSearching = false;
    searchButton.disabled = false;
    found();
  }

  room.onTask = async (index) => {
    lengthChoice.el.hidden = index !== 0;
    guessSlide.el.hidden = index !== 2;
    searchButton.parentElement.hidden = index !== 2;
    if (index === 1) {
      drawKeys();
      await show();
      room.say('Now try to get the message back from each result. Tap a result to try it without a key, or drag a key onto it.');
    }
    if (index === 2) {
      await setCode();
      room.say('A hash can’t be reversed, but you can hash a guess and compare. Move the slider, or let the browser try every code.');
    }
  };

  drawMessage();
  await show();
  room.onTask(0);
  room.say('The same message, three times: encoded, hashed, and encrypted. Tap a letter and watch what happens to each result.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 4)' },
    ...['base64', 'hash', 'aes'].map((id, i) => group({ transform: `translate(${[-27, 27, 0][i]} ${[20, 20, -20][i]}) scale(0.95)` }, ICONS[id]()))
  );

export const basicsLab = {
  title: 'Encode, hash, encrypt',
  invite: 'Send one message through all three, compare the results, and try to get it back.',
  emblem,
  goals: ['Change a letter, then try the longer message', 'Try to get the message back from all three results', 'Find the 3-digit code behind a hash'],
  build,
};
