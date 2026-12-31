/** Encryption, lesson 8: send the TLS 1.3 messages in order, then leave parts out and see which attack gets through. */
import { judgeHandshake } from './cipher-core.mjs?v=2';
import { asButton, backRoom, between, fromText, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, onTap, pause, randomBytes, set, shape, shuffled, toHex, waxStamp } from './lab-scene.mjs?v=2';

const SECRET = 'password=kettle-7';
const SLOTS = [80, 180, 280];
const SLOT_Y = 196;
const TRAY_Y = 270;
const ATTACKER_HOME = [180, 74];

/** The handshake in order. `reads` is what the network can see of it, and an empty one is encrypted. */
const MESSAGES = [
  { name: 'ClientHello', from: 'browser', reads: 'example.com, key share', about: 'The browser says which ciphers it supports and which site it wants, and adds a new key share. All of this is readable.', wait: 'The browser always goes first, with a ClientHello.' },
  { name: 'ServerHello', from: 'server', reads: 'AES-256-GCM, key share', about: 'The server picks a cipher and adds its own key share. Both sides can now calculate the shared secret, so everything after this is encrypted.', wait: 'The server has to answer the ClientHello first, with a key share of its own.' },
  { name: 'Certificate', from: 'server', about: 'It says which public key belongs to example.com. It’s encrypted already, so the network can’t read it.', wait: 'First the server has to say who it is, with its certificate.' },
  { name: 'CertificateVerify', from: 'server', about: 'The server signs everything sent so far. That proves it holds the private key that belongs to the certificate.', wait: 'Anyone can copy a certificate. The server still has to prove that it holds the private key.' },
  { name: 'Finished', from: 'both', about: 'Each side sends an HMAC over the whole handshake. If one byte was changed on the way, the connection ends here.', wait: 'Before any data is sent, both sides check that nobody changed the handshake.' },
  { name: 'GET /account', from: 'browser', about: 'The request, encrypted with AES-GCM. The network can see that something was sent, when, and how long it is. That’s all.' },
];

const PIECES = [
  { id: 'rsa', name: 'RSA key', about: 'The browser makes up a key and encrypts it with the server’s permanent public key. TLS 1.2 still allowed this.', art: () => group({ transform: 'scale(1.35)' }, keyShape('is-iron')) },
  {
    id: 'shares',
    name: 'Key shares',
    about: 'Both sides make a new Diffie–Hellman key pair for this connection, and delete it afterwards.',
    art: () => group({}, group({ transform: 'translate(0 -9) rotate(-8) scale(0.95)' }, keyShape('is-brass')), group({ transform: 'translate(0 9) rotate(188) scale(0.95)' }, keyShape('is-wax'))),
  },
  {
    id: 'certificate',
    name: 'Certificate',
    about: 'A trusted authority confirms that this public key belongs to example.com.',
    art: () => group({}, shape('path', { d: 'M-17 -21h34v42h-34z', class: 'tool-page' }), shape('path', { d: 'M-10 -13h20M-10 -6h20M-10 1h12', class: 'tool-lines' }), group({ transform: 'translate(7 12)' }, waxStamp([14, 31, 4, 31, 14], { size: 17 }))),
  },
  { id: 'signature', name: 'Signature', about: 'The server signs the messages of this connection, which is what CertificateVerify does.', art: () => waxStamp([10, 31, 14, 4, 21, 9], { size: 44 }) },
];
const ATTACKS = { read: 'Read the traffic', impostor: 'Pretend to be the server', later: 'Record now, decrypt later' };

/** What happened, in words. The first line that fits is used. */
function tell(verdict, has, count) {
  const lines = {
    read: [
      [!count, 'No key was agreed on, so the attacker could simply read it. This is plain HTTP.'],
      [true, 'A certificate and a signature say who is talking, but they encrypt nothing. Without a key, the attacker can read it all.'],
    ],
    impostor: [
      [has('shares') && has('certificate'), 'The attacker showed a copy of the server’s certificate, which is public. You never asked for a signature, so you agreed on a key with the attacker.'],
      [has('shares') && has('signature'), 'The connection was signed, but with the attacker’s own key. Without a certificate, you can’t tell whose signature it is.'],
      [has('shares'), 'It was encrypted, but for the wrong side. The attacker answered instead of the server, and you agreed on a key with them.'],
      [true, 'You used the public key you were given, and the attacker gave it to you. Nothing said whose key it was.'],
    ],
    later: [[true, 'Nobody could read it today. But the attacker kept a copy, stole the server’s private key a year later, and decrypted it. The same key opens every connection that was recorded.']],
    safe: [[true, 'Key shares keep the data secret, also later on. The certificate says whose public key it is. The signature proves that the server has the private one. That’s how TLS 1.3 does it.']],
  };
  return lines[verdict.kind].find(([isSo]) => isSo)[1];
}

/** Encrypt with a key that both sides worked out, using the browser's own tools. */
async function encryptOnTheWire(text) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const [browser, server] = await Promise.all([0, 1].map(() => crypto.subtle.generateKey(curve, false, ['deriveKey'])));
  const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: server.publicKey }, browser.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  return toHex(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: randomBytes(12) }, key, fromText(text))));
}

function build(room) {
  const stage = makeStage({ height: 326, name: 'A browser and a server joined by a wire, with an attacker on the network between them' });
  const attacker = hoodedFigure();
  const envelope = group({ opacity: 0 }, shape('path', { d: 'M-19 -13h38v26h-38z', class: 'tool-page' }), shape('path', { d: 'M-19 -13l19 15l19 -15', class: 'tool-lines' }));
  const lock = group({ transform: 'translate(0 5)' }, shape('path', { d: 'M-5 -4v-4a5 5 0 0 1 10 0v4', class: 'wire-shackle' }), shape('path', { d: 'M-8 -4h16v12h-16z', class: 'tool-brass' }));
  envelope.append(lock);
  const slip = label('', 180, 139, { class: 'slip-text' });
  const slipName = label('', 180, 122, { class: 's-tiny is-inked' });
  const slipPaper = shape('path', { d: 'M52 108h256v42H52z', class: 'tag-paper' });
  const serverName = label('SERVER', 324, 24, { class: 's-tiny' });
  const handshake = group({});
  const rack = group({});
  stage.append(
    backRoom({ height: 326, light: [180, 70, 200] }),
    shape('path', { d: 'M52 92Q180 104 304 92', class: 'wire' }),
    group({ transform: 'translate(34 86)' }, shape('path', { d: 'M0 -34c10 0 15 8 15 17s-4 9 8 21l3 28h-52l3-28c12-12 8-12 8-21s5-17 15-17z', class: 'guest-cloth' }), shape('circle', { cy: -18, r: 9, class: 'guest-face' })),
    label('BROWSER', 34, 24, { class: 's-tiny' }),
    group({ transform: 'translate(324 86)' }, shape('path', { d: 'M-24 32v-46a24 22 0 0 1 48 0v46z', class: 'inn-stone' }), shape('path', { d: 'M-16 32v-44a16 15 0 0 1 32 0v44z', class: 'inn-door' }), shape('circle', { cx: 9, cy: 10, r: 2.5, class: 'tool-brass' })),
    serverName,
    slipPaper,
    slipName,
    slip,
    handshake,
    rack,
    envelope,
    attacker
  );
  room.stage.append(stage);

  let isSending = false;

  function resetWire() {
    attacker.setAttribute('transform', `translate(${ATTACKER_HOME.join(' ')}) scale(0.85)`);
    serverName.textContent = 'SERVER';
    set(slipPaper, { class: 'tag-paper' });
    slipName.textContent = 'What the network can see';
    slip.textContent = 'nothing yet';
  }

  /** Move the envelope along the wire. Halfway, the attacker sees `wire`. */
  async function travel(wire, { isBack = false, isLocked, ms = 700 }) {
    set(lock, { opacity: isLocked ? 1 : 0 });
    envelope.setAttribute('opacity', 1);
    room.sound('scroll');
    await glide(ms, (t) => {
      const x = isBack ? between(292, 62, t) : between(62, 292, t);
      envelope.setAttribute('transform', `translate(${x.toFixed(1)} ${(92 + Math.sin(t * Math.PI) * 6).toFixed(1)})`);
      if (t > 0.45) slip.textContent = isLocked ? `${wire.slice(0, 28)}…` : wire;
    });
    envelope.setAttribute('opacity', 0);
  }

  /* ---------- Task 1: the messages in order ---------- */

  let sent = 0;
  const cards = shuffled(MESSAGES).map((message, i) => {
    const [x, y] = [94 + (i % 2) * 172, 184 + Math.floor(i / 2) * 50];
    const number = label('', -72, 5, { class: 's-label is-inked' });
    const el = group(
      { class: 'message-card', transform: `translate(${x} ${y})` },
      shape('path', { d: 'M-82 -21h164v42h-164z', class: 'tag-paper' }),
      number,
      label(message.name, 4, -1, { class: 's-small is-inked' }),
      label(message.from === 'both' ? 'from both sides' : `from the ${message.from}`, 4, 13, { class: 's-tiny is-inked' })
    );
    onTap(el, message.name, () => sendMessage(message));
    handshake.append(el);
    return { message, el, number };
  });

  async function sendMessage(message) {
    if (isSending) return;
    const place = MESSAGES.indexOf(message);
    if (place < sent) {
      room.say(message.about);
      return;
    }
    if (place > sent) {
      room.sound('crack');
      room.say(`Not yet. ${MESSAGES[sent].wait || ''}`, 'is-bad');
      return;
    }
    isSending = true;
    sent += 1;
    const card = cards.find((item) => item.message === message);
    card.el.classList.add('is-sent');
    card.number.textContent = sent;
    card.el.setAttribute('aria-label', `${message.name}, sent as number ${sent}`);
    const wire = message.reads || (await encryptOnTheWire(message.name.padEnd(24)));
    await travel(wire, { isBack: message.from === 'server', isLocked: !message.reads });
    if (message.from === 'both') await travel(await encryptOnTheWire('Finished, server'.padEnd(24)), { isBack: true, isLocked: true });
    isSending = false;
    if (sent < MESSAGES.length) {
      room.say(message.about);
      return;
    }
    room.reach(0);
    room.say(`${message.about} The browser had to wait for the server only once before it could send this.`, 'is-good');
  }

  /* ---------- Tasks 2 and 3: which part stops which attack ---------- */

  const slots = [null, null, null];
  const has = (id) => slots.some((piece) => piece?.id === id);
  const worked = new Set();
  rack.append(...SLOTS.map((x) => shape('rect', { x: x - 44, y: SLOT_Y - 36, width: 88, height: 70, class: 'slot' })));

  const pieces = PIECES.map((piece, i) => {
    const home = [49 + i * 87, TRAY_Y];
    const el = group({ class: 'tool' }, shape('rect', { x: -40, y: -30, width: 80, height: 70, fill: 'transparent' }), piece.art(), label(piece.name, 0, 38, { class: 's-small' }));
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
    rack.append(el);
    return item;
  });

  function put(item, wanted = -1) {
    if (item.slot !== null) slots[item.slot] = null;
    const isFree = (i) => i >= 0 && !slots[i];
    const slot = isFree(wanted) ? wanted : slots.indexOf(null);
    if (slot < 0) {
      item.slot = null;
      item.goTo(item.home);
      room.say('There’s room for three parts. Take one out first.', 'is-bad');
      return;
    }
    slots[slot] = item;
    item.slot = slot;
    item.goTo([SLOTS[slot], SLOT_Y - 12]);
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
    item.el.setAttribute('aria-label', `${item.name}, ${item.slot === null ? 'left out' : 'in the handshake'}`);
    resetWire();
  }

  async function connect() {
    if (isSending) return;
    isSending = true;
    connectButton.disabled = true;
    resetWire();
    const ids = slots.filter(Boolean).map((piece) => piece.id);
    const verdict = judgeHandshake(ids);
    const isLocked = verdict.kind !== 'read';
    if (verdict.kind === 'impostor') {
      await glide(500, (t) => attacker.setAttribute('transform', `translate(${between(ATTACKER_HOME[0], 318, t)} ${between(ATTACKER_HOME[1], 90, t)}) scale(${between(0.85, 1.05, t)})`));
      serverName.textContent = '“SERVER”';
    }
    await travel(isLocked ? await encryptOnTheWire(SECRET) : SECRET, { isLocked, ms: 900 });
    if (verdict.kind === 'later') {
      await pause(500);
      slipName.textContent = 'The recording, one year later';
      room.sound('crack');
    }
    if (verdict.kind !== 'safe') {
      if (verdict.kind === 'impostor') slipName.textContent = 'What the attacker can read';
      slip.textContent = SECRET;
      set(slipPaper, { class: 'tag-paper is-read' });
      worked.add(verdict.kind);
      showMarks();
    }
    const isSafe = verdict.kind === 'safe';
    let text = tell(verdict, has, ids.length);
    if (worked.size === 3) room.reach(1);
    else if (isSafe && room.task() === 1) text += ' For this task, leave something out again.';
    if (isSafe && room.task() === 2) room.reach(2);
    room.say(text, isSafe ? 'is-good' : 'is-bad');
    connectButton.disabled = false;
    isSending = false;
  }

  const marks = room.bench.part('room-marks');
  function showMarks() {
    marks.innerHTML = `<p class="room-name">Attacks that have worked</p><ul>${Object.entries(ATTACKS)
      .map(([id, name]) => `<li class="${worked.has(id) ? 'is-marked' : ''}">${name}</li>`)
      .join('')}</ul>`;
  }
  const [connectButton] = room.bench.buttons([['Connect and log in', connect, 'is-main']]);

  room.onTask = (index) => {
    set(handshake, { display: index ? 'none' : 'inline' });
    set(rack, { display: index ? 'inline' : 'none' });
    connectButton.parentElement.hidden = index === 0;
    marks.hidden = index !== 1;
    resetWire();
    if (index === 1) room.say('Build the handshake from the parts you want, then connect and send a password. Start with no parts at all, and see what the attacker gets.');
    if (index === 2) room.say('Now choose the parts that leave the attacker with nothing, today or in a year.');
  };
  pieces.forEach(refresh);
  showMarks();
  room.onTask(0);
  room.say('These six messages open an HTTPS connection. Tap the one that goes first.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 4)' },
    shape('path', { d: 'M-42 -8Q0 8 42 -8', class: 'wire' }),
    group({ transform: 'translate(0 -4) scale(1.5)' }, shape('path', { d: 'M-19 -13h38v26h-38z', class: 'tool-page' }), shape('path', { d: 'M-19 -13l19 15l19 -15', class: 'tool-lines' }), shape('path', { d: 'M-5 1v-4a5 5 0 0 1 10 0v4', class: 'wire-shackle' }), shape('path', { d: 'M-8 1h16v12h-16z', class: 'tool-brass' }))
  );

export const tlsLab = {
  title: 'TLS 1.3 handshake',
  invite: 'Send the six messages in order and see what the network can read. Then leave parts out and watch the attacks.',
  emblem,
  goals: ['Send the messages in the right order', 'Leave parts out until all three attacks have worked', 'Stop all three attacks at once'],
  build,
};
