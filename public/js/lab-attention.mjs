/** Modern AI, lesson 3: aim a query, see where a word’s attention goes, and find out why position matters. */
import { LOOKED_AT, attend, readLine } from './ai-engine.mjs?v=1';
import { redraw, sprite } from './lab-pieces.mjs?v=2';
import { asSlider, backRoom, clamp, glide, group, label, makeStage, onDrag, rgb, set, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 322;
const MIDDLE = { x: 124, y: 168 };
const KEY = 78; // stage units for one unit of a key
const QUERY = 17; // and for one unit of the query, which can be much longer
const LONGEST = 6;
const ORDERS = [['dog', 'bites', 'man'], ['man', 'bites', 'dog']];
const DIAL = { x: 180, y: 216, reach: 76, scale: 130 };
const percent = (share) => `${Math.round(share * 100)}%`;
const at = ([x, y], scale, { x: left, y: top } = MIDDLE) => [left + x * scale, top - y * scale];

/** An arrow from the middle of something to a point given in its own numbers. */
function arrow(numbers, scale, middle, look = '') {
  const [x, y] = at(numbers, scale, middle);
  const angle = (Math.atan2(y - middle.y, x - middle.x) * 180) / Math.PI;
  const isShort = Math.hypot(x - middle.x, y - middle.y) < 6;
  return group(
    { 'pointer-events': 'none' },
    shape('path', { d: `M${middle.x} ${middle.y}L${x.toFixed(1)} ${y.toFixed(1)}`, class: look || 'arrow-query' }),
    isShort ? null : shape('path', { d: 'M9 0L-9 -9V9z', class: look ? 'dial-face' : 'arrow-head', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(0)})` })
  );
}

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'The word “it” in the middle, with the words before it around it' });
  const compass = group({});
  const order = group({});
  const knob = shape('circle', { r: 26, fill: 'transparent' });
  stage.append(backRoom({ height: HEIGHT, light: [MIDDLE.x, MIDDLE.y, 180] }), compass, order, knob);
  room.stage.append(stage);

  let query = [-0.9, 1.6];
  const seen = new Set();
  const keys = LOOKED_AT.map(({ key }) => key);
  const values = LOOKED_AT.map(({ value }) => value);

  function showCompass() {
    const { weights, blend } = attend(query, keys, values);
    const [tipX, tipY] = at(query, QUERY);
    redraw(
      compass,
      label('Ana fed the cat because it …', 14, 24, { class: 's-label', 'text-anchor': 'start' }),
      shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 104, class: 'dial-face' }),
      shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 52, class: 'dial-ring' }),
      ...LOOKED_AT.map(({ key }, i) => {
        const [x, y] = at(key, KEY);
        return shape('path', { d: `M${MIDDLE.x} ${MIDDLE.y}L${x} ${y}`, class: 'link', 'stroke-width': Math.max(0.6, weights[i] * 24).toFixed(1), style: `stroke: ${rgb(values[i])}` });
      }),
      arrow(query, QUERY, MIDDLE),
      shape('circle', { cx: MIDDLE.x, cy: MIDDLE.y, r: 17, fill: rgb(blend.map(Math.round)), class: 'gem' }),
      label('it', MIDDLE.x, MIDDLE.y + 4.5, { class: 's-label' }),
      ...LOOKED_AT.map(({ word, key }) => {
        const [x, y] = at(key, KEY);
        const width = word.length * 8 + 14;
        return group({ transform: `translate(${x} ${y})` }, shape('rect', { x: -width / 2, y: -12, width, height: 24, class: 'tag-paper' }), label(word, 0, 4.5, { class: 's-ink is-strong' }));
      }),
      label('Shares', 256, 62, { class: 's-tiny', 'text-anchor': 'start' }),
      ...LOOKED_AT.flatMap(({ word }, i) => [
        label(word, 256, 84 + i * 40, { class: 's-small', 'text-anchor': 'start' }),
        label(percent(weights[i]), 346, 84 + i * 40, { class: 's-small', 'text-anchor': 'end' }),
        shape('rect', { x: 256, y: 90 + i * 40, width: 90, height: 9, class: 't-head' }),
        shape('rect', { x: 256, y: 90 + i * 40, width: Math.max(1, weights[i] * 90), height: 9, fill: rgb(values[i]) }),
      ])
    );
    set(knob, { cx: tipX, cy: tipY });
    setAngle(Math.round((Math.atan2(query[1], query[0]) * 180) / Math.PI));
    return weights;
  }

  function tell(weights) {
    const length = Math.hypot(...query);
    const best = weights.indexOf(Math.max(...weights));
    const { word } = LOOKED_AT[best];
    if (room.task() === 0) {
      if (Math.round(weights[3] * 100) >= 60) {
        room.reach(0);
        room.say(`“Cat” gets ${percent(weights[3])}, because its key points the same way as the query. “It” takes on most of its color, that is, its value.`, 'is-good');
      } else if (best === 3) room.say(`“Cat” has the largest share, ${percent(weights[3])}. A longer arrow makes the choice clearer.`);
      else room.say(`“${word}” gets the most, ${percent(weights[best])}. The arrow points closest to its key.`);
      return;
    }
    if (length < 0.35) seen.add('even');
    if (Math.round(weights[best] * 100) > 90) seen.add('one');
    if (seen.size === 2) {
      room.reach(1);
      room.say('With almost no length, every word gets about a fifth. With a long query, one word gets nearly everything. In a real model, both the direction and the length are learned.', 'is-good');
    } else if (length < 0.35) room.say('Nearly equal shares. The query asks for nothing in particular. Now make one word get more than 90%.');
    else if (Math.round(weights[best] * 100) > 90) room.say(`“${word}” gets ${percent(weights[best])}. The others are almost ignored. Now make all the shares nearly equal.`);
    else room.say(`“${word}” has ${percent(weights[best])}, with a query of length ${length.toFixed(1)}. Change only the length of the arrow and watch the shares.`);
  }

  function aim(x, y) {
    const [left, top] = [(x - MIDDLE.x) / QUERY, (MIDDLE.y - y) / QUERY];
    const length = Math.hypot(left, top);
    const by = length > LONGEST ? LONGEST / length : 1;
    query = [left * by, top * by];
    tell(showCompass());
  }
  onDrag(stage, knob, { move: ({ x, y }) => aim(x, y), end: () => room.sound('tick') });
  const setAngle = asSlider(knob, {
    name: 'Direction of the query', min: -180, max: 180, step: 5, big: 30,
    read: (angle) => `${angle} degrees`,
    change: (angle) => {
      const length = Math.max(0.2, Math.hypot(...query));
      query = [Math.cos((angle * Math.PI) / 180) * length, Math.sin((angle * Math.PI) / 180) * length];
      tell(showCompass());
    },
  });
  const stretch = (by) => {
    const length = Math.max(0.2, Math.hypot(...query));
    const next = clamp(length + by, 0.2, LONGEST);
    query = query.map((number) => (number / length) * next);
    tell(showCompass());
  };
  const [shorter] = room.bench.buttons([['Shorter arrow', () => stretch(-0.8)], ['Longer arrow', () => stretch(0.8)]]);

  /* The last task: the same three words in another order. */
  let words = ORDERS[0];
  let withPlaces = false;
  let isMoving = false;
  let before = null; // what “bites” took in with the other order
  const spots = [66, 180, 294];

  function showOrder(current = readLine(words, withPlaces).blend) {
    const { weights } = readLine(words, withPlaces);
    redraw(
      order,
      label('Drag a word onto another to swap them', 180, 24, { class: 's-tiny' }),
      ...words.map((word, i) => (word === 'bites' ? null : shape('path', { d: `M${spots[i]} 86Q${(spots[i] + 180) / 2} 122 180 88`, class: 'link', 'stroke-width': (weights[i] * 22).toFixed(1) }))),
      ...words.map((word, i) => {
        const el = group({}, shape('rect', { x: -44, y: -19, width: 88, height: 38, class: `tag-paper ${word === 'bites' ? 'is-lit' : ''}` }), label(word, 0, 1, { class: 's-ink is-strong' }), label(withPlaces ? `place ${i + 1}` : 'no place', 0, 14, { class: 's-ink is-small' }));
        const tile = sprite(el, spots[i], 62);
        if (word === 'bites') return el;
        onDrag(stage, el, {
          start: () => !isMoving,
          move: (point, { last }) => tile.jump(tile.x + point.x - last.x, clamp(tile.y + point.y - last.y, 40, 96)),
          end: (_, { hasMoved }) => {
            if (!hasMoved || Math.abs(tile.x - spots[i]) < 114) {
              tile.to(spots[i], 62, 160);
              if (!hasMoved) room.say('Drag it over the word on the other side to swap them.');
            } else swap();
          },
        });
        return el;
      }),
      label('What “bites” takes in', DIAL.x, 132, { class: 's-small' }),
      shape('circle', { cx: DIAL.x, cy: DIAL.y, r: DIAL.reach, class: 'dial-face' }),
      shape('circle', { cx: DIAL.x, cy: DIAL.y, r: DIAL.reach / 2, class: 'dial-ring' }),
      before ? arrow(before, DIAL.scale, DIAL, 'arrow-ghost') : null,
      arrow(current, DIAL.scale, DIAL),
      label(words.join(' '), DIAL.x, 312, { class: 's-label' })
    );
  }

  async function swap() {
    if (isMoving) return;
    isMoving = true;
    const old = readLine(words, withPlaces).blend;
    before = old;
    words = words === ORDERS[0] ? ORDERS[1] : ORDERS[0];
    const next = readLine(words, withPlaces).blend;
    room.sound('select');
    await glide(450, (t) => showOrder(old.map((number, d) => number + (next[d] - number) * t)));
    isMoving = false;
    if (withPlaces) {
      room.reach(2);
      room.say('Now the arrow moves. The place is part of each word’s numbers, so a dog in front isn’t the same as a dog at the end.', 'is-good');
    } else room.say('The arrow stays exactly where it was. The same three words lead to the same mix, so for “bites” the two sentences are one. Now add the positions.', 'is-bad');
  }

  const places = room.bench.choice({
    name: 'Position in the numbers', options: [['no', 'Left out'], ['yes', 'Added']], value: 'no',
    pick: (value) => {
      withPlaces = value === 'yes';
      before = null;
      showOrder();
      room.say(withPlaces ? 'Every word’s numbers now contain its place. Swap the words again.' : 'The positions are gone. Only the words count.');
    },
  });
  const [swapButton] = room.bench.buttons([['Swap dog and man', swap, 'is-main']]);

  room.onTask = (task) => {
    const isOrder = task === 2;
    set(knob, { display: isOrder ? 'none' : 'inline' });
    set(compass, { display: isOrder ? 'none' : 'inline' });
    set(order, { display: isOrder ? 'inline' : 'none' });
    shorter.parentElement.hidden = isOrder;
    places.el.hidden = !isOrder;
    swapButton.parentElement.hidden = !isOrder;
    if (isOrder) {
      showOrder();
      room.say('“Bites” looks at all three words, and the arrow shows the mix it gets. Swap dog and man. Does it notice?');
      return;
    }
    showCompass();
    room.say(task === 0 ? 'The golden arrow is the query of “it”. Each word lies in the direction of its key. Drag the arrow’s tip.' : 'The direction decides who gets the most. Now find out what the length does.');
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('circle', { r: 42, class: 'dial-face' }), shape('circle', { r: 21, class: 'dial-ring' }), arrow([1.1, 0.7], 30, { x: 0, y: 0 }), shape('circle', { r: 8, class: 'tool-brass' }), ...[[-30, -22], [26, 32], [-22, 30]].map(([x, y]) => shape('rect', { x: x - 11, y: y - 6, width: 22, height: 12, class: 'tag-paper' })));

export const attentionLab = {
  title: 'Aim the attention',
  invite: 'Turn the query of one word and see which others it listens to. Then swap two words and check whether it notices.',
  emblem,
  goals: ['Aim the query so that “it” gets at least 60% from “cat”', 'Make the shares nearly equal, then give one word over 90%', 'Swap dog and man, and get “bites” to notice'],
  build,
};
