/** Encryption, lesson 9: a chain key that is replaced after every message, and an attacker who steals it halfway. */
import { openedBy } from './cipher-core.mjs?v=2';
import { asButton, asSlider, backRoom, between, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, randomBytes, sha256, shape, toHex, waxStamp } from './lab-scene.mjs?v=2';

const HUB = { x: 104, y: 112 };
const TEETH = 12;
const CLICK = 360 / TEETH;
const NOTES = ['hi', 'dinner', 'at six', 'ok', 'call', 'later', 'the', 'code', 'is', '4417', 'thanks', 'bye'];
const ATTACKER = [244, 84];
const NEW_KEYS = [316, 166];

const join = (...parts) => new Uint8Array(parts.flatMap((part) => [...part]));
const spot = (i) => [40 + (i % 6) * 56, i < 6 ? 242 : 292];

function wheelPath(isSmooth) {
  if (isSmooth) return 'M0 -66a66 66 0 1 1 0 132a66 66 0 1 1 0 -132z';
  const at = (degrees, reach) => `${(Math.sin((degrees * Math.PI) / 180) * reach).toFixed(1)} ${(-Math.cos((degrees * Math.PI) / 180) * reach).toFixed(1)}`;
  return `M${Array.from({ length: TEETH }, (_, i) => `${at(i * CLICK, 74)}L${at(i * CLICK, 58)}L${at((i + 1) * CLICK, 74)}`).join('L')}z`;
}

function build(room) {
  const stage = makeStage({ height: 322, name: 'A toothed wheel that holds the chain key, a row of encrypted messages, an attacker, and a pair of new keys' });
  const teeth = shape('path', { class: 'ratchet-teeth' });
  const seal = group({});
  const face = group({}, teeth, shape('circle', { r: 48, class: 'ratchet-face' }), ...[0, 120, 240].map((turn) => shape('path', { d: 'M0 -46v14', class: 'ratchet-spoke', transform: `rotate(${turn})` })), shape('circle', { cy: -38, r: 7, class: 'crank-knob' }));
  const wheel = group({ transform: `translate(${HUB.x} ${HUB.y})` }, shape('circle', { r: 78, fill: 'transparent' }), face, shape('circle', { r: 30, class: 'ratchet-hub' }), seal);
  const pawl = shape('path', { d: 'M0 0l-30 9l-3 -8l30 -12z', class: 'ratchet-pawl' });
  const keyText = label('', HUB.x, 200, { class: 's-label' });
  const attacker = hoodedFigure();
  const attackerHas = label('', 244, 144, { class: 's-small' });
  const newKeys = group({}, group({ transform: 'translate(0 -11) rotate(-8) scale(0.95)' }, keyShape('is-brass')), group({ transform: 'translate(0 7) rotate(188) scale(0.95)' }, keyShape('is-wax')), shape('rect', { x: -34, y: -34, width: 68, height: 62, fill: 'transparent' }));
  const notesLayer = group({});
  stage.append(
    backRoom({ height: 322, counter: 214, light: [150, 100, 200] }),
    wheel,
    group({ transform: `translate(${HUB.x + 72} ${HUB.y - 72})` }, pawl, shape('circle', { r: 5, class: 'tool-brass' })),
    keyText,
    attackerHas,
    label('New DH keys', NEW_KEYS[0], NEW_KEYS[1] + 34, { class: 's-tiny' }),
    notesLayer,
    newKeys,
    attacker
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
    keyText.textContent = `${isRatchet ? 'chain key' : 'key'} ${toHex(chain).slice(0, 6)}…`;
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

  /** One click: make a message key from the chain key, then replace the chain key for good. */
  async function click() {
    if (isBusy) return;
    if (notes.length >= NOTES.length) {
      room.say('That’s as many messages as fit here. Start a new conversation.');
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
      if (!isRatchet) room.say(notes.length < 3 ? 'The same key again, so the same seal. Send a few more.' : 'Every message used the same key. Now drag the attacker onto the wheel.');
      else room.say(notes.length < 3 ? 'The chain key made a message key, and was then replaced by its own hash. Send another.' : 'Every message has its own key. Now let the attacker steal the chain key: drag the attacker onto the wheel, or tap them.');
      return;
    }
    if (isOut(last)) {
      room.say(isRatchet ? 'That one opened. With the chain key, the attacker can calculate every key that comes after it. New Diffie–Hellman keys would stop that.' : 'That one opened too. With a single key, this never ends.', 'is-bad');
      return;
    }
    if (isRatchet && room.isMet(0) && openCount()) {
      room.reach(1);
      room.say(`Locked again. A new shared secret went into the chain key, and the attacker doesn’t have it, so only ${openCount() === 1 ? 'one message' : `${openCount()} messages`} leaked. This is post-compromise security.`, 'is-good');
    } else room.say('Encrypted, and the attacker can’t calculate its key.', 'is-good');
  }

  function steal() {
    if (notes.length < 3) {
      room.say('Send at least three messages first, so there’s something to steal. Turn the wheel clockwise.');
      return;
    }
    stolenAt = notes.length;
    mixes = [];
    room.sound('crack');
    attackerHas.textContent = `has ${toHex(chain).slice(0, 6)}…`;
    showNotes();
    if (!isRatchet) {
      if (room.isMet(1)) room.reach(2);
      room.say(`One key opened all ${notes.length} messages, back to the first. Anyone who saved the ciphertext can read it now. That’s what a ratchet prevents.`, 'is-bad');
      return;
    }
    room.reach(0);
    room.say(`The attacker has the chain key, and the ${notes.length} earlier messages stay closed. Their keys were deleted, and a hash can’t be turned back to find them. This is forward secrecy.`, 'is-good');
  }

  async function renew() {
    if (!isRatchet) {
      room.say('This app has no place for new keys. It uses the first one forever.');
      return;
    }
    mixes.push(notes.length);
    chain = await sha256(join(chain, randomBytes(32)));
    room.sound('seal');
    showKey();
    showNotes();
    if (stolenAt === null) room.say('Both sides made new Diffie–Hellman keys, and the shared secret went into the chain key. It would lock an attacker out, if there were one.');
    else room.say('Both sides made new Diffie–Hellman keys, and mixed the shared secret into the chain key. The attacker’s copy is out of date. Send a message and see.');
  }

  /* ---------- Turning ---------- */

  const announce = asSlider(wheel, { name: 'Chain key. Turn it to send a message', min: 0, max: NOTES.length, read: (value) => `${value} messages sent`, change: (value) => value > notes.length && turnOneClick() });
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
          room.say('It doesn’t turn back. Each chain key is the hash of the one before, and a hash can’t be reversed.');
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
  carry(attacker, ATTACKER, 'Attacker. Let them steal the chain key', steal);
  carry(newKeys, NEW_KEYS, 'New Diffie–Hellman keys. Mix them in', renew);

  function startOver() {
    chain = randomBytes(32);
    notes = [];
    stolenAt = null;
    mixes = [];
    clicks = 0;
    hasTried = false;
    teeth.setAttribute('d', wheelPath(!isRatchet));
    attackerHas.textContent = 'has no key';
    turnTo(0);
    showKey();
    showNotes();
    room.say(isRatchet ? 'The wheel holds the chain key. Turn it clockwise. Each click sends one message with a key of its own, and then replaces the chain key.' : 'Now one key that never changes, as in an app without a ratchet. Send three messages or more, then let the attacker steal the key.');
  }

  room.bench.buttons([['Start a new conversation', startOver]]);
  room.onTask = (index) => {
    if (index === 1) {
      room.say('The attacker still has a copy of the chain key. Send another message and see what happens to it.');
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
  title: 'The ratchet',
  invite: 'Send messages with keys that change every time. Steal a key in the middle, and see what it opens.',
  emblem,
  goals: ['Send three messages, then let the attacker steal the chain key', 'Let one more message leak, then lock the attacker out', 'Compare it with one key that never changes'],
  build,
};
