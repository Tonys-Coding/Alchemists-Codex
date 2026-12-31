/** Encryption, the ending: ten thieves in one night, one for each lesson, and one change before each of them. */
import { DEFENCES, sendThieves, THIEVES } from './cipher-core.mjs?v=1';
import { backRoom, between, glide, group, hoodedFigure, keyShape, label, makeStage, onTap, pause, shape, shuffled, waxStamp } from './lab-scene.mjs?v=1';

const PARTS = ['line', 'passwords', 'messages', 'files', 'updates', 'keys'];
const roomAt = (i) => [70 + (i % 3) * 110, 82 + Math.floor(i / 3) * 96];
const GATE = [180, 296];
const weakest = () => Object.fromEntries(PARTS.map((part) => [part, Object.keys(DEFENCES[part].options)[0]]));

const ART = {
  line: () => group({}, shape('path', { d: 'M-15 18v-30a15 14 0 0 1 30 0v30z', class: 'inn-door' }), shape('circle', { cx: 8, cy: 4, r: 2.5, class: 'tool-brass' })),
  passwords: () => group({}, shape('path', { d: 'M-19 -15h38v32h-38z', class: 'tool-page' }), shape('path', { d: 'M-12 -7h8M-12 1h8M-12 9h8M1 -7h12M1 1h12M1 9h12', class: 'tool-lines' })),
  messages: () => group({}, shape('path', { d: 'M-20 -13h40v28h-40z', class: 'tool-page' }), shape('path', { d: 'M-20 -13l20 16l20 -16', class: 'tool-lines' })),
  files: () => group({ transform: 'translate(0 16) scale(0.62)' }, shape('path', { d: 'M-34 -34h68v38h-68z', class: 'box-wood' }), shape('path', { d: 'M-36 -50h72v17h-72z', class: 'box-wood is-lid' }), shape('rect', { x: -7, y: -38, width: 14, height: 16, class: 'box-plate' })),
  updates: () => group({}, shape('path', { d: 'M-15 -18h30v36h-30z', class: 'tool-page' }), shape('path', { d: 'M-8 -11h16M-8 -4h16M-8 3h8', class: 'tool-lines' }), group({ transform: 'translate(6 9)' }, waxStamp([14, 21, 31, 10, 4], { size: 15 }))),
  keys: () => group({ transform: 'scale(1.3)' }, keyShape()),
};

function build(room) {
  const stage = makeStage({ height: 330, name: 'The tavern cut open to show six rooms, with thieves waiting outside' });
  const thief = hoodedFigure({ opacity: 0, 'pointer-events': 'none' });
  const queue = group({});
  const plaque = label('', 180, 16, { class: 's-small' });
  stage.append(backRoom({ height: 330, light: [180, 130, 220] }), shape('path', { d: 'M12 28h336v202H12z', class: 'house' }), plaque);

  const rooms = PARTS.map((part, i) => {
    const [x, y] = roomAt(i);
    const wall = shape('rect', { x: -53, y: -46, width: 106, height: 92, class: 'house-room' });
    const now = label('', 0, 39, { class: 'house-now' });
    const el = group({ class: 'house-part', transform: `translate(${x} ${y})` }, wall, label(DEFENCES[part].name, 0, -32, { class: 's-tiny' }), group({ transform: 'translate(0 2)' }, ART[part]()), now);
    onTap(el, DEFENCES[part].name, () => look(part));
    stage.append(el);
    return { part, el, now, at: [x, y] };
  });
  stage.append(shape('path', { d: 'M0 236h360v94H0z', class: 'yard' }), queue, thief);
  room.stage.append(stage);

  let setup;
  let order;
  let turn;
  let results;
  let changed; // the part touched before this thief
  let before; // what it was, in case of second thoughts
  let phase; // ready, moving, told, or over

  const now = () => order[turn];
  const stopped = () => results.filter((result) => !result.gotIn).length;

  const workshop = room.bench.part('house-options');
  const [goButton] = room.bench.buttons([['', go, 'is-main']]);

  function show() {
    rooms.forEach(({ part, el, now: text }) => {
      const { name, options } = DEFENCES[part];
      text.textContent = options[setup[part]];
      el.setAttribute('aria-label', `${name}, now ${options[setup[part]]}`);
      el.classList.toggle('is-changed', part === changed);
    });
    queue.replaceChildren(
      ...order.map((_, i) => {
        const result = results[i];
        const mood = result ? (result.gotIn ? 'is-in' : 'is-out') : i === turn ? 'is-next' : '';
        return group({ class: `waiting ${mood}`, transform: `translate(${29 + i * 33.5} 262)` }, group({ transform: 'scale(0.5)' }, hoodedFigure()), result ? shape('path', { d: result.gotIn ? 'M-6 22l12 10M6 22l-12 10' : 'M-7 27l5 5l9 -11', class: 'verdict' }) : null);
      })
    );
    plaque.textContent = `${stopped()} stopped, ${results.length - stopped()} got in, ${order.length - results.length} to come`;
    goButton.textContent = { ready: 'Let them try', moving: 'Let them try', told: turn === 9 ? 'See how the night went' : 'Next thief', over: 'Start another night' }[phase];
    goButton.disabled = phase === 'moving';
  }

  function look(part) {
    if (phase !== 'ready') return;
    for (const item of rooms) item.el.classList.toggle('is-aimed', item.part === part);
    const { name, options } = DEFENCES[part];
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
    // There is time for one change. Choosing again undoes the last one first.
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
    room.say(`${now().name}: “${now().plan}” You have time to change one thing. Tap a room.`);
  }

  async function go() {
    if (phase === 'moving') return;
    if (phase === 'over') {
      startNight();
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
    const result = sendThieves(setup).find((item) => item.name === now().name);
    const target = rooms.find((item) => item.part === result.part);
    for (const item of rooms) item.el.classList.toggle('is-aimed', item === target);
    thief.setAttribute('opacity', 1);
    const walk = (from, to, ms) => glide(ms, (t) => thief.setAttribute('transform', `translate(${between(from[0], to[0], t).toFixed(1)} ${between(from[1], to[1], t).toFixed(1)}) scale(0.9)`));
    const start = [29 + turn * 33.5, 262];
    await walk(start, GATE, 260);
    await walk(GATE, [target.at[0], target.at[1] + 8], 520);
    await pause(160);
    room.sound(result.gotIn ? 'crack' : 'confirm');
    await walk([target.at[0], target.at[1] + 8], result.gotIn ? [target.at[0], -60] : [380, 300], 420);
    thief.setAttribute('opacity', 0);
    results.push(result);
    phase = 'told';
    show();
    room.say(result.gotIn ? `${result.why} That was lesson ${result.lesson}.` : result.why, result.gotIn ? 'is-bad' : 'is-good');
  }

  function finish() {
    phase = 'over';
    show();
    const count = stopped();
    room.reach(0);
    if (count >= 7) room.reach(1);
    if (count === 10) {
      room.reach(2);
      room.say('All ten, in one night. No single lock did that. Each one stopped the thief it was made for, and you knew which was which.', 'is-good');
      return;
    }
    const lessons = results.filter((result) => result.gotIn).map((result) => result.lesson).sort((a, b) => a - b);
    room.say(`${count} of 10 stopped. The ones who got in belong to ${lessons.length === 1 ? `lesson ${lessons[0]}` : `lessons ${lessons.join(', ')}`}. They’ll come in another order next time.`, count >= 7 ? '' : 'is-bad');
  }

  function startNight() {
    setup = weakest();
    order = shuffled(THIEVES);
    turn = 0;
    results = [];
    announce();
  }
  room.onTask = () => phase === 'over' && startNight();
  startNight();
}

const emblem = () => group({ transform: 'translate(0 12)' }, ...[[-26, 0, 0.74], [26, 0, 0.74], [0, 6, 1]].map(([x, y, size]) => group({ transform: `translate(${x} ${y}) scale(${size})` }, hoodedFigure())));

export const thievesLab = {
  title: 'Ten thieves',
  sign: 'All ten lessons',
  invite: 'One thief for every lesson. Each tells you the plan, and you may change one thing before they try it.',
  emblem,
  goals: ['Get through one night, however it goes', 'Stop seven thieves in one night', 'Stop all ten in one night'],
  build,
};
