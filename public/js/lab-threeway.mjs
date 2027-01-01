/** Shipping Code Safely, lesson 6: merge two branches line by line, settle a conflict, and find what Git can't see. */
import { redraw, sprite } from './lab-pieces.mjs?v=4';
import { asButton, backRoom, group, label, makeStage, onDrag, onTap, pause, shape } from './lab-scene.mjs?v=2';
import { threeWay } from './shipping-engine.mjs?v=1';

const HEIGHT = 330;
const COLUMN = { mine: 6, base: 125, theirs: 244 };
const WIDTH = 110;
const ROW = { top: 46, step: 52, height: 38 };

const ROUNDS = [
  {
    base: ['freeFrom = 50', 'codes = off', 'tax = 8%', 'gifts = off', 'express = $15'],
    mine: ['freeFrom = 60', 'codes = off', 'tax = 8%', 'gifts = off', 'express = $12'],
    theirs: ['freeFrom = 50', 'codes = on', 'tax = 8%', 'gifts = on', 'express = $12'],
  },
  {
    base: ['freeFrom = 50', 'codes = on', 'gifts = on'],
    mine: ['freeFrom = 60', 'codes = on', 'gifts = on'],
    theirs: ['freeFrom = 40', 'codes = on', 'gifts = max 2'],
    notes: { mine: ['Raise free', 'shipping to $60,', 'as decided', 'for spring'], theirs: ['Set it to $40', 'for today’s test.', 'Will be reversed', 'tonight'] },
    right: 'mine',
  },
];

/* The third task: a merge without a conflict. `from` says who changed the line. */
const FILE = [
  { text: 'const priceOf = (x) =>', from: 'mine' },
  { text: '  x.cents;' },
  { text: 'let sum = 0;', from: 'theirs' },
  { text: 'for (const x of items)', from: 'theirs' },
  { text: '  sum += costOf(x);', from: 'theirs', fixed: '  sum += priceOf(x);' },
  { text: 'print(sum);' },
];
const BROKEN = 4;

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Two branches, and the version they both started from' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 150, 230] }), layer);
  room.stage.append(stage);

  let round = ROUNDS[0];
  let result = [];
  const takes = () => threeWay(round.base, round.mine, round.theirs);
  const rowY = (i) => ROW.top + i * ROW.step;

  const heads = () => [
    label('yours', COLUMN.mine + WIDTH / 2, 22, { class: 's-small' }),
    label('both began here', COLUMN.base + WIDTH / 2, 22, { class: 's-small' }),
    label('theirs', COLUMN.theirs + WIDTH / 2, 22, { class: 's-small' }),
  ];

  function card(side, i) {
    const isChanged = round[side][i] !== round.base[i];
    const el = group(
      { class: `merge-card is-${side} ${isChanged ? 'is-changed' : ''}` },
      shape('rect', { width: WIDTH, height: ROW.height, class: 'tag-paper' }),
      label(round[side][i], WIDTH / 2, ROW.height / 2 + 4.5, { class: `s-ink ${isChanged ? 'is-strong' : ''}` })
    );
    const home = [COLUMN[side], rowY(i)];
    const me = sprite(el, ...home);
    asButton(el, `Take ${side === 'mine' ? 'your' : 'their'} line: ${round[side][i]}${isChanged ? ', changed' : ', not changed'}`, () => take(side, i));
    el.dataset.key = `${side}-${i}`;
    onDrag(stage, el, {
      start: () => el.parentNode.append(el),
      move: ({ x, y }, { from }) => me.jump(home[0] + x - from.x, home[1] + y - from.y),
      end: ({ x }, { hasMoved }) => {
        const isOver = x > COLUMN.base - 14 && x < COLUMN.theirs + 14;
        if (!hasMoved || isOver) take(side, i);
        else me.to(...home, 200);
      },
    });
    return el;
  }

  function showMerge() {
    const all = takes();
    redraw(
      layer,
      ...heads(),
      ...round.base.flatMap((line, i) => {
        const isDone = result[i] !== undefined;
        const y = rowY(i);
        const middle = group(
          { transform: `translate(${COLUMN.base} ${y})`, class: `merge-card ${isDone ? `is-${result[i]} is-taken` : ''} ${all[i].take === 'conflict' && !isDone ? 'is-conflict' : ''}` },
          shape('rect', { width: WIDTH, height: ROW.height, class: 'tag-paper' }),
          label(isDone ? round[result[i]][i] : line, WIDTH / 2, ROW.height / 2 + 4.5, { class: `s-ink ${isDone && result[i] !== 'base' ? 'is-strong' : ''}` }),
          isDone ? shape('circle', { cx: WIDTH - 2, cy: 2, r: 6, class: 's-wax-edge' }) : null
        );
        if (isDone) return [group({ class: 'is-left-out' }, ...['mine', 'theirs'].map((side) => group({ transform: `translate(${COLUMN[side]} ${y})` }, shape('rect', { width: WIDTH, height: ROW.height, class: 'memory-slot' }))) ), middle];
        return [shape('path', { d: `M${COLUMN.mine + WIDTH} ${y + 19}h9M${COLUMN.theirs} ${y + 19}h-9`, class: 'chart-axis' }), middle, card('mine', i), card('theirs', i)];
      }),
      ...(round.notes
        ? ['mine', 'theirs'].map((side) =>
            group(
              { transform: `translate(${side === 'mine' ? 10 : 188} 212)` },
              shape('rect', { width: 162, height: 104, class: 'tool-page' }),
              label(side === 'mine' ? 'your message' : 'their message', 10, 18, { class: 's-ink is-small', 'text-anchor': 'start' }),
              ...round.notes[side].map((text, row) => label(text, 10, 39 + row * 17, { class: 's-ink', 'text-anchor': 'start' }))
            )
          )
        : [])
    );
  }

  function take(side, i) {
    const { take: right } = takes()[i];
    const task = room.task();
    const who = side === 'mine' ? 'You' : 'They';
    if (right === 'conflict' && side !== round.right) {
      room.sound('crack');
      showMerge();
      room.say('Read both messages. The $40 was only meant for one day, and taking it would undo a decision.', 'is-bad');
      return;
    }
    if (right !== 'conflict' && right !== side && right !== 'both') {
      room.sound('crack');
      showMerge();
      room.say(`${who} never changed this line. Taking it would throw away the other side’s change.`, 'is-bad');
      return;
    }
    result[i] = side;
    room.sound('select');
    showMerge();
    const left = round.base.length - result.filter((one) => one !== undefined).length;
    if (!left) {
      if (task === 0) {
        room.say('That’s all Git does. It compares each side with the version where both began, and takes whatever changed. If nobody or both made the same change, there’s nothing to decide.', 'is-good');
        room.reach(0);
      } else {
        room.say('Git could merge every line except one. For that one, the messages told you why each side had changed it. That’s why the “why” belongs in a commit message.', 'is-good');
        room.reach(1);
      }
    } else if (right === 'conflict') room.say('Yours stays, since it was a decision and theirs was a one-day test. Now the rest.');
    else if (right === 'both') room.say(`Both sides made the same change, so there’s nothing to argue about. ${left} to go.`);
    else room.say(`${who} changed it, and the other side didn’t. So this one counts. ${left} to go.`);
  }

  function startRound(next) {
    round = next;
    result = takes().map(({ take: side }) => (side === 'same' ? 'base' : undefined));
    showMerge();
  }

  /* ---------- Merged without a conflict ---------- */
  let at = -1;
  let hasStopped = false;
  let isFixed = false;
  let isBusy = false;

  function showFile() {
    stage.setAttribute('aria-label', 'The merged file, and a lamp that shows which line is running');
    redraw(
      layer,
      label('merged, no conflict', 180, 24, { class: 's-small' }),
      ...FILE.map(({ text, from, fixed }, i) => {
        const y = 40 + i * 39;
        const isBad = hasStopped && i === BROKEN && !isFixed;
        const el = group(
          { class: `merge-card ${from ? `is-${from} is-changed` : ''}` },
          shape('rect', { x: 40, y, width: 236, height: 33, class: `tag-paper ${isBad ? 'is-torn' : i === at ? 'is-lit' : ''}` }),
          label((isFixed && fixed) || text, text.startsWith(' ') ? 66 : 50, y + 21, { class: `s-ink ${isBad ? 'is-strong' : ''}`, 'text-anchor': 'start' })
        );
        onTap(el, `Line ${i + 1}: ${text}`, () => repair(i));
        el.dataset.key = `line-${i}`;
        return group({}, el, label(from ? { mine: 'yours', theirs: 'theirs' }[from] : '', 284, y + 21, { class: 's-tiny', 'text-anchor': 'start' }), i === at ? shape('circle', { cx: 22, cy: y + 16, r: 8, class: `answer-lamp ${isBad ? 'is-no' : 'is-yes'}` }) : null);
      }),
      label(hasStopped && !isFixed ? 'costOf is not defined' : '', 158, 304, { class: 's-label is-alarm' })
    );
  }

  async function runFile() {
    if (isBusy) return;
    isBusy = true;
    hasStopped = false;
    for (at = 0; at < FILE.length; at += 1) {
      if (at === BROKEN && !isFixed) break;
      showFile();
      room.sound('tick');
      await pause(260);
    }
    hasStopped = !isFixed;
    at = Math.min(at, FILE.length - 1);
    showFile();
    isBusy = false;
    if (hasStopped) {
      room.sound('crack');
      room.say('Git saw two changes in different places and took both. But you renamed costOf to priceOf, and they added a line with the old name. Tap the line to repair it.', 'is-bad');
    } else {
      room.say('Now it works. Neither branch was wrong, and there was no conflict. Only running the merged code could show it. That’s why the tests have to run again after a merge.', 'is-good');
      room.reach(2);
    }
  }

  function repair(i) {
    if (isFixed || isBusy) return;
    if (!hasStopped) room.say('Which line is it? Run the tests on the merged code first.');
    else if (i !== BROKEN) room.say('This line is fine. The lamp stopped at another one.');
    else {
      isFixed = true;
      room.sound('select');
      showFile();
      room.say('The line uses the new name now. Run the tests again.');
    }
  }

  room.onTask = (task) => {
    if (task === 1) {
      startRound(ROUNDS[1]);
      room.say('One line was changed on both sides, and differently. That’s a conflict, and Git can’t decide it. The two commit messages can help you.');
    } else {
      showFile();
      room.bench.buttons([['Run the tests', runFile, 'is-main']]);
      room.say('Both branches passed their tests, and Git merged them without a conflict. Does the result work?');
    }
  };

  startRound(ROUNDS[0]);
  room.say('For each line, drag the side that changed it into the middle. Compare it with where both began. One line is settled already: nobody touched it.');
}

export const threewayLab = {
  title: 'Two Branches, One File',
  invite: 'Merge two people’s work line by line, the way Git does, and find the mistake that it can’t see.',
  emblem: () =>
    group(
      {},
      shape('path', { d: 'M-46 -30C-10 -30 -20 0 10 0M-46 30C-10 30 -20 0 10 0H50', class: 'wire' }),
      ...[[-46, -30], [-46, 30], [50, 0]].map(([x, y]) => shape('circle', { cx: x, cy: y, r: 10, class: 'tool-brass' })),
      shape('circle', { cx: 8, r: 13, class: 's-wax-edge' })
    ),
  goals: ['Merge the two branches: take each line from the side that changed it.', 'Settle the conflict, and merge the rest.', 'No conflict, and still broken. Find the line and repair it.'],
  build,
};
