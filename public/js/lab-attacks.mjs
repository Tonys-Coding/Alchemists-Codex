/** Encryption, the final challenge: ten attacks on one app, one for each lesson, and one change before each. */
import { ATTACKS, runAttack, SETTINGS } from './cipher-core.mjs?v=2';
import { backRoom, between, glide, group, hoodedFigure, keyShape, label, makeStage, onTap, pause, shape, shuffled, waxStamp } from './lab-scene.mjs?v=1';

const PARTS = ['files', 'passwords', 'connections', 'messages', 'updates', 'keys'];
const roomAt = (i) => [70 + (i % 3) * 110, 82 + Math.floor(i / 3) * 96];
const GATE = [180, 296];
const weakest = () => Object.fromEntries(PARTS.map((part) => [part, Object.keys(SETTINGS[part].options)[0]]));

const ART = {
  connections: () => group({}, shape('path', { d: 'M-15 18v-30a15 14 0 0 1 30 0v30z', class: 'inn-door' }), shape('circle', { cx: 8, cy: 4, r: 2.5, class: 'tool-brass' })),
  passwords: () => group({}, shape('path', { d: 'M-19 -15h38v32h-38z', class: 'tool-page' }), shape('path', { d: 'M-12 -7h8M-12 1h8M-12 9h8M1 -7h12M1 1h12M1 9h12', class: 'tool-lines' })),
  messages: () => group({}, shape('path', { d: 'M-20 -13h40v28h-40z', class: 'tool-page' }), shape('path', { d: 'M-20 -13l20 16l20 -16', class: 'tool-lines' })),
  files: () => group({ transform: 'translate(0 16) scale(0.62)' }, shape('path', { d: 'M-34 -34h68v38h-68z', class: 'box-wood' }), shape('path', { d: 'M-36 -50h72v17h-72z', class: 'box-wood is-lid' }), shape('rect', { x: -7, y: -38, width: 14, height: 16, class: 'box-plate' })),
  updates: () => group({}, shape('path', { d: 'M-15 -18h30v36h-30z', class: 'tool-page' }), shape('path', { d: 'M-8 -11h16M-8 -4h16M-8 3h8', class: 'tool-lines' }), group({ transform: 'translate(6 9)' }, waxStamp([14, 21, 31, 10, 4], { size: 15 }))),
  keys: () => group({ transform: 'scale(1.3)' }, keyShape()),
};

function build(room) {
  const stage = makeStage({ height: 330, name: 'Six parts of an app, with ten attackers waiting below' });
  const attacker = hoodedFigure({ opacity: 0, 'pointer-events': 'none' });
  const queue = group({});
  const plaque = label('', 180, 16, { class: 's-small' });
  stage.append(backRoom({ height: 330, light: [180, 130, 220] }), shape('path', { d: 'M12 28h336v202H12z', class: 'house' }), plaque);

  const rooms = PARTS.map((part, i) => {
    const [x, y] = roomAt(i);
    const wall = shape('rect', { x: -53, y: -46, width: 106, height: 92, class: 'house-room' });
    const now = label('', 0, 39, { class: 'house-now' });
    const el = group({ class: 'house-part', transform: `translate(${x} ${y})` }, wall, label(SETTINGS[part].name, 0, -32, { class: 's-tiny' }), group({ transform: 'translate(0 2)' }, ART[part]()), now);
    onTap(el, SETTINGS[part].name, () => look(part));
    stage.append(el);
    return { part, el, now, at: [x, y] };
  });
  stage.append(shape('path', { d: 'M0 236h360v94H0z', class: 'yard' }), queue, attacker);
  room.stage.append(stage);

  let setup;
  let order;
  let turn;
  let results;
  let changed; // the setting changed before this attack
  let before; // what it was, in case of second thoughts
  let phase; // ready, moving, told, or over

  const now = () => order[turn];
  const stopped = () => results.filter((result) => result.isStopped).length;

  const workshop = room.bench.part('house-options');
  const [goButton] = room.bench.buttons([['', go, 'is-main']]);

  function show() {
    rooms.forEach(({ part, el, now: text }) => {
      const { name, options } = SETTINGS[part];
      text.textContent = options[setup[part]];
      el.setAttribute('aria-label', `${name}, now ${options[setup[part]]}`);
      el.classList.toggle('is-changed', part === changed);
    });
    queue.replaceChildren(
      ...order.map((_, i) => {
        const result = results[i];
        const mood = result ? (result.isStopped ? 'is-out' : 'is-in') : i === turn ? 'is-next' : '';
        return group({ class: `waiting ${mood}`, transform: `translate(${29 + i * 33.5} 262)` }, group({ transform: 'scale(0.5)' }, hoodedFigure()), result ? shape('path', { d: result.isStopped ? 'M-7 27l5 5l9 -11' : 'M-6 22l12 10M6 22l-12 10', class: 'verdict' }) : null);
      })
    );
    plaque.textContent = `${stopped()} stopped, ${results.length - stopped()} got through, ${order.length - results.length} to come`;
    goButton.textContent = { ready: 'Start the attack', moving: 'Start the attack', told: turn === 9 ? 'See the result' : 'Next attack', over: 'Start again' }[phase];
    goButton.disabled = phase === 'moving';
  }

  function look(part) {
    if (phase !== 'ready') return;
    for (const item of rooms) item.el.classList.toggle('is-aimed', item.part === part);
    const { name, options } = SETTINGS[part];
    workshop.innerHTML = `<p class="room-name">${name}</p><div class="room-choice is-wrapped" role="group" aria-label="${name}"></div>`;
    for (const [id, text] of Object.entries(options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-pressed', String(setup[part] === id));
      button.addEventListener('click', () => change(part, id));
      workshop.lastChild.append(button);
    }
    workshop.scrollIntoView({ block: 'nearest' });
  }

  function change(part, id) {
    // One change per attack. Choosing again undoes the last one first.
    if (changed) setup[changed] = before;
    before = setup[part];
    changed = before === id ? null : part;
    setup[part] = id;
    room.sound('tick');
    show();
    look(part);
  }

  function announce() {
    phase = 'ready';
    changed = null;
    workshop.replaceChildren();
    for (const item of rooms) item.el.classList.remove('is-aimed');
    show();
    room.say(`Attack ${turn + 1}, ${now().name.toLowerCase()}. ${now().plan} You can change one setting first. Tap a part of the app.`);
  }

  async function go() {
    if (phase === 'moving') return;
    if (phase === 'over') {
      startOver();
      return;
    }
    if (phase === 'told') {
      if (turn === order.length - 1) finish();
      else {
        turn += 1;
        announce();
      }
      return;
    }
    phase = 'moving';
    workshop.replaceChildren();
    show();
    const result = runAttack(now(), setup);
    const target = rooms.find((item) => item.part === result.part);
    for (const item of rooms) item.el.classList.toggle('is-aimed', item === target);
    attacker.setAttribute('opacity', 1);
    const walk = (from, to, ms) => glide(ms, (t) => attacker.setAttribute('transform', `translate(${between(from[0], to[0], t).toFixed(1)} ${between(from[1], to[1], t).toFixed(1)}) scale(0.9)`));
    const start = [29 + turn * 33.5, 262];
    await walk(start, GATE, 260);
    await walk(GATE, [target.at[0], target.at[1] + 8], 520);
    await pause(160);
    room.sound(result.isStopped ? 'confirm' : 'crack');
    await walk([target.at[0], target.at[1] + 8], result.isStopped ? [380, 300] : [target.at[0], -60], 420);
    attacker.setAttribute('opacity', 0);
    results.push(result);
    phase = 'told';
    show();
    room.say(result.isStopped ? `Stopped. ${result.why}` : `It worked. ${result.why} See lesson ${result.lesson}.`, result.isStopped ? 'is-good' : 'is-bad');
  }

  function finish() {
    phase = 'over';
    show();
    const count = stopped();
    room.reach(0);
    if (count >= 7) room.reach(1);
    if (count === 10) {
      room.reach(2);
      room.say('All ten stopped. No single setting did that. Each one stops particular attacks, and you knew which.', 'is-good');
      return;
    }
    const lessons = results.filter((result) => !result.isStopped).map((result) => result.lesson).sort((a, b) => a - b);
    room.say(`${count} of 10 stopped. Look again at ${lessons.length === 1 ? `lesson ${lessons[0]}` : `lessons ${lessons.join(', ')}`}. The order changes each time.`, count >= 7 ? '' : 'is-bad');
  }

  function startOver() {
    setup = weakest();
    order = shuffled(ATTACKS);
    turn = 0;
    results = [];
    announce();
  }
  room.onTask = () => phase === 'over' && startOver();
  startOver();
}

const emblem = () => group({ transform: 'translate(0 12)' }, ...[[-26, 0, 0.74], [26, 0, 0.74], [0, 6, 1]].map(([x, y, size]) => group({ transform: `translate(${x} ${y}) scale(${size})` }, hoodedFigure())));

export const attacksLab = {
  title: 'Ten attacks',
  invite: 'One attack from each lesson. Before each one, change one setting of the app and see whether it holds.',
  emblem,
  goals: ['Go through all ten attacks', 'Stop at least seven of them', 'Stop all ten'],
  build,
};
