/** Encryption, lesson 9: a wheel that only turns forward, and a thief who arrives in the middle. */
import { openedBy } from './cipher-core.mjs?v=1';
import { asButton, asSlider, backRoom, between, glide, group, hoodedFigure, label, makeStage, onDrag, randomBytes, sha256, shape, toHex, waxStamp } from './lab-scene.mjs?v=1';

const HUB = { x: 104, y: 112 };
const TEETH = 12;
const CLICK = 360 / TEETH;
const NOTES = ['hello', 'at noon', 'bring', 'the map', 'to the', 'bridge', 'tell', 'nobody', 'burn', 'these', 'notes', 'bye'];
const THIEF = [244, 84];
const POT = [316, 172];

const join = (...parts) => new Uint8Array(parts.flatMap((part) => [...part]));
const spot = (i) => [40 + (i % 6) * 56, i < 6 ? 242 : 292];

function wheelPath(isSmooth) {
  if (isSmooth) return 'M0 -66a66 66 0 1 1 0 132a66 66 0 1 1 0 -132z';
  const at = (degrees, reach) => `${(Math.sin((degrees * Math.PI) / 180) * reach).toFixed(1)} ${(-Math.cos((degrees * Math.PI) / 180) * reach).toFixed(1)}`;
  return `M${Array.from({ length: TEETH }, (_, i) => `${at(i * CLICK, 74)}L${at(i * CLICK, 58)}L${at((i + 1) * CLICK, 74)}`).join('L')}z`;
}

function build(room) {
  const stage = makeStage({ height: 322, name: 'A toothed wheel that holds the key, a shelf of sealed notes, a thief, and a pot of fresh paint' });
  const teeth = shape('path', { class: 'ratchet-teeth' });
  const seal = group({});
  const face = group({}, teeth, shape('circle', { r: 48, class: 'ratchet-face' }), ...[0, 120, 240].map((turn) => shape('path', { d: 'M0 -46v14', class: 'ratchet-spoke', transform: `rotate(${turn})` })), shape('circle', { cy: -38, r: 7, class: 'crank-knob' }));
  const wheel = group({ transform: `translate(${HUB.x} ${HUB.y})` }, shape('circle', { r: 78, fill: 'transparent' }), face, shape('circle', { r: 30, class: 'ratchet-hub' }), seal);
  const pawl = shape('path', { d: 'M0 0l-30 9l-3 -8l30 -12z', class: 'ratchet-pawl' });
  const keyText = label('', HUB.x, 200, { class: 's-label' });
  const thief = hoodedFigure();
  const thiefSlip = label('', 244, 144, { class: 's-small' });
  const pot = group({}, shape('path', { d: 'M-17 -20h34l-3 28h-28z', class: 'fresh-paint' }), shape('path', { d: 'M-20 -26h40v7h-40z', class: 'tool-brass' }), shape('path', { d: 'M-16 -26a16 14 0 0 1 32 0', class: 'pot-handle' }), shape('rect', { x: -30, y: -44, width: 60, height: 70, fill: 'transparent' }));
  const notesLayer = group({});
  stage.append(
    backRoom({ height: 322, counter: 214, light: [150, 100, 200] }),
    wheel,
    group({ transform: `translate(${HUB.x + 72} ${HUB.y - 72})` }, pawl, shape('circle', { r: 5, class: 'tool-brass' })),
    keyText,
    thiefSlip,
    label('Fresh paint', POT[0], POT[1] + 26, { class: 's-small' }),
    notesLayer,
    pot,
    thief
  );
  room.stage.append(stage);

  let isRatchet = true;
  let chain = randomBytes(32);
  let angle = 0;
  let clicks = 0;
  let notes = [];
  let stolenAt = null;
  let mixes = [];
  let isBusy = false;

  const isOut = (i) => stolenAt !== null && openedBy({ sent: notes.length, stolenAt, mixes, isRatchet }).includes(i);
  const openCount = () => notes.filter((_, i) => isOut(i)).length;

  function turnTo(degrees) {
    angle = degrees;
    face.setAttribute('transform', `rotate(${degrees.toFixed(1)})`);
    const part = (((degrees % CLICK) + CLICK) % CLICK) / CLICK;
    pawl.setAttribute('transform', `rotate(${isRatchet ? -part * 16 : -24})`);
  }

  function showKey() {
    seal.replaceChildren(waxStamp(chain, { size: 50 }));
    keyText.textContent = `key ${toHex(chain).slice(0, 8)}…`;
  }

  function showNotes() {
    notesLayer.replaceChildren(
      ...notes.map((note, i) => {
        const [x, y] = spot(i);
        const isOpen = isOut(i);
        return group(
          { class: `note ${isOpen ? 'is-open' : ''}`, transform: `translate(${x} ${y})` },
          shape('path', { d: 'M-24 -17h48v34h-48z', class: 'tag-paper' }),
          isOpen ? label(NOTES[i], 0, 4, { class: 'note-text' }) : shape('path', { d: 'M-24 -17l24 18l24 -18', class: 'tool-lines' }),
          isOpen ? null : group({ transform: 'translate(0 2)' }, waxStamp(note, { size: 25 }))
        );
      })
    );
    announce(notes.length);
  }

  /** One click: seal a note with a key made from this one, then replace this one for good. */
  async function click() {
    if (isBusy) return;
    if (notes.length >= NOTES.length) {
      room.say('The shelf is full. Start a new conversation.');
      return;
    }
    isBusy = true;
    notes.push(await sha256(join(chain, [1])));
    if (isRatchet) chain = await sha256(join(chain, [2]));
    else notes[notes.length - 1] = chain;
    isBusy = false;
    room.sound('tick');
    showKey();
    showNotes();
    afterNote();
  }

  function afterNote() {
    const last = notes.length - 1;
    if (stolenAt === null) {
      if (!isRatchet) room.say(notes.length < 3 ? 'Same key, same seal. Send a few more.' : 'Every seal on the shelf is the same. Now drag the thief onto the wheel.');
      else room.say(notes.length < 3 ? 'Click. The note got a key of its own, and the wheel’s key was replaced by its hash. Keep going.' : 'Every note has its own seal. When you’re ready, drag the thief onto the wheel, or tap the thief.');
      return;
    }
    if (isOut(last)) {
      room.say(isRatchet ? 'That one opened. The thief turns a copy of the wheel along with you, so every new note is open too. Fresh paint would spoil that copy.' : 'And that one. There is no way to get rid of the thief here.', 'is-bad');
      return;
    }
    if (isRatchet && room.isMet(0) && openCount()) {
      room.reach(1);
      room.say(`Shut again. The thief’s copy went wrong the moment something new was mixed in, so only ${openCount() === 1 ? 'one note' : `${openCount()} notes`} got out. Signal does this each time the talk changes direction.`, 'is-good');
    } else room.say('Sealed, and the thief can’t follow.', 'is-good');
  }

  function steal() {
    if (notes.length < 3) {
      room.say('The thief is waiting for something worth reading. Send at least three notes first: turn the wheel clockwise.');
      return;
    }
    stolenAt = notes.length;
    mixes = [];
    room.sound('crack');
    thiefSlip.textContent = `has ${toHex(chain).slice(0, 8)}`;
    showNotes();
    if (!isRatchet) {
      if (room.isMet(1)) room.reach(2);
      room.say(`One key, and all ${notes.length} notes are open, back to the first. Everyone who saved the locked ones has been waiting for exactly this.`, 'is-bad');
      return;
    }
    room.reach(0);
    room.say(`The thief has the wheel’s key, and the ${notes.length} notes before it stay shut. Their keys were thrown away, and a hash can’t be turned back to find them.`, 'is-good');
  }

  async function pour() {
    if (!isRatchet) {
      room.say('There’s no place to pour it. One key was agreed on the first day, and that was that.');
      return;
    }
    mixes.push(notes.length);
    chain = await sha256(join(chain, randomBytes(32)));
    room.sound('seal');
    showKey();
    showNotes();
    if (stolenAt === null) room.say('New paint in the wheel. It would shut a thief out, if there were one.');
    else room.say('Both sides mixed in something new that never crossed the wire. The thief’s copy of the wheel no longer matches. Send a note and see.');
  }

  /* ---------- Turning ---------- */

  const announce = asSlider(wheel, { name: 'Wheel. Turn it to send a note', min: 0, max: NOTES.length, read: (value) => `${value} notes sent`, change: (value) => value > notes.length && turnOneClick() });
  async function turnOneClick() {
    const from = angle;
    const to = (clicks + 1) * CLICK;
    clicks += 1;
    await glide(160, (t) => turnTo(between(from, to, t)));
    click();
  }
  const angleAt = ({ x, y }) => (Math.atan2(y - HUB.y, x - HUB.x) * 180) / Math.PI;
  let hasTried = false;
  onDrag(stage, wheel, {
    move: (at, { last }) => {
      let by = angleAt(at) - angleAt(last);
      if (by > 180) by -= 360;
      if (by < -180) by += 360;
      const next = angle + by;
      const stop = clicks * CLICK - (isRatchet ? 5 : Infinity);
      if (next < stop) {
        turnTo(stop);
        if (!hasTried) {
          hasTried = true;
          room.sound('crack');
          room.say('It won’t turn back. Each key is the hash of the one before, and a hash only goes one way.');
        }
        return;
      }
      hasTried = false;
      turnTo(next);
      if (next >= (clicks + 1) * CLICK) {
        clicks += 1;
        click();
      }
    },
    end: (at, { hasMoved }) => {
      if (!hasMoved) {
        turnOneClick();
        return;
      }
      const from = angle;
      const home = isRatchet ? clicks * CLICK : angle;
      glide(140, (t) => turnTo(between(from, home, t)));
    },
  });

  /** Carry something onto the wheel, or tap it. */
  function carry(el, home, name, act) {
    const move = (x, y) => el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    move(...home);
    asButton(el, name, act);
    onDrag(stage, el, {
      move: (at) => move(at.x, at.y),
      end: (at, { hasMoved }) => {
        if (!hasMoved || Math.hypot(at.x - HUB.x, at.y - HUB.y) < 86) act();
        glide(260, (t) => move(between(at.x, home[0], t), between(at.y, home[1], t)));
      },
    });
  }
  carry(thief, THIEF, 'Thief. Let them steal the key', steal);
  carry(pot, POT, 'Fresh paint. Mix it into the wheel', pour);

  function startOver() {
    chain = randomBytes(32);
    notes = [];
    stolenAt = null;
    mixes = [];
    clicks = 0;
    hasTried = false;
    teeth.setAttribute('d', wheelPath(!isRatchet));
    thiefSlip.textContent = 'has nothing';
    turnTo(0);
    showKey();
    showNotes();
    room.say(isRatchet ? 'This wheel holds the key. Turn it clockwise with your finger. Every click sends one sealed note.' : 'The teeth are gone, and the key never changes. Send three notes or more, then let the thief in.');
  }

  room.bench.buttons([['Start a new conversation', startOver]]);
  room.onTask = (index) => {
    if (index === 1) {
      room.say('The thief is still in there with a copy of the wheel. Send another note and see what happens to it.');
      return;
    }
    isRatchet = index !== 2;
    startOver();
  };
  startOver();
}

const emblem = () =>
  group(
    { transform: 'translate(0 2) scale(0.56)' },
    shape('path', { d: wheelPath(false), class: 'ratchet-teeth' }),
    shape('circle', { r: 48, class: 'ratchet-face' }),
    group({}, waxStamp([14, 27, 21, 10, 4, 7], { size: 74 }))
  );

export const ratchetLab = {
  title: 'The wheel that won’t turn back',
  sign: 'Two friends and a thief',
  invite: 'Send notes with a key that destroys itself. Then hand it to a thief and see what they can read.',
  emblem,
  goals: ['Send three notes or more, then let the thief steal the key', 'Lose a note to the thief, then shut them out again', 'Try the same thing with a key that never changes'],
  build,
};
