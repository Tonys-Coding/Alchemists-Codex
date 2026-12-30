/** Encryption, lesson 7: seal a letter with a real signature, crack it with one word, and find a forgery. */
import { asButton, backRoom, fromText, glide, group, label, makeStage, onDrag, onTap, set, shape, shuffled, waxStamp } from './lab-scene.mjs?v=1';

const SIGNING = { name: 'ECDSA', namedCurve: 'P-256' };
const WITH = { name: 'ECDSA', hash: 'SHA-256' };
const LETTER = [['Pay'], ['the bearer', 'my brother', 'nobody'], ['ten', 'ninety', 'two'], ['crowns for the'], ['grey horse', 'old mill', 'gold ring'], ['by'], ['Friday', 'tonight', 'spring'], ['.']];
const HOLD = 850;

const makeKeys = () => crypto.subtle.generateKey(SIGNING, false, ['sign', 'verify']);
const sign = async (keys, text) => new Uint8Array(await crypto.subtle.sign(WITH, keys.privateKey, fromText(text)));
const fits = (keys, seal, text) => crypto.subtle.verify(WITH, keys.publicKey, seal, fromText(text));

/** A seal that can split down the middle. */
function breakableSeal(bytes, size) {
  const half = (side) => {
    const id = `half-${side}-${Math.random().toString(36).slice(2, 7)}`;
    const reach = size * 0.7;
    const crack = `M0 ${-reach}l${size * 0.08} ${reach * 0.5}l${-size * 0.14} ${reach * 0.35}l${size * 0.12} ${reach * 0.45}l${-size * 0.06} ${reach * 0.7}`;
    return group(
      { class: `seal-half is-${side}` },
      shape('clipPath', { id }, shape('path', { d: `${crack}H${side === 'left' ? -reach : reach}V${-reach}z` })),
      group({ 'clip-path': `url(#${id})` }, waxStamp(bytes, { size }))
    );
  };
  return group({ class: 'seal' }, half('left'), half('right'));
}

async function build(room) {
  const [mira, stranger] = await Promise.all([makeKeys(), makeKeys()]);
  let words = LETTER.map(() => 0);
  let seal = null;
  let hasCracked = false;

  const desk = document.createElement('div');
  desk.className = 'stage letter-desk';
  desk.innerHTML = `
    <div class="letter">
      <p class="letter-text"></p>
      <p class="letter-from">Mira, the brewer</p>
      <button type="button" class="letter-seal"></button>
    </div>`;
  room.stage.append(desk);
  const textEl = desk.querySelector('.letter-text');
  const sealButton = desk.querySelector('.letter-seal');
  const text = () => LETTER.map((options, i) => options[words[i]]).join(' ').replace(' .', '.');

  const stamp = shape('svg', { viewBox: '-60 -60 120 120', 'aria-hidden': 'true' });
  const ring = shape('circle', { r: 52, class: 'hold-ring', 'stroke-dasharray': 327, 'stroke-dashoffset': 327, transform: 'rotate(-90)' });
  const press = document.createElement('span');
  sealButton.append(stamp, press);

  function drawLetter(isWhole = true) {
    textEl.replaceChildren(
      ...LETTER.flatMap((options, i) => {
        const word = options[words[i]];
        if (options.length === 1) return [document.createTextNode(`${word === '.' ? '' : i ? ' ' : ''}${word}`)];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `letter-word${words[i] ? ' is-changed' : ''}`;
        button.dataset.word = i;
        button.textContent = word;
        return [document.createTextNode(' '), button];
      })
    );
    sealButton.classList.toggle('is-broken', !isWhole);
  }

  textEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-word]');
    if (!button) return;
    const i = Number(button.dataset.word);
    words = words.map((at, n) => (n === i ? (at + 1) % LETTER[i].length : at));
    const isWhole = !seal || (await fits(mira, seal, text()));
    drawLetter(isWhole);
    textEl.querySelector(`[data-word="${i}"]`).focus({ preventScroll: true });
    if (!seal) {
      room.sound('tick');
      room.say('Nobody has sealed this yet, so it can say anything. Press and hold the wax when the letter is as Mira wants it.');
      return;
    }
    if (!isWhole) {
      if (!hasCracked) room.sound('crack');
      else room.sound('tick');
      hasCracked = true;
      room.say(`Cracked. Now it says “${text()}” The seal was made for the other words, down to the last letter.`, 'is-bad');
      return;
    }
    room.sound('seal');
    if (!hasCracked) return;
    room.reach(1);
    room.say('Whole again. Nobody pressed it anew. It fits because every word is back where it was. A signature belongs to one exact text.', 'is-good');
  });

  function askForSeal() {
    stamp.replaceChildren(shape('circle', { r: 40, class: 'seal-place' }), ring);
    press.textContent = 'Press and hold';
    sealButton.setAttribute('aria-label', 'Press and hold to seal the letter');
  }

  let holding = 0;
  async function hold() {
    if (seal) return;
    const mine = (holding += 1);
    sealButton.classList.add('is-pressed');
    await glide(HOLD, (t) => mine === holding && set(ring, { 'stroke-dashoffset': 327 * (1 - t) }), (t) => t);
    if (mine !== holding || seal) return;
    words = LETTER.map((_, i) => words[i]);
    seal = await sign(mira, text());
    // What was sealed becomes the letter's true text, so changes are measured from here.
    LETTER.forEach((options, i) => options.length > 1 && words[i] && options.unshift(...options.splice(words[i], 1)));
    words = LETTER.map(() => 0);
    sealButton.classList.remove('is-pressed');
    sealButton.classList.add('is-sealed');
    stamp.replaceChildren(breakableSeal(seal, 92));
    press.textContent = '';
    sealButton.setAttribute('aria-label', 'Mira’s seal');
    drawLetter();
    room.sound('seal');
    room.reach(0);
    room.say('Sealed with Mira’s private key, which never leaves her pocket. Anyone can check it with her public key, and nobody else can make one.', 'is-good');
  }
  function letGo() {
    if (seal) return;
    holding += 1;
    sealButton.classList.remove('is-pressed');
    set(ring, { 'stroke-dashoffset': 327 });
  }
  sealButton.addEventListener('contextmenu', (event) => event.preventDefault());
  sealButton.addEventListener('touchstart', (event) => !seal && event.preventDefault(), { passive: false });
  sealButton.addEventListener('pointerdown', hold);
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) sealButton.addEventListener(type, letGo);
  sealButton.addEventListener('keydown', (event) => (event.key === ' ' || event.key === 'Enter') && !event.repeat && (event.preventDefault(), hold()));
  sealButton.addEventListener('keyup', letGo);

  /* ---------- Four letters, one of them real ---------- */

  const stage = makeStage({ height: 344, name: 'Four letters on a counter and a magnifying glass' });
  const lettersLayer = group({});
  const lens = group(
    { class: 'lens' },
    shape('circle', { r: 34, fill: 'transparent' }),
    shape('path', { d: 'M17 17l25 25', class: 'lens-handle' }),
    shape('circle', { r: 25, class: 'lens-glass' }),
    shape('path', { d: 'M-14 -8a17 17 0 0 1 11 -10', class: 'glass-shine' })
  );
  stage.append(backRoom({ height: 344, light: [180, 150, 230] }), lettersLayer, lens);
  let letters = [];
  let chosen = null;
  let lensAt = [180, 318];

  async function layOut() {
    const real = 'Two barrels of dark ale to the mill.';
    const realSeal = await sign(mira, real);
    letters = shuffled([
      { text: real, seal: realSeal, keys: mira, isReal: true },
      { text: 'Ninety crowns to the bearer.', seal: await sign(mira, 'Nine crowns to the bearer.'), keys: mira, flaw: 'The seal doesn’t fit the words. Mira sealed a letter, and somebody rewrote it afterwards.' },
      { text: 'Free ale for the smith, for life.', seal: realSeal, keys: mira, flaw: 'This seal was lifted from another letter. It is Mira’s, but it was made for different words.' },
      { text: 'Give my horse to the new guard.', seal: await sign(stranger, 'Give my horse to the new guard.'), keys: stranger, flaw: 'The seal is whole, but the key isn’t Mira’s. Anyone can make a key and write “Mira” on it. The guild has never heard of this one.' },
    ]);
    lettersLayer.replaceChildren(
      ...letters.map((letter, i) => {
        const [x, y] = [92 + (i % 2) * 176, 78 + Math.floor(i / 2) * 142];
        letter.at = [x, y + 34];
        const rows = letter.text.match(/\S.{0,17}(?=\s|$)/g);
        letter.el = group(
          { class: 'small-letter', transform: `translate(${x} ${y})` },
          shape('path', { d: 'M-78 -62h156v124h-156z', class: 'tag-paper' }),
          ...rows.map((row, n) => label(row, 0, -42 + n * 17, { class: 'small-letter-text' })),
          group({ transform: 'translate(0 34)' }, waxStamp(letter.seal, { size: 46 }))
        );
        letter.read = async () => {
          chosen = letter;
          for (const item of letters) item.el.classList.toggle('is-aimed', item === letter);
          pickButton.disabled = false;
          const isWhole = await fits(letter.keys, letter.seal, letter.text);
          const whose = letter.keys === mira ? 'The guild vouches for this key: it is Mira’s.' : 'The key says “Mira”. The guild doesn’t know it.';
          room.say(`Letter ${i + 1}. ${isWhole ? 'The seal fits every word.' : 'The seal doesn’t fit these words.'} ${whose}`);
        };
        onTap(letter.el, `Letter ${i + 1}: ${letter.text}`, () => {
          room.sound('tick');
          moveLens(...letter.at);
          letter.read();
        });
        return letter.el;
      })
    );
    moveLens(180, 172);
    room.say('All four say they’re from Mira. Drag the glass over each seal and read what it tells you.');
  }

  function moveLens(x, y) {
    lensAt = [x, y];
    lens.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  }
  asButton(lens, 'Magnifying glass', () => {
    const next = letters[(letters.indexOf(chosen) + 1) % letters.length];
    moveLens(...next.at);
    next.read();
  });
  onDrag(stage, lens, {
    move: (at) => {
      moveLens(at.x, at.y);
      const under = letters.find((letter) => Math.hypot(at.x - letter.at[0], at.y - letter.at[1]) < 34);
      if (under && under !== chosen) {
        room.sound('tick');
        under.read();
      }
    },
  });

  const [pickButton] = room.bench.buttons([['This one is real', pick, 'is-main']]);
  function pick() {
    if (!chosen) return;
    if (chosen.isReal) {
      room.reach(2);
      room.say('That’s the one. The seal fits the words, and someone you trust vouches for the key. You need both. A certificate is that second part, written down.', 'is-good');
      return;
    }
    room.sound('crack');
    chosen.el.classList.add('is-false');
    room.say(chosen.flaw, 'is-bad');
  }

  room.onTask = (index) => {
    const isSorting = index === 2;
    room.stage.replaceChildren(isSorting ? stage : desk);
    pickButton.parentElement.hidden = !isSorting;
    if (isSorting) {
      pickButton.disabled = true;
      room.stage.style.setProperty('--stage-shape', 360 / 344);
      layOut();
    } else if (index === 1) {
      room.say('Now play the thief. Tap one of the underlined words to change it.');
    }
  };
  askForSeal();
  drawLetter();
  room.onTask(0);
  room.say('This is Mira’s order. Change the underlined words if you like, then press and hold the wax to seal it.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 2)' },
    shape('path', { d: 'M-40 -40h80v72h-80z', class: 'tag-paper' }),
    shape('path', { d: 'M-28 -26h56M-28 -14h56M-28 -2h30', class: 'tool-lines' }),
    group({ transform: 'translate(12 18)' }, waxStamp([21, 14, 27, 10, 31, 6, 9], { size: 44 }))
  );

export const sealLab = {
  title: 'Mira’s wax seal',
  sign: 'The sealer’s desk',
  invite: 'Seal a letter with a real signature. Then change one word, and later catch three forgers.',
  emblem,
  size: { width: 360, height: 344 },
  goals: ['Press the seal onto Mira’s letter', 'Crack the seal, then make it whole again', 'Four letters claim to be from Mira. Find the real one'],
  build,
};
