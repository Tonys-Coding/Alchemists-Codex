/** Encryption, lesson 10: save a record with envelope encryption, leak keys, and rotate them. */
import { newDatabase, openedByKey, RECORDS, replaceKey, rotateKek } from './cipher-core.mjs?v=2';
import { asButton, backRoom, between, fromText, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, onTap, pause, randomBytes, set, shape, toHex } from './lab-scene.mjs?v=1';

const RECORD = 'card=4417';
const LEAKED = 4;
const RECORD_SIZE = 220; // GB, for the sums in the last task
const recordAt = (i) => [48 + (i % 3) * 74, 62 + Math.floor(i / 3) * 62];
const HOMES = { record: [58, 268], dek: [150, 268], wrapped: [238, 268] };
const BIN = [320, 268];

/** Where on the picture something was dropped. */
function placeOf({ x, y }) {
  if (y < 236) return x < 240 ? 'database' : 'kms';
  if (x > 284) return 'bin';
  return x < 108 ? 'record' : 'table';
}

async function build(room) {
  const stage = makeStage({ height: 322, name: 'A database with nine encrypted records, a key management service that holds the KEK, and a table to work on' });
  const kekName = label('', 298, 134, { class: 's-label' });
  const safe = group(
    {},
    shape('path', { d: 'M248 34h100v114h-100z', class: 'safe-body' }),
    shape('path', { d: 'M257 43h82v96h-82z', class: 'safe-door' }),
    group({ transform: 'translate(298 88) scale(1.6)' }, keyShape('is-wax')),
    kekName,
    shape('path', { d: 'M256 148h16v6h-16zM324 148h16v6h-16z', class: 'safe-body' })
  );
  const recordsLayer = group({});
  const saving = group({});
  const leaking = group({});
  stage.append(
    backRoom({ height: 322, counter: 236, light: [150, 120, 210] }),
    label('Database', 14, 22, { class: 's-small', 'text-anchor': 'start' }),
    label('KMS', 298, 22, { class: 's-small' }),
    ...[0, 1, 2].map((row) => shape('path', { d: `M12 ${88 + row * 62}h222v5h-222z`, class: 'shelf' })),
    safe,
    recordsLayer,
    saving,
    leaking
  );
  room.stage.append(stage);

  /* ---------- The database ---------- */

  let records = newDatabase();
  let leaked = null; // the data key an attacker has
  let kek = 1;

  const chests = records.map((_, i) => {
    const [x, y] = recordAt(i);
    const lid = shape('path', { d: 'M-31 -20h62v14h-62z', class: 'box-wood is-lid' });
    const plate = label('', 0, 9.5, { class: 'chest-key' });
    const version = label('', 26, 20, { class: 'chest-number', 'text-anchor': 'end' });
    const el = group(
      { class: 'chest', transform: `translate(${x} ${y})` },
      shape('rect', { x: -36, y: -32, width: 72, height: 60, fill: 'transparent' }),
      shape('path', { d: 'M-29 -8h58v32h-58z', class: 'box-wood' }),
      lid,
      group({ class: 'chest-front' }, shape('circle', { r: 10.5, cy: 5, class: 'chest-plate' }), plate),
      label(String(i + 1), -22, 20, { class: 'chest-number' }),
      version
    );
    onTap(el, `Record ${i + 1}`, () => pickRecord(i));
    recordsLayer.append(el);
    return { el, lid, plate, version };
  });

  function showRecords() {
    const open = openedByKey(records, leaked);
    records.forEach((record, i) => {
      const { el, lid, plate, version } = chests[i];
      const isMissing = room.task() === 0 && i === 0 && !isStored;
      const isOpen = open.includes(record.number);
      el.classList.toggle('is-empty', isMissing);
      el.classList.toggle('is-leaked', isOpen);
      el.classList.toggle('is-new', record.dek > RECORDS);
      lid.setAttribute('transform', isOpen || isMissing ? 'translate(-1 -3) rotate(-7 -31 -6)' : '');
      plate.textContent = String.fromCharCode(64 + record.dek);
      version.textContent = isMissing ? '' : `v${record.kek}`;
      el.setAttribute('aria-label', `Record ${record.number}, data key ${plate.textContent}, ${isMissing ? 'not saved yet' : isOpen ? 'open' : 'encrypted'}`);
    });
    kekName.textContent = `KEK v${kek}`;
  }

  function pickRecord(i) {
    if (room.task() === 0) room.say(i === 0 && !isStored ? 'Record 1 isn’t saved yet. That’s what you’re doing now.' : `Record ${i + 1} is stored as ciphertext, next to its own wrapped data key.`);
    else if (room.task() === 1) leak(i);
    else if (i === LEAKED - 1) replaceLeaked();
    else room.say(`Record ${i + 1} is fine. Only the data key of record ${LEAKED} has leaked.`);
  }

  /* ---------- Task 1: save a record ---------- */

  const masterKey = await crypto.subtle.generateKey({ name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']);
  let step = 0; // ask for a key, encrypt, delete the key, store
  let dataKey = null;
  let isStored = false;
  let isMoving = false;

  const recordText = group({});
  const recordLock = group({ transform: 'translate(34 -22) scale(0.8)' }, shape('path', { d: 'M-7 -4v-5a7 7 0 0 1 14 0v5', class: 'wire-shackle' }), shape('path', { d: 'M-11 -4h22v15h-22z', class: 'tool-brass' }));
  const [dekHex, wrappedHex, recordName] = [label('', 0, 45, { class: 's-tiny' }), label('', 0, 45, { class: 's-tiny' }), label('', 0, 38, { class: 's-small' })];
  const items = {
    record: group({}, shape('rect', { x: -42, y: -24, width: 84, height: 48, class: 'tag-paper' }), recordText, recordLock, recordName),
    dek: group({}, shape('rect', { x: -40, y: -28, width: 80, height: 78, fill: 'transparent' }), group({ transform: 'scale(1.5)' }, keyShape('is-brass')), label('Plain DEK', 0, 31, { class: 's-small' }), dekHex),
    wrapped: group(
      {},
      shape('rect', { x: -40, y: -28, width: 80, height: 78, fill: 'transparent' }),
      shape('path', { d: 'M-28 -16h56v32h-56z', class: 'safe-body' }),
      group({ transform: 'scale(1.1)' }, keyShape('is-brass')),
      label('Wrapped DEK', 0, 31, { class: 's-small' }),
      wrappedHex
    ),
  };
  saving.append(
    group({ transform: `translate(${BIN.join(' ')})` }, shape('path', { d: 'M-16 -14h32l-4 32h-24z', class: 'safe-body' }), shape('path', { d: 'M-19 -20h38v6h-38zM-5 -25h10v5h-10z', class: 'safe-body' }), label('Delete', 0, 38, { class: 's-small' })),
    items.record,
    items.wrapped,
    items.dek
  );
  const move = (id, x, y) => items[id].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  const show = (id, isShown) => set(items[id], { display: isShown ? 'inline' : 'none' });

  function drawRecord(lines, isEncrypted) {
    recordText.replaceChildren(...lines.map((line, i) => label(line, 0, (lines.length > 1 ? -2 : 5) + i * 14, { class: isEncrypted ? 's-code' : 's-label is-inked', 'text-anchor': 'middle' })));
    set(recordLock, { display: isEncrypted ? 'inline' : 'none' });
    recordName.textContent = isEncrypted ? 'Ciphertext' : 'Record 1';
  }

  async function askForKey() {
    if (step > 0) {
      room.say('The KMS has given you a data key already. The KEK itself never comes out.');
      return;
    }
    if (isMoving) return;
    isMoving = true;
    dataKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    dekHex.textContent = `${toHex(new Uint8Array(await crypto.subtle.exportKey('raw', dataKey))).slice(0, 8)}…`;
    wrappedHex.textContent = `${toHex(new Uint8Array(await crypto.subtle.wrapKey('raw', dataKey, masterKey, 'AES-KW'))).slice(0, 8)}…`;
    room.sound('scroll');
    show('dek', true);
    show('wrapped', true);
    await glide(420, (t) => {
      for (const id of ['dek', 'wrapped']) move(id, between(298, HOMES[id][0], t), between(100, HOMES[id][1], t));
    });
    step = 1;
    isMoving = false;
    room.say('You got one new data key in two forms: plain, and wrapped with the KEK. Drag the plain DEK onto the record to encrypt it.');
  }

  async function encryptRecord() {
    const sealed = toHex(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: randomBytes(12) }, dataKey, fromText(RECORD))));
    drawRecord([sealed.slice(0, 10), `${sealed.slice(10, 19)}…`], true);
    step = 2;
    room.sound('seal');
    room.say('The record is encrypted with AES-GCM. The plain DEK has done its job, so delete it: drag it into the bin.');
  }

  function deleteKey() {
    dataKey = null;
    show('dek', false);
    step = 3;
    room.sound('crack');
    room.say('The plain DEK is gone. What’s left can’t be read by anyone without the KMS, so it’s safe to store. Drag the wrapped DEK or the ciphertext into the database.');
  }

  async function store() {
    isMoving = true;
    const [x, y] = recordAt(0);
    await glide(420, (t) => {
      for (const id of ['record', 'wrapped']) move(id, between(HOMES[id][0], x, t), between(HOMES[id][1], y, t));
    });
    show('record', false);
    show('wrapped', false);
    isStored = true;
    isMoving = false;
    step = 4;
    showRecords();
    room.sound('confirm');
    room.reach(0);
    room.say('Saved. The database holds the ciphertext and the wrapped DEK, and can open neither. To read the record, the app sends the wrapped DEK to the KMS and gets the plain one back.', 'is-good');
  }

  /** Something was dropped on a place, or tapped, which means "do what comes next with it". */
  function use(id, place) {
    if (isMoving) return;
    const isTap = place === 'tap';
    if (id === 'dek') {
      if (place === 'database') room.say('Never store the plain data key. Anyone who steals the database would have the data and the key.', 'is-bad');
      else if (step === 1 && (isTap || place === 'record')) encryptRecord();
      else if (step === 1 && place === 'bin') room.say('Not yet. The record still has to be encrypted with it.');
      else if (step === 2 && (isTap || place === 'bin')) deleteKey();
      else if (step === 2 && place === 'record') room.say('The record is encrypted already. Now delete the plain DEK.');
      return;
    }
    if (!isTap && place !== 'database') return;
    if (step === 0) room.say('The record is still plaintext. Ask the KMS for a data key first: tap the safe.', isTap ? '' : 'is-bad');
    else if (step === 1) room.say('Encrypt the record first, with the plain DEK.', isTap ? '' : 'is-bad');
    else if (step === 2) room.say('Almost. The plain DEK is still in memory. Delete it first.', isTap ? '' : 'is-bad');
    else store();
  }
  for (const [id, name] of [['record', 'The record'], ['wrapped', 'The wrapped data key'], ['dek', 'The plain data key']]) {
    asButton(items[id], name, () => use(id, 'tap'));
    onDrag(stage, items[id], {
      start: () => !isMoving,
      move: (at) => move(id, at.x, at.y),
      end: (at, { hasMoved }) => {
        const from = [at.x, at.y];
        if (hasMoved) glide(180, (t) => !isMoving && move(id, between(from[0], HOMES[id][0], t), between(from[1], HOMES[id][1], t)));
        use(id, hasMoved ? placeOf(at) : 'tap');
      },
    });
    move(id, ...HOMES[id]);
  }
  onTap(safe, 'Key management service', () => {
    if (room.task() === 0) askForKey();
    else if (room.task() === 2) rotate();
    else room.say('The KEK stays inside the KMS. The attacker has a data key, not this one.');
  });

  /* ---------- Task 2: how much one leaked key opens ---------- */

  const leakText = label('', 104, 272, { class: 's-label', 'text-anchor': 'start' });
  const leakCount = label('', 104, 292, { class: 's-small', 'text-anchor': 'start' });
  leaking.append(group({ transform: 'translate(54 278) scale(0.85)' }, hoodedFigure()), leakText, leakCount);
  const tried = new Set();
  let isShared = true;

  function showLeak() {
    const open = openedByKey(records, leaked).length;
    leakText.textContent = leaked === null ? 'The attacker has no key' : `The attacker has DEK ${String.fromCharCode(64 + leaked)}`;
    leakCount.textContent = `${open} of ${RECORDS} records open`;
    showRecords();
  }

  function leak(i) {
    leaked = records[i].dek;
    tried.add(isShared);
    room.sound('crack');
    showLeak();
    if (tried.size < 2) {
      room.say(isShared ? `The data key of record ${i + 1} leaked, and it’s the key of every other record too. All nine are open. Now give each record its own key.` : `Only record ${i + 1} opened. Now see what happens when all records share one key.`, isShared ? 'is-bad' : 'is-good');
      return;
    }
    room.reach(1);
    room.say(`${isShared ? 'All nine open again.' : `Only record ${i + 1} opened.`} With one DEK per record, a leak stays small. That’s why envelope encryption makes a new one each time.`, 'is-good');
  }

  const sharedChoice = room.bench.choice({
    name: 'Data keys',
    options: [['shared', 'One for all'], ['own', 'One per record']],
    value: 'shared',
    pick: (value) => {
      isShared = value === 'shared';
      records = newDatabase({ isShared });
      leaked = null;
      showLeak();
      room.say(isShared ? 'All nine records use data key A. Tap a record to leak its key.' : 'Each record has a data key of its own, A to I. Tap a record to leak its key.');
    },
  });

  /* ---------- Task 3: rotate the KEK, replace a DEK ---------- */

  const done = { wrapped: 0, encrypted: 0 };
  const balance = room.bench.part('room-balance');
  balance.innerHTML = `<p><span>Wrapped again</span><strong></strong><small>32 bytes each</small></p><p><span>Encrypted again</span><strong></strong><small>of ${(RECORDS * RECORD_SIZE).toLocaleString('en-US')} GB</small></p>`;
  const [wrappedCount, encryptedCount] = balance.querySelectorAll('strong');
  const [rotateButton, replaceButton] = room.bench.buttons([
    ['Rotate the KEK', () => rotate(), 'is-main'],
    [`New key for record ${LEAKED}`, () => replaceLeaked(), 'is-main'],
  ]);

  function showWork() {
    wrappedCount.textContent = `${done.wrapped} data ${done.wrapped === 1 ? 'key' : 'keys'}`;
    encryptedCount.textContent = `${done.encrypted} GB`;
    showLeak();
  }

  function checkBoth(text) {
    const isRotated = kek > 1;
    const isReplaced = !openedByKey(records, leaked).length;
    if (isRotated && isReplaced && !room.isMet(2)) {
      room.reach(2);
      room.say(`${text} Rotating the KEK costs almost nothing, so do it on a schedule. Replace a DEK as soon as it leaks.`, 'is-good');
    } else room.say(text, isReplaced ? 'is-good' : '');
  }

  async function rotate() {
    if (isMoving) return;
    isMoving = true;
    rotateButton.disabled = true;
    kek += 1;
    room.sound('scroll');
    for (const record of records) {
      rotateKek([record], kek);
      done.wrapped += 1;
      showWork();
      await pause(60);
    }
    rotateButton.disabled = false;
    isMoving = false;
    const isStillOpen = openedByKey(records, leaked).length > 0;
    checkBoth(`The KMS wrapped all nine data keys with KEK v${kek}, and no data was encrypted again.${isStillOpen ? ` Record ${LEAKED} is still open, though: the attacker has its plain DEK, and that didn’t change.` : ''}`);
  }

  function replaceLeaked() {
    if (isMoving) return;
    if (!openedByKey(records, leaked).length) {
      room.say(`Record ${LEAKED} has a new data key already.`);
      return;
    }
    replaceKey(records, LEAKED, kek);
    done.encrypted += RECORD_SIZE;
    done.wrapped += 1;
    room.sound('seal');
    showWork();
    checkBoth(`Record ${LEAKED} was encrypted again with a new data key. That’s ${RECORD_SIZE} GB of work instead of ${(RECORDS * RECORD_SIZE).toLocaleString('en-US')}, and the leaked key opens nothing now.`);
  }

  room.onTask = (index) => {
    set(saving, { display: index ? 'none' : 'inline' });
    set(leaking, { display: index ? 'inline' : 'none' });
    sharedChoice.el.hidden = index !== 1;
    balance.hidden = index !== 2;
    rotateButton.parentElement.hidden = index !== 2;
    records = newDatabase({ isShared: index === 1 });
    leaked = index === 2 ? LEAKED : null;
    if (index === 1) room.say('All nine records are encrypted, and for now they share one data key. Tap a record to leak its key.');
    if (index === 2) {
      showWork();
      room.say(`Each record has its own data key, and the key of record ${LEAKED} has leaked. The yearly rotation of the KEK is due as well. Do both, and compare the work.`);
    } else showLeak();
  };
  drawRecord([RECORD], false);
  show('dek', false);
  show('wrapped', false);
  room.onTask(0);
  room.say('This record has to be saved. The KEK is in the KMS and never leaves it. Tap the safe to ask for a new data key.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 2)' },
    shape('path', { d: 'M-42 -34h84v70h-84z', class: 'safe-body' }),
    shape('path', { d: 'M-34 -26h68v54h-68z', class: 'safe-door' }),
    group({ transform: 'scale(1.6)' }, keyShape('is-wax'))
  );

export const envelopeLab = {
  title: 'Envelope encryption',
  invite: 'Save a record with a data key and a key service. Then leak a key, rotate another, and see what each one costs.',
  emblem,
  goals: ['Save the record with envelope encryption', 'Leak a data key, first shared and then one per record', 'Rotate the KEK, and replace the leaked data key'],
  build,
};
