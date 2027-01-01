/** Modern AI, lesson 12: tie each statement to its source, then see how much a test with few cases swings. */
import { runTests } from './ai-engine.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=3';
import { asButton, backRoom, group, label, makeStage, onDrag, pause, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 322;
const TRUE_RATE = 0.8;
const CLAIMS = [
  { lines: ['Unworn boots can', 'come back for 30 days.'], source: 0 },
  { lines: ['Your money arrives', 'five days after that.'], source: 2 },
  { lines: ['Sending them back', 'is free.'], source: 4 },
  { lines: ['Boots made to measure', 'are an exception.'], source: 1 },
];
const SOURCES = [
  ['Unworn boots can be', 'returned for 30 days.'],
  ['Boots made to measure', 'cannot be returned.'],
  ['A refund arrives 5 days', 'after we get the boots.'],
  ['Every boot has a', 'warranty of two years.'],
  ['Nothing here', 'says this'],
];
const claimAt = (i) => [157, 62 + i * 62];
const sourceAt = (i) => [203, 56 + i * 54];
const percent = (rate) => `${Math.round(rate * 100)}%`;

/* The scale the test results fall on. */
const SCALE = { left: 24, right: 336, floor: 262 };
const scaleX = (rate) => SCALE.left + ((rate - 0.4) / 0.6) * (SCALE.right - SCALE.left);

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'An answer on the left and its source on the right' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 140, 230] }), layer);
  room.stage.append(stage);

  /* Task 1: threads. */
  const tied = [null, null, null, null];
  let held = null; // the claim whose thread is being pulled
  let hand = null;
  let chosen = null; // for the keyboard: the claim that waits for a source

  const card = (lines, x, y, width, look = '') =>
    group({ transform: `translate(${x} ${y})` }, shape('rect', { y: -23, width, height: 46, class: `tag-paper ${look}` }), ...lines.map((text, i) => label(text, width / 2, -3 + i * 15, { class: 's-line is-short' })));
  const string = (from, to, look = '') => shape('path', { d: `M${from.join(' ')}C${from[0] + 26} ${from[1]} ${to[0] - 26} ${to[1]} ${to.join(' ')}`, class: `proof-thread ${look}` });

  function showThreads() {
    const claims = CLAIMS.map(({ lines, source }, i) => {
      const [x, y] = claimAt(i);
      const isTied = tied[i] !== null;
      const el = group({}, card(lines, 5, y, 146, isTied ? (source === 4 ? 'is-torn' : 'is-sound') : chosen === i ? 'is-lit' : ''), shape('circle', { cx: x, cy: y, r: 7, class: 'tool-brass' }));
      if (!isTied) {
        asButton(el, `Statement: ${lines.join(' ')}. Choose it, then a source`, () => {
          chosen = i;
          showThreads();
          room.say('Now choose the sentence that supports it.');
        });
        el.dataset.key = `claim-${i}`;
        onDrag(stage, el, {
          start: () => {
            held = i;
          },
          move: (at) => {
            hand = [at.x, at.y];
            line.setAttribute('d', string([x, y], hand).getAttribute('d'));
          },
          end: (at, { hasMoved }) => {
            line.setAttribute('d', 'M0 0');
            held = null;
            if (!hasMoved) {
              room.say('Pull a thread from here to the sentence on the right that says the same.');
              return;
            }
            if (at.x < 176) return;
            const far = SOURCES.map((_, s) => Math.abs(sourceAt(s)[1] - at.y));
            tie(i, far.indexOf(Math.min(...far)));
          },
        });
      }
      return el;
    });
    const line = shape('path', { d: 'M0 0', class: 'proof-thread is-loose' });
    redraw(
      layer,
      label('The answer', 78, 22, { class: 's-small' }),
      label('The source', 282, 22, { class: 's-small' }),
      ...SOURCES.map((lines, i) => {
        const [x, y] = sourceAt(i);
        const el = group({}, i === 4 ? group({ transform: `translate(209 ${y})` }, shape('rect', { y: -20, width: 146, height: 40, class: 'proof-none' }), ...lines.map((text, l) => label(text, 73, -3 + l * 15, { class: 's-small' }))) : card(lines, 209, y, 146), shape('circle', { cx: x, cy: y, r: 7, class: 'tool-brass' }));
        if (chosen !== null) {
          asButton(el, lines.join(' '), () => tie(chosen, i));
          el.dataset.key = `source-${i}`;
        }
        return el;
      }),
      ...claims,
      ...tied.map((source, i) => (source === null ? null : string(claimAt(i), sourceAt(source), source === 4 ? 'is-none' : ''))),
      line
    );
  }

  function tie(i, source) {
    chosen = null;
    if (source !== CLAIMS[i].source) {
      showThreads();
      room.sound('crack');
      room.say(source === 4 ? 'There is a sentence that supports this. Look again.' : CLAIMS[i].source === 4 ? 'That sentence is about something else. Does the source say anything about this at all?' : 'That sentence says something else. Compare what each one is about.', 'is-bad');
      return;
    }
    tied[i] = source;
    room.sound('seal');
    showThreads();
    const left = tied.filter((one) => one === null).length;
    if (left) room.say(source === 4 ? 'Right, nothing in the source says that returns are free. The model added it, because shops often say so.' : `Supported. ${left} to go.`, 'is-good');
    else {
      room.reach(0);
      room.say('Three statements have a source, and one is made up. It’s written just as confidently as the others. You can’t hear the difference, you can only check it.', 'is-good');
    }
  }

  /* Tasks 2 and 3: the same test again and again. */
  let cases = 10;
  let results = [];
  let isRunning = false;

  function showResults(latest = -1) {
    const isWide = room.task() === 2;
    const piles = new Map();
    const dots = results.map((rate, i) => {
      const column = Math.round(scaleX(rate) / 9);
      const height = piles.get(column) || 0;
      piles.set(column, height + 1);
      return shape('circle', { cx: scaleX(rate), cy: SCALE.floor - 9 - height * 11, r: 5, class: `proof-dot ${i === latest ? 'is-lit' : ''} ${isWide && Math.abs(rate - TRUE_RATE) > 0.0501 ? 'is-out' : ''}` });
    });
    redraw(
      layer,
      label(`${cases.toLocaleString('en-US')} cases for each test`, 180, 26, { class: 's-label' }),
      isWide ? shape('rect', { x: scaleX(TRUE_RATE - 0.05), y: 44, width: scaleX(TRUE_RATE + 0.05) - scaleX(TRUE_RATE - 0.05), height: SCALE.floor - 44, class: 'proof-goal' }) : null,
      isWide ? label('75 to 85%', scaleX(TRUE_RATE), 58, { class: 's-tiny is-lit' }) : null,
      shape('path', { d: `M${SCALE.left - 10} ${SCALE.floor}H${SCALE.right + 10}`, class: 'chart-axis' }),
      ...[0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].flatMap((rate) => [shape('path', { d: `M${scaleX(rate)} ${SCALE.floor}v6`, class: 'chart-axis' }), label(percent(rate), scaleX(rate), SCALE.floor + 20, { class: 's-tiny' })]),
      ...dots,
      label(results.length ? `${results.length} ${results.length === 1 ? 'test' : 'tests'}, from ${percent(Math.min(...results))} to ${percent(Math.max(...results))}` : 'No test yet', 180, 306, { class: 's-small' })
    );
  }

  async function test(times) {
    if (isRunning) return;
    isRunning = true;
    if (room.task() === 2) results = [];
    for (let i = 0; i < times; i += 1) {
      results.push(Math.max(0.4, runTests(TRUE_RATE, cases)));
      if (results.length > 40) results.shift();
      showResults(results.length - 1);
      room.sound('tick');
      await pause(70);
    }
    isRunning = false;
    const [low, high] = [Math.min(...results), Math.max(...results)];
    if (room.task() === 1) {
      if (high - low >= 0.295) {
        room.reach(1);
        room.say(`${percent(low)} once and ${percent(high)} another time, and nothing about the feature changed. If you’d changed the prompt in between, you’d have thought it did that.`, 'is-good');
      } else room.say(`${percent(results.at(-1))} this time. ${results.length === 1 ? 'Run exactly the same test again.' : `So far, the results are ${Math.round((high - low) * 100)} points apart.`}`);
      return;
    }
    const out = results.filter((rate) => Math.abs(rate - TRUE_RATE) > 0.0501).length;
    if (!out && cases >= 100) {
      room.reach(2);
      room.say(`Ten tests with ${cases} cases, and all of them are close to the true 80%. Now a difference of ten points would mean something. A difference of two still wouldn’t.`, 'is-good');
    } else if (!out) room.say('All ten were inside, but with so few cases that was luck. Run them again.');
    else room.say(`${out} of 10 tests ended up outside. With ${cases} cases, the result still swings too much.`, 'is-bad');
  }

  const amounts = [10, 20, 50, 100, 200, 400, 800];
  const amount = room.bench.slide({ name: 'Cases in the test', min: 0, max: 6, step: 1, value: 0, read: (at) => String(amounts[at]), change: (at) => { cases = amounts[at]; results = []; showResults(); room.say(`${cases} cases. Four times as many cases only halve the swing.`); } });
  const [testButton] = room.bench.buttons([['Run the test', () => test(1), 'is-main']]);
  const [tenButton] = room.bench.buttons([['Run it ten times', () => test(10), 'is-main']]);

  room.onTask = (task) => {
    amount.el.hidden = task !== 2;
    testButton.parentElement.hidden = task !== 1;
    tenButton.parentElement.hidden = task !== 2;
    if (task === 0) {
      showThreads();
      room.say('“Can I send my boots back?” The answer makes four statements. Pull a thread from each one to the sentence that supports it.');
    }
    if (task === 1) {
      showResults();
      room.say('This feature is right in 80% of all cases. You wouldn’t know that, so you test it with ten questions. Run the test a few times.');
    }
    if (task === 2) {
      results = [];
      showResults();
      room.say('How many cases does it take until all ten tests land in the light field?');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('rect', { x: -46, y: -34, width: 34, height: 24, class: 'tag-paper is-sound' }), shape('rect', { x: -46, y: 10, width: 34, height: 24, class: 'tag-paper is-torn' }), shape('rect', { x: 14, y: -12, width: 34, height: 24, class: 'tag-paper' }), shape('path', { d: 'M-12 -22C4 -22 0 0 14 0', class: 'proof-thread' }), shape('path', { d: 'M-12 22c12 0 8 10 18 14', class: 'proof-thread is-none' }), shape('circle', { cx: -12, cy: -22, r: 4, class: 'tool-brass' }), shape('circle', { cx: 14, r: 4, class: 'tool-brass' }));

export const proofLab = {
  title: 'Can you prove it?',
  invite: 'Tie every statement in an answer to its source, find the made-up one, and see how far a test with ten cases can swing.',
  emblem,
  goals: ['Tie each statement to its source, or to none', 'Get two results 30 points apart from the same test', 'Find enough cases to keep ten tests between 75 and 85%'],
  build,
};
