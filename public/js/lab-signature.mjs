/** Encryption, lesson 7: sign a message with a real private key, break the signature, and check four more. */
import { asButton, backRoom, fromText, glide, group, label, makeStage, onDrag, onTap, set, sha256, shape, shuffled, toHex, waxStamp } from './lab-scene.mjs?v=2';

const SIGNING = { name: 'ECDSA', namedCurve: 'P-256' };
const WITH = { name: 'ECDSA', hash: 'SHA-256' };
const LETTER = [['Install'], ['version 2.1', 'version 1.0', 'version 9.9'], ['on'], ['all servers', 'one server', 'no servers'], ['by'], ['Friday', 'Monday', 'tonight'], ['.']];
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
  const [publisher, stranger] = await Promise.all([makeKeys(), makeKeys()]);
  let words = LETTER.map(() => 0);
  let seal = null;
  let hasCracked = false;

  const desk = document.createElement('div');
  desk.className = 'stage letter-desk';
  desk.innerHTML = `
    <div class="letter">
      <p class="letter-text"></p>
      <button type="button" class="letter-seal"></button>
      <dl class="letter-facts">
        <div><dt>SHA-256 of the message</dt><dd></dd></div>
        <div><dt>Signature</dt><dd></dd></div>
        <div><dt>Checked with the public key</dt><dd></dd></div>
      </dl>
    </div>`;
  room.stage.append(desk);
  const textEl = desk.querySelector('.letter-text');
  const sealButton = desk.querySelector('.letter-seal');
  const [hashEl, signatureEl, checkEl] = desk.querySelectorAll('dd');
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
    signatureEl.textContent = seal ? `${toHex(seal).slice(0, 20)}…` : 'none yet';
    checkEl.textContent = !seal ? '–' : isWhole ? 'valid' : 'not valid';
    checkEl.className = !seal ? '' : isWhole ? 'is-good' : 'is-bad';
    const now = text();
    sha256(fromText(now)).then((hash) => {
      if (now === text()) hashEl.textContent = `${toHex(hash).slice(0, 20)}…`;
    });
  }

  textEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-word]');
    if (!button) return;
    const i = Number(button.dataset.word);
    words = words.map((at, n) => (n === i ? (at + 1) % LETTER[i].length : at));
    const isWhole = !seal || (await fits(publisher, seal, text()));
    drawLetter(isWhole);
    textEl.querySelector(`[data-word="${i}"]`).focus({ preventScroll: true });
    if (!seal) {
      room.sound('tick');
      room.say('A different message has a different hash. It isn’t signed yet, so you can still change it. Press and hold the seal to sign it.');
      return;
    }
    if (!isWhole) {
      if (!hasCracked) room.sound('crack');
      else room.sound('tick');
      hasCracked = true;
      room.say('Not valid. The message has a different hash now, and the signature was made for the old one. An attacker can change the words, but can’t make a new signature without the private key.', 'is-bad');
      return;
    }
    room.sound('seal');
    if (!hasCracked) return;
    room.reach(1);
    room.say('Valid again, with the same signature. The message has its old hash back. A signature fits one exact message, down to the last letter.', 'is-good');
  });

  function askForSeal() {
    stamp.replaceChildren(shape('circle', { r: 40, class: 'seal-place' }), ring);
    press.textContent = 'Press and hold to sign';
    sealButton.setAttribute('aria-label', 'Press and hold to sign the message');
  }

  let holding = 0;
  async function hold() {
    if (seal) return;
    const mine = (holding += 1);
    sealButton.classList.add('is-pressed');
    await glide(HOLD, (t) => mine === holding && set(ring, { 'stroke-dashoffset': 327 * (1 - t) }), (t) => t);
    if (mine !== holding || seal) return;
    words = LETTER.map((_, i) => words[i]);
    seal = await sign(publisher, text());
    // What was sealed becomes the letter's true text, so changes are measured from here.
    LETTER.forEach((options, i) => options.length > 1 && words[i] && options.unshift(...options.splice(words[i], 1)));
    words = LETTER.map(() => 0);
    sealButton.classList.remove('is-pressed');
    sealButton.classList.add('is-sealed');
    stamp.replaceChildren(breakableSeal(seal, 92));
    press.textContent = '';
    sealButton.setAttribute('aria-label', 'The signature');
    drawLetter();
    room.sound('seal');
    room.reach(0);
    room.say('Signed. The message was hashed, and the hash was signed with your private key. Anyone who has your public key can check it, and only you can make it.', 'is-good');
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

  /* ---------- Four messages, one of them to be trusted ---------- */

  const stage = makeStage({ height: 344, name: 'Four signed messages and a magnifying glass' });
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

  async function layOut() {
    const real = 'Version 2.1 fixes the login page.';
    const realSeal = await sign(publisher, real);
    const forged = 'Install this extra program as well.';
    letters = shuffled([
      { text: real, seal: realSeal, keys: publisher, isReal: true },
      { text: 'Version 2.2 needs your password.', seal: await sign(publisher, 'Version 2.2 needs a restart.'), keys: publisher, flaw: 'The publisher signed a message, and somebody changed the words afterwards. The hash is different, so the signature doesn’t fit.' },
      { text: 'Turn off the firewall first.', seal: realSeal, keys: publisher, flaw: 'This is a real signature of the publisher, copied from another message. It fits that message’s hash and no other.' },
      { text: forged, seal: await sign(stranger, forged), keys: stranger, flaw: 'The signature is valid, but only for the key that came with the message. No certificate says that this key is the publisher’s. Anyone can make a key pair and sign with it.' },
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
          const whose = letter.keys === publisher ? 'Certificate: this public key belongs to the publisher.' : 'Certificate: none for this public key.';
          room.say(`Message ${i + 1}. Signature: ${isWhole ? 'valid' : 'not valid'}. ${whose}`);
        };
        onTap(letter.el, `Message ${i + 1}: ${letter.text}`, () => {
          room.sound('tick');
          moveLens(...letter.at);
          letter.read();
        });
        return letter.el;
      })
    );
    moveLens(180, 304);
    room.say('All four claim to come from the publisher of an app. Drag the glass over each signature to check it.');
  }

  function moveLens(x, y) {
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

  const [pickButton] = room.bench.buttons([['I trust this one', pick, 'is-main']]);
  function pick() {
    if (!chosen) return;
    if (chosen.isReal) {
      room.reach(2);
      room.say('Right. The signature fits the message, and a certificate says whose key it is. You always need both: the first proves that nothing was changed, and the second proves who signed.', 'is-good');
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
      room.say('Now change the signed message. Tap one of the underlined parts, and watch the hash and the check.');
    }
  };
  askForSeal();
  drawLetter();
  room.onTask(0);
  room.say('You publish an app, and this message goes to everyone who runs it. Press and hold the seal to sign it with your private key.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 2)' },
    shape('path', { d: 'M-40 -40h80v72h-80z', class: 'tag-paper' }),
    shape('path', { d: 'M-28 -26h56M-28 -14h56M-28 -2h30', class: 'tool-lines' }),
    group({ transform: 'translate(12 18)' }, waxStamp([21, 14, 27, 10, 31, 6, 9], { size: 44 }))
  );

export const signatureLab = {
  title: 'Sign and verify',
  invite: 'Sign a message with a real private key, break the signature by changing a word, then check four more.',
  emblem,
  size: { width: 360, height: 344 },
  goals: ['Sign the message with your private key', 'Change it until the signature fails, then make it valid again', 'Find the one message out of four that you can trust'],
  build,
};
