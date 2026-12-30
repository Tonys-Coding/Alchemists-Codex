/** Encryption, lesson 6: agree on a color with a stranger while someone watches the whole table. */
import { DH_BASE, DH_PRIME, mixPaint, paintGap, powMod } from './cipher-core.mjs?v=1';
import { asButton, backRoom, between, glide, group, hoodedFigure, label, makeStage, onDrag, rgb, set, shape } from './lab-scene.mjs?v=1';

const COMMON = [246, 205, 74];
const TABLE = 232;
const MINE = 98;
const THEIRS = 262;
const EVE_SECRET = 288;

/** A strong pigment for each secret number. */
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
  const stage = makeStage({ height: 326, name: 'You and a stranger at a table, with Eve watching from behind it' });
  const table = group({});
  const kitchen = group({});
  stage.append(backRoom({ height: 326, counter: TABLE, light: [180, 90, 200] }), table, kitchen);
  room.stage.append(stage);

  let mySecret = 200;
  let theirSecret = 20;
  let isCrooked = false; // Eve swaps the glasses instead of only watching
  let step = 0;
  let isBusy = false;

  /* ---------- The table ---------- */

  const eve = hoodedFigure();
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
  table.prepend(eve);
  table.append(
    label('Eve writes down', 180, 137, { class: 's-tiny' }),
    label('YOU', 52, TABLE + 24, { class: 's-tiny' }),
    label('STRANGER', 308, TABLE + 24, { class: 's-tiny' }),
    myNumber,
    theirNumber,
    label('the same, in numbers', 180, 300, { class: 's-tiny' }),
    hint,
    theirPot.el,
    theirGlass.el,
    myGlass.el,
    myPot.el
  );

  const homes = { pot: [40, TABLE - 4], mine: [MINE, TABLE - 4], theirs: [THEIRS, TABLE - 4], theirPot: [320, TABLE - 4] };
  const mixed = (...secrets) => mixPaint([[COMMON, 1], ...secrets.map((secret) => [pigment(secret), 1])]);
  const partner = () => (isCrooked ? EVE_SECRET : theirSecret);

  function setTable() {
    step = 0;
    // Out of a few strangers, take the one whose color mixes brightest with yours: opposite colors only make mud.
    const brightness = (secret) => Math.max(...mixed(mySecret, secret)) - Math.min(...mixed(mySecret, secret));
    const strangers = Array.from({ length: 6 }, () => (mySecret + (Math.random() < 0.5 ? 1 : -1) * (50 + Math.floor(Math.random() * 90)) + 360) % 360);
    theirSecret = strangers.sort((a, b) => brightness(b) - brightness(a))[0];
    myGlass.show(COMMON);
    theirGlass.show(COMMON);
    myPot.show(pigment(mySecret));
    theirPot.show(pigment(theirSecret));
    myGlass.move(...homes.mine);
    theirGlass.move(...homes.theirs);
    myPot.move(...homes.pot);
    theirPot.move(...homes.theirPot);
    sticky.forEach((swatch, i) => set(swatch, { fill: i ? 'transparent' : rgb(COMMON) }));
    eve.setAttribute('transform', isCrooked ? 'translate(180 106) scale(1.6)' : 'translate(180 92) scale(1.4)');
    myNumber.textContent = `start: ${DH_BASE}`;
    theirNumber.textContent = `start: ${DH_BASE}`;
    myPot.el.setAttribute('aria-disabled', 'false');
    showStep();
  }

  function showStep() {
    const arrows = ['M48 176q22 -30 44 -4', `M${MINE + 6} 172q${(THEIRS - MINE) / 2} -58 ${THEIRS - MINE - 14} -4`, 'M48 176q22 -30 44 -4', ''];
    hint.setAttribute('d', isBusy ? '' : arrows[step]);
    mySlide.input.disabled = step > 0;
    const words = isCrooked
      ? ['Eve is at the table now, and every glass goes through her hands. Pour your secret into your glass, as before.', 'Send your glass across.', 'A glass has come back. Pour your secret in.']
      : ['Both glasses start with the same yellow, and Eve knows it. Drag your secret color into your glass.', 'Your secret is hidden in the mix. Now drag your glass across the table. Eve will see it go by.', 'The stranger’s glass came back to you. Pour your secret into it as well.'];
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
    myNumber.textContent = `6^you = ${publicNumber(mySecret)}`;
    theirNumber.textContent = `6^them = ${publicNumber(theirSecret)}`;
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
      // Each side gets a glass that Eve mixed herself.
      myGlass.show(mixed(EVE_SECRET));
      theirGlass.show(mixed(EVE_SECRET));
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
    await Promise.all([myGlass.turnInto(mixed(mySecret, partner())), theirGlass.turnInto(mixed(theirSecret, isCrooked ? EVE_SECRET : mySecret))]);
    const shared = (other, secret) => powMod(publicNumber(other), BigInt(secret + 2), DH_PRIME);
    myNumber.textContent = `key: ${shared(partner(), mySecret)}`;
    theirNumber.textContent = `key: ${shared(isCrooked ? EVE_SECRET : mySecret, theirSecret)}`;
    if (isCrooked) {
      set(sticky[0], { fill: rgb(myGlass.color) });
      set(sticky[1], { fill: rgb(theirGlass.color) });
      set(sticky[2], { fill: 'transparent' });
    }
  }

  function finish() {
    againButton.parentElement.hidden = false;
    if (isCrooked) {
      room.reach(2);
      room.say('Look at the two glasses. They don’t match, and Eve holds both colors. You agreed on a secret, but with her. Nothing in the paint says who mixed it.', 'is-good');
      return;
    }
    room.reach(0);
    room.say('The same color on both sides, and it never crossed the table. Eve saw everything that did.', 'is-good');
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
  asButton(myPot.el, 'Your secret color. Pour it in', () => step % 2 === 0 && advance());
  asButton(myGlass.el, 'Your glass. Send it across', () => step === 1 && advance());
  carry(myPot, () => homes.pot, () => homes.mine, () => step === 0 || step === 2);
  carry(myGlass, () => homes.mine, () => homes.theirs, () => step === 1);

  /* ---------- Eve's kitchen ---------- */

  const bowl = shape('ellipse', { cx: 150, cy: 160, rx: 74, ry: 21, class: 'bowl-paint' });
  const target = shape('rect', { x: 268, y: 56, width: 64, height: 64, class: 'swatch' });
  const reading = label('', 150, 232, { class: 's-label' });
  kitchen.append(
    group({ transform: 'translate(44 116) scale(0.9)' }, hoodedFigure()),
    shape('path', { d: 'M70 158q8 58 80 58t80 -58z', class: 'bowl' }),
    shape('ellipse', { cx: 150, cy: 158, rx: 80, ry: 25, class: 'bowl-rim' }),
    bowl,
    label('What they share', 300, 44, { class: 's-tiny' }),
    target,
    reading
  );
  let inBowl = [];
  const attempts = new Set();
  const pots = [
    { name: 'Yellow', color: () => COMMON },
    { name: 'Your glass', color: () => mixed(mySecret) },
    { name: 'Their glass', color: () => mixed(theirSecret) },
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
    kitchen.append(jar.el);
    return { ...pot, jar };
  });

  function showKitchen() {
    pots.forEach((pot) => pot.jar.show(pot.color()));
    set(target, { fill: rgb(mixed(mySecret, theirSecret)) });
    emptyBowl();
    room.say('You’re Eve now. These three are all you ever saw. Pour them together and try to reach the color on the right.');
  }

  function emptyBowl() {
    inBowl = [];
    set(bowl, { fill: 'transparent' });
    reading.textContent = 'The bowl is empty';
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
      room.say(gap < 24 ? 'Near, but this lock needs the exact color. Near is worth nothing.' : 'Not it. Try another mix, or empty the bowl and start over.');
      return;
    }
    room.reach(1);
    room.say('Every mix has too much yellow in it, and you can’t take yellow out. That is the trick: easy to mix, hopeless to unmix. With numbers of the real size, unmixing would take longer than the age of the universe.', 'is-good');
  }

  /* ---------- Controls ---------- */

  const mySlide = room.bench.slide({
    name: 'Your secret color',
    min: 0,
    max: 359,
    value: mySecret,
    read: (value) => `secret ${value + 2}`,
    change: (value) => {
      mySecret = value;
      myPot.show(pigment(value));
    },
  });
  mySlide.input.classList.add('is-hues');
  const [emptyButton] = room.bench.buttons([['Empty the bowl', emptyBowl]]);
  const [againButton] = room.bench.buttons([['Set the table again', () => {
    againButton.parentElement.hidden = true;
    setTable();
  }]]);

  room.onTask = (index) => {
    const isKitchen = index === 1;
    isCrooked = index === 2;
    set(table, { display: isKitchen ? 'none' : null });
    set(kitchen, { display: isKitchen ? null : 'none' });
    emptyButton.parentElement.hidden = !isKitchen;
    mySlide.el.hidden = isKitchen;
    againButton.parentElement.hidden = true;
    if (isKitchen) showKitchen();
    else setTable();
  };
  room.onTask(0);
}

const emblem = () => {
  const [left, right] = [glass(), glass()];
  left.show(mixPaint([[COMMON, 1], [pigment(200), 1]]));
  right.show(mixPaint([[COMMON, 1], [pigment(350), 1]]));
  left.move(-23, 26);
  right.move(23, 26);
  return group({}, left.el, right.el);
};

export const paintLab = {
  title: 'Paint across the table',
  sign: 'Both chairs, and Eve’s',
  invite: 'Agree on a secret color with a stranger, out loud, while someone writes everything down.',
  emblem,
  goals: ['Agree on a color while Eve watches', 'Sit in Eve’s chair and try to mix that color', 'Do it again with Eve handling the glasses'],
  build,
};
