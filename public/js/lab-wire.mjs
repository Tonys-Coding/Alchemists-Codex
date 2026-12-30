/** Encryption, lesson 8: decide what goes down the wire before a password does, and see what Eve makes of it. */
import { judgeHandshake } from './cipher-core.mjs?v=1';
import { asButton, backRoom, between, fromText, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, pause, randomBytes, set, shape, toHex, waxStamp } from './lab-scene.mjs?v=1';

const SECRET = 'password: kettle-7';
const SLOTS = [80, 180, 280];
const SLOT_Y = 196;
const TRAY_Y = 270;
const EVE_HOME = [180, 74];

const halfKey = (tone, turn) => group({ transform: `rotate(${turn}) scale(0.95)` }, keyShape(tone));

const PIECES = [
  { id: 'oldkey', name: 'Old key', about: 'The inn’s one long-lived key. Lock a secret with it, and only the inn can open it.', art: () => group({ transform: 'scale(1.35)' }, keyShape('is-iron')) },
  {
    id: 'letter',
    name: 'Letter',
    about: 'A certificate: someone everyone trusts writes that this key belongs to this inn.',
    art: () => group({}, shape('path', { d: 'M-17 -21h34v42h-34z', class: 'tool-page' }), shape('path', { d: 'M-10 -13h20M-10 -6h20M-10 1h12', class: 'tool-lines' }), group({ transform: 'translate(7 12)' }, waxStamp([14, 31, 4, 31, 14], { size: 17 }))),
  },
  {
    id: 'homemade',
    name: 'My cipher',
    about: 'A clever cipher you made up yourself last night. Nobody else has seen it.',
    art: () => group({}, shape('path', { d: 'M-20 -14q-6 0 -6 5t6 5h34v20q0 5 6 5t6 -5v-25q0 -5 -6 -5z', class: 'tool-page' }), label('?!', -1, 13, { class: 's-label is-inked' })),
  },
  { id: 'share', name: 'Fresh keys', about: 'Each side makes a new half-key for this visit only, and throws it away afterwards.', art: () => group({}, group({ transform: 'translate(0 -9)' }, halfKey('is-brass', -8)), group({ transform: 'translate(0 9)' }, halfKey('is-wax', 188))) },
  { id: 'seal', name: 'Seal', about: 'The inn signs everything both sides have said during this visit.', art: () => waxStamp([10, 31, 14, 4, 21, 9], { size: 44 }) },
];

/** What happened, in words. The first line that fits is used. */
function tell(verdict, has, count) {
  const lines = {
    read: [
      [!count, 'Eve wrote it down as it went past. Nothing was agreed first, so the wire is a postcard.'],
      [has('homemade'), 'Eve had it by supper. A cipher that only its maker has tested is a puzzle, and Eve likes puzzles.'],
      [true, 'A letter and a seal say who is talking. They hide nothing. Eve read every word.'],
    ],
    impostor: [
      [has('share') && has('letter'), 'Eve showed you the inn’s letter. It’s real, and anyone may copy it. What she couldn’t do is seal this visit with the inn’s key, but you never asked.'],
      [has('share') && has('seal'), 'Somebody sealed the visit. Whose seal is it, though? Eve used her own, and no letter told you otherwise.'],
      [has('share'), 'Eve can’t read the wire any more, so she answered the door herself. You made a perfectly good key, with her.'],
      [true, 'You locked the password with the key you were handed. Eve is the one who handed it to you.'],
    ],
    later: [[true, 'Nobody read it today. Eve kept a copy, stole the inn’s old key a year later, and opened every visit she had saved.']],
    safe: [[true, 'Fresh keys hide the words. The letter says whose door it is. The seal proves they are really home. That is TLS 1.3, and Eve is left with this.']],
  };
  return lines[verdict.kind].find(([isSo]) => isSo)[1];
}

/** Lock the password with a key both sides worked out, using the browser's own tools. */
async function lockSecret() {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const [guest, inn] = await Promise.all([0, 1].map(() => crypto.subtle.generateKey(curve, false, ['deriveKey'])));
  const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: inn.publicKey }, guest.privateKey, { name: 'AES-GCM', length: 128 }, false, ['encrypt']);
  return toHex(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: randomBytes(12) }, key, fromText(SECRET))));
}

function build(room) {
  const stage = makeStage({ height: 326, name: 'You and the inn, joined by a wire, with Eve above it. Below is a rack with three places, and five things to put in it' });
  const eve = hoodedFigure();
  const envelope = group({ opacity: 0 }, shape('path', { d: 'M-19 -13h38v26h-38z', class: 'tool-page' }), shape('path', { d: 'M-19 -13l19 15l19 -15', class: 'tool-lines' }));
  const lock = group({ transform: 'translate(0 5)' }, shape('path', { d: 'M-5 -4v-4a5 5 0 0 1 10 0v4', class: 'wire-shackle' }), shape('path', { d: 'M-8 -4h16v12h-16z', class: 'tool-brass' }));
  envelope.append(lock);
  const slip = label('nothing yet', 180, 139, { class: 'slip-text' });
  const slipName = label('Eve’s notebook', 180, 122, { class: 's-tiny is-inked' });
  const slipPaper = shape('path', { d: 'M62 108h236v42H62z', class: 'tag-paper' });
  const innName = label('THE INN', 324, 24, { class: 's-tiny' });
  stage.append(
    backRoom({ height: 326, counter: 238, light: [180, 70, 200] }),
    shape('path', { d: 'M52 92Q180 104 304 92', class: 'wire' }),
    group({ transform: 'translate(34 86)' }, shape('path', { d: 'M0 -34c10 0 15 8 15 17s-4 9 8 21l3 28h-52l3-28c12-12 8-12 8-21s5-17 15-17z', class: 'guest-cloth' }), shape('circle', { cy: -18, r: 9, class: 'guest-face' })),
    label('YOU', 34, 24, { class: 's-tiny' }),
    group({ transform: 'translate(324 86)' }, shape('path', { d: 'M-24 32v-46a24 22 0 0 1 48 0v46z', class: 'inn-stone' }), shape('path', { d: 'M-16 32v-44a16 15 0 0 1 32 0v44z', class: 'inn-door' }), shape('circle', { cx: 9, cy: 10, r: 2.5, class: 'tool-brass' })),
    innName,
    slipPaper,
    slipName,
    slip,
    ...SLOTS.map((x) => shape('rect', { x: x - 44, y: SLOT_Y - 30, width: 88, height: 60, class: 'slot' })),
    envelope,
    eve
  );
  room.stage.append(stage);

  let isSending = false;
  const slots = [null, null, null];
  const has = (id) => slots.some((piece) => piece?.id === id);

  const pieces = PIECES.map((piece, i) => {
    const home = [38 + i * 71, TRAY_Y];
    const el = group(
      { class: 'tool' },
      shape('rect', { x: -34, y: -30, width: 68, height: 70, fill: 'transparent' }),
      piece.art(),
      label(piece.name, 0, 38, { class: 's-small piece-name' })
    );
    const item = { ...piece, home, el, slot: null, at: home };
    item.move = (x, y) => {
      item.at = [x, y];
      el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    };
    item.goTo = ([x, y]) => {
      const [fromX, fromY] = item.at;
      return glide(200, (t) => item.move(between(fromX, x, t), between(fromY, y, t)));
    };
    item.move(...home);
    const toggle = () => (item.slot === null ? put(item) : takeBack(item));
    asButton(el, piece.name, toggle);
    onDrag(stage, el, {
      start: () => !isSending,
      move: (at) => item.move(at.x, at.y),
      end: (at, { hasMoved }) => {
        if (!hasMoved) toggle();
        else if (at.y > 150 && at.y < 238) put(item, SLOTS.findIndex((x) => Math.abs(x - at.x) < 50));
        else takeBack(item);
      },
    });
    stage.append(el);
    return item;
  });

  function put(item, wanted = -1) {
    if (item.slot !== null) slots[item.slot] = null;
    const isFree = (i) => i >= 0 && !slots[i];
    const slot = isFree(wanted) ? wanted : slots.indexOf(null);
    if (slot < 0) {
      item.slot = null;
      item.goTo(item.home);
      room.say('Three things fit in the rack. Take one out first.', 'is-bad');
      return;
    }
    slots[slot] = item;
    item.slot = slot;
    item.goTo([SLOTS[slot], SLOT_Y - 6]);
    room.sound('tick');
    room.say(`${item.name}. ${item.about}`);
    refresh(item);
  }

  function takeBack(item) {
    if (item.slot !== null) slots[item.slot] = null;
    item.slot = null;
    item.goTo(item.home);
    refresh(item);
  }

  function refresh(item) {
    item.el.setAttribute('aria-label', `${item.name}, ${item.slot === null ? 'in the tray' : 'in the rack'}`);
    goHome();
  }

  function goHome() {
    eve.setAttribute('transform', `translate(${EVE_HOME.join(' ')}) scale(0.85)`);
    innName.textContent = 'THE INN';
    set(slipPaper, { class: 'tag-paper' });
    slipName.textContent = 'Eve’s notebook';
    slip.textContent = 'nothing yet';
  }

  async function send() {
    if (isSending) return;
    isSending = true;
    sendButton.disabled = true;
    goHome();
    const ids = slots.filter(Boolean).map((piece) => piece.id);
    const verdict = judgeHandshake(ids);
    const isLocked = verdict.kind !== 'read';
    set(lock, { opacity: isLocked ? 1 : 0 });
    if (verdict.kind === 'impostor') {
      await glide(500, (t) => eve.setAttribute('transform', `translate(${between(EVE_HOME[0], 318, t)} ${between(EVE_HOME[1], 90, t)}) scale(${between(0.85, 1.05, t)})`));
      innName.textContent = '“THE INN”';
    }
    envelope.setAttribute('opacity', 1);
    room.sound('scroll');
    const wire = await (isLocked ? lockSecret() : SECRET);
    await glide(900, (t) => {
      const x = between(62, 292, t);
      envelope.setAttribute('transform', `translate(${x.toFixed(1)} ${(92 + Math.sin(t * Math.PI) * 6).toFixed(1)})`);
      if (t > 0.45) slip.textContent = `${wire.slice(0, 26)}${isLocked ? '…' : ''}`;
    });
    envelope.setAttribute('opacity', 0);
    if (verdict.kind === 'later') {
      await pause(500);
      slipName.textContent = 'Eve’s notebook, one year later';
      room.sound('crack');
    }
    if (verdict.kind !== 'safe') {
      slip.textContent = SECRET;
      set(slipPaper, { class: 'tag-paper is-read' });
    }
    const text = tell(verdict, has, ids.length);
    const isWin = verdict.kind === 'safe';
    if (!ids.length) room.reach(0);
    if (room.isMet(0) && isLocked) room.reach(1);
    if (isWin) {
      room.reach(2);
      room.sound('confirm');
    }
    room.say(text, isWin ? 'is-good' : 'is-bad');
    sendButton.disabled = false;
    isSending = false;
  }

  const [sendButton] = room.bench.buttons([['Say the password', send, 'is-main']]);
  room.onTask = (index) => {
    if (index === 1) room.say('Whatever you put in the rack is sent before the password. Drag something in. Tap a thing to hear what it is.');
    if (index === 2) room.say('Eve has two more tricks: she can answer the door herself, and she can keep a copy and wait. Stop both.');
  };
  pieces.forEach(refresh);
  room.say('You want to log in to the inn from across town, and Eve sits by the wire. Send your password as it is.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 4)' },
    shape('path', { d: 'M-42 -8Q0 8 42 -8', class: 'wire' }),
    group({ transform: 'translate(0 -4) scale(1.5)' }, shape('path', { d: 'M-19 -13h38v26h-38z', class: 'tool-page' }), shape('path', { d: 'M-19 -13l19 15l19 -15', class: 'tool-lines' }), shape('path', { d: 'M-5 1v-4a5 5 0 0 1 10 0v4', class: 'wire-shackle' }), shape('path', { d: 'M-8 1h16v12h-16z', class: 'tool-brass' }))
  );

export const wireLab = {
  title: 'Before the password',
  sign: 'The long wire',
  invite: 'You’re about to send a password past Eve. Choose what goes first, then see what she makes of it.',
  emblem,
  goals: ['Send the password with nothing in front of it', 'Lock the wire, so that Eve has to try something else', 'Leave Eve with no trick that works, today or next year'],
  build,
};
