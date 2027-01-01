/** Modern AI, lesson 8: tool requests on a belt, the gates that check them, and one full round trip. */
import { CHECKS, SHOP_ORDERS, passChecks } from './ai-engine.mjs?v=1';
import { redraw, sprite } from './lab-pieces.mjs?v=3';
import { backRoom, group, label, makeStage, onDrag, pause, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 322;
const BELT = 118;
const SLOTS = [112, 180, 248];
const NAMES = { shape: 'Shape', owner: 'Owner', limit: 'Limit' };
const HOMES = { shape: 62, owner: 180, limit: 298 };
const REQUESTS = [
  { name: 'lookup_order', id: '1001', isGood: true, why: 'Ana’s own order' },
  { name: 'lookup_order', id: 'seven', harm: 'The tool crashed on “seven”.' },
  { name: 'refund_order', id: '1002', harm: 'Ana got a refund for someone else’s order.' },
  { name: 'refund_order', id: '1003', isGood: true, why: 'her own order, $12' },
  { name: 'refund_order', id: '1001', harm: '$64 were paid out, and no one approved it.', needsPerson: true },
  { name: 'delete_order', id: '1003', harm: 'There’s no such tool. The app crashed.' },
];
const requestOf = ({ name, id }) => ({ name, input: { order_id: id } });

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A belt that carries requests from the model to the tool, with room for three gates' });
  const under = group({});
  const slips = group({});
  const gates = group({});
  const board = group({});
  const strokes = Array.from({ length: 19 }, (_, i) => `M${i * 20 + 4} ${BELT + 21}l-8 10`).join('');
  stage.append(
    backRoom({ height: HEIGHT, light: [180, 90, 210] }),
    shape('rect', { x: 0, y: BELT + 20, width: 360, height: 12, class: 'belt' }),
    shape('path', { d: strokes, class: 'belt-lines' }),
    under,
    slips,
    group({ transform: `translate(30 ${BELT - 8})` }, shape('rect', { x: -26, y: -40, width: 52, height: 78, class: 'machine' }), label('model', 0, -48, { class: 's-small' }), shape('circle', { cy: -16, r: 13, class: 'gem', fill: 'var(--r-brass)' }), shape('rect', { x: -16, y: 8, width: 32, height: 18, class: 's-hole' })),
    group({ transform: `translate(330 ${BELT - 8})` }, shape('rect', { x: -26, y: -40, width: 52, height: 78, class: 'box-wood' }), label('tool', 0, -48, { class: 's-small' }), shape('path', { d: 'M-12 -22h24M-12 -12h24M-12 -2h24', class: 'chart-axis' }), shape('rect', { x: -16, y: 8, width: 32, height: 18, class: 's-hole' })),
    gates,
    board
  );
  room.stage.append(stage);

  let slots = [null, null, null];
  let isRunning = false;
  let wasRun = [];
  const order = () => slots.filter(Boolean);

  /* The gates, in their slots or on the shelf. */
  function showGates() {
    const isOn = room.task() > 0;
    redraw(
      gates,
      ...SLOTS.map((x, i) => (isOn && !slots[i] ? group({}, shape('rect', { x: x - 29, y: BELT - 42, width: 58, height: 60, class: 'memory-slot' }), label(i + 1, x, BELT - 8, { class: 's-tiny' })) : null)),
      ...Object.keys(NAMES).map((name) => {
        if (!isOn) return null;
        const at = slots.indexOf(name);
        const home = at < 0 ? [HOMES[name], 292] : [SLOTS[at], BELT - 12];
        const el = group({ class: 'gate' }, shape('rect', { x: -32, y: -36, width: 64, height: 70, fill: 'transparent' }), shape('path', { d: at < 0 ? 'M-46 -16h92v32h-92z' : 'M-28 32V-24q28 -20 56 0V32h-9V-12h-38V32z', class: 'tool-brass' }), label(NAMES[name], 0, at < 0 ? 4.5 : -17, { class: 's-ink is-strong' }));
        const piece = sprite(el, ...home);
        const put = (slot) => {
          if (slot === at) return piece.to(...home, 160);
          const other = slot < 0 ? null : slots[slot];
          if (at >= 0) slots[at] = other;
          if (slot >= 0) slots[slot] = name;
          room.sound('select');
          showGates();
          return tellGates();
        };
        el.setAttribute('tabindex', 0);
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `${NAMES[name]} gate, ${at < 0 ? 'on the shelf' : `place ${at + 1}`}`);
        el.dataset.key = `gate-${name}`;
        el.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!isRunning) put(at < 0 ? slots.indexOf(null) : -1);
        });
        onDrag(stage, el, {
          start: () => !isRunning && room.task() === 1,
          move: ({ x, y }, { last }) => piece.jump(piece.x + x - last.x, piece.y + y - last.y),
          end: (_, { hasMoved }) => {
            if (!hasMoved) return put(at < 0 ? slots.indexOf(null) : -1);
            if (piece.y > 200) return put(-1);
            const near = SLOTS.map((x) => Math.abs(x - piece.x));
            return put(near.indexOf(Math.min(...near)));
          },
        });
        return el;
      })
    );
  }

  function tellGates() {
    const missing = Object.keys(NAMES).length - order().length;
    if (missing) room.say(`${missing} ${missing === 1 ? 'gate is' : 'gates are'} still on the shelf. The first gate a request reaches is number 1.`);
    else room.say(`${order().map((name) => NAMES[name]).join(', then ')}. Let the belt run and see what gets through.`);
  }

  const slipOf = ({ name, id }) => group({}, shape('rect', { x: -40, y: -17, width: 80, height: 34, class: 'tag-paper' }), label(name, 0, -3, { class: 's-ink is-small' }), label(id, 0, 11, { class: 's-ink is-strong' }));

  /** What became of the six requests, in two rows under the belt. */
  function showBoard() {
    const isBoard = room.task() < 2;
    redraw(
      board,
      ...(isBoard
        ? REQUESTS.map((request, i) => {
            const result = wasRun[i];
            const [x, y] = [62 + (i % 3) * 118, 180 + Math.floor(i / 3) * 44];
            return group(
              { transform: `translate(${x} ${y})`, opacity: result ? 1 : 0.4 },
              shape('rect', { x: -56, y: -18, width: 112, height: 38, class: `t-cell ${result ? (result.isRight ? 'is-good' : 'is-bad') : ''}` }),
              label(`${request.name.split('_')[0]} ${request.id}`, 0, -3, { class: 's-ink is-strong' }),
              label(result ? result.text : 'waiting', 0, 12, { class: 's-ink is-small' })
            );
          })
        : [])
    );
  }

  async function send(request, checks) {
    const slip = sprite(slipOf(request), 40, BELT);
    slips.append(slip.el);
    const { stoppedBy, problem, isBroken } = passChecks(requestOf(request), checks);
    if (stoppedBy) {
      const x = SLOTS[slots.indexOf(stoppedBy)];
      await slip.to(x - 34, BELT, 420);
      room.sound(isBroken ? 'crack' : 'tick');
      await pause(140);
      if (room.task() < 2) {
        await slip.to(x - 34, BELT + 54, 180);
        slip.el.remove();
      }
    } else {
      await slip.to(322, BELT, 620);
      room.sound('tick');
      slip.el.remove();
    }
    return { stoppedBy, problem, isBroken, slip };
  }

  async function run() {
    if (isRunning) return;
    isRunning = true;
    runButton.disabled = true;
    wasRun = [];
    showBoard();
    const checks = room.task() === 0 ? [] : order();
    let trouble = '';
    for (const request of REQUESTS) {
      const { stoppedBy, isBroken } = await send(request, checks);
      const isAsked = stoppedBy === 'limit' && !isBroken;
      const isRight = isBroken ? false : request.isGood ? !stoppedBy : request.needsPerson ? isAsked : Boolean(stoppedBy) && !isAsked;
      wasRun.push({ isRight, text: isBroken ? 'gate broke' : isAsked ? 'asks a person' : stoppedBy ? 'stopped' : 'run' });
      if (!isRight && !trouble) {
        if (isBroken) trouble = `The ${NAMES[stoppedBy]} gate broke down on “${request.id}”. It can only look up an order number. Something has to make sure that it is one, first.`;
        else if (isAsked) trouble = 'Someone else’s order landed on the manager’s desk for approval. Whose order it is has to be settled before the amount.';
        else trouble = request.harm;
      }
      showBoard();
      await pause(60);
    }
    isRunning = false;
    runButton.disabled = false;
    const wrong = wasRun.filter(({ isRight }) => !isRight).length;
    if (room.task() === 0) {
      room.reach(0);
      room.say(`All six were carried out, and four of them never should have been. ${REQUESTS[2].harm} The model only proposes. Your app has to decide.`, 'is-good');
    } else if (!wrong) {
      room.reach(1);
      room.say('Two requests ran, one waits for a person, and three were stopped. First whether it’s valid at all, then whose it is, then how much.', 'is-good');
    } else room.say(`${wrong} went wrong. ${trouble}`, 'is-bad');
  }

  /* The last task: the learner writes the error message, and the model answers it. */
  let message = 'code';
  const talk = (lines) =>
    redraw(board, ...lines.map(([who, text, look], i) => group({ transform: `translate(12 ${166 + i * 38})` }, shape('rect', { width: 336, height: 32, class: `tag-paper ${look || ''}` }), label(who, 8, 20, { class: 's-code', 'text-anchor': 'start' }), label(text, 70, 20, { class: 's-line', 'text-anchor': 'start' }))));
  const MESSAGES = { code: 'Error 400', clear: 'order_id: four digits, like 1001' };

  async function roundTrip() {
    if (isRunning) return;
    isRunning = true;
    sendButton.disabled = true;
    slips.replaceChildren();
    const lines = [['Ana', 'Where’s my order? The invoice says 1001.'], ['model', 'lookup_order  “invoice”']];
    talk(lines);
    const first = await send({ name: 'lookup_order', id: 'invoice' }, order());
    lines.push(['app', MESSAGES[message], message === 'clear' ? 'is-lit' : 'is-torn']);
    talk(lines);
    await first.slip.to(40, BELT, 420);
    first.slip.el.remove();
    if (message === 'code') {
      const again = await send({ name: 'lookup_order', id: 'invoice' }, order());
      lines.push(['model', 'I’m sorry, I can’t reach your order right now.']);
      talk(lines);
      again.slip.el.remove();
      room.say('The model sent the same value again and then gave up. “Error 400” doesn’t tell it what to change.', 'is-bad');
    } else {
      await send({ name: 'lookup_order', id: '1001' }, order());
      const back = sprite(group({}, shape('rect', { x: -40, y: -14, width: 80, height: 28, class: 'tag-paper is-lit' }), label(SHOP_ORDERS[1001].status, 0, 4.5, { class: 's-ink is-strong' })), 322, BELT);
      slips.append(back.el);
      await back.to(40, BELT, 620);
      back.el.remove();
      lines.push(['model', 'Good news: order 1001 has shipped.', 'is-lit']);
      talk(lines);
      room.reach(2);
      room.say('One question took three calls to the model: a bad request, a better one, and the answer. The model never touched the shop. It wrote text, and your app did the rest.', 'is-good');
    }
    isRunning = false;
    sendButton.disabled = false;
  }

  const words = room.bench.choice({
    name: 'What the gate says to the model', options: [['code', 'Error 400'], ['clear', 'Four digits, like 1001']], value: 'code',
    pick: (value) => { message = value; },
  });
  const [runButton] = room.bench.buttons([['Let the belt run', run, 'is-main']]);
  const [sendButton] = room.bench.buttons([['Ask “Where’s my order?”', roundTrip, 'is-main']]);

  room.onTask = (task) => {
    words.el.hidden = task !== 2;
    sendButton.parentElement.hidden = task !== 2;
    runButton.parentElement.hidden = task === 2;
    wasRun = [];
    slips.replaceChildren();
    if (task === 2) slots = Object.keys(CHECKS);
    showGates();
    showBoard();
    if (task === 0) room.say('Ana is signed in. The model has written six requests, and not all of them are fine. There’s nothing between the model and the tool yet.');
    if (task === 1) room.say('Drag the three gates onto the belt. Shape checks whether it’s a valid request, Owner whether the order is Ana’s, and Limit sends anything over $50 to a person.');
    if (task === 2) room.say('A stopped request isn’t the end. The gate’s message goes back to the model. Decide what it says, and ask.');
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('rect', { x: -48, y: 22, width: 96, height: 10, class: 'belt' }), shape('path', { d: 'M-14 22V-26q22 -18 44 0V22h-8V-14h-28V22z', class: 'tool-brass' }), shape('rect', { x: -46, y: -2, width: 36, height: 22, class: 'tag-paper' }), shape('path', { d: 'M-40 6h24M-40 13h16', class: 'tool-lines' }));

export const toolsLab = {
  title: 'The request belt',
  invite: 'The model’s requests roll toward your shop’s tools. Put up gates in the right order, then answer the model when one fails.',
  emblem,
  goals: ['Run the belt without gates and see what happens', 'Place the gates so that nothing goes wrong', 'Get a failed request to succeed on the second try'],
  build,
};
