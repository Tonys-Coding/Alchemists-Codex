/** Modern AI, lesson 1: train a small neural network by turning a wheel, then use it one letter at a time. */
import { LetterNet, examplesFrom, toLetter, trainer } from './ai-engine.mjs?v=1';
import { PLANTS } from './ai-numbers.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=3';
import { asSlider, backRoom, gearPath, group, label, makeStage, onDrag, onTap, pickOne, set, shape } from './lab-scene.mjs?v=2';

const WHEEL = { x: 282, y: 86 };
const STEPS_PER_TURN = 480;
const LAST_STEP = 8000;
const TARGET = 2;
const CHART = { left: 40, right: 190, top: 182, bottom: 300 };
const TILES_ACROSS = 60;
const known = PLANTS.split(' ');
const examples = examplesFrom(known);
const thousands = (number) => number.toLocaleString('en-US');

/** Every weight as a small tile, dark near zero, red below, and gold above. One path for each shade keeps it quick. */
function weightPaths(net) {
  const shades = ['', '', '', '', ''];
  let i = 0;
  for (const layer of net.weights)
    for (const weight of layer) {
      const shade = weight < -0.4 ? 0 : weight < -0.12 ? 1 : weight <= 0.12 ? 2 : weight <= 0.4 ? 3 : 4;
      shades[shade] += `M${14 + (i % TILES_ACROSS) * 3} ${34 + Math.floor(i / TILES_ACROSS) * 3}h2.5v2.5h-2.5z`;
      i += 1;
    }
  return shades;
}

function build(room) {
  const stage = makeStage({ height: 316, name: 'The weights of a small network, a wheel that trains it, and what it writes' });
  const tiles = Array.from({ length: 5 }, (_, shade) => shape('path', { class: `weight is-${shade}` }));
  const wheel = group({}, shape('path', { d: gearPath(58, 14, 0.14), class: 'tool-brass' }), shape('circle', { r: 36, class: 's-hole' }), shape('path', { d: 'M-48 0H48M0 -48V48', class: 'wheel-spokes' }), shape('circle', { r: 11, class: 'tool-brass' }), shape('circle', { cx: 0, cy: -44, r: 9, class: 'crank-knob' }));
  const wheelPlace = group({ transform: `translate(${WHEEL.x} ${WHEEL.y})` }, shape('circle', { r: 66, fill: 'transparent' }), wheel);
  const count = label('', WHEEL.x, 164, { class: 's-tiny' });
  const lower = group({});
  stage.append(backRoom({ height: 316, light: [282, 86, 170] }), label('2,029 weights', 14, 22, { class: 's-small', 'text-anchor': 'start' }), group({ 'aria-hidden': 'true' }, ...tiles), wheelPlace, count, lower);
  room.stage.append(stage);

  const net = new LetterNet();
  const train = trainer(net, examples);
  const history = [[0, net.loss(examples)]];
  let target = 0;
  let isWorking = false;
  let names = [];
  let word = [];

  const showWeights = () => weightPaths(net).forEach((d, i) => set(tiles[i], { d }));

  function showLower() {
    if (room.task() === 2) {
      showLetters();
      return;
    }
    const most = Math.max(3000, net.steps);
    const x = (steps) => CHART.left + ((CHART.right - CHART.left) * steps) / most;
    const y = (loss) => CHART.bottom - ((CHART.bottom - CHART.top) * (loss - 1.2)) / 2.3;
    const [steps, loss] = history.at(-1);
    redraw(
      lower,
      label(`Loss ${loss.toFixed(2)}`, CHART.left, CHART.top - 14, { class: 's-label', 'text-anchor': 'start' }),
      shape('path', { d: `M${CHART.left} ${CHART.top - 4}V${CHART.bottom}H${CHART.right}`, class: 'chart-axis' }),
      ...[3, 2].map((value) => label(value, CHART.left - 6, y(value) + 4, { class: 's-tiny', 'text-anchor': 'end' })),
      shape('path', { d: `M${CHART.left} ${y(TARGET)}H${CHART.right}`, class: 'cost-line is-scan' }),
      shape('path', { d: `M${history.map(([at, value]) => `${x(at).toFixed(1)} ${y(value).toFixed(1)}`).join('L')}`, class: 'cost-line is-index' }),
      shape('circle', { cx: x(steps), cy: y(loss), r: 5, class: 'order-dot' }),
      shape('rect', { x: 206, y: 176, width: 142, height: 130, class: 'tool-page' }),
      label('It writes', 277, 193, { class: 's-code', 'text-anchor': 'middle' }),
      ...names.map((name, i) => label(name, 277, 212 + i * 17, { class: `s-ink ${known.includes(name) ? '' : 'is-strong'}` }))
    );
  }

  const write = () => {
    names = Array.from({ length: 6 }, () => net.write() || '(nothing)');
  };

  function describe(loss) {
    if (loss > 2.75) return 'Still mostly noise.';
    if (loss > 2.45) return 'It has found out which letters are common.';
    if (loss > 2.2) return 'It has noticed that vowels and consonants take turns.';
    return 'Some of these could be plants.';
  }

  /** Catch up with the wheel, a few steps in each frame. */
  function work() {
    if (net.steps >= target) {
      isWorking = false;
      return;
    }
    isWorking = true;
    train(Math.min(16, target - net.steps));
    if (net.steps - history.at(-1)[0] >= 60 || net.steps >= target) {
      const loss = net.loss(examples);
      history.push([net.steps, loss]);
      if (Math.floor(net.steps / 240) !== Math.floor(history.at(-2)[0] / 240)) write();
      showWeights();
      showLower();
      count.textContent = `${thousands(net.steps)} steps`;
      setSteps(net.steps);
      if (loss < TARGET && !room.isMet(1)) {
        room.reach(1);
        room.say(`The loss is ${loss.toFixed(2)}, down from 3.30. Nobody told the network a rule. The names in bold aren’t in the list it learned from. It made them up.`, 'is-good');
      } else if (!room.isMet(1)) room.say(`${describe(loss)} Keep going.`);
    }
    requestAnimationFrame(work);
  }

  function turnTo(steps) {
    target = Math.min(LAST_STEP, Math.max(target, Math.round(steps)));
    set(wheel, { transform: `rotate(${((target / STEPS_PER_TURN) * 360) % 360})` });
    if (!isWorking) work();
  }

  const canTurn = () => {
    if (room.task() === 0 && !room.isMet(0)) {
      room.say('First have a look at what it writes without any training.');
      return false;
    }
    return room.task() < 2;
  };
  let angle = 0;
  const angleOf = ({ x, y }) => Math.atan2(y - WHEEL.y, x - WHEEL.x);
  onDrag(stage, wheelPlace, {
    start: (at) => {
      angle = angleOf(at);
      return canTurn();
    },
    move: (at) => {
      let by = angleOf(at) - angle;
      if (by > Math.PI) by -= 2 * Math.PI;
      if (by < -Math.PI) by += 2 * Math.PI;
      angle = angleOf(at);
      if (by > 0) turnTo(target + (by / (2 * Math.PI)) * STEPS_PER_TURN);
    },
    end: (_, { hasMoved }) => {
      if (!hasMoved) room.say('Turn the wheel clockwise. Each full turn is 480 steps of training.');
    },
  });
  const setSteps = asSlider(wheelPlace, { name: 'Training wheel', min: 0, max: LAST_STEP, step: 60, big: STEPS_PER_TURN, read: (steps) => `${thousands(steps)} steps of training`, change: (steps) => canTurn() && turnTo(steps) });
  setSteps(0);

  /* The last task: the learner is the loop around the network. */
  function showLetters() {
    const context = [0, 0, 0, ...word].slice(-3);
    const { chances } = net.read(context);
    const likely = [...chances].map((chance, id) => ({ chance, id })).sort((a, b) => b.chance - a.chance).slice(0, 7);
    const left = 180 - ((word.length + 1) * 22) / 2;
    redraw(
      lower,
      ...word.map((id, i) => group({ transform: `translate(${left + i * 22} 178)` }, shape('rect', { width: 20, height: 28, class: `tag-paper ${i >= word.length - 3 ? 'is-in-view' : ''}` }), label(toLetter(id), 10, 19, { class: 's-ink is-strong' }))),
      shape('rect', { x: left + word.length * 22, y: 178, width: 20, height: 28, class: 'memory-slot' }),
      ...likely.map(({ chance, id }, i) => {
        const height = Math.max(2, chance * 62);
        const name = id ? toLetter(id) : 'end';
        const bar = group(
          { transform: `translate(${16 + i * 47.5} 0)`, class: 'letter-pick' },
          shape('rect', { y: 208, width: 44, height: 106, fill: 'transparent' }),
          shape('rect', { x: 8, y: 280 - height, width: 28, height, class: 'chance-bar' }),
          label(`${Math.round(chance * 100)}%`, 22, 274 - height, { class: 's-tiny' }),
          shape('rect', { x: 2, y: 282, width: 40, height: 28, class: 'tool-wood' }),
          label(name, 22, 301, { class: 's-label' })
        );
        onTap(bar, `${name}, ${Math.round(chance * 100)}%`, () => add(id));
        bar.dataset.key = `letter-${i}`;
        return bar;
      })
    );
  }

  function add(id) {
    if (id) {
      if (word.length >= 12) return;
      word.push(id);
      room.sound('tick');
      room.say(`It read ${word.length > 3 ? 'the last three letters' : 'what’s there so far'}, and these are the new chances. Add another letter.`);
    } else if (word.length < 3) {
      room.say('That would be a very short plant. Add a few more letters first.');
      return;
    } else {
      const name = word.map(toLetter).join('');
      room.say(`“${name}” took ${word.length + 1} predictions, one for each letter and one for the end.${known.includes(name) ? ' It’s a real plant from the list.' : ''} None of the 2,029 weights changed.`, 'is-good');
      room.reach(2);
      word = [];
    }
    showLetters();
  }

  const [writeButton, trainButton] = room.bench.buttons([
    ['', () => {
      if (room.task() === 2) {
        const { chances } = net.read([0, 0, 0, ...word].slice(-3));
        const roll = Math.random();
        let sum = 0;
        const drawn = chances.findIndex((chance) => (sum += chance) > roll);
        add(drawn > 0 || word.length >= 3 ? Math.max(0, drawn) : pickOne([1, 13, 16, 19]));
        return;
      }
      write();
      showLower();
      if (room.isMet(0)) return;
      room.say(`Nonsense, as expected. The weights are random numbers, so every letter is about as likely as any other. The loss is ${history[0][1].toFixed(2)}.`, 'is-good');
      room.reach(0);
    }],
    ['Train 240 steps', () => canTurn() && turnTo(target + 240), 'is-main'],
  ]);

  room.onTask = (task) => {
    writeButton.textContent = task === 2 ? 'Let chance decide' : 'Write some names';
    trainButton.hidden = task !== 1;
    set(wheelPlace, { opacity: task === 1 ? 1 : 0.5, 'aria-disabled': String(task !== 1) });
    showLower();
    if (task === 0) room.say('This network reads three letters and predicts the fourth. It has never seen a word. Let it write something.');
    if (task === 1) room.say('Turn the wheel clockwise. At every step it guesses the next letter in names of plants, and each wrong guess nudges the weights.');
    if (task === 2) room.say('Training is over, and the wheel is locked. These are its chances for the first letter. Tap one.');
  };
  showWeights();
  room.onTask(0);
}

const emblem = () => group({}, shape('path', { d: gearPath(40, 12, 0.18), class: 'tool-brass' }), shape('circle', { r: 24, class: 's-hole' }), shape('path', { d: 'M-34 0H34M0 -34V34', class: 'wheel-spokes' }), shape('circle', { r: 9, class: 'tool-brass' }));

export const trainingLab = {
  title: 'Train a small network',
  invite: 'Turn the wheel and watch 2,029 weights learn to write plant names. Then use the network yourself, letter by letter.',
  emblem,
  goals: ['Let the untrained network write a few names', 'Turn the wheel until the loss is below 2', 'Write a name with it, one letter at a time'],
  build,
};
