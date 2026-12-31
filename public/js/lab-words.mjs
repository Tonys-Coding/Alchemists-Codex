/** Modern AI, lesson 6: place words on a map of meaning, search it with a word that isn't there, and test its limits. */
import { wordCloseness } from './ai-engine.mjs?v=1';
import { WORD_MAP } from './ai-numbers.mjs?v=1';
import { redraw, sprite } from './lab-pieces.mjs?v=2';
import { backRoom, clamp, group, label, makeStage, onDrag, onTap, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 330;
const LOOSE = ['puppy', 'piano', 'receipt'];
const ANIMALS = ['kitten', 'cat', 'dog', 'puppy'];
const FELINE = { x: 120, y: 70 };
const close = (value) => value.toFixed(2);
const places = new Map(WORD_MAP.words.map(([word, x, y]) => [word, { x, y: 4 + y * 0.92 }]));
const feline = new Map(WORD_MAP.words.map(([word], i) => [word, WORD_MAP.feline[i] / 100]));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A map with thirty words. Words about similar things lie close together' });
  const lines = group({});
  const map = group({});
  const top = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 150, 240] }), shape('rect', { x: 6, y: 6, width: 348, height: 284, class: 'map-sheet' }), lines, map, top);
  room.stage.append(stage);

  const placed = new Set([...places.keys()].filter((word) => !LOOSE.includes(word)));
  let bar = 1;
  const measured = new Map();

  const width = (word) => word.length * 6.6 + 12;
  const lineTo = (from, to, value) => shape('path', { d: `M${from.x} ${from.y}L${to.x} ${to.y}`, class: 'map-thread', 'stroke-width': (0.5 + Math.max(0, value) * 7).toFixed(1) });

  function showMap() {
    const task = room.task();
    redraw(
      map,
      ...[...placed].map((word) => {
        const { x, y } = places.get(word);
        const isLit = task === 1 ? feline.get(word) >= bar : task === 2 && (measured.has(word) || word === 'happy');
        const el = group(
          { transform: `translate(${x} ${y})`, class: `map-word ${isLit ? 'is-lit' : ''}` },
          shape('rect', { x: -width(word) / 2, y: -8.5, width: width(word), height: 17 }),
          label(word, 0, 3.5, { class: 'map-name' })
        );
        if (task === 2 && word !== 'happy') {
          onTap(el, `Measure from happy to ${word}`, () => measure(word));
          el.dataset.key = word;
        }
        return el;
      })
    );
  }

  /* Task 1: hot and cold. */
  function showHeat(word, at) {
    const near = [...placed].filter((name) => name !== word).map((name) => ({ name, far: distance(places.get(name), at) })).sort((a, b) => a.far - b.far).slice(0, 3);
    lines.replaceChildren(...near.map(({ name }) => lineTo(at, places.get(name), wordCloseness(WORD_MAP, word, name))));
    return { best: near[0].name, warmth: near.reduce((sum, { name }) => sum + wordCloseness(WORD_MAP, word, name), 0) / near.length };
  }

  function showLoose() {
    const waiting = room.task() === 0 ? LOOSE.filter((word) => !placed.has(word)) : [];
    redraw(
      top,
      ...waiting.map((word) => {
        const home = { x: 66 + LOOSE.indexOf(word) * 114, y: 310 };
        const paper = shape('rect', { x: -42, y: -13, width: 84, height: 26, class: 'tag-paper' });
        const el = group({}, paper, label(word, 0, 4.5, { class: 's-ink is-strong' }));
        const tag = sprite(el, home.x, home.y);
        const hold = (x, y) => {
          tag.jump(clamp(x, 30, 330), clamp(y, 16, 310));
          const { warmth, best } = showHeat(word, tag);
          paper.style.fill = `color-mix(in oklab, var(--warm) ${Math.round(clamp(warmth / 0.6, 0, 1) * 100)}%, var(--cold))`;
          room.say(`“${word}” next to “${best}”: ${close(wordCloseness(WORD_MAP, word, best))}. ${warmth > 0.45 ? 'Hot!' : warmth > 0.25 ? 'Lukewarm.' : 'Cold.'}`);
        };
        const drop = () => {
          lines.replaceChildren();
          if (distance(tag, places.get(word)) < 40) {
            placed.add(word);
            room.sound('seal');
            showMap();
            showLoose();
            const left = LOOSE.filter((name) => !placed.has(name));
            if (left.length) room.say(`“${word}” belongs here. ${left.length === 1 ? 'One more.' : 'Two more.'}`, 'is-good');
            else {
              room.say('All three found their place. Nobody sorted these words into groups. The groups come from the numbers alone.', 'is-good');
              room.reach(0);
            }
            return;
          }
          paper.style.fill = '';
          tag.to(home.x, home.y, 220);
          room.say(`“${word}” doesn’t belong there. Look for the place where the threads get thick.`, 'is-bad');
        };
        onDrag(stage, el, {
          move: ({ x, y }, { last }) => hold(tag.x + x - last.x, tag.y + y - last.y),
          end: (_, { hasMoved }) => (hasMoved ? drop() : room.say(`Drag “${word}” over the map. The threads show how close it is in meaning to the words nearby.`)),
        });
        for (const [name, value] of [['tabindex', 0], ['role', 'button'], ['aria-label', `${word}. Arrow keys move it, Enter puts it down`]]) el.setAttribute(name, value);
        el.dataset.key = `loose-${word}`;
        el.addEventListener('keydown', (event) => {
          const by = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[event.key];
          if (!by && event.key !== 'Enter') return;
          event.preventDefault();
          if (by) hold(tag.x + by[0], tag.y + by[1]);
          else drop();
        });
        return el;
      })
    );
  }

  /* Task 2: a search. */
  function showSearch() {
    const found = [...feline].filter(([, value]) => value >= bar);
    lines.replaceChildren(...found.map(([word, value]) => lineTo(FELINE, places.get(word), value)));
    showMap();
    top.replaceChildren(group({ transform: `translate(${FELINE.x} ${FELINE.y})`, class: 'map-word is-asked' }, shape('rect', { x: -30, y: -11, width: 60, height: 22 }), label('feline', 0, 4, { class: 'map-name' })), label(found.length ? `Found: ${found.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([word]) => word).join(', ')}${found.length > 5 ? ' …' : ''}` : 'Found: nothing', 180, 315, { class: 's-label' }));
    return found.map(([word]) => word);
  }

  function search() {
    const found = showSearch();
    if (found.length === 4 && ANIMALS.every((word) => found.includes(word))) {
      room.reach(1);
      room.say(`Four animals, and nothing else. “Cat” scores ${close(feline.get('cat'))} and “puppy” ${close(feline.get('puppy'))}. The next word, “angry”, has only 0.31, so there’s a wide gap to put the limit in.`, 'is-good');
    } else if (!found.length) room.say('Nothing is this close to “feline”. Lower the limit.');
    else if (found.length < 4) room.say(`${found.join(' and ')}. “Feline” means catlike, so that fits. Lower the limit a little more.`);
    else room.say(`${found.length} words, and some have nothing to do with animals. The limit is too low.`, 'is-bad');
  }

  /* Task 3: a closer look at two neighbors. */
  function showMeasured() {
    showMap();
    lines.replaceChildren(...[...measured].map(([word, value]) => lineTo(places.get('happy'), places.get(word), value)));
    top.replaceChildren(
      ...[...measured].map(([word, value]) => {
        const [from, to] = [places.get('happy'), places.get(word)];
        return group({ transform: `translate(${to.x + (to.x >= from.x ? 1 : -1) * (width(word) / 2 + 17)} ${to.y})` }, shape('rect', { x: -15, y: -8, width: 30, height: 16, class: 'result-board' }), label(close(value), 0, 3.5, { class: 's-tiny is-lit' }));
      }),
      label('Tap a word to measure it', 180, 315, { class: 's-tiny' })
    );
  }

  function measure(word) {
    const value = wordCloseness(WORD_MAP, 'happy', word);
    measured.delete(word);
    measured.set(word, value);
    if (measured.size > 5) measured.delete(measured.keys().next().value);
    room.sound('tick');
    showMeasured();
    if (measured.has('glad') && measured.has('sad')) {
      room.reach(2);
      room.say('“Glad” has 0.66 and “sad” 0.61, though one means the same and the other the opposite. The numbers say what a word is about, not which side it’s on. The flat map even puts “sad” nearer, because two directions can’t hold every distance.', 'is-good');
    } else room.say(`“Happy” and “${word}”: ${close(value)}. ${value > 0.4 ? 'That’s close.' : 'Not close.'} ${measured.has('glad') ? 'And its opposite?' : 'Try a word that means the same, and one that means the opposite.'}`);
  }

  const limit = room.bench.slide({ name: 'Show words at least this close', min: 0, max: 1, step: 0.05, value: 1, read: close, change: (value) => { bar = value; search(); } });
  const [byLetters] = room.bench.buttons([['Search by letters instead', () => {
    lines.replaceChildren();
    bar = 1;
    limit.show(1);
    showSearch();
    room.say('No word on the map contains “feline”, so a search by letters finds nothing. It doesn’t know that a cat is one.', 'is-bad');
  }]]);

  room.onTask = (task) => {
    limit.el.hidden = task !== 1;
    byLetters.parentElement.hidden = task !== 1;
    lines.replaceChildren();
    top.replaceChildren();
    showMap();
    if (task === 0) {
      showLoose();
      room.say('Three words are missing. Drag one over the map. A thick thread means that two words are close in meaning.');
    }
    if (task === 1) {
      showSearch();
      room.say('“Feline” isn’t one of the thirty words. Its numbers still point somewhere. Lower the limit until you have the animals.');
    }
    if (task === 2) {
      showMeasured();
      room.say('Now check the numbers behind the map. Measure from “happy” to some of the words around it.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('rect', { x: -46, y: -36, width: 92, height: 72, class: 'map-sheet' }), ...[[-24, -16], [-10, -4], [-28, 4]].map(([x, y]) => shape('path', { d: `M${x} ${y}L-20 -4`, class: 'map-thread', 'stroke-width': 3 })), ...[[-24, -16], [-10, -4], [-28, 4], [22, 14], [32, 22], [18, -20], [2, 24]].map(([cx, cy]) => shape('circle', { cx, cy, r: 5, class: 'map-dot' })));

export const wordsLab = {
  title: 'The map of meaning',
  invite: 'Put lost words back where they belong, search with a word that isn’t on the map, and find out what the map can’t tell you.',
  emblem,
  goals: ['Find the right place for the three loose words', 'Search for “feline”: all four animals, nothing else', 'Compare “happy” with a similar word and with its opposite'],
  build,
};
