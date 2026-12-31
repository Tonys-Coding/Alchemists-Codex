/** Modern AI, lesson 4: change the temperature, draw words, and cut off the unlikely ones. */
import { NEXT_WORDS, keepTop, pickFrom, softmax } from './ai-engine.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=2';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, pause, set, shape } from './lab-scene.mjs?v=2';

const BASE = 200;
const TALL = 142;
const across = (i) => 34 + i * 58.4;
const percent = (chance) => (chance > 0 && chance < 0.01 ? `${(chance * 100).toFixed(1)}%` : `${Math.round(chance * 100)}%`);
const scores = NEXT_WORDS.map(({ score }) => score);

function build(room) {
  const stage = makeStage({ height: 322, name: 'Six words that could come next, each with a candle as tall as its chance' });
  const candles = group({});
  const blade = group({}, shape('rect', { x: -22, y: 14, width: 44, height: 292, fill: 'transparent' }), shape('path', { d: 'M0 40V300', class: 'cut-line' }), shape('path', { d: 'M-15 20h30v14l-15 12l-15 -12z', class: 'tool-brass' }));
  stage.append(backRoom({ height: 322, counter: BASE + 8, light: [120, 120, 190] }), label('The kettle is …', 12, 24, { class: 's-big', 'text-anchor': 'start' }), candles, blade);
  room.stage.append(stage);

  let temperature = 1;
  let kept = NEXT_WORDS.length;
  let counts = scores.map(() => 0);
  let isDrawing = false;
  const seen = new Set();
  const drawn = () => counts.reduce((a, b) => a + b, 0);
  const chances = () => {
    const all = softmax(scores, temperature);
    const reach = all.slice(0, kept).reduce((a, b) => a + b, 0);
    return kept === all.length ? all : keepTop(all, reach - 1e-6);
  };

  function show(latest = -1) {
    const now = chances();
    const total = drawn();
    redraw(
      candles,
      ...NEXT_WORDS.map(({ word }, i) => {
        const height = Math.max(3, now[i] * TALL);
        const isOut = i >= kept;
        const share = total ? counts[i] / total : 0;
        return group(
          { transform: `translate(${across(i)} 0)`, class: isOut ? 'is-left-out' : '' },
          isOut ? null : shape('rect', { x: -15, y: BASE - height, width: 30, height: height + 8, class: `candle ${i === latest ? 'is-lit' : ''}` }),
          isOut ? null : shape('path', { d: `M0 ${BASE - height - 21}q9 11 0 19q-9 -8 0 -19z`, class: 'flame', opacity: 0.35 + now[i] * 0.65 }),
          label(isOut ? 'cut' : percent(now[i]), 0, isOut ? BASE - 8 : BASE - height - 26, { class: 's-small' }),
          label(word, 0, BASE + 26, { class: 's-label' }),
          total ? shape('rect', { x: -15, y: BASE + 36, width: 30, height: Math.max(1, share * 62), class: 'chance-bar' }) : null,
          total ? label(counts[i], 0, BASE + 50 + Math.max(1, share * 62), { class: `s-tiny ${i === latest ? 'is-lit' : ''}` }) : null
        );
      })
    );
    set(blade, { transform: `translate(${kept === NEXT_WORDS.length ? 348 : across(kept) - 29} 0)`, display: room.task() === 2 ? 'inline' : 'none' });
    setCut(kept);
  }

  function change() {
    counts = scores.map(() => 0);
    show();
  }

  async function draw(times) {
    if (isDrawing) return;
    isDrawing = true;
    const now = chances();
    let isNew = false;
    for (let i = 0; i < times; i += 1) {
      const at = pickFrom(now);
      counts[at] += 1;
      isNew ||= NEXT_WORDS[at].word === 'purple';
      if (times <= 50 && (times === 1 || i % 5 === 4)) {
        show(at);
        room.sound('tick');
        await pause(45);
      }
      if (times === 1) room.say(`It drew “${NEXT_WORDS[at].word}”. The kettle is ${NEXT_WORDS[at].word}.`);
    }
    isDrawing = false;
    show();
    if (times > 1) tell(isNew);
  }

  function tell(isPurple) {
    const total = drawn();
    if (room.task() === 1) {
      if (isPurple) {
        room.reach(1);
        room.say(`“Purple” came up after ${total} draws. Its chance is ${percent(chances()[5])} at this temperature. Small isn’t zero, and a long answer has many draws.`, 'is-good');
      } else room.say(`${total} draws so far. The bars below show how often each word came up. They get close to the candles above. No “purple” yet.`);
    } else if (room.task() === 2) {
      if (kept < 6 && kept >= 3 && temperature >= 1.5 && total >= 50) {
        room.reach(2);
        room.say(`${total} draws, ${kept} different words, and no “purple”. The cut removes the tail before the draw, and what’s left still varies.`, 'is-good');
      } else if (kept === 6) room.say('“Purple” is still in the draw. Pull the cut in from the right.', counts[5] ? 'is-bad' : '');
      else if (kept < 3) room.say(`Only ${kept === 1 ? 'one word is' : 'two words are'} left. That’s safe, but there’s hardly any variety. Leave at least three.`);
      else if (temperature < 1.5) room.say('Now raise the temperature to 1.5 or more. The point of the cut is that you can.');
    } else room.say(`${total} draws. The bars below show how often each word came up.`);
  }

  onDrag(stage, blade, {
    move: ({ x }) => {
      const next = clamp(Math.round((x - 5) / 58.4), 1, NEXT_WORDS.length);
      if (next === kept) return;
      kept = next;
      room.sound('tick');
      change();
      sayCut();
    },
  });
  const sayCut = () => {
    const reach = softmax(scores, temperature).slice(0, kept).reduce((a, b) => a + b, 0);
    room.say(kept === 6 ? 'Nothing is cut off.' : `The first ${kept} words together had ${percent(reach)}. They now share the whole 100%. Draw 50 words.`);
  };
  const setCut = asSlider(blade, { name: 'Words that stay in the draw', min: 1, max: 6, read: (value) => `${value} words`, change: (value) => { kept = value; change(); sayCut(); } });

  room.bench.slide({
    name: 'Temperature', min: 0, max: 2, step: 0.1, value: 1,
    read: (value) => value.toFixed(1),
    change: (value) => {
      temperature = value;
      change();
      const [first] = chances();
      if (first >= 0.9) seen.add('sure');
      if (first < 0.4) seen.add('open');
      if (room.task() !== 0) return;
      if (seen.size === 2) {
        room.reach(0);
        room.say('The scores never changed. Temperature only stretches or shrinks the distances between them, before they become chances.', 'is-good');
      } else if (first >= 0.9) room.say(`“Boiling” has ${percent(first)}. ${value === 0 ? 'At 0, the best word always wins.' : 'The others hardly stand a chance.'} Now go the other way, until it has less than 40%.`);
      else if (first < 0.4) room.say(`“Boiling” has only ${percent(first)}, and “purple” is up to ${percent(chances()[5])}. Now go the other way, until “boiling” has 90%.`);
      else room.say(`“Boiling” has ${percent(first)}, and “purple” ${percent(chances()[5])}.`);
    },
  });
  room.bench.buttons([['Draw one word', () => draw(1)], ['Draw 50', () => draw(50), 'is-main']]);

  room.onTask = (task) => {
    show();
    if (task === 0) room.say('Each candle is as tall as the word’s chance. Move the temperature and watch them.');
    if (task === 1) room.say('Every draw picks one word by its chance. How long until the most unlikely one comes up? The temperature is yours to set.');
    if (task === 2) room.say('The blade on the right cuts off the tail, as top-p does. Set a temperature of at least 1.5, and make sure that “purple” can’t come up.');
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, ...[[-28, 44], [0, 66], [28, 26]].map(([x, height]) => group({ transform: `translate(${x} 36)` }, shape('rect', { x: -9, y: -height, width: 18, height, class: 'candle' }), shape('path', { d: `M0 ${-height - 20}q9 11 0 19q-9 -8 0 -19z`, class: 'flame' }))));

export const samplingLab = {
  title: 'Draw the next word',
  invite: 'Turn the temperature up and down, draw words until something silly comes out, and then cut it off.',
  emblem,
  goals: ['Make “boiling” almost certain, then only a little ahead', 'Draw words until “purple” comes up', 'Keep the temperature high, but make “purple” impossible'],
  build,
};
