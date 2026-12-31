/** Shipping Code Safely, lesson 12: slide layers with holes into the way of 24 problems, and then make do with few hours. */
import { redraw } from './lab-pieces.mjs?v=2';
import { asButton, backRoom, clamp, glide, group, label, makeStage, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';
import { LAYERS, getsThrough, harm, stops } from './shipping-engine.mjs?v=1';

const HEIGHT = 352;
const KINDS = 24;
const FIELD = { left: 30, width: 312 };
const kindX = (kind) => FIELD.left + (kind + 0.5) * (FIELD.width / KINDS);
const NAMES = Object.keys(LAYERS);
const layerY = (i) => 48 + i * 40;
const OUT = -318; // how far a layer is pulled out to the left
const FLOOR = 216;
const HOURS = [null, 17, 15];
const TOOLS = { notice: { text: 'an alert', hours: 2, x: 214 }, undo: { text: 'a quick way back', hours: 1, x: 214 } };

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: '24 problems above four layers with holes' });
  const signs = group({});
  const field = group({}, shape('path', { d: `M${FIELD.left} ${FLOOR}H${FIELD.left + FIELD.width}`, class: 'chart-axis' }));
  const drops = group({});
  const below = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 90, 230] }), drops, signs, field, below);
  room.stage.append(stage);

  const isIn = { tests: false, review: false, staging: false, gradual: false };
  const tools = { notice: false, undo: false };
  let isBusy = false;
  let hasFallen = false;
  const chosen = () => NAMES.filter((name) => isIn[name]);
  const now = () => harm(chosen(), tools);

  /* A layer is a plank with holes. It hangs outside, and its brass handle pulls it in. */
  const planks = NAMES.map((name, i) => {
    const holes = Array.from({ length: KINDS }, (_, kind) => kind).filter((kind) => !stops(name, kind));
    const width = FIELD.width / KINDS;
    let d = `M0 0H${FIELD.width}V18H0Z`;
    for (const kind of holes) d += `M${kind * width + 1.5} 3V15H${(kind + 1) * width - 1.5}V3Z`;
    const el = group(
      { class: 'layer-plank' },
      shape('path', { d, 'fill-rule': 'evenodd', class: 'plank' }),
      shape('rect', { x: FIELD.width - 14, y: -12, width: 48, height: 42, fill: 'transparent' }),
      shape('path', { d: `M${FIELD.width} 9h7`, class: 'plank-rod' }),
      shape('circle', { cx: FIELD.width + 9, cy: 9, r: 9, class: 'tool-brass' })
    );
    const me = { x: OUT };
    const put = (x) => {
      me.x = x;
      set(el, { transform: `translate(${FIELD.left + x} ${layerY(i)})` });
    };
    put(OUT);
    asButton(el, '', () => slide(name, !isIn[name]));
    let began = 0;
    onDrag(stage, el, {
      start: () => {
        began = me.x;
        return !isBusy;
      },
      move: ({ x }, { from }) => put(clamp(began + x - from.x, OUT, 0)),
      end: (at, { hasMoved }) => slide(name, hasMoved ? me.x > OUT / 2 : !isIn[name]),
    });
    return Object.assign(me, { el, put, name });
  });

  field.append(...planks.map(({ el }) => el));

  async function slide(name, into) {
    if (isBusy) return;
    const plank = planks.find((one) => one.name === name);
    const changed = isIn[name] !== into;
    isIn[name] = into;
    const [from, to] = [plank.x, into ? 0 : OUT];
    if (changed) {
      hasFallen = false;
      drops.replaceChildren();
      room.sound('select');
      show();
      comment();
    }
    await glide(180, (t) => plank.put(from + (to - from) * t));
  }

  function show() {
    const { through, minutes, total, hours } = now();
    const task = room.task();
    const limit = HOURS[task];
    planks.forEach(({ el, name }) => set(el, { 'aria-label': `${LAYERS[name].text}, ${isIn[name] ? 'in place' : 'not in use'}, ${LAYERS[name].hours} hours a week`, 'aria-pressed': isIn[name] }));
    signs.replaceChildren(
      ...NAMES.map((name, i) => label(`${LAYERS[name].text}${task ? `, ${LAYERS[name].hours} h` : ''}`, FIELD.left + (isIn[name] ? 4 : 24), layerY(i) + (isIn[name] ? 29 : 13), { class: `s-tiny ${isIn[name] ? 'is-lit' : ''}`, 'text-anchor': 'start' }))
    );
    const isTimed = task === 2;
    const parts = [];
    if (isTimed) {
      const [left, top, wide, high] = [24, 246, 168, 74];
      parts.push(
        label('harm: problems × minutes', left, 238, { class: 's-tiny', 'text-anchor': 'start' }),
        shape('rect', { x: left, y: top, width: wide, height: high, class: 'memory-slot' }),
        shape('rect', { x: left, y: top + high - (minutes / 240) * high, width: (through / 13) * wide, height: Math.max(1.5, (minutes / 240) * high), class: 'harm-area' }),
        label(`${through} × ${minutes} = ${total.toLocaleString('en-US')} minutes`, left, 340, { class: 's-small', 'text-anchor': 'start' }),
        ...Object.entries(TOOLS).map(([name, { text, hours: cost, x }], i) => {
          const el = group(
            { transform: `translate(${x} ${234 + i * 36})`, class: `tool-switch ${tools[name] ? 'is-on' : ''}` },
            shape('rect', { width: 138, height: 30, class: 'result-board' }),
            shape('circle', { cx: 15, cy: 15, r: 7, class: `answer-lamp ${tools[name] ? 'is-yes' : ''}` }),
            label(name === 'notice' ? `alert, ${cost} h` : `way back, ${cost} h`, 28, 19.5, { class: 's-small', 'text-anchor': 'start' })
          );
          el.dataset.key = `tool-${name}`;
          return onTap(el, `${text}, ${cost} hours, ${tools[name] ? 'in use' : 'not in use'}`, () => toggle(name));
        })
      );
    } else parts.push(label(hasFallen ? `${through} of 24 got through` : '', 180, 262, { class: `s-label ${through > 1 ? 'is-alarm' : ''}` }));
    if (limit) {
      const [x, y, width] = isTimed ? [214, 312, 138] : [90, 292, 180];
      parts.push(
        label(`${hours} of ${limit} hours`, x, y - 4 + (isTimed ? 28 : 0), { class: `s-small ${hours > limit ? 'is-alarm' : ''}`, 'text-anchor': 'start' }),
        shape('rect', { x, y: isTimed ? y - 2 : y + 4, width, height: 12, class: 'memory-slot' }),
        shape('rect', { x, y: isTimed ? y - 2 : y + 4, width: clamp((hours / limit) * width, 0, width), height: 12, class: `chance-bar ${hours > limit ? 'is-over' : ''}` })
      );
    }
    redraw(below, ...parts);
  }

  function toggle(name) {
    if (isBusy) return;
    tools[name] = !tools[name];
    room.sound('select');
    show();
    comment();
  }

  function comment() {
    const { through, minutes, total, hours } = now();
    const names = chosen();
    if (room.task() === 0) {
      room.say(names.length > 2 ? 'Only two layers this time. Pull one out again.' : names.length ? 'Let the problems fall, and watch where they get through.' : 'Nothing is in the way now.', names.length > 2 ? 'is-bad' : '');
    } else if (room.task() === 1) {
      room.say(hours > 17 ? `That takes ${hours} hours a week, and you have 17. One of them has to go.` : `${hours} hours a week. Let the problems fall.`, hours > 17 ? 'is-bad' : '');
    } else if (hours > 15) room.say(`${hours} hours, and you only have 15. Something has to go.`, 'is-bad');
    else if (total < 60) {
      room.say(`Only ${total} minutes of trouble, in ${hours} hours a week. ${through} problems still get through, but each one is over after ${minutes} minutes. That’s worth more than a third layer.`, 'is-good');
      room.reach(2);
    } else room.say(`${through} get through, and each one lasts ${minutes} minutes. ${minutes > 100 ? 'Look at the other side of the area. How long does it take until someone notices, and until it’s undone?' : 'Now fewer of them should get through.'}`);
  }

  async function letFall() {
    if (isBusy) return;
    isBusy = true;
    hasFallen = false;
    show();
    const names = chosen();
    const through = getsThrough(names);
    const falling = Array.from({ length: KINDS }, (_, kind) => {
      const at = NAMES.findIndex((name) => isIn[name] && stops(name, kind));
      return { el: shape('circle', { cx: kindX(kind), cy: 16, r: 5, class: 'trouble' }), end: at < 0 ? FLOOR - 6 : layerY(at) - 5, late: ((kind * 7) % 24) / 60 };
    });
    drops.replaceChildren(...falling.map(({ el }) => el));
    await glide(1500, (t) => {
      for (const { el, end, late } of falling) {
        const fallen = clamp((t * 1.4 - late) / 1, 0, 1);
        set(el, { cy: Math.min(end, 16 + fallen * fallen * 210) });
        el.classList.toggle('is-caught', end < FLOOR - 6 && 16 + fallen * fallen * 210 >= end);
      }
    }, (t) => t);
    hasFallen = true;
    isBusy = false;
    show();
    room.sound(through.length > 4 ? 'crack' : 'tick');
    judge(names, through.length);
  }

  function judge(names, through) {
    const { hours } = now();
    if (room.task() === 0) {
      if (!names.length) room.say('All 24 got through. Pull a layer in by its brass handle.');
      else if (names.length > 2) room.say(`${through} got through, but only two layers are allowed this time.`, 'is-bad');
      else if (names.length === 1) room.say(`Alone, ${LAYERS[names[0]].text} let${names[0] === 'tests' ? '' : 's'} ${through} through. Look at the holes. Which layer has wood where this one has a hole?`);
      else if (through <= 4) {
        room.say(`Only 4, although one of the two lets 10 through by itself, and the other 13. Tests check what you thought of, and real use shows what you didn’t. Their holes are in different places.`, 'is-good');
        room.reach(0);
      } else room.say(`${through} got through. ${through > 6 ? 'These two have many holes in the same places.' : 'That’s good already, but there’s a better pair.'}`);
    } else if (room.task() === 1) {
      if (through > 1) room.say(`${through} got through. ${hours > 17 ? 'And it takes too many hours.' : ''} Look for the holes that are still open all the way down.`);
      else if (hours > 17) room.say(`One got through, but that takes ${hours} hours. Three layers can do the same.`, 'is-bad');
      else {
        room.say('Three layers, and only one gets through. The fourth would cost 5 more hours and wouldn’t stop this one either. It has a hole in the same place.', 'is-good');
        room.reach(1);
      }
    } else room.say(`${through} got through. How much harm they do depends on how long they last.`);
  }

  function furnish() {
    room.bench.clear();
    room.bench.buttons([['Let the problems fall', letFall, 'is-main']]);
  }

  room.onTask = (task) => {
    hasFallen = false;
    drops.replaceChildren();
    show();
    room.say(task === 1 ? 'Each layer costs hours, week after week, and you have 17. Which three do you choose?' : 'Now you only have 15 hours. The red area is the harm. Every problem lasts 240 minutes: 3 hours until someone notices, and 1 until it’s undone.');
  };

  furnish();
  show();
  room.say('24 problems are up there, all of them different. Pull a layer in by its brass handle, and let the problems fall.');
}

export const layersLab = {
  title: 'Layers with Holes',
  invite: 'Slide checks into the way of 24 problems, and find out which ones belong together.',
  emblem: () =>
    group(
      {},
      ...[-26, 0, 26].map((y, i) => shape('path', { d: `M-52 ${y - 7}H52V${y + 7}H-52ZM${[-30, 6, -8][i]} ${y - 4}v8h16v-8z`, 'fill-rule': 'evenodd', class: 'plank' })),
      ...[[-22, -44], [14, -44], [-22, 13]].map(([x, y]) => shape('circle', { cx: x, cy: y, r: 6, class: 'trouble' }))
    ),
  goals: ['With only two layers, let no more than 4 of 24 problems through.', 'Let only one through, in no more than 17 hours a week.', 'Only 15 hours now. Get the harm below 60 minutes.'],
  build,
};
