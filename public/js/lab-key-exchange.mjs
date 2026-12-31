/** Encryption, lesson 6: a small RSA key pair, then Diffie–Hellman with paint and numbers, listener included. */
import { DH_BASE, DH_PRIME, mixPaint, paintGap, powMod } from './cipher-core.mjs?v=2';
import { asButton, backRoom, between, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, rgb, set, shape } from './lab-scene.mjs?v=2';

const COMMON = [246, 205, 74];
const TABLE = 232;
const MINE = 98;
const THEIRS = 262;
const ATTACKER = 288; // the attacker's own private key
/** The key pair from the lesson: p = 61, q = 53. */
const RSA = { n: 3233n, public: 17n, private: 2753n };

/** A strong pigment for each private key. */
function pigment(hue) {
  const part = (n) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (0.46 - 0.42 * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [part(0), part(8), part(4)];
}
const publicNumber = (secret) => powMod(DH_BASE, BigInt(secret + 2), DH_PRIME);

/** A glass that can hold paint and change color. */
function glass({ size = 1, tone = '' } = {}) {
  const paint = shape('path', { d: 'M-17 -30h34l-3 30h-28z', class: 'glass-paint' });
  const el = group(
    { class: `glass ${tone}` },
    shape('rect', { x: -34, y: -60, width: 68, height: 72, fill: 'transparent' }),
    group({ transform: `scale(${size})` }, paint, shape('path', { d: 'M-20 -46h40l-5 48h-30z', class: 'glass-wall' }), shape('path', { d: 'M-13 -38l3 32', class: 'glass-shine' }))
  );
  let now = null;
  const show = (color) => {
    now = color;
    set(paint, { fill: color ? rgb(color) : 'transparent' });
  };
  show(null);
  return {
    el,
    show,
    get color() {
      return now;
    },
    move: (x, y) => el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`),
    turnInto: (color) => {
      const from = now || color;
      return glide(500, (t) => show(from.map((value, i) => Math.round(between(value, color[i], t)))));
    },
  };
}

function build(room) {
  const stage = makeStage({ height: 326, name: 'A key pair and a number, and later two sides exchanging public keys while an attacker watches' });
  const table = group({});
  const attack = group({});
  const rsa = group({});
  stage.append(backRoom({ height: 326, counter: TABLE, light: [180, 90, 200] }), rsa, table, attack);
  room.stage.append(stage);

  let mySecret = 200;
  let theirSecret = 20;
  let isCrooked = false; // the attacker swaps the public keys instead of only watching
  let step = 0;
  let isBusy = false;

  /* ---------- Task 1: a small RSA key pair ---------- */

  let number = 65;
  let box = { value: 65n, kind: 'plain' };
  const card = shape('rect', { x: 96, y: 62, width: 168, height: 92, class: 'tag-paper' });
  const cardName = label('', 180, 84, { class: 's-small is-inked' });
  const cardValue = label('', 180, 130, { class: 'number-big' });
  const formula = label('', 180, 184, { class: 's-label' });
  const padlock = group({ transform: 'translate(180 52)' }, shape('path', { d: 'M-10 -4v-8a10 10 0 0 1 20 0v8', class: 'wire-shackle' }), shape('path', { d: 'M-17 -4h34v22h-34z', class: 'tool-brass' }), shape('path', { d: 'M0 3a4 4 0 0 1 2 7l1.500 4h-7l1.500 -4a4 4 0 0 1 2 -7z', class: 'box-keyhole' }));
  rsa.append(label('Drag a key onto the number', 180, 24, { class: 's-small' }), card, cardName, cardValue, padlock, formula);

  for (const { id, x, tone } of [{ id: 'public', x: 92, tone: 'is-brass' }, { id: 'private', x: 268, tone: 'is-wax' }]) {
    const art = group({}, group({ transform: 'scale(1.7)' }, keyShape(tone)));
    const el = group(
      { transform: `translate(${x} 256)` },
      shape('rect', { x: -78, y: -26, width: 156, height: 88, fill: 'transparent' }),
      art,
      label(id === 'public' ? 'Public key' : 'Private key', 0, 38, {}),
      label(`${RSA[id]}, ${RSA.n}`, 0, 55, { class: 's-tiny' })
    );
    asButton(el, id === 'public' ? 'Use the public key' : 'Use the private key', () => applyKey(id));
    onDrag(stage, el, {
      move: (at, { from }) => {
        art.setAttribute('transform', `translate(${at.x - from.x} ${at.y - from.y})`);
        card.classList.toggle('is-lit', Math.abs(at.x - 180) < 96 && at.y < 176);
      },
      end: (at, { from, hasMoved }) => {
        card.classList.remove('is-lit');
        glide(200, (part) => art.setAttribute('transform', `translate(${(at.x - from.x) * (1 - part)} ${(at.y - from.y) * (1 - part)})`));
        if (!hasMoved || (Math.abs(at.x - 180) < 96 && at.y < 176)) applyKey(id);
      },
    });
    rsa.append(el);
  }

  function showNumber(formulaText = '') {
    cardName.textContent = { plain: 'Plaintext', locked: 'Ciphertext', signed: 'Signed number' }[box.kind];
    cardValue.textContent = box.value;
    formula.textContent = formulaText;
    padlock.setAttribute('display', box.kind === 'locked' ? 'inline' : 'none');
  }

  function applyKey(id) {
    const before = box;
    const result = powMod(before.value, RSA[id], RSA.n);
    const sum = `${before.value}^${RSA[id]} mod ${RSA.n} = ${result}`;
    const opposite = { locked: 'private', signed: 'public' }[before.kind];
    if (before.kind !== 'plain' && id !== opposite) {
      room.sound('crack');
      formula.textContent = sum;
      room.say(`${result} is not your number. ${id === 'public' ? 'The public key can’t undo what it did itself. Only the private key can.' : 'The private key can’t undo what it did itself. Only the public key can.'}`, 'is-bad');
      return;
    }
    room.sound('scroll');
    box = { value: result, kind: before.kind !== 'plain' ? 'plain' : id === 'public' ? 'locked' : 'signed' };
    showNumber(sum);
    if (box.kind === 'locked') room.say('Encrypted with the public key, which anyone may have. Now try to get the number back. Which key does it?');
    else if (box.kind === 'signed') room.say('This hides nothing, because everyone has the public key to undo it. But only you could have made it. That’s a signature, and lesson 7 is about those.');
    else if (before.kind === 'signed') room.say('The public key undid what the private key did. Now start with the public key.');
    else {
      room.reach(0);
      room.say(`The private key gave ${result} back. Anyone can encrypt for you, and only you can decrypt. Real keys work the same way, with numbers of more than 600 digits.`, 'is-good');
    }
  }

  /* ---------- Tasks 2 and 4: the exchange ---------- */

  const attacker = hoodedFigure();
  const watching = label('', 180, 137, { class: 's-tiny' });
  const sticky = [0, 1, 2].map((i) => {
    const swatch = shape('rect', { x: -13, y: -13, width: 26, height: 26, class: 'swatch' });
    table.append(group({ transform: `translate(${148 + i * 32} 158)` }, swatch));
    return swatch;
  });
  const myGlass = glass();
  const theirGlass = glass();
  const myPot = glass({ size: 0.74, tone: 'is-secret' });
  const theirPot = glass({ size: 0.74, tone: 'is-secret' });
  const cloth = shape('path', { d: 'M-22 2l4 -34q18 -12 36 0l4 34q-22 6 -44 0z', class: 'cloth' });
  theirPot.el.append(cloth, label('?', 0, -10, { class: 's-big' }));
  const myNumber = label('', MINE - 16, 272, { class: 's-label' });
  const theirNumber = label('', THEIRS + 16, 272, { class: 's-label' });
  const hint = shape('path', { class: 'hint-path' });
  table.prepend(attacker);
  table.append(
    watching,
    label('YOU', 52, TABLE + 24, { class: 's-tiny' }),
    label('THE SERVER', 306, TABLE + 24, { class: 's-tiny' }),
    myNumber,
    theirNumber,
    label('The same exchange in numbers, with g = 6 and p = 99991', 180, 304, { class: 's-tiny' }),
    hint,
    theirPot.el,
    theirGlass.el,
    myGlass.el,
    myPot.el
  );

  const homes = { pot: [40, TABLE - 4], mine: [MINE, TABLE - 4], theirs: [THEIRS, TABLE - 4], theirPot: [320, TABLE - 4] };
  const mixed = (...secrets) => mixPaint([[COMMON, 1], ...secrets.map((secret) => [pigment(secret), 1])]);
  const partner = () => (isCrooked ? ATTACKER : theirSecret);

  function setTable() {
    step = 0;
    // Out of a few private keys, take the one whose color mixes brightest with yours: opposite colors only make mud.
    const brightness = (secret) => Math.max(...mixed(mySecret, secret)) - Math.min(...mixed(mySecret, secret));
    const others = Array.from({ length: 6 }, () => (mySecret + (Math.random() < 0.5 ? 1 : -1) * (50 + Math.floor(Math.random() * 90)) + 360) % 360);
    theirSecret = others.sort((a, b) => brightness(b) - brightness(a))[0];
    myGlass.show(COMMON);
    theirGlass.show(COMMON);
    myPot.show(pigment(mySecret));
    theirPot.show(pigment(theirSecret));
    myGlass.move(...homes.mine);
    theirGlass.move(...homes.theirs);
    myPot.move(...homes.pot);
    theirPot.move(...homes.theirPot);
    sticky.forEach((swatch, i) => set(swatch, { fill: i ? 'transparent' : rgb(COMMON) }));
    watching.textContent = 'The attacker sees';
    attacker.setAttribute('transform', 'translate(180 78) scale(1.2)');
    myNumber.textContent = `private ${mySecret + 2}`;
    theirNumber.textContent = 'private ?';
    myPot.el.setAttribute('aria-disabled', 'false');
    showStep();
  }

  function showStep() {
    const arrows = ['M48 176q22 -30 44 -4', `M${MINE + 6} 172q${(THEIRS - MINE) / 2} -58 ${THEIRS - MINE - 14} -4`, 'M48 176q22 -30 44 -4', ''];
    hint.setAttribute('d', isBusy ? '' : arrows[step]);
    mySlide.input.disabled = step > 0;
    const words = isCrooked
      ? ['Now the attacker can change what goes past, and not just look. Start as before: drag your private key into your glass.', 'That’s your public key. Send it to the server.', 'A public key has come back. Combine it with your private key.']
      : ['Yellow is the public starting value. Drag your private key, the small pot, into your glass. Mixing gives your public key.', 'This mix is your public key, and it’s safe to show. Drag it across to the server.', 'The server’s public key came back. Pour your private key into it.'];
    if (step < 3) room.say(words[step]);
  }

  async function advance() {
    if (isBusy || step > 2) return;
    isBusy = true;
    hint.setAttribute('d', '');
    room.sound('scroll');
    await [pourMine, swap, pourLast][step]();
    step += 1;
    isBusy = false;
    showStep();
    if (step === 3) finish();
  }

  async function pourMine() {
    await Promise.all([myGlass.turnInto(mixed(mySecret)), theirGlass.turnInto(mixed(theirSecret))]);
    myNumber.textContent = `public ${publicNumber(mySecret)}`;
    theirNumber.textContent = `public ${publicNumber(theirSecret)}`;
  }

  async function swap() {
    const [mine, theirs] = [myGlass.color, theirGlass.color];
    await glide(700, (t) => {
      const lift = Math.sin(t * Math.PI) * 26;
      myGlass.move(between(MINE, 180, t), TABLE - 4 - lift);
      theirGlass.move(between(THEIRS, 180, t), TABLE - 4 - lift * 0.4);
    });
    set(sticky[1], { fill: rgb(mine) });
    set(sticky[2], { fill: rgb(theirs) });
    if (isCrooked) {
      // Each side gets a public key that the attacker made.
      myGlass.show(mixed(ATTACKER));
      theirGlass.show(mixed(ATTACKER));
      room.sound('crack');
    } else {
      myGlass.show(theirs);
      theirGlass.show(mine);
    }
    await glide(700, (t) => {
      const lift = Math.sin(t * Math.PI) * 26;
      myGlass.move(between(180, MINE, t), TABLE - 4 - lift);
      theirGlass.move(between(180, THEIRS, t), TABLE - 4 - lift * 0.4);
    });
  }

  async function pourLast() {
    await Promise.all([myGlass.turnInto(mixed(mySecret, partner())), theirGlass.turnInto(mixed(theirSecret, isCrooked ? ATTACKER : mySecret))]);
    const shared = (other, secret) => powMod(publicNumber(other), BigInt(secret + 2), DH_PRIME);
    myNumber.textContent = `shared ${shared(partner(), mySecret)}`;
    theirNumber.textContent = `shared ${shared(isCrooked ? ATTACKER : mySecret, theirSecret)}`;
    if (isCrooked) {
      watching.textContent = 'The attacker has both';
      set(sticky[0], { fill: rgb(myGlass.color) });
      set(sticky[1], { fill: rgb(theirGlass.color) });
      set(sticky[2], { fill: 'transparent' });
    }
  }

  function finish() {
    againButton.parentElement.hidden = false;
    if (isCrooked) {
      room.reach(3);
      room.say('The two results are different, and the attacker has both. You share a secret with the attacker, and so does the server. Nothing in a public key says whose it is. That’s what certificates add in lesson 7.', 'is-good');
      return;
    }
    room.reach(1);
    room.say('Both sides have the same shared secret, and it was never sent. The attacker saw only the starting value and the two public keys.', 'is-good');
  }

  /** Drag `item` to `goal`, or tap it, when it is that step's turn. */
  function carry(item, home, goal, isTurn) {
    onDrag(stage, item.el, {
      start: () => isTurn() && !isBusy,
      move: (at) => item.move(at.x, at.y + 20),
      end: async (at, { hasMoved }) => {
        const isThere = !hasMoved || Math.abs(at.x - goal()[0]) < 48;
        if (isThere && item === myPot) {
          await glide(180, (t) => item.move(between(at.x, goal()[0] - 12, t), between(at.y + 20, TABLE - 60, t)));
          advance();
          await glide(420, (t) => item.move(between(goal()[0] - 12, home()[0], t), between(TABLE - 60, home()[1], t)));
          return;
        }
        if (isThere) {
          item.move(...home());
          advance();
          return;
        }
        glide(200, (t) => item.move(between(at.x, home()[0], t), between(at.y + 20, home()[1], t)));
      },
    });
  }
  asButton(myPot.el, 'Your private key. Pour it in', () => step % 2 === 0 && advance());
  asButton(myGlass.el, 'Your public key. Send it across', () => step === 1 && advance());
  carry(myPot, () => homes.pot, () => homes.mine, () => step === 0 || step === 2);
  carry(myGlass, () => homes.mine, () => homes.theirs, () => step === 1);

  /* ---------- Task 3: what the attacker can do with it ---------- */

  const bowl = shape('ellipse', { cx: 150, cy: 160, rx: 74, ry: 21, class: 'bowl-paint' });
  const target = shape('rect', { x: 268, y: 56, width: 64, height: 64, class: 'swatch' });
  const reading = label('', 150, 232, { class: 's-label' });
  attack.append(
    group({ transform: 'translate(44 116) scale(0.9)' }, hoodedFigure()),
    shape('path', { d: 'M70 158q8 58 80 58t80 -58z', class: 'bowl' }),
    shape('ellipse', { cx: 150, cy: 158, rx: 80, ry: 25, class: 'bowl-rim' }),
    bowl,
    label('Shared secret', 300, 44, { class: 's-tiny' }),
    target,
    reading
  );
  let inBowl = [];
  const attempts = new Set();
  const pots = [
    { name: 'Start value', color: () => COMMON },
    { name: 'Public key 1', color: () => mixed(mySecret) },
    { name: 'Public key 2', color: () => mixed(theirSecret) },
  ].map((pot, i) => {
    const jar = glass({ size: 0.86 });
    const home = [70 + i * 110, 290];
    jar.move(...home);
    jar.el.append(label(pot.name, 0, 24, { class: 's-small' }));
    const pour = () => addToBowl(i);
    asButton(jar.el, `Pour in ${pot.name.toLowerCase()}`, pour);
    onDrag(stage, jar.el, {
      move: (at) => jar.move(at.x, at.y + 20),
      end: (at, { hasMoved }) => {
        if (!hasMoved || (Math.abs(at.x - 150) < 100 && at.y < 235)) pour();
        glide(220, (t) => jar.move(between(at.x, home[0], t), between(at.y + 20, home[1], t)));
      },
    });
    attack.append(jar.el);
    return { ...pot, jar };
  });

  function showAttack() {
    pots.forEach((pot) => pot.jar.show(pot.color()));
    set(target, { fill: rgb(mixed(mySecret, theirSecret)) });
    emptyBowl();
    room.say('You’re the attacker, and these three are all that was ever sent. Try to mix the shared secret on the right from them.');
  }

  function emptyBowl() {
    inBowl = [];
    set(bowl, { fill: 'transparent' });
    reading.textContent = 'Nothing mixed yet';
  }

  function addToBowl(i) {
    room.sound('select');
    inBowl.push(i);
    const mix = mixPaint(inBowl.map((n) => [pots[n].color(), 1]));
    set(bowl, { fill: rgb(mix) });
    const gap = Math.round(paintGap(mix, mixed(mySecret, theirSecret)));
    attempts.add([...inBowl].sort().join(''));
    reading.textContent = gap < 6 ? 'Very close!' : `Off by ${gap}`;
    if (attempts.size < 4 || !inBowl.includes(1) || !inBowl.includes(2)) {
      room.say(gap < 24 ? 'Close, but a key has to be exact. A close one opens nothing.' : 'That isn’t it. Try another mix, or empty the bowl and start again.');
      return;
    }
    room.reach(2);
    room.say('Every mix has too much of the starting color, and you can’t take it out again. You’d need one of the private keys. With numbers it’s the same: raising to a power is easy, and working out which power was used is not.', 'is-good');
  }

  /* ---------- Controls ---------- */

  const numberSlide = room.bench.slide({
    name: 'Your number',
    min: 2,
    max: 99,
    value: number,
    read: String,
    change: (value) => {
      number = value;
      box = { value: BigInt(number), kind: 'plain' };
      showNumber();
    },
  });
  const [restartButton] = room.bench.buttons([['Start with the plaintext again', () => {
    box = { value: BigInt(number), kind: 'plain' };
    showNumber();
    room.say('Back to the plaintext. Drag a key onto it.');
  }]]);
  const mySlide = room.bench.slide({
    name: 'Your private key',
    min: 0,
    max: 359,
    value: mySecret,
    read: (value) => String(value + 2),
    change: (value) => {
      mySecret = value;
      myPot.show(pigment(value));
      myNumber.textContent = `private ${mySecret + 2}`;
    },
  });
  mySlide.input.classList.add('is-hues');
  const [emptyButton] = room.bench.buttons([['Empty the bowl', emptyBowl]]);
  const [againButton] = room.bench.buttons([['Exchange keys again', () => {
    againButton.parentElement.hidden = true;
    setTable();
  }]]);

  room.onTask = (index) => {
    isCrooked = index === 3;
    const showIf = (el, isShown) => set(el, { display: isShown ? 'inline' : 'none' });
    showIf(rsa, index === 0);
    showIf(table, index === 1 || index === 3);
    showIf(attack, index === 2);
    numberSlide.el.hidden = index !== 0;
    restartButton.parentElement.hidden = index !== 0;
    emptyButton.parentElement.hidden = index !== 2;
    mySlide.el.hidden = index === 0 || index === 2;
    againButton.parentElement.hidden = true;
    if (index === 2) showAttack();
    else if (index) setTable();
  };
  room.onTask(0);
  setTable();
  showNumber();
  room.say('This is the small RSA key pair from the lesson. Pick a number, then drag the public key onto it to encrypt it.');
}

const emblem = () => {
  const [left, right] = [glass(), glass()];
  left.show(mixPaint([[COMMON, 1], [pigment(200), 1]]));
  right.show(mixPaint([[COMMON, 1], [pigment(350), 1]]));
  left.move(-23, 26);
  right.move(23, 26);
  return group({}, left.el, right.el);
};

export const keyExchangeLab = {
  title: 'Public and private keys',
  invite: 'Encrypt with a small RSA key, then agree on a shared secret while an attacker sees everything you send.',
  emblem,
  goals: ['Encrypt a number, and find the key that decrypts it', 'Agree on a shared secret with Diffie–Hellman', 'As the attacker, try to make the shared secret', 'Exchange keys again, with the attacker in the middle'],
  build,
};
