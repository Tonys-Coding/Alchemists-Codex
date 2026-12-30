/** Encryption, lesson 10: look after nine chests for a week, with four hours a day and bad news every morning. */
import { CHESTS, HOURS_A_DAY, nightfall, newVault, removeRosa, reseal, startDay, turnMaster, VAULT_COSTS, wayIn, WEEK } from './cipher-core.mjs?v=1';
import { asButton, backRoom, between, glide, group, hoodedFigure, keyShape, label, makeStage, onDrag, onTap, pause, shape } from './lab-scene.mjs?v=1';

const chestAt = (i) => [48 + (i % 3) * 74, 62 + Math.floor(i / 3) * 66];
const COUNTER_SPOT = [64, 266];
const SAFE_SPOT = [300, 196];
const TRAY = [180, 266];
const ENOUGH = 8;

function build(room) {
  const stage = makeStage({ height: 312, name: 'Nine chests on shelves, a window, a list of names, a counter and an iron safe' });
  const sky = shape('rect', { x: 262, y: 18, width: 76, height: 56, class: 'vault-sky' });
  const sun = shape('circle', { r: 11, class: 'vault-sun' });
  const candles = Array.from({ length: HOURS_A_DAY }, (_, i) => group({ transform: `translate(${270 + i * 20} 104)` }, shape('path', { d: 'M-5 -8h10v16h-10z', class: 'candle' }), shape('path', { d: 'M0 -19q6 7 0 11q-6 -4 0 -11z', class: 'candle-flame' })));
  const rosa = group({}, shape('rect', { x: 246, y: 116, width: 108, height: 40, class: 'tag-paper' }), label('The safe’s list', 300, 131, { class: 's-tiny is-inked' }), label('Rosa', 300, 148, { class: 's-label is-inked' }), shape('path', { d: 'M280 144h40', class: 'rosa-line' }));
  const safe = group({ transform: `translate(${SAFE_SPOT.join(' ')})` }, shape('path', { d: 'M-46 -32h92v66h-92z', class: 'safe-body' }), shape('path', { d: 'M-38 -24h76v50h-76z', class: 'safe-door' }), shape('path', { d: 'M-46 34h14v6h-14zM32 34h14v6h-14z', class: 'safe-body' }));
  const master = group({ class: 'tool' }, shape('rect', { x: -44, y: -24, width: 88, height: 62, fill: 'transparent' }), group({ transform: 'scale(1.7)' }, keyShape('is-wax')), label('Master key', 0, 34, { class: 's-small' }));
  const fresh = group({ class: 'tool' }, shape('rect', { x: -44, y: -24, width: 88, height: 62, fill: 'transparent' }), ...[-7, 0, 7].map((y) => group({ transform: `translate(${y * 0.6} ${y}) scale(1.25)` }, keyShape())), label('New keys', 0, 34, { class: 's-small' }));
  const thief = hoodedFigure({ opacity: 0, 'pointer-events': 'none' });
  const chestsLayer = group({});
  const dark = shape('rect', { width: 360, height: 312, class: 'vault-dark', opacity: 0 });
  stage.append(
    backRoom({ height: 312, counter: 236, light: [150, 120, 210] }),
    ...[0, 1, 2].map((row) => shape('path', { d: `M12 ${88 + row * 66}h222v5h-222z`, class: 'shelf' })),
    sky,
    shape('clipPath', { id: 'vault-window' }, shape('rect', { x: 262, y: 18, width: 76, height: 56 })),
    group({ 'clip-path': 'url(#vault-window)' }, sun),
    shape('path', { d: 'M262 18h76v56h-76zM300 18v56M262 46h76', class: 'vault-frame' }),
    ...candles,
    rosa,
    safe,
    chestsLayer,
    dark,
    fresh,
    master,
    thief
  );
  room.stage.append(stage);

  let plan = { masterIn: 'counter', keys: 'one' };
  let vault = newVault(plan);
  let phase = 'plan'; // plan, day, night, over
  let isBusy = false;

  const chests = Array.from({ length: CHESTS }, (_, i) => {
    const [x, y] = chestAt(i);
    const lid = shape('path', { d: 'M-31 -20h62v14h-62z', class: 'box-wood is-lid' });
    const plate = group({}, shape('circle', { r: 10.5, cy: 5, class: 'chest-plate' }), label('', 0, 9.5, { class: 'chest-key' }));
    const el = group({ class: 'chest', transform: `translate(${x} ${y})` }, shape('rect', { x: -36, y: -32, width: 72, height: 60, fill: 'transparent' }), shape('path', { d: 'M-29 -8h58v32h-58z', class: 'box-wood' }), lid, plate, label(String(i + 1), -22, 19, { class: 'chest-number' }));
    onTap(el, `Chest ${i + 1}`, () => relock(i));
    chestsLayer.append(el);
    return { el, lid, plate: plate.lastChild };
  });

  /* ---------- Showing the shop ---------- */

  const masterHome = () => (plan.masterIn === 'vault' ? [SAFE_SPOT[0], SAFE_SPOT[1] - 6] : COUNTER_SPOT);
  const moveMaster = (x, y) => master.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${plan.masterIn === 'vault' && phase !== 'held' ? 0.78 : 1})`);
  const moveFresh = (x, y) => fresh.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);

  function show() {
    const isDay = phase === 'day';
    vault.chests.forEach((chest, i) => {
      const { el, lid, plate } = chests[i];
      const isRisky = isDay && !!wayIn(vault, chest) && !room.isMet(1);
      el.classList.toggle('is-empty', chest.isEmpty);
      el.classList.toggle('is-risky', isRisky);
      el.classList.toggle('is-new', !chest.sinceMonday && !chest.isEmpty);
      lid.setAttribute('transform', chest.isEmpty ? 'translate(-4 -9) rotate(-14 -31 -6)' : '');
      plate.textContent = plan.keys === 'one' ? 'A' : 'ABCDEFGHI'[i];
      el.setAttribute('aria-label', `Chest ${i + 1}, ${chest.isEmpty ? 'empty' : chest.sinceMonday ? 'locked with its first key' : 'locked with a new key'}`);
    });
    candles.forEach((candle, i) => candle.classList.toggle('is-out', !isDay || i >= vault.hours));
    rosa.classList.toggle('is-struck', !vault.rosaOnList);
    moveMaster(...masterHome());
    moveFresh(...TRAY);
    const through = Math.min(vault.day, WEEK.length) / WEEK.length;
    sun.setAttribute('transform', phase === 'night' ? 'translate(300 46)' : `translate(${276 + through * 44} ${40 - Math.sin(through * Math.PI) * 8})`);
    stage.classList.toggle('is-night', phase === 'night');
    dayName.textContent = phase === 'plan' ? 'Before the week' : vault.day < WEEK.length ? WEEK[vault.day].day : 'Sunday';
    fullCount.textContent = `${full()} of ${CHESTS} chests full`;
    keysChoice.el.hidden = phase !== 'plan' || room.task() === 0;
    nightButton.textContent = phase === 'plan' ? 'Open the shop on Monday' : phase === 'over' ? 'Start the week again' : 'Let night fall';
  }
  const full = () => vault.chests.filter((chest) => !chest.isEmpty).length;

  /* ---------- What the keeper can do ---------- */

  const spend = (did, text, tooLittle) => {
    room.sound(did ? 'seal' : 'crack');
    show();
    room.say(did ? `${text} ${vault.hours ? `${vault.hours} ${vault.hours === 1 ? 'hour' : 'hours'} left.` : 'No hours left today.'}` : tooLittle, did ? '' : 'is-bad');
  };
  const isOpenForWork = () => {
    if (isBusy) return false;
    if (phase === 'day') return true;
    room.say(phase === 'plan' ? 'The shop isn’t open yet. Choose how it is set up, then open it.' : 'The week is over. Start it again to try something else.');
    return false;
  };

  function relock(i) {
    if (!isOpenForWork()) return;
    const chest = vault.chests[i];
    if (chest.isEmpty) {
      room.say(`Chest ${i + 1} is empty. There is nothing left in it to lock.`);
      return;
    }
    const cost = plan.keys === 'one' ? VAULT_COSTS.resealAll : VAULT_COSTS.reseal;
    spend(reseal(vault, i + 1), plan.keys === 'one' ? 'All nine opened, and locked again with one new key.' : `Chest ${i + 1} has a new key. Whoever holds the old one holds scrap.`, `That takes ${cost} ${cost === 1 ? 'hour' : 'hours'}, and you have ${vault.hours}.`);
  }

  function changeMaster() {
    if (!isOpenForWork()) return;
    spend(turnMaster(vault), 'A new master key. Only the small keys had to be wrapped again, and no chest was opened.', `Changing the master key takes ${VAULT_COSTS.master} hours, and you have ${vault.hours}.`);
  }

  onTap(rosa, 'Rosa’s name on the list. Cross it out', () => {
    if (!isOpenForWork()) return;
    if (!vault.rosaOnList) {
      room.say('Rosa’s name is already crossed out.');
      return;
    }
    if (vault.day < 2) {
      room.say('Rosa still works here, and does a good job.');
      return;
    }
    spend(removeRosa(vault), 'Rosa’s name is off the list. The safe checks the list every time, so no key had to change.', 'No time left today.');
  });

  function moveMasterTo(place) {
    plan = { ...plan, masterIn: place };
    vault = newVault(plan);
    room.sound('confirm');
    show();
    room.say(place === 'vault' ? 'The master key lives in the safe now. It never comes out. The small keys go in to be unwrapped.' : 'The master key lies on the counter, where it is easy to reach. For everybody.');
  }
  const tapMaster = () => (phase === 'plan' && room.task() > 0 ? moveMasterTo(plan.masterIn === 'vault' ? 'counter' : 'vault') : changeMaster());
  asButton(master, 'Master key', tapMaster);
  onDrag(stage, master, {
    start: () => !isBusy && phase !== 'night',
    move: (at) => moveMaster(at.x, at.y),
    end: (at, { hasMoved }) => {
      const isInSafe = Math.abs(at.x - SAFE_SPOT[0]) < 56 && Math.abs(at.y - SAFE_SPOT[1]) < 48;
      if (!hasMoved) tapMaster();
      else if (phase === 'plan' && room.task() > 0 && isInSafe !== (plan.masterIn === 'vault')) moveMasterTo(isInSafe ? 'vault' : 'counter');
      moveMaster(...masterHome());
    },
  });

  const nearest = (at) => chests.findIndex((_, i) => Math.abs(at.x - chestAt(i)[0]) < 37 && Math.abs(at.y - chestAt(i)[1]) < 33);
  asButton(fresh, 'New keys', () => room.say('Drag a new key onto a chest, or tap the chest itself, to lock it again.'));
  onDrag(stage, fresh, {
    start: () => !isBusy && phase !== 'night',
    move: (at) => {
      moveFresh(at.x, at.y);
      const over = nearest(at);
      chests.forEach(({ el }, i) => el.classList.toggle('is-aimed', i === over));
    },
    end: (at, { hasMoved }) => {
      chests.forEach(({ el }) => el.classList.remove('is-aimed'));
      const over = nearest(at);
      const isMaster = Math.hypot(at.x - masterHome()[0], at.y - masterHome()[1]) < 44;
      if (!hasMoved) room.say('Drag a new key onto a chest, or tap the chest itself, to lock it again.');
      else if (over >= 0) relock(over);
      else if (isMaster) changeMaster();
      glide(200, (t) => moveFresh(between(at.x, TRAY[0], t), between(at.y, TRAY[1], t)));
    },
  });

  /* ---------- The days ---------- */

  function morning() {
    phase = 'day';
    startDay(vault);
    show();
    const hint = { plans: 'It’s only useful if there’s something at the counter to find.', dropped: 'You have four hours before dark.', leaver: 'What can Rosa still do?', ledger: 'Old wrapped keys are useless without the master key. For now.', two: 'You know what to do.', master: 'A new master key helps. But think about the stolen ledger.' }[WEEK[vault.day].id];
    room.say(`${WEEK[vault.day].day}. ${WEEK[vault.day].news} ${room.task() === 0 ? '' : hint}`);
  }

  async function night() {
    isBusy = true;
    phase = 'night';
    nightButton.disabled = true;
    const lost = nightfall(vault);
    vault.chests.forEach((chest) => {
      if (lost.some((item) => item.number === chest.number)) chest.isEmpty = false; // Shown one at a time below.
    });
    show();
    await glide(500, (t) => dark.setAttribute('opacity', 0.55 * t));
    if (lost.length) thief.setAttribute('opacity', 1);
    let at = [330, 250];
    for (const { number } of lost) {
      const [x, y] = chestAt(number - 1);
      const from = at;
      await glide(lost.length > 4 ? 140 : 340, (t) => thief.setAttribute('transform', `translate(${between(from[0], x + 6, t).toFixed(1)} ${between(from[1], y - 6, t).toFixed(1)}) scale(0.9)`));
      at = [x + 6, y - 6];
      vault.chests[number - 1].isEmpty = true;
      room.sound('crack');
      show();
      await pause(90);
    }
    await pause(350);
    thief.setAttribute('opacity', 0);
    await glide(400, (t) => dark.setAttribute('opacity', 0.55 * (1 - t)));
    isBusy = false;
    nightButton.disabled = false;
    afterNight(lost);
  }

  function afterNight(lost) {
    const names = lost.map((item) => item.number).join(', ');
    const how = [...new Set(lost.map((item) => item.by))].join(' and ');
    if (room.task() === 0) {
      phase = 'over';
      show();
      room.reach(0);
      room.say('All nine, in one night. The master key was lying at the counter, and one key opened everything anyway. This is a key saved in the code.', 'is-bad');
      return;
    }
    if (vault.day === 2 && full() >= ENOUGH) room.reach(1);
    if (vault.day >= WEEK.length || !full()) {
      phase = 'over';
      show();
      if (full() >= ENOUGH) {
        room.reach(2);
        room.say(`Sunday, and ${full()} of 9 are still full. Notice what saved you: small keys that open one thing, a master key that never leaves the safe, and locking chests again before anyone made you.`, 'is-good');
      } else {
        room.say(lost.length ? `Lost last night: ${names}, through ${how}. ${full()} of 9 left. ${vault.day >= WEEK.length ? 'Quiet days leave spare hours. Chests that still have their Monday key are in the stolen ledger.' : 'Start again, and set the shop up differently.'}` : `Sunday, with ${full()} chests left. You can do better than that.`, 'is-bad');
      }
      return;
    }
    phase = 'day';
    startDay(vault);
    show();
    const result = lost.length ? `Lost in the night: ${lost.length === 1 ? 'chest' : 'chests'} ${names}, through ${how}.` : 'A quiet night.';
    const { day, news } = WEEK[vault.day];
    room.say(`${result} ${day}. ${news}`, lost.length ? 'is-bad' : '');
  }

  function setOut(next = plan) {
    plan = next;
    vault = newVault(plan);
    phase = 'plan';
    show();
  }

  const header = room.bench.part('vault-day');
  header.innerHTML = '<strong></strong><span></span>';
  const [dayName, fullCount] = header.children;
  const keysChoice = room.bench.choice({
    name: 'Keys for the chests',
    options: [['one', 'One for all nine'], ['each', 'One for each']],
    value: 'one',
    pick: (keys) => {
      setOut({ ...plan, keys });
      room.say(keys === 'each' ? 'Nine small keys, each wrapped with the master key and kept beside its chest.' : 'One key opens all nine. It’s easy to carry, and easy to copy.');
    },
  });
  const [nightButton] = room.bench.buttons([['', press, 'is-main']]);
  function press() {
    if (isBusy) return;
    if (phase === 'plan') morning();
    else if (phase === 'day') night();
    else {
      setOut();
      room.say('The chests are full again. Change how the shop is set up, or open it as it is.');
    }
  }

  room.onTask = (index) => {
    if (index === 0) return;
    if (index === 1) {
      setOut({ masterIn: 'counter', keys: 'one' });
      keysChoice.show('one');
      room.say('Set the shop up differently this time. Drag the master key somewhere better, and decide how many keys the chests should have.');
      return;
    }
    if (phase === 'over') setOut();
    room.say(phase === 'day' ? `${WEEK[vault.day].day}. ${WEEK[vault.day].news} Use your spare hours: every chest that gets a new key is one the ledger can’t open.` : 'Now get through the whole week. Open the shop when you’re ready.');
  };
  show();
  room.say('You’ve just taken over this shop. The last keeper left the master key on the counter, and one key opens every chest. Open it as it is.');
}

const emblem = () =>
  group(
    { transform: 'translate(0 2)' },
    shape('path', { d: 'M-40 -36h80v66h-80z', class: 'safe-body' }),
    shape('path', { d: 'M-32 -28h64v50h-64z', class: 'safe-door' }),
    shape('path', { d: 'M-40 30h13v7h-13zM27 30h13v7h-13z', class: 'safe-body' }),
    shape('circle', { cx: 0, cy: -3, r: 14, class: 'crank-hub' }),
    shape('path', { d: 'M0 -24v42M-21 -3h42', class: 'safe-spoke' })
  );

export const vaultLab = {
  title: 'A week at the vault',
  sign: 'The keeper’s chair',
  invite: 'Nine chests, four hours a day, and bad news every morning. Get to Sunday.',
  emblem,
  goals: ['Open the shop as you found it, and let one night pass', 'Lose a key on Tuesday without losing the shop', 'Reach Sunday with eight chests or more still full'],
  build,
};
