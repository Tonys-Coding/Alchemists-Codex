/** Shipping Code Safely, lesson 11: rename a column that is in use, first in one go, and then in steps that can be taken back. */
import { drawTable, redraw, sprite } from './lab-pieces.mjs?v=2';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, pause, set, shape } from './lab-scene.mjs?v=2';
import { COLUMN_STEPS, GOOD_ORDER, RENAME, changeColumn } from './shipping-engine.mjs?v=1';

const HEIGHT = 344;
const ROW = 34;
const TOP = 34;
const TABLE = { x: 218, y: 34, row: 19 };
const WIDTHS = { old: 52, new: 78 };
const CODE_Y = 262;
const MIXED = ['both', 'read', 'add', 'drop', 'copy', 'stop'];
const NAMES = { old: 'total', new: 'total_cents' };
const AMOUNTS = [57.6, 12, 40, 24, 80, 12, 57.6, 40];

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'The steps of a change, the table with the orders, and the code that uses it' });
  const steps = group({});
  const picture = group({});
  stage.append(backRoom({ height: HEIGHT, light: [270, 140, 220] }), steps, picture);
  room.stage.append(stage);

  let order = RENAME;
  let done = 0;
  let codeAt = 0;
  let isBusy = false;
  let hasBroken = false;
  const names = () => (order === RENAME ? ['rename'] : order);
  const textOf = (name) => (name === 'rename' ? 'Rename the column' : COLUMN_STEPS[name].text);

  /* ---------- The table and the code ---------- */
  function showPicture() {
    const { columns, code, rows, problem } = changeColumn(names(), done, codeAt);
    const cell = { old: (row) => (row.old ? AMOUNTS[row.id - 1].toFixed(2) : '–'), new: (row) => (row.new ? Math.round(AMOUNTS[row.id - 1] * 100) : '–') };
    const widthOf = (name) => (columns.length > 1 ? WIDTHS[name] : 130);
    const columnX = (name) => TABLE.x + (columns.length > 1 && name === 'new' ? WIDTHS.old : 0) + widthOf(name) / 2;
    const bottom = TABLE.y + (rows.length + 1) * TABLE.row;
    const plug = (name, x, isRead) => {
      const isThere = columns.includes(name);
      const [endX, endY] = isThere ? [columnX(name) + (isRead ? 9 : -9), bottom + 2] : [name === 'new' ? 330 : 236, CODE_Y - 26];
      return group(
        {},
        shape('path', { d: `M${x} ${CODE_Y + 14}C${x} ${CODE_Y - 14} ${endX} ${CODE_Y - 4} ${endX} ${endY}`, class: `thread ${isThere ? '' : 'is-waiting'}` }),
        isThere ? shape('circle', { cx: endX, cy: endY, r: 3.5, class: 'tool-brass' }) : shape('path', { transform: `translate(${endX} ${endY})`, d: 'M-5 -5l10 10M5 -5l-10 10', class: 'answer-mark is-no' })
      );
    };
    picture.replaceChildren(
      label('orders', TABLE.x, 24, { class: 's-small', 'text-anchor': 'start' }),
      drawTable({
        at: [TABLE.x, TABLE.y],
        columns: columns.map((name) => [NAMES[name], widthOf(name)]),
        rows: rows.map((row) => columns.map((name) => cell[name](row))),
        height: TABLE.row,
        cell: (row, column) => ({ look: rows[row][columns[column]] ? '' : 'is-bad' }),
      }),
      ...code.saves.map((name, i) => plug(name, 232 + i * 26, false)),
      plug(code.reads, 318, true),
      shape('rect', { x: 212, y: CODE_Y + 8, width: 140, height: 62, class: `result-board ${problem ? 'is-hot' : done ? 'is-sound' : ''}` }),
      label('saves', 244, CODE_Y + 28, { class: 's-tiny' }),
      label('reads', 318, CODE_Y + 28, { class: 's-tiny' }),
      label(codeAt === 0 ? 'the old code' : codeAt === done && done === names().length ? 'the new code' : `the code of step ${codeAt}`, 282, CODE_Y + 56, { class: 's-small' })
    );
    return problem;
  }

  /* ---------- The steps ---------- */
  let grabbed = null;

  function showSteps() {
    const isFixed = room.task() !== 1 || isBusy;
    redraw(
      steps,
      label(room.task() === 1 ? 'your order' : 'the steps', 12, 24, { class: 's-small', 'text-anchor': 'start' }),
      ...names().map((name, i) => {
        const isDone = i < done;
        const isStuck = isDone && i === done - 1 && changeColumn(names(), done, codeAt).stuckAt === done;
        const el = group(
          { class: `step-card ${isDone ? 'is-done' : ''} ${isStuck ? 'is-stuck' : ''}` },
          shape('rect', { width: 198, height: ROW - 6, class: 'tag-paper' }),
          shape('rect', { width: 22, height: ROW - 6, class: `step-kind is-${COLUMN_STEPS[name]?.kind || 'table'}` }),
          label(i + 1, 11, 19, { class: 's-label' }),
          label(textOf(name), 28, 18.5, { class: 's-ink is-small', 'text-anchor': 'start' })
        );
        const home = [8, TOP + i * ROW];
        const me = sprite(el, ...home);
        if (isFixed) return el;
        el.dataset.key = `step-${name}`;
        set(el, { tabindex: 0, role: 'button', 'aria-label': `Step ${i + 1}: ${textOf(name)}. The up and down arrow keys move it` });
        el.classList.add('s-handle');
        el.addEventListener('keydown', (event) => {
          const by = { ArrowUp: -1, ArrowDown: 1, Enter: -1, ' ': -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          moveStep(name, i + by);
        });
        onDrag(stage, el, {
          start: () => {
            grabbed = name;
            steps.append(el);
          },
          move: ({ y }, { from }) => {
            me.jump(home[0], clamp(home[1] + y - from.y, TOP - 10, TOP + 5 * ROW + 10));
          },
          end: ({ y }, { from, hasMoved }) => {
            grabbed = null;
            moveStep(name, hasMoved ? Math.round((home[1] + y - from.y - TOP) / ROW) : i - 1);
          },
        });
        return el;
      }),
      room.task() === 1 ? group({}, shape('rect', { x: 12, y: TOP + 6 * ROW + 6, width: 12, height: 12, class: 'step-kind is-table' }), label('changes the table', 30, TOP + 6 * ROW + 16, { class: 's-tiny', 'text-anchor': 'start' }), shape('rect', { x: 12, y: TOP + 6 * ROW + 26, width: 12, height: 12, class: 'step-kind is-code' }), label('changes the code', 30, TOP + 6 * ROW + 36, { class: 's-tiny', 'text-anchor': 'start' })) : null
    );
  }

  function moveStep(name, to) {
    if (isBusy) return;
    const next = order.filter((other) => other !== name);
    next.splice(clamp(to, 0, order.length - 1), 0, name);
    order = next;
    done = 0;
    codeAt = 0;
    room.sound('select');
    showSteps();
    showPicture();
  }

  /* ---------- Task 1: in one go ---------- */
  function rename() {
    done = 1;
    codeAt = 1;
    room.sound('select');
    showSteps();
    showPicture();
    furnish();
    room.say('It worked. The new code uses the new column, and orders come in. But then someone finds a problem in another part of this release. You need the old version back.');
  }

  function backToStart() {
    codeAt = 0;
    const problem = showPicture();
    room.sound(problem ? 'crack' : 'confirm');
    return problem;
  }

  /* ---------- Task 2: in the right order ---------- */
  async function carryOut() {
    if (isBusy || grabbed) return;
    isBusy = true;
    done = 0;
    codeAt = 0;
    for (let at = 1; at <= order.length; at += 1) {
      done = at;
      codeAt = at;
      showSteps();
      const problem = showPicture();
      room.sound(problem ? 'crack' : 'tick');
      await pause(problem ? 0 : 420);
      if (problem) {
        isBusy = false;
        showSteps();
        room.say(`Stopped at step ${at}, “${textOf(order[at - 1])}”. ${problem} ${HINTS[order[at - 1]] || ''}`, 'is-bad');
        return;
      }
    }
    isBusy = false;
    room.say('Not one order was lost, and not one customer saw an error. The table was always ready before the code needed it, and nothing was removed while it was still in use.', 'is-good');
    room.reach(1);
  }
  const HINTS = {
    both: 'The code can’t save to a column before it exists.',
    copy: 'What has to be there before you can copy?',
    read: 'Before the code reads the new column, every order has to be in it: the older ones, and those that come in meanwhile.',
    stop: 'Which column does the code still read?',
    drop: 'Some code still uses the old column.',
  };

  /* ---------- Task 3: how far is there a way back? ---------- */
  const TRACK = { left: 30, right: 188, y: 292 };
  const knobX = (at) => TRACK.left + (at / 6) * (TRACK.right - TRACK.left);
  const knob = group({}, shape('circle', { r: 24, fill: 'transparent' }), shape('circle', { r: 11, class: 'tool-brass' }), shape('path', { d: 'M-3 -4v8M3 -4v8', class: 'tool-lines' }));
  const track = group({}, shape('path', { d: `M${TRACK.left} ${TRACK.y}H${TRACK.right}`, class: 'chart-axis' }), ...[0, 1, 2, 3, 4, 5, 6].flatMap((at) => [shape('path', { d: `M${knobX(at)} ${TRACK.y - 4}v8`, class: 'chart-axis' }), label(at, knobX(at), TRACK.y + 28, { class: 's-tiny' })]), label('steps taken so far', 109, TRACK.y - 22, { class: 's-tiny' }), knob);
  const tellKnob = asSlider(knob, { name: 'Steps taken so far', min: 0, max: 6, big: 6, read: (at) => (at ? `${at}, ${textOf(GOOD_ORDER[at - 1])}` : 'none'), change: (at) => goTo(at) });
  onDrag(stage, knob, { move: ({ x }) => goTo(clamp(Math.round(((x - TRACK.left) / (TRACK.right - TRACK.left)) * 6), 0, 6)) });
  const tried = {};

  function goTo(at) {
    if (at === done && codeAt === done) return;
    done = at;
    codeAt = at;
    room.sound('tick');
    showWay();
    room.say(at ? `Step ${at} is done: ${textOf(GOOD_ORDER[at - 1]).toLowerCase()}. If something went wrong now, could you go back to the old code?` : 'Nothing has changed yet.');
  }

  function showWay() {
    set(knob, { transform: `translate(${knobX(done)} ${TRACK.y})` });
    tellKnob(done);
    showSteps();
    showPicture();
  }

  function tryBack() {
    if (!done) {
      room.say('You haven’t gone anywhere yet. Take a few steps first.');
      return;
    }
    const problem = backToStart();
    showSteps();
    tried[done] = !problem;
    if (tried[4] && tried[5] === false) {
      room.say(`${done === 4 ? 'From step 4, the old code still works, and from step 5 it doesn’t.' : problem} Up to step 4, every order is in the old column. From step 5 on, new ones are missing there. So wait before you take step 5, until you’re sure.`, 'is-good');
      room.reach(2);
    } else if (problem) room.say(`${problem} From step ${done}, there’s no way back to the old code. Try fewer steps.`, 'is-bad');
    else room.say(`From step ${done}, the old code still works. Every order is in its column. Is there a way back from one step further, too?`);
  }

  /* ---------- One task after another ---------- */
  function furnish() {
    room.bench.clear();
    const task = room.task();
    if (task === 0) {
      room.bench.buttons([
        done
          ? ['Go back to the old code', () => {
              const problem = backToStart();
              if (!hasBroken) {
                hasBroken = true;
                room.say(`${problem} Going back only replaces the code. The table stays as it is. So the way back is closed, just when you need it.`, 'is-bad');
                room.reach(0);
              }
            }, 'is-main']
          : ['Rename it and release', rename, 'is-main'],
      ]);
    } else if (task === 1) room.bench.buttons([['Carry it out', carryOut, 'is-main']]);
    else room.bench.buttons([['Go back to the old code', tryBack, 'is-main']]);
  }

  room.onTask = (task) => {
    order = task === 1 ? [...MIXED] : GOOD_ORDER;
    done = 0;
    codeAt = 0;
    furnish();
    if (task === 2) {
      stage.append(track);
      showWay();
    } else {
      showSteps();
      showPicture();
    }
    room.say(task === 1 ? 'The same change in six steps, but they’re mixed up. An order comes in after each of them. Drag the steps into an order that works.' : 'This is the right order. Move the knob to the step you’ve reached, and then try to go back to the old code.');
  };

  furnish();
  showSteps();
  showPicture();
  room.say('The column “total” holds dollars. It should be called “total_cents” and hold cents. The quick way is to do everything in one release.');
}

export const columnLab = {
  title: 'Keep the Way Back Open',
  invite: 'Change a table while it’s in use, and find the order in which you can always go back.',
  emblem: () =>
    group(
      {},
      ...[-44, 6].map((x) => shape('rect', { x, y: -34, width: 38, height: 68, class: 'tool-page' })),
      ...[-44, 6].flatMap((x) => [-14, 2, 18].map((y) => shape('path', { d: `M${x} ${y}h38`, class: 'tool-lines' }))),
      shape('path', { d: 'M26 -46C10 -58 -12 -58 -24 -46M-24 -46l2 -11M-24 -46l11 1', class: 'way-back' })
    ),
  goals: ['Do it in one go. Then try to go back to the old code.', 'Put the six steps in an order that works.', 'Find the last step from which the old code still works.'],
  build,
};
