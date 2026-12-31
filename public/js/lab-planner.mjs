/** Databases, lesson 8: which route costs less, how many pages an index really saves, and what old statistics do. */
import { indexCost, pagesTouched, planQuery, SCAN_COST, TABLE } from './database-engine.mjs?v=2';
import { showIf } from './lab-pieces.mjs?v=1';
import { asSlider, backRoom, clamp, glide, group, label, makeStage, onDrag, shape, shuffled } from './lab-scene.mjs?v=1';

const TILES = 120;
const CHART = { left: 44, right: 348, top: 152, bottom: 278 };
const TOP_COST = 34_000;
const LOWEST = -3; // 0.001 %
const share = (t) => 10 ** (LOWEST + (2 - LOWEST) * t); // 0 to 1 becomes 0.001 % to 100 %
const placeOf = (percent) => (Math.log10(percent) - LOWEST) / (2 - LOWEST);
const xOf = (t) => CHART.left + (CHART.right - CHART.left) * t;
const yOf = (cost) => CHART.bottom - ((CHART.bottom - CHART.top) * Math.min(cost, TOP_COST)) / TOP_COST;
const rowsOf = (percent) => Math.max(1, Math.round((TABLE.rows * percent) / 100));
const count = (n) => Math.round(n).toLocaleString('en-US');
const percentText = (percent) => `${percent < 0.1 ? percent.toFixed(3) : percent < 10 ? percent.toFixed(1) : Math.round(percent)}%`;
/** The share of rows at which both routes cost the same. */
const TURN = (() => {
  let percent = 1;
  while (indexCost(rowsOf(percent)) < SCAN_COST) percent += 0.1;
  return percent;
})();

function build(room) {
  const stage = makeStage({ height: 322, name: 'The pages of a table, and the cost of two ways to read them' });
  const tiles = Array.from({ length: TILES }, (_, i) => shape('rect', { x: 14 + (i % 24) * 13.9, y: 34 + Math.floor(i / 24) * 13.9, width: 12, height: 12, class: 'page-tile' }));
  // Matching rows are scattered, so the pages light up in no particular order.
  const scattered = shuffled(tiles);
  const tileText = label('', 14, 22, { class: 's-small', 'text-anchor': 'start' });
  const curves = group({});
  const points = (isIndex, to) => Array.from({ length: 61 }, (_, i) => (i / 60) * to).map((t) => `${xOf(t).toFixed(1)} ${yOf(isIndex ? indexCost(rowsOf(share(t))) : SCAN_COST).toFixed(1)}`).join('L');
  const scanLine = shape('path', { class: 'cost-line is-scan' });
  const indexLine = shape('path', { class: 'cost-line is-index' });
  const scanName = label('Full scan', 0, 0, { class: 's-small' });
  const indexName = label('Index', 0, 0, { class: 's-small' });
  curves.append(scanLine, indexLine, scanName, indexName);
  const rule = shape('path', { class: 'cost-rule' });
  const grip = group({}, shape('rect', { x: -22, y: -22, width: 44, height: 44, fill: 'transparent' }), shape('path', { d: 'M0 -14l11 11v13h-22v-13z', class: 'tool-brass' }));
  const oldLine = shape('path', { class: 'cost-rule is-old' });
  const oldName = label('the statistics', 0, 0, { class: 's-tiny is-lit' });
  const old = group({}, oldLine, oldName);
  stage.append(
    backRoom({ height: 322, light: [180, 80, 210] }),
    tileText,
    ...tiles,
    shape('path', { d: `M${CHART.left} ${CHART.top - 8}V${CHART.bottom}H${CHART.right}`, class: 'chart-axis' }),
    label('cost', 38, CHART.top + 2, { class: 's-tiny', 'text-anchor': 'end' }),
    ...[0.001, 0.01, 0.1, 1, 10, 100].map((percent) => label(`${percent}%`, Math.min(xOf(placeOf(percent)), 342), CHART.bottom + 15, { class: 's-tiny' })),
    label('Share of rows that match', (CHART.left + CHART.right) / 2, 316, { class: 's-tiny' }),
    curves,
    old,
    rule,
    grip
  );
  room.stage.append(stage);

  let percent = 0.01;
  let known = 0.1; // what the statistics say, in the last task
  let isBusy = false;

  const [checkButton] = room.bench.buttons([['Check my guess', check, 'is-main']]);
  const board = room.bench.part('room-balance');
  board.innerHTML = '<p><span>Full scan</span><strong></strong><small></small></p><p><span>Index</span><strong></strong><small></small></p>';
  const [scanBox, indexBox] = board.children;
  const [refresh] = room.bench.buttons([['Update the statistics', analyze, 'is-main']]);

  const said = asSlider(grip, { name: 'Share of rows that match', min: 0, max: 100, step: 1, big: 5, read: () => percentText(percent), change: (value) => move(share(value / 100), true) });
  onDrag(stage, grip, {
    start: () => !isBusy,
    move: ({ x }) => move(share(clamp((x - CHART.left) / (CHART.right - CHART.left), 0, 1))),
    end: () => settle(),
  });

  function drawCurves(to = 1) {
    scanLine.setAttribute('d', `M${points(false, to)}`);
    indexLine.setAttribute('d', `M${points(true, to)}`);
    scanName.setAttribute('transform', `translate(${xOf(0.13)} ${yOf(SCAN_COST) - 7})`);
    indexName.setAttribute('transform', `translate(${xOf(0.6)} ${CHART.bottom - 12})`);
  }

  function show() {
    const matching = rowsOf(percent);
    const { usesIndex } = planQuery({ actual: matching, expected: room.task() === 2 ? rowsOf(known) : matching });
    const touched = pagesTouched(matching);
    const lit = Math.round((touched / TABLE.pages) * TILES) || 1;
    scattered.forEach((tile, i) => tile.classList.toggle('is-lit', i < lit));
    tileText.textContent = `${count(touched)} of ${count(TABLE.pages)} pages have a matching row`;
    const x = xOf(placeOf(percent));
    rule.setAttribute('d', `M${x.toFixed(1)} ${CHART.top - 8}V${CHART.bottom}`);
    grip.setAttribute('transform', `translate(${x.toFixed(1)} ${CHART.bottom + 4})`);
    said(Math.round(placeOf(percent) * 100));
    const oldX = xOf(placeOf(known));
    oldLine.setAttribute('d', `M${oldX.toFixed(1)} ${CHART.top - 8}V${CHART.bottom}`);
    oldName.setAttribute('transform', `translate(${Math.min(oldX, 306).toFixed(1)} ${CHART.top - 14})`);
    board.hidden = room.task() === 0 && !room.isMet(0);
    for (const [box, cost, isChosen] of [[scanBox, SCAN_COST, !usesIndex], [indexBox, indexCost(matching), usesIndex]]) {
      box.querySelector('strong').textContent = `Cost ${count(cost)}`;
      box.querySelector('small').textContent = isChosen ? 'Chosen' : 'Not chosen';
      box.classList.toggle('is-good', isChosen);
    }
  }

  function move(next, isKey = false) {
    if (isBusy) return;
    percent = clamp(next, 0.001, 100);
    show();
    if (isKey) settle();
  }

  /** The marker has come to rest. */
  function settle() {
    const matching = rowsOf(percent);
    if (room.task() === 0) {
      if (!room.isMet(0)) room.say(`Your guess is ${percentText(percent)}. That would be ${count(matching)} of a million rows.`);
      else describe();
      return;
    }
    if (room.task() === 1) {
      const part = pagesTouched(matching) / TABLE.pages;
      if (room.isMet(1)) {
        describe();
        return;
      }
      if (part < 0.9) room.say(`${percentText(percent)} of the rows are on ${Math.round(part * 100)}% of the pages. Go further.`);
      else if (percent > 12) room.say(`${percentText(percent)} of the rows are on ${Math.round(part * 100)}% of the pages. But far fewer rows are enough for that. Go back a little.`);
      else {
        room.reach(1);
        room.say(`Only ${percentText(percent)} of the rows, but they are on ${Math.round(part * 100)}% of the pages. Matching rows are scattered, and one on a page is enough to need it. An index is worth most when few rows match.`, 'is-good');
      }
      return;
    }
    describe();
  }

  function describe() {
    const matching = rowsOf(percent);
    const { usesIndex, isBest, realCost } = planQuery({ actual: matching, expected: room.task() === 2 ? rowsOf(known) : matching });
    if (room.task() !== 2) {
      room.say(`With ${count(matching)} matching rows, the ${usesIndex ? 'index' : 'full scan'} is cheaper.`);
      return;
    }
    if (isBest) room.say(`The statistics say ${percentText(known)}, and it’s really ${percentText(percent)}. The ${usesIndex ? 'index' : 'full scan'} is still the right choice. Change the data more.`);
    else {
      misled = true;
      refresh.parentElement.hidden = false;
      room.sound('crack');
      room.say(`The planner expected ${count(rowsOf(known))} rows and gets ${count(matching)}. It took the index for a cost of ${count(realCost)}, and the full scan would have been ${count(SCAN_COST)}. Its picture of the data is out of date. Update it.`, 'is-bad');
    }
  }

  async function check() {
    if (isBusy) return;
    isBusy = true;
    checkButton.parentElement.hidden = true;
    const guess = percent;
    showIf(curves, true);
    room.sound('scroll');
    await glide(1100, (t) => drawCurves(Math.max(0.02, t)));
    isBusy = false;
    room.reach(0);
    show();
    const isClose = guess > TURN / 1.6 && guess < TURN * 1.6;
    room.say(`The lines cross at about ${Math.round(TURN)}%. ${isClose ? 'You were close.' : guess < TURN ? 'Your guess was lower, and that makes sense: an index seems to be for a few rows.' : 'Your guess was higher.'} But PostgreSQL visits each page only once, however many matches are on it. So the index stays cheaper for a long time, if only a little.`, 'is-good');
  }

  let misled = false;
  function analyze() {
    known = percent;
    refresh.parentElement.hidden = true;
    room.sound('confirm');
    show();
    room.reach(2);
    room.say('Now the planner knows how many rows match, and it changes its mind by itself. The query is still the same. In a query with several joins, a wrong estimate can make the difference between seconds and hours.', 'is-good');
  }

  room.onTask = (task) => {
    checkButton.parentElement.hidden = task > 0;
    refresh.parentElement.hidden = true;
    showIf(curves, task > 0);
    showIf(old, task === 2);
    if (task) drawCurves();
    percent = task === 2 ? 0.1 : 0.01;
    show();
    if (task === 0) room.say('An index is cheaper when few rows match, and a full scan when many do. Where is the turning point? Drag the marker to your guess.');
    if (task === 1) room.say('Each square stands for about 70 pages. Find the smallest share of rows that needs nearly all pages, at least 90% of them.');
    if (task === 2) room.say('The statistics say that 0.1% of the rows match, and for now that’s true. Change the data: drag the marker far to the right. The statistics stay as they are.');
    misled = false;
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    shape('path', { d: 'M-40 -34V34H42', class: 'chart-axis' }),
    shape('path', { d: 'M-40 -8H42', class: 'cost-line is-scan' }),
    shape('path', { d: 'M-40 32C-10 30 0 18 10 8S30 -20 40 -34', class: 'cost-line is-index' })
  );

export const plannerLab = {
  title: 'Index or full scan?',
  invite: 'Guess where the planner changes its mind. See how many pages an index really saves. Then mislead the planner with old statistics.',
  emblem,
  goals: ['Guess the share of rows at which a full scan becomes cheaper', 'Find the smallest share of rows that needs 90% of the pages', 'Mislead the planner, then update its statistics'],
  build,
};
