/** Encryption, lesson 5: attack a table of password hashes, protect it, and then protect a message with HMAC. */
import { crackSeconds, describeTime, loginSeconds } from './cipher-core.mjs?v=2';
import { asSlider, backRoom, fromText, glide, group, label, makeStage, onDrag, pause, randomBytes, set, sha256, shape, toHex, waxStamp } from './lab-scene.mjs?v=2';

const USERS = [
  ['ada', 'dragon'],
  ['bram', 'password'],
  ['cleo', 'dragon'],
  ['dov', 'sunshine'],
  ['edda', 'password'],
  ['finn', 'kettle-orbit-plum-94'],
  ['gus', 'letmein'],
  ['hana', '7vK!q2zR#pLw'],
];
const GUESSES = ['123456', 'password', 'qwerty', 'iloveyou', 'dragon', 'monkey', 'letmein', 'football', 'sunshine', 'princess', 'welcome', 'shadow'];
const AXLE = { x: 292, y: 126 };
const ROW = 33;
const TOP = 52;
const [PLAIN_MESSAGE, FORGED_MESSAGE] = ['amount=100', 'amount=900'];
/** Slider places: plain SHA-256, then bcrypt from cost 4 to cost 16. */
const costAt = (place) => (place ? place + 3 : 0);
const HALF_A_DAY = 43_200;

async function build(room) {
  const stage = makeStage({ height: 330, name: 'A table of eight users and their password hashes, beside a machine that tries guesses' });
  const handle = group(
    { class: 'crank' },
    shape('path', { d: 'M-6 6L-4 -52h8L6 6z', class: 'crank-arm' }),
    shape('circle', { cy: -48, r: 24, fill: 'transparent' }),
    shape('circle', { cy: -48, r: 14, class: 'crank-knob' }),
    shape('circle', { r: 11, class: 'crank-hub' })
  );
  const guessText = label('', AXLE.x, 226, { class: 'crank-guess' });
  const guessCount = label('', AXLE.x, 246, { class: 's-tiny' });
  const clock = label('', AXLE.x, 292, { class: 'crank-time' });
  const rowsLayer = group({});
  const table = group(
    {},
    shape('path', { d: 'M10 14h206v306H10z', class: 'ledger' }),
    label('User', 24, 36, { class: 's-small is-inked', 'text-anchor': 'start' }),
    label('Password hash', 90, 36, { class: 's-small is-inked', 'text-anchor': 'start' }),
    rowsLayer,
    shape('rect', { x: 228, y: 46, width: 128, height: 272, class: 'machine' }),
    shape('circle', { cx: AXLE.x, cy: AXLE.y, r: 60, class: 'machine-dial' }),
    ...Array.from({ length: 12 }, (_, i) => shape('path', { d: 'M0 -58v7', class: 'machine-tick', transform: `translate(${AXLE.x} ${AXLE.y}) rotate(${i * 30})` })),
    handle,
    shape('rect', { x: 236, y: 204, width: 112, height: 50, class: 'machine-slot' }),
    guessText,
    guessCount,
    label('Time so far', AXLE.x, 273, { class: 's-tiny' }),
    clock
  );
  const message = group({});
  stage.append(backRoom({ height: 330, light: [290, 120, 200] }), table, message);
  room.stage.append(stage);

  let isSalted = false;
  let place = 0;
  let angle = 0;
  let tried = 0;
  let rows = [];
  let turned = 0;
  let salts = USERS.map(() => randomBytes(4));

  const cost = () => costAt(place);
  /** A slow hash makes the crank heavy: it takes more turning for each guess. */
  const degreesPerGuess = () => 40 + cost() * 7;
  const isOpen = (row) => row.isOpen;
  const totalGuesses = () => GUESSES.length * (isSalted ? USERS.length : 1);

  async function setTable() {
    const hashes = await Promise.all(USERS.map(([, password], i) => sha256(fromText((isSalted ? toHex(salts[i]) : '') + password))));
    rows = USERS.map(([name, password], i) => ({ name, password, hash: hashes[i], isOpen: false }));
    tried = 0;
    rowsLayer.replaceChildren(
      ...rows.map((row, i) => {
        const y = TOP + i * ROW + ROW / 2;
        row.back = shape('rect', { x: 14, y: TOP + i * ROW, width: 198, height: ROW - 2, class: 'ledger-row' });
        row.stamp = group({ transform: `translate(104 ${y})` }, waxStamp(row.hash, { size: 27 }));
        row.text = label(`${toHex(row.hash).slice(0, 8)}…`, 124, y + 4, { class: 'ledger-mark', 'text-anchor': 'start' });
        return group({}, row.back, label(row.name, 24, y + 4.5, { class: 's-label is-inked', 'text-anchor': 'start' }), row.stamp, row.text);
      })
    );
    showMachine();
  }

  /** With salt, one user at a time. Without it, each hash is compared with the whole table. */
  const targetOf = (number) => (isSalted ? rows[Math.floor(number / GUESSES.length)] : null);

  function showMachine() {
    const isDone = tried >= totalGuesses();
    guessText.textContent = tried ? GUESSES[(tried - 1) % GUESSES.length] : 'ready';
    guessCount.textContent = `guess ${tried} of ${totalGuesses()}`;
    clock.textContent = describeTime(tried ? crackSeconds({ guesses: tried, rows: 1, isSalted: false, cost: cost() }) : 0).replace('thousandths of a second', 'ms').replace('no time at all', tried ? 'no time' : '0');
    const target = isDone ? null : targetOf(tried);
    for (const row of rows) row.back.classList.toggle('is-target', row === target);
    announce(tried);
  }

  function tryNext() {
    if (tried >= totalGuesses()) return;
    const guess = GUESSES[tried % GUESSES.length];
    const target = targetOf(tried);
    const hits = rows.filter((row) => !row.isOpen && (!target || row === target) && row.password === guess);
    tried += 1;
    room.sound(hits.length ? 'confirm' : 'tick');
    for (const row of hits) {
      row.isOpen = true;
      row.back.classList.add('is-open');
      row.text.textContent = row.password;
      row.text.setAttribute('class', 'ledger-mark is-open');
    }
    showMachine();
    judge(guess, hits);
  }

  function judge(guess, hits) {
    const open = rows.filter(isOpen).length;
    const names = hits.map((row) => row.name).join(' and ');
    if (hits.length > 1) room.say(`The hash of “${guess}” is in the table twice, so one guess found the passwords of ${names}. Without a salt, equal passwords have equal hashes.`, 'is-bad');
    else if (hits.length) room.say(isSalted ? `“${guess}” is the password of ${names}. The hash fits this one row and no other.` : `“${guess}” is the password of ${names}.`, 'is-bad');
    if (!isSalted && open >= 4) room.reach(0);
    if (isSalted && open >= 2) room.reach(1);
    if (room.isMet(1) && isSalted && open === 2 && hits.length) {
      room.say(`Two passwords, and it took ${tried} guesses. Each row has its own salt, so the attacker has to go through the whole list again for each user. A table of hashes prepared in advance is useless.`, 'is-good');
    }
    if (tried === totalGuesses()) room.say(`That was the whole list. ${open} of 8 passwords found. The passwords of finn and hana aren’t on it, so a dictionary attack can’t find them.`);
  }

  function turnTo(degrees) {
    angle = degrees;
    handle.setAttribute('transform', `translate(${AXLE.x} ${AXLE.y}) rotate(${degrees.toFixed(1)})`);
  }

  function turnBy(degrees) {
    if (degrees < 0) degrees *= 0.15; // It only runs one way.
    turnTo(angle + degrees);
    turned += Math.max(0, degrees);
    while (turned >= degreesPerGuess()) {
      turned -= degreesPerGuess();
      tryNext();
    }
  }

  const angleAt = ({ x, y }) => (Math.atan2(y - AXLE.y, x - AXLE.x) * 180) / Math.PI;
  const announce = asSlider(handle, {
    name: 'Crank',
    min: 0,
    max: totalGuesses() * 8,
    read: (value) => `${value} guesses tried`,
    change: (value) => value > tried && turnBy(degreesPerGuess()),
  });
  onDrag(stage, handle, {
    move: (at, { last }) => {
      let by = angleAt(at) - angleAt(last);
      if (by > 180) by -= 360;
      if (by < -180) by += 360;
      turnBy(by);
    },
  });

  const [crankButton] = room.bench.buttons([['Try the next 12', crank, 'is-main']]);
  async function crank() {
    crankButton.disabled = true;
    const goal = Math.min(totalGuesses(), tried + 12);
    while (tried < goal) {
      const from = angle;
      const by = degreesPerGuess();
      let done = 0;
      await glide(130, (t) => {
        turnBy(from + by * t - (from + done));
        done = by * t;
      }, (t) => t);
      await pause(rows.some(isOpen) ? 60 : 20);
    }
    crankButton.disabled = false;
  }

  const saltChoice = room.bench.choice({
    name: 'Salt',
    options: [['no', 'No salt'], ['yes', 'One for each user']],
    value: 'no',
    pick: async (value) => {
      isSalted = value === 'yes';
      salts = USERS.map(() => randomBytes(4));
      await setTable();
      weigh();
      if (isSalted) room.say('Each user got a random salt, and now the table stores hash(salt + password). Compare ada and cleo: same password, different hashes. Run the attack again.');
      else room.say('No salt. Equal passwords have equal hashes again.');
    },
  });

  const slow = room.bench.slide({
    name: 'Hash function',
    min: 0,
    max: 13,
    value: 0,
    read: (at) => (at ? `bcrypt, cost ${costAt(at)}` : 'SHA-256'),
    change: (value) => {
      place = value;
      showMachine();
      weigh();
    },
  });
  const balance = room.bench.part('room-balance');
  balance.innerHTML = '<p><span>The attacker needs</span><strong></strong><small>to try 14 million common passwords on 8 users</small></p><p><span>One login takes</span><strong></strong><small>on an ordinary server</small></p>';
  const [attackTime, loginTime] = balance.querySelectorAll('strong');
  room.bench.el.append(saltChoice.el);

  function weigh() {
    const attack = crackSeconds({ rows: USERS.length, isSalted, cost: cost() });
    const wait = loginSeconds(cost());
    attackTime.textContent = attack < 1 ? 'under a second' : describeTime(attack);
    loginTime.textContent = wait < 0.001 ? 'no time at all' : `${Number(wait.toPrecision(2))} ${wait === 1 ? 'second' : 'seconds'}`;
    const [isSlowEnough, isTooSlow] = [attack > HALF_A_DAY, wait > 1];
    balance.children[0].className = isSlowEnough ? 'is-good' : 'is-bad';
    balance.children[1].className = isTooSlow ? 'is-bad' : 'is-good';
    if (room.task() !== 2) return;
    if (isTooSlow) room.say('The attack is slow, and so is every login. A few hundred people logging in at once would overload the server. Turn the cost down.', 'is-bad');
    else if (!isSalted) room.say('Without a salt, one pass over the list covers all eight users. Turn the salt back on.', 'is-bad');
    else if (!isSlowEnough) room.say(place ? 'Slower, but the attack still finishes in under half a day. Turn the cost up.' : 'One graphics card tries 22 billion SHA-256 hashes a second. SHA-256 is built to be fast, which is the wrong thing for passwords. Move the slider.', place ? '' : 'is-bad');
    else {
      room.reach(2);
      room.say(`A login takes ${loginTime.textContent}, which nobody notices. The attacker needs ${attackTime.textContent}. Each step of the cost doubles both. Very common passwords still fall, because they’re the first guesses.`, 'is-good');
    }
  }

  /* ---------- Task 4: a message with a hash, then with an HMAC ---------- */

  const secretKey = await crypto.subtle.importKey('raw', randomBytes(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const guessedKey = await crypto.subtle.importKey('raw', fromText('guess'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const macWith = async (key, text) => toHex(new Uint8Array(await crypto.subtle.sign('HMAC', key, fromText(text))));
  const hashOf = async (text) => toHex(await sha256(fromText(text)));

  const paper = (y, height) => shape('rect', { x: 14, y, width: 332, height, class: 'tag-paper' });
  const inkLabel = (x, y, attrs = {}) => label('', x, y, { class: 's-small is-inked', 'text-anchor': 'start', ...attrs });
  const [messageText, attachedName, serverName] = [inkLabel(26, 78, { class: 'message-text' }), inkLabel(26, 118), inkLabel(26, 232)];
  const attachedCode = group({});
  const serverCode = group({});
  const verdict = label('', 180, 306, { class: 'crank-time' });
  message.append(
    label('On the way to the server', 14, 26, { class: 's-small', 'text-anchor': 'start' }),
    paper(36, 60),
    inkLabel(26, 54),
    messageText,
    paper(100, 66),
    attachedName,
    attachedCode,
    shape('path', { d: 'M180 174v28m-9 -10l9 10l9 -10', class: 'pair-arrow' }),
    paper(214, 66),
    serverName,
    serverCode,
    verdict
  );
  message.querySelector('.s-small.is-inked').textContent = 'Message';
  const writeCode = (layer, y, code) => layer.replaceChildren(...[code.slice(0, 32), code.slice(32)].map((line, i) => label(line, 26, y + i * 18, { class: 's-code', 'text-anchor': 'start' })));

  let isHmac = false;
  let text = PLAIN_MESSAGE;
  let attached = '';
  let isRemade = false;
  let hasForged = false;

  async function newMessage() {
    text = PLAIN_MESSAGE;
    isRemade = false;
    attached = await (isHmac ? macWith(secretKey, text) : hashOf(text));
    showMessage();
  }

  function showMessage() {
    messageText.textContent = text;
    messageText.classList.toggle('is-forged', text === FORGED_MESSAGE);
    attachedName.textContent = !isHmac ? 'Attached: SHA-256(message)' : isRemade ? 'Attached: HMAC(guessed key, message)' : 'Attached: HMAC(secret key, message)';
    writeCode(attachedCode, 138, attached);
    serverName.textContent = isHmac ? 'On the server: HMAC(secret key, message)' : 'On the server: SHA-256(message)';
    serverCode.replaceChildren();
    verdict.textContent = '';
  }

  const macChoice = room.bench.choice({
    name: 'What protects the message',
    options: [['hash', 'SHA-256'], ['hmac', 'HMAC-SHA-256']],
    value: 'hash',
    pick: async (value) => {
      isHmac = value === 'hmac';
      await newMessage();
      room.say(isHmac ? 'HMAC mixes a secret key into the hash. The sender and the server have the key, and the attacker doesn’t. Try the same forgery.' : 'A plain hash of the message. Change the amount and see whether the server notices.');
    },
  });
  const forging = room.bench.buttons([
    ['Change the amount', async () => {
      text = FORGED_MESSAGE;
      showMessage();
      room.say(isHmac ? 'The amount is 900 now. The HMAC still belongs to the old message.' : 'The amount is 900 now. The attached hash still belongs to the old message.');
    }],
    ['Make a new hash', async () => {
      isRemade = true;
      attached = await (isHmac ? macWith(guessedKey, text) : hashOf(text));
      showMessage();
      room.say(isHmac ? 'You don’t have the secret key, so this HMAC was made with a guess.' : 'SHA-256 has no secret in it, so you can calculate the right hash for the changed message.');
    }],
  ]);
  const [sendButton] = room.bench.buttons([['Send it to the server', send, 'is-main']]);

  async function send() {
    const expected = await (isHmac ? macWith(secretKey, text) : hashOf(text));
    const isAccepted = expected === attached;
    const isForged = text === FORGED_MESSAGE;
    writeCode(serverCode, 252, expected);
    verdict.textContent = isAccepted ? 'Equal, so the server accepts it' : 'Not equal, so it’s rejected';
    room.sound(isAccepted ? 'confirm' : 'crack');
    if (!isForged) room.say('The message arrived unchanged, so both values are equal. Now be the attacker, and change the amount.');
    else if (isAccepted) {
      hasForged = true;
      room.say('The server accepted your forged message. A plain hash protects against accidents, not against an attacker who can calculate a new one. Now switch to HMAC.', 'is-bad');
    } else if (!isHmac) room.say('Rejected, because the hash belongs to the old message. But you can fix that: make a new hash.');
    else if (!isRemade) room.say('Rejected. The HMAC belongs to the old message. Try making a new one, as you did before.');
    else if (!hasForged) room.say('Rejected. Now see how the same attack goes when the message has only a plain SHA-256 hash.');
    else {
      room.reach(3);
      room.say('Rejected. Without the secret key you can’t calculate an HMAC that the server will accept. It proves that the message is unchanged, and that it came from someone who has the key.', 'is-good');
    }
  }

  room.onTask = async (index) => {
    const isMessage = index === 3;
    saltChoice.el.hidden = index === 0 || isMessage;
    slow.el.hidden = index !== 2;
    balance.hidden = index !== 2;
    crankButton.parentElement.hidden = index > 1;
    for (const el of [macChoice.el, forging[0].parentElement, sendButton.parentElement]) el.hidden = !isMessage;
    table.setAttribute('display', isMessage ? 'none' : 'inline');
    message.setAttribute('display', isMessage ? 'inline' : 'none');
    if (index === 1) room.say('Now protect the table. Give every user a salt, then run the attack again.');
    if (index === 2) weigh();
    if (isMessage) {
      await newMessage();
      room.say('Hashes also protect messages. This one asks for a payment, and a hash is attached so that the server can check it. You’re between them. Can you get 900 accepted?');
    }
  };
  // In task 3 the machine runs by itself, as fast as the chosen hash allows.
  room.keepMoving((seconds) => {
    if (room.task() === 2) turnTo(angle + seconds * 900 * 0.72 ** cost());
  });
  await setTable();
  turnTo(20);
  weigh();
  room.onTask(0);
  room.say('A stolen table of password hashes. The small pictures are drawn from the hashes, so equal hashes look equal. Turn the crank: each turn hashes one common password and compares.');
  set(handle, { 'aria-valuetext': 'no guesses tried yet' });
}

const emblem = () =>
  group(
    { transform: 'translate(0 6)' },
    shape('rect', { x: -40, y: -44, width: 80, height: 82, class: 'machine' }),
    shape('circle', { r: 32, class: 'machine-dial' }),
    group({ transform: 'rotate(38) scale(0.62)' }, shape('path', { d: 'M-6 6L-4 -52h8L6 6z', class: 'crank-arm' }), shape('circle', { cy: -48, r: 14, class: 'crank-knob' }), shape('circle', { r: 11, class: 'crank-hub' }))
  );

export const hashingLab = {
  title: 'Cracking hashes',
  invite: 'Run a dictionary attack on a password table, stop it with a salt and a cost, then try to forge a message.',
  emblem,
  goals: ['Run a dictionary attack until four passwords are found', 'Add a salt, then find two passwords', 'Set a cost: over half a day to attack, under a second to log in', 'Forge a message with a plain hash, then try it against HMAC'],
  build,
};
