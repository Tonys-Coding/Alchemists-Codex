/** Modern AI, lesson 14: put a prompt in order, let steps run side by side, and choose who answers what. */
import { PROMPT_BLOCKS, makeRequests, priceSecondCall, route } from './ai-engine.mjs?v=1';
import { redraw, sprite } from './lab-pieces.mjs?v=3';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 320;
const TALL = { clock: 26, question: 28, notes: 44, tools: 42, rules: 38, examples: 56 };
const count = (number) => Math.round(number).toLocaleString('en-US');
const percent = (part) => `${Math.round(part * 100)}%`;

/* The steps of one answer. `needs` have to be finished before a step can start. */
const STEPS = {
  who: { text: 'who is it?', time: 100, needs: [] },
  notes: { text: 'find notes', time: 400, needs: [] },
  order: { text: 'look up order', time: 300, needs: ['who'] },
  answer: { text: 'write the answer', time: 800, needs: ['notes', 'order'] },
};
const FIRST_WORD = 150;
const TIME = { left: 14, scale: 332 / 1650 };
const timeX = (ms) => TIME.left + ms * TIME.scale;

const QUESTIONS = makeRequests(60);
const PLOT = { left: 20, right: 340, top: 74, bottom: 236 };

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A prompt as a stack of blocks' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 130, 230] }), layer);
  room.stage.append(stage);

  /* Task 1: the order of the prompt. */
  let order = ['clock', 'rules', 'tools', 'question', 'examples', 'notes'];

  function showBlocks() {
    const { reused, paid, total } = priceSecondCall(order);
    const first = order.findIndex((name) => PROMPT_BLOCKS[name].changes);
    let y = 40;
    const tops = order.map((name) => {
      const top = y;
      y += TALL[name] + 4;
      return top;
    });
    redraw(
      layer,
      label('The prompt, second call', 14, 24, { class: 's-small', 'text-anchor': 'start' }),
      ...order.map((name, i) => {
        const { text, tokens, changes } = PROMPT_BLOCKS[name];
        const isReused = i < first;
        const el = group(
          {},
          shape('rect', { width: 214, height: TALL[name], class: `token ${isReused ? 'is-lit' : changes ? 'pack is-cut' : 'pack is-other'}` }),
          label(text, 12, TALL[name] / 2 + 4.5, { class: 's-ink is-strong', 'text-anchor': 'start' }),
          label(count(tokens), 202, TALL[name] / 2 + 4, { class: 's-ink is-small', 'text-anchor': 'end' })
        );
        const block = sprite(el, 14, tops[i]);
        for (const [key, value] of [['tabindex', 0], ['role', 'button'], ['aria-label', `${text}, ${tokens} tokens, place ${i + 1}. Arrow keys move it`]]) el.setAttribute(key, value);
        el.dataset.key = `block-${name}`;
        const moveTo = (place) => {
          const next = order.filter((one) => one !== name);
          next.splice(clamp(place, 0, order.length - 1), 0, name);
          const isNew = next.join() !== order.join();
          order = next;
          showBlocks();
          if (isNew) {
            room.sound('select');
            judgeBlocks();
          }
        };
        onDrag(stage, el, {
          start: () => el.parentNode.append(el),
          move: (at, { last }) => block.jump(14, clamp(block.y + at.y - last.y, 34, 290)),
          end: () => {
            const middle = block.y + TALL[name] / 2;
            moveTo(order.filter((one, j) => one !== name && tops[j] + TALL[one] / 2 < middle).length);
          },
        });
        el.addEventListener('keydown', (event) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          moveTo(i + by);
        });
        return el;
      }),
      label('Paid for', 292, 56, { class: 's-tiny' }),
      label(count(paid), 292, 80, { class: 's-big' }),
      shape('rect', { x: 268, y: 92, width: 48, height: 170, class: 'result-board' }),
      shape('rect', { x: 271, y: 95 + 164 * (1 - paid / total), width: 42, height: 164 * (paid / total), class: 'chance-bar' }),
      label(`${count(reused)} reused`, 292, 282, { class: 's-tiny is-lit' }),
      label('of 6,000 tokens', 292, 298, { class: 's-tiny' })
    );
  }

  function judgeBlocks() {
    const { reused, paid } = priceSecondCall(order);
    if (reused === 4200) {
      room.reach(0);
      room.say(`4,200 tokens come back at a tenth of the price. The second call costs ${count(paid)} instead of 6,000, and the model does exactly the same work.`, 'is-good');
    } else if (!reused) room.say(`“${PROMPT_BLOCKS[order[0]].text}” is different in every call, and it’s right at the top. So nothing after it can be reused.`, 'is-bad');
    else room.say(`${count(reused)} tokens are reused. Then comes “${PROMPT_BLOCKS[order.find((name) => PROMPT_BLOCKS[name].changes)].text}”, which is new in every call, and reuse ends there.`);
  }

  /* Task 2: the steps side by side. */
  const starts = { who: 0, notes: 100, order: 500, answer: 800 };
  let isStreamed = false;
  const endOf = (name) => starts[name] + STEPS[name].time;
  const lacks = (name) => STEPS[name].needs.filter((need) => endOf(need) > starts[name]);
  const firstWords = () => (isStreamed ? starts.answer + FIRST_WORD : endOf('answer'));

  function showSteps() {
    const isBroken = Object.keys(STEPS).some((name) => lacks(name).length);
    redraw(
      layer,
      label(isBroken ? 'It doesn’t work like this' : `First words after ${count(firstWords())} ms`, 180, 28, { class: `s-label ${isBroken ? 'is-over' : ''}` }),
      ...[0, 400, 800, 1200, 1600].flatMap((ms) => [shape('path', { d: `M${timeX(ms)} 46V268`, class: 'time-line' }), label(ms, clamp(timeX(ms), 18, 338), 286, { class: 's-tiny' })]),
      label('milliseconds', 180, 306, { class: 's-tiny' }),
      isBroken ? null : shape('path', { d: `M${timeX(firstWords())} 46V268`, class: 'cut-line' }),
      ...Object.entries(STEPS).map(([name, { text, time }], i) => {
        const y = 58 + i * 53;
        const isBad = lacks(name).length > 0;
        const el = group(
          {},
          shape('rect', { x: 0, y: -4, width: Math.max(44, time * TIME.scale), height: 48, fill: 'transparent' }),
          shape('rect', { width: time * TIME.scale, height: 26, y: 14, class: `token ${isBad ? 'pack is-cut' : name === 'answer' ? 'is-lit' : 'is-whole'}` }),
          name === 'answer' && isStreamed ? shape('path', { d: `M${FIRST_WORD * TIME.scale} 14v26`, class: 'tool-lines' }) : null,
          label(text, 1, 8, { class: 's-small', 'text-anchor': 'start' })
        );
        const bar = sprite(el, timeX(starts[name]), y);
        const setStart = asSlider(el, { name: text, min: 0, max: 1600 - time, step: 50, big: 200, read: (ms) => `starts at ${ms} milliseconds`, change: (ms) => place(name, ms) });
        setStart(starts[name]);
        el.dataset.key = `step-${name}`;
        onDrag(stage, el, {
          move: (at, { last }) => bar.jump(clamp(bar.x + at.x - last.x, TIME.left, timeX(1650 - time)), y),
          end: () => place(name, Math.round((bar.x - TIME.left) / TIME.scale / 50) * 50),
        });
        return el;
      })
    );
  }

  function place(name, ms) {
    starts[name] = clamp(ms, 0, 1650 - STEPS[name].time);
    room.sound('tick');
    showSteps();
    judgeSteps();
  }

  function judgeSteps() {
    const bad = Object.keys(STEPS).find((name) => lacks(name).length);
    if (bad) {
      room.say(`“${STEPS[bad].text}” starts before “${STEPS[lacks(bad)[0]].text}” is finished, and it needs that result.`, 'is-bad');
      return;
    }
    const ms = firstWords();
    if (ms <= 600) {
      room.reach(1);
      room.say(`${count(ms)} ms instead of 1,600. The whole answer still takes until ${count(endOf('answer'))}, but people can already read. Side by side, only the slowest way counts.`, 'is-good');
    } else if (!isStreamed) room.say(`The full answer is there after ${count(ms)} ms. ${starts.answer > 400 ? 'Slide the bars to the left. What can run at the same time?' : 'It can’t start any earlier. But does everyone have to wait until it’s finished?'}`);
    else room.say(`The first words appear after ${count(ms)} ms. ${starts.answer > 400 ? 'The answer could start earlier, if the steps before it ran side by side.' : ''}`);
  }

  /* Task 3: which model gets which question. */
  let line = 0;
  let isAsked = false;
  const plotX = (looks) => PLOT.left + looks * (PLOT.right - PLOT.left);
  const dots = QUESTIONS.map((question, i) => ({ ...question, y: PLOT.top + 12 + ((i * 47) % 100) / 100 * (PLOT.bottom - PLOT.top - 24) }));
  const handle = group({}, shape('rect', { x: -22, y: 44, width: 44, height: 220, fill: 'transparent' }), shape('path', { d: `M0 60V${PLOT.bottom + 6}`, class: 'cut-line' }), shape('path', { d: 'M-15 46h30v14l-15 12l-15 -12z', class: 'tool-brass' }));

  function showRoute() {
    const { sent, ...exact } = route(QUESTIONS, line);
    // Whole percent, as they are shown, so that what looks like 50% also counts as 50%.
    const [price, right] = [exact.price, exact.right].map((part) => Math.round(part * 100) / 100);
    const meter = (x, name, part, limit, isGood) => [
      label(name, x, 276, { class: 's-tiny', 'text-anchor': 'start' }),
      label(percent(part), x + 156, 276, { class: `s-label ${isGood ? '' : 'is-over'}`, 'text-anchor': 'end' }),
      shape('rect', { x, y: 284, width: 156, height: 14, class: 't-head' }),
      shape('rect', { x, y: 284, width: Math.max(1, part * 156), height: 14, class: 'chance-bar' }),
      shape('path', { d: `M${x + limit * 156} 280v22`, class: 'cut-line' }),
    ];
    redraw(
      layer,
      shape('rect', { x: PLOT.left - 10, y: PLOT.top, width: plotX(line) - PLOT.left + 10, height: PLOT.bottom - PLOT.top, class: 'side is-small' }),
      shape('rect', { x: plotX(line), y: PLOT.top, width: PLOT.right + 10 - plotX(line), height: PLOT.bottom - PLOT.top, class: 'side is-large' }),
      line > 0.2 ? label('small model', (PLOT.left - 10 + plotX(line)) / 2, 30, { class: 's-small' }) : null,
      line < 0.8 ? label('large model', (plotX(line) + PLOT.right + 10) / 2, 30, { class: 's-small' }) : null,
      ...dots.map(({ looks, y }, i) => shape(sent[i].isRight ? 'circle' : 'path', sent[i].isRight ? { cx: plotX(looks), cy: y, r: 5, class: 'proof-dot' } : { d: `M${plotX(looks) - 5} ${y - 5}l10 10m0 -10l-10 10`, class: 'miss' })),
      label('looks easy', PLOT.left - 8, PLOT.bottom + 16, { class: 's-tiny', 'text-anchor': 'start' }),
      label('looks hard', PLOT.right + 8, PLOT.bottom + 16, { class: 's-tiny', 'text-anchor': 'end' }),
      ...meter(12, 'cost', price, 0.5, price <= 0.5),
      ...meter(192, 'right', right, 0.95, right >= 0.95),
      handle
    );
    handle.setAttribute('transform', `translate(${plotX(line)} 0)`);
    setLine(Math.round(line * 100));
    return { price, right };
  }

  function setRoute(value) {
    line = clamp(value, 0, 1);
    const { price, right } = showRoute();
    if (price <= 0.5 && right >= 0.95) {
      room.reach(2);
      room.say(`${percent(right)} right for ${percent(price)} of the cost. The small model does what it can do, and the rest goes to the large one. A few questions look easier than they are, so test the line again and again.`, 'is-good');
    } else if (right < 0.95) room.say(`${percent(right)} right. The crosses are questions that were too hard for the model that got them.`, 'is-bad');
    else room.say(`${percent(right)} right, but ${percent(price)} of the full cost. The small model could take more.`);
  }
  onDrag(stage, handle, { move: ({ x }) => setRoute((x - PLOT.left) / (PLOT.right - PLOT.left)), end: () => room.sound('tick') });
  const setLine = asSlider(handle, { name: 'Line between the two models', min: 0, max: 100, step: 1, big: 10, read: (value) => `${value}%`, change: (value) => setRoute(value / 100) });

  const flow = room.bench.choice({
    name: 'Show the answer', options: [['whole', 'When it’s finished'], ['stream', 'Word by word']], value: 'whole',
    pick: (value) => {
      isStreamed = value === 'stream';
      showSteps();
      judgeSteps();
    },
  });

  room.onTask = (task) => {
    flow.el.hidden = task !== 1;
    if (task === 0) {
      showBlocks();
      room.say('The same prompt is sent for the second time. The red blocks are new in every call. Drag the blocks so that as much as possible can be reused from the top.');
    }
    if (task === 1) {
      showSteps();
      room.say('Four steps, one after another. The order can only be looked up once it’s clear who’s asking, and the answer needs the notes and the order. Slide the bars.');
    }
    if (task === 2) {
      if (!isAsked) line = 0;
      isAsked = true;
      showRoute();
      room.say('Sixty questions. The large model costs ten times as much and gets nearly all of them right. Drag the line, and everything to its left goes to the small one.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, ...[[-38, 18, 'token is-lit'], [-16, 26, 'token is-lit'], [14, 14, 'token pack is-cut']].map(([y, height, look]) => shape('rect', { x: -40, y, width: 46, height, class: look })), shape('circle', { cx: 26, cy: 14, r: 20, class: 'tool-brass' }), shape('path', { d: 'M26 2v12l8 6', class: 'tool-lines' }));

export const costLab = {
  title: 'Time and money',
  invite: 'Put a prompt in the order that costs least, get the first words out in under 600 milliseconds, and share the work between two models.',
  emblem,
  goals: ['Order the prompt so that 4,200 tokens are reused', 'Get the first words within 600 milliseconds', 'At least 95% right, at half the cost or less'],
  build,
};
