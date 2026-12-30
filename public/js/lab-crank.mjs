/** Encryption, lesson 5: the thief's chair, with a stolen table of passwords and a machine that tries guesses. */
import { crackSeconds, describeTime, loginSeconds } from './cipher-core.mjs?v=1';
import { asSlider, backRoom, fromText, glide, group, label, makeStage, onDrag, pause, set, sha256, shape, toHex, waxStamp } from './lab-scene.mjs?v=1';

const GUESTS = [
  ['Ada', 'dragon'],
  ['Bram', 'password'],
  ['Cleo', 'dragon'],
  ['Dov', 'sunshine'],
  ['Edda', 'password'],
  ['Finn', 'kettle-orbit-plum-94'],
  ['Gus', 'letmein'],
  ['Hana', '7vK!q2zR#pLw'],
];
const GUESSES = ['123456', 'password', 'qwerty', 'iloveyou', 'dragon', 'monkey', 'letmein', 'football', 'sunshine', 'princess', 'welcome', 'shadow'];
const AXLE = { x: 292, y: 126 };
const ROW = 33;
const TOP = 52;
/** Slider places: plain SHA-256, then bcrypt from cost 4 to cost 16. */
const costAt = (place) => (place ? place + 3 : 0);
const HALF_A_DAY = 43_200;

async function build(room) {
  const stage = makeStage({ height: 330, name: 'A table of eight guests and the marks of their passwords, beside a machine with a crank' });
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
  stage.append(
    backRoom({ height: 330, light: [290, 120, 200] }),
    shape('path', { d: 'M10 14h206v306H10z', class: 'ledger' }),
    label('Guest', 24, 36, { class: 's-small is-inked', 'text-anchor': 'start' }),
    label('Mark of password', 90, 36, { class: 's-small is-inked', 'text-anchor': 'start' }),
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
  room.stage.append(stage);

  let isSalted = false;
  let place = 0;
  let angle = 0;
  let tried = 0;
  let rows = [];
  let turned = 0;
  let salts = GUESTS.map(() => crypto.getRandomValues(new Uint8Array(4)));

  const cost = () => costAt(place);
  /** A slow hash makes the crank heavy: it takes more turning for each guess. */
  const degreesPerGuess = () => 40 + cost() * 7;
  const isOpen = (row) => row.isOpen;
  const totalGuesses = () => GUESSES.length * (isSalted ? GUESTS.length : 1);

  async function setTable() {
    const marks = await Promise.all(GUESTS.map(([, password], i) => sha256(fromText((isSalted ? toHex(salts[i]) : '') + password))));
    rows = GUESTS.map(([name, password], i) => ({ name, password, mark: marks[i], isOpen: false }));
    tried = 0;
    rowsLayer.replaceChildren(
      ...rows.map((row, i) => {
        const y = TOP + i * ROW + ROW / 2;
        row.back = shape('rect', { x: 14, y: TOP + i * ROW, width: 198, height: ROW - 2, class: 'ledger-row' });
        row.stamp = group({ transform: `translate(104 ${y})` }, waxStamp(row.mark, { size: 27 }));
        row.text = label(`${toHex(row.mark).slice(0, 8)}…`, 124, y + 4, { class: 'ledger-mark', 'text-anchor': 'start' });
        return group({}, row.back, label(row.name, 24, y + 4.5, { class: 's-label is-inked', 'text-anchor': 'start' }), row.stamp, row.text);
      })
    );
    showMachine();
  }

  /** With salt, one guest at a time. Without it, each guess is held against the whole table. */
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
    if (hits.length > 1) room.say(`“${guess}” makes the same mark as two rows, so one guess opened ${names} together. Look for equal seals before you even start.`, 'is-bad');
    else if (hits.length) room.say(isSalted ? `“${guess}” opened ${names}, and only ${names}.` : `“${guess}” opened ${names}.`, 'is-bad');
    if (!isSalted && open >= 4) room.reach(0);
    if (isSalted && open >= 2) room.reach(1);
    if (room.isMet(1) && isSalted && open === 2 && hits.length) {
      room.say(`Two guests open, and it took ${tried} guesses. Every row has its own salt, so the whole list has to be tried again for each guest. Equal passwords no longer look equal.`, 'is-good');
    }
    if (tried === totalGuesses()) room.say(`That was the end of the list. ${open} of 8 are open. Finn and Hana chose passwords that are on nobody’s list, so guessing didn’t help.`);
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

  const [crankButton] = room.bench.buttons([['Turn it for me', crank, 'is-main']]);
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
    options: [['no', 'None'], ['yes', 'One for each guest']],
    value: 'no',
    pick: async (value) => {
      isSalted = value === 'yes';
      salts = GUESTS.map(() => crypto.getRandomValues(new Uint8Array(4)));
      await setTable();
      weigh();
      if (isSalted) room.say('A little randomness was mixed into each password before stamping. Look at Ada and Cleo: same password, different seals. Turn the crank.');
      else room.say('No salt. Equal passwords leave equal seals again.');
    },
  });

  const slow = room.bench.slide({
    name: 'How slow is one guess?',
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
  balance.innerHTML = '<p><span>The thief needs</span><strong></strong><small>to try 14 million common passwords on all 8</small></p><p><span>A guest waits</span><strong></strong><small>every time they log in</small></p>';
  const [thiefTime, guestTime] = balance.querySelectorAll('strong');
  room.bench.el.append(saltChoice.el);

  function weigh() {
    const thief = crackSeconds({ rows: GUESTS.length, isSalted, cost: cost() });
    const wait = loginSeconds(cost());
    thiefTime.textContent = thief < 1 ? 'under a second' : describeTime(thief);
    guestTime.textContent = wait < 0.001 ? 'no time at all' : `${Number(wait.toPrecision(2))} ${wait === 1 ? 'second' : 'seconds'}`;
    const [isSlowEnough, isTooSlow] = [thief > HALF_A_DAY, wait > 1];
    balance.children[0].className = isSlowEnough ? 'is-good' : 'is-bad';
    balance.children[1].className = isTooSlow ? 'is-bad' : 'is-good';
    if (room.task() !== 2) return;
    if (isTooSlow) room.say('The thief is slow, and so is everyone else. There’s a queue at the door, and guests are leaving.', 'is-bad');
    else if (!isSalted) room.say('Without salt, one pass over the list covers all eight guests. Put the salt back too.', 'is-bad');
    else if (!isSlowEnough) room.say(place ? 'Slower, but the thief still finishes the same day. Turn it up.' : 'A single graphics card tries 22 billion of these every second. SHA-256 is built to be fast, which is the wrong thing here.', place ? '' : 'is-bad');
    else {
      room.reach(2);
      room.say(`Honest guests barely notice ${guestTime.textContent}. The thief notices ${thiefTime.textContent}. Even so, “password” still falls on the second guess, so slow hashing helps only guests with a decent password.`, 'is-good');
    }
  }

  room.onTask = (index) => {
    saltChoice.el.hidden = index === 0;
    slow.el.hidden = index !== 2;
    balance.hidden = index !== 2;
    crankButton.parentElement.hidden = index === 2;
    if (index === 1) room.say('Now sit on the other side for a moment and add salt to the table.');
    if (index === 2) weigh();
  };
  // In the last task the machine runs by itself, as fast as the chosen hash allows.
  room.keepMoving((seconds) => {
    if (room.task() === 2) turnTo(angle + seconds * 900 * 0.72 ** cost());
  });
  await setTable();
  turnTo(20);
  weigh();
  room.onTask(0);
  room.say('You stole this table. The seals are hashes, so they can’t be opened, but you can stamp guesses and compare. Wind the crank with your finger.');
  set(handle, { 'aria-valuetext': 'no guesses tried yet' });
}

const emblem = () =>
  group(
    { transform: 'translate(0 6)' },
    shape('rect', { x: -40, y: -44, width: 80, height: 82, class: 'machine' }),
    shape('circle', { r: 32, class: 'machine-dial' }),
    group({ transform: 'rotate(38) scale(0.62)' }, shape('path', { d: 'M-6 6L-4 -52h8L6 6z', class: 'crank-arm' }), shape('circle', { cy: -48, r: 14, class: 'crank-knob' }), shape('circle', { r: 11, class: 'crank-hub' }))
  );

export const crankLab = {
  title: 'The guessing machine',
  sign: 'The thief’s chair',
  invite: 'You have a stolen password table and a crank. See how far guessing gets you, then ruin it for the next thief.',
  emblem,
  goals: ['Wind the crank until four passwords are open', 'Salt the table, then open two guests', 'Make the thief need half a day, and no guest wait over a second'],
  build,
};
