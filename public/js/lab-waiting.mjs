/** Shipping Code Safely, lesson 5: 50 runs of one test, and how long each of them waits. */
import { asSlider, backRoom, clamp, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';
import { answerTimes, fixedWait, waitUntil } from './shipping-engine.mjs?v=1';

const HEIGHT = 322;
const PLOT = { left: 22, right: 340, bottom: 196 };
const LONGEST_BAR = 45_000;
const FAST = 10_000;
const ENOUGH = 2000;
const TIMES = answerTimes();
const SLOWEST = Math.max(...TIMES);
/* In the last task one answer gets lost, and the scale has room for longer waits. */
const LOST = TIMES.map((time, i) => (i === 7 ? Infinity : time));
const secs = (ms) => `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: '50 runs of a test. Each dot is the moment when its answer arrives' });
  const back = group({});
  const dots = group({});
  const totals = group({});
  stage.append(backRoom({ height: HEIGHT, light: [140, 140, 230] }), back, dots, totals);
  room.stage.append(stage);

  let times = TIMES;
  let scale = 900;
  let wait = 200;
  let mode = 'fixed';
  let clock = Infinity; // while 50 answers come in, only those up to now are there
  const timeX = (ms) => PLOT.left + (Math.min(ms, scale) / scale) * (PLOT.right - PLOT.left);
  const result = () => (mode === 'fixed' ? fixedWait : waitUntil)(times, wait);

  const line = group({}, shape('rect', { x: -22, y: 12, width: 44, height: 190, fill: 'transparent' }), shape('path', { d: `M0 40V${PLOT.bottom}`, class: 'tuning-line' }), shape('circle', { cy: 32, r: 11, class: 'tool-brass' }), shape('path', { d: 'M-4 28v8M4 28v8', class: 'tool-lines' }));
  const words = label('', 0, 14, { class: 's-small' });
  line.append(words);
  const tellWait = asSlider(line, { name: 'How long the test waits', min: 0, max: 3000, step: 10, big: 100, read: (at) => `${at} milliseconds, ${result().failed} of 50 fail`, change: (at) => waitFor(at) });
  onDrag(stage, line, { move: ({ x }) => waitFor(Math.round(((x - PLOT.left) / (PLOT.right - PLOT.left)) * (scale / 10)) * 10), end: judge });

  function waitFor(at) {
    const next = clamp(at, 0, scale);
    if (next === wait) return;
    wait = next;
    room.sound('tick');
    show();
    if (!line.classList.contains('is-held')) judge(); // where the line is let go counts, and not what it passes on the way
  }

  function show() {
    const { failed, total } = result();
    const isFixed = mode === 'fixed';
    const marks = scale === 900 ? [0, 200, 400, 600, 800] : [0, 1000, 2000, 3000];
    back.replaceChildren(
      shape('rect', { x: PLOT.left, y: 40, width: timeX(wait) - PLOT.left, height: PLOT.bottom - 40, class: isFixed ? 'waited' : 'waited is-limit' }),
      shape('path', { d: `M${PLOT.left} ${PLOT.bottom}H${PLOT.right}`, class: 'chart-axis' }),
      ...marks.flatMap((at) => [shape('path', { d: `M${timeX(at)} ${PLOT.bottom}v5`, class: 'chart-axis' }), label(scale === 900 ? `${at} ms` : `${at / 1000} s`, timeX(at), PLOT.bottom + 18, { class: 's-tiny' })])
    );
    const stacks = new Map();
    const size = scale === 900 ? 9 : 6;
    dots.replaceChildren(
      ...[...times].sort((a, b) => a - b).map((time) => {
        const isLost = time === Infinity;
        const column = isLost ? 'lost' : Math.floor(timeX(time) / size);
        const height = (stacks.get(column) || 0) + 1;
        stacks.set(column, height);
        const x = isLost ? PLOT.right - 6 : (column + 0.5) * size;
        const isLate = time > wait;
        const dot = shape('circle', { cx: x, cy: PLOT.bottom + 1 - height * size, r: size / 2 - 0.5, class: `run-dot ${isLate ? 'is-late' : ''}` });
        if (time > clock) set(dot, { display: 'none' });
        if (isLost) return group({}, dot, label('never', x - 2, PLOT.bottom - 16, { class: 's-tiny', 'text-anchor': 'end' }));
        return dot;
      })
    );
    const width = clamp((total / LONGEST_BAR) * 316, 3, 316);
    totals.replaceChildren(
      label(failed ? `${failed} of 50 runs fail` : 'no run fails', 22, 242, { class: `s-label ${failed ? 'is-alarm' : ''}`, 'text-anchor': 'start' }),
      label(`all 50 runs together: ${secs(total)}`, 22, 268, { class: 's-small', 'text-anchor': 'start' }),
      shape('rect', { x: 22, y: 276, width: 316, height: 18, class: 'memory-slot' }),
      shape('rect', { x: 22, y: 276, width, height: 18, class: 'chance-bar' }),
      shape('path', { d: `M${22 + (FAST / LONGEST_BAR) * 316} 271v28`, class: 'tuning-line' }),
      label('10 s', 22 + (FAST / LONGEST_BAR) * 316, 311, { class: 's-tiny is-lit' })
    );
    set(line, { transform: `translate(${timeX(wait)} 0)`, 'aria-valuemax': scale });
    words.textContent = isFixed ? `waits ${wait} ms` : `at most ${wait} ms`;
    set(words, { x: clamp(0, 50 - timeX(wait), 310 - timeX(wait)) });
    tellWait(wait);
  }

  function judge() {
    const { failed, total } = result();
    if (room.task() === 0) {
      if (!failed) {
        room.say(`Green every time, but only because every run waits as long as the slowest one. That’s ${secs(total)} for something that usually takes a tenth of a second.`, 'is-good');
        room.reach(0);
      } else room.say(`Every run waits ${wait} ms and then looks. For ${failed} of 50, the answer isn’t there yet. Nothing is broken, and still the test is red.`, 'is-bad');
    } else if (room.task() === 1) {
      if (mode === 'fixed') room.say(failed ? `${failed} of 50 fail. A shorter wait is faster, and it fails more often. With a fixed time, you only choose between the two.` : `No failures, and ${secs(total)}. Now try the other way of waiting.`);
      else if (failed) room.say(`Now each run goes on as soon as its answer is there. But the limit is too short for ${failed} of them. Move it to the right, and watch the time.`);
      else if (total <= FAST) {
        room.say(`No failures, in ${secs(total)}. Most runs are done after a tenth of a second. Move the limit further out: it hardly costs anything, because hardly any run gets there.`, 'is-good');
        room.reach(1);
      }
    } else if (mode === 'fixed') room.say(`With a fixed wait, all 50 runs wait ${wait} ms, whether the answer comes or not.`);
    else if (failed > 1) room.say(`${failed} fail, but only one answer is really lost. The limit cuts off the slow ones as well.`, 'is-bad');
    else if (wait > ENOUGH) room.say(`Only the lost one fails, which is right. But it takes ${secs(wait)} until you know. A shorter limit would do.`);
    else {
      room.say('One test is red, and this time there’s a reason: the answer never came. That’s what the limit is for. It should be far above the slowest answer, and short enough to wait for.', 'is-good');
      room.reach(2);
    }
  }

  /** Let the answers come in at their real speed. */
  function letThemCome() {
    clock = 0;
    glide(scale, (t) => {
      clock = t === 1 ? Infinity : t * scale;
      show();
    }, (t) => t);
  }

  function furnish() {
    room.bench.clear();
    if (room.task() === 0) return;
    room.bench.choice({
      name: 'How the test waits',
      options: [['fixed', 'Always this long'], ['until', 'Until it’s there']],
      value: mode,
      pick: (value) => {
        mode = value;
        letThemCome();
        judge();
      },
    });
  }

  room.onTask = (task) => {
    if (task === 2) {
      times = LOST;
      scale = 3000;
      wait = 2800;
    }
    furnish();
    letThemCome();
    room.say(task === 1 ? 'The other way is to look every 20 milliseconds, and go on as soon as the answer is there. Then the line is only a limit.' : 'One answer got lost on the way and never comes. This run has to fail, and only this one. Find a limit under 2 seconds that does it.');
  };

  stage.append(line);
  letThemCome();
  room.say('Each dot is one run of the same test, at the moment when its answer arrives. The test waits 200 ms and looks once. Drag the line.');
}

export const waitingLab = {
  title: 'Fifty Runs of One Test',
  invite: 'Watch 50 answers arrive, move the moment when the test looks, and get rid of the false alarms.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M-26 -44H26M-26 44H26', class: 'span-end' }),
      shape('path', { d: 'M-19 -40C-19 -8 19 8 19 40H-19C-19 8 19 -8 19 -40z', class: 'glass-wall' }),
      shape('path', { d: 'M-12 -16H12L0 0zM-15 39Q0 14 15 39z', class: 'chance-bar' }),
      shape('path', { d: 'M0 0V26', class: 'tuning-line' })
    ),
  goals: ['Move the wait so that no run fails.', 'Get all 50 runs done in under 10 seconds, without a failure.', 'One answer never comes. Set a limit so that only this run fails, within 2 seconds.'],
  build,
};
