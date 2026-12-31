/** Modern AI, lesson 7: cut a handbook into pieces, see what each question finds, and set a threshold. */
import { cutIntoPieces, rankPieces } from './ai-engine.mjs?v=1';
import { HANDBOOK } from './ai-numbers.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=2';
import { asButton, asSlider, backRoom, clamp, group, label, makeStage, onDrag, shape } from './lab-scene.mjs?v=2';

const LINES = HANDBOOK.lines;
const TOP = 30;
const LINE = 24;
const GAP = 5;
const HEIGHT = 332;
const LONGEST = 3;
/** The lines each question needs, counted from 1. The last three questions have no answer in the handbook. */
const NEEDS = [[3, 4], [5, 6], [7, 9]];
const SHORT = ['Return boots?', 'Refund: when?', 'Water damage?'];
const MISSING = [
  'It found one of the two rules on returns and missed the other. Boots made to measure would be a problem.',
  'It found where the money goes, or when it comes, but not both. “It arrives” makes no sense on its own.',
  'It found the warranty, but not the line that rules out water damage.',
];
const FULL = [
  'Both rules on returns are in there.',
  'It says where the money goes and when it arrives.',
  'It has the warranty and what isn’t covered.',
];
const edgeY = (line) => TOP + line * LINE;

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A handbook with ten lines, cut into pieces' });
  const page = group({});
  const hands = group({});
  const rows = group({});
  stage.append(backRoom({ height: HEIGHT, light: [150, 150, 230] }), page, hands, rows);
  room.stage.append(stage);

  let cuts = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  let question = 1;
  let threshold = 0.45;
  const pieces = () => cutIntoPieces([...cuts], LINES.length);
  const best = (q) => rankPieces(HANDBOOK, q, pieces())[0];
  const isWhole = (q) => {
    const { from, to } = best(q);
    return from <= NEEDS[q][0] && to >= NEEDS[q][1];
  };
  const isShort = ({ from, to }) => to - from < LONGEST;

  function showPage() {
    const ranked = rankPieces(HANDBOOK, question, pieces());
    const [first] = ranked;
    redraw(
      page,
      ...NEEDS.map((_, q) => group({ transform: `translate(${18 + q * 114} 16)` }, shape('circle', { r: 6, class: isWhole(q) ? 'order-dot' : 'memory-slot' }), label(SHORT[q], 11, 4, { class: `s-tiny ${q === question ? 'is-lit' : ''}`, 'text-anchor': 'start' }))),
      ...ranked.map((piece) => {
        const [y, height] = [edgeY(piece.from - 1) + GAP / 2, (piece.to - piece.from + 1) * LINE - GAP];
        const isBest = piece === first;
        return group(
          {},
          shape('rect', { x: 8, y, width: 290, height, class: `tag-paper ${isBest ? 'is-lit' : ''}` }),
          shape('rect', { x: 304, y: y + height / 2 - 8, width: 48, height: 16, class: 'tool-page' }),
          shape('rect', { x: 304, y: y + height / 2 - 8, width: Math.max(2, piece.close * 48), height: 16, class: isBest ? 'chance-bar is-lit' : 'chance-bar' }),
          label(piece.close.toFixed(2), 328, y + height / 2 + 4, { class: 's-ink is-small' })
        );
      }),
      ...LINES.map((text, i) => label(text, 16, edgeY(i) + LINE / 2 + 4.5, { class: 's-line', 'text-anchor': 'start' }))
    );
  }

  /** Between every two lines there is a place for a cut. */
  function showHands() {
    redraw(
      hands,
      ...LINES.slice(1).map((_, i) => {
        const line = i + 1;
        const el = asButton(group({ transform: `translate(0 ${edgeY(line)})`, class: `cut-place ${cuts.has(line) ? 'is-cut' : ''}` }, shape('path', { d: 'M10 0H294', class: 'cut-line' }), shape('circle', { cx: 10, r: 4.5, class: 'tool-brass' })), `${cuts.has(line) ? 'Remove the cut' : 'Cut'} after line ${line}`, () => {
          toggle(line);
          afterCut();
        });
        el.dataset.key = `cut-${line}`;
        return el;
      })
    );
  }

  const toggle = (line) => (cuts.has(line) ? cuts.delete(line) : cuts.add(line));

  function afterCut() {
    room.sound('tick');
    showPage();
    showHands();
    judge();
  }

  function judge() {
    const piece = best(question);
    const range = piece.from === piece.to ? `line ${piece.from}` : `lines ${piece.from} to ${piece.to}`;
    const long = pieces().some((one) => !isShort(one));
    if (room.task() === 0) {
      if (isWhole(1) && isShort(best(1))) {
        room.reach(0);
        room.say(`The closest piece is now ${range}. ${FULL[1]} Together, the two sentences explain each other.`, 'is-good');
      } else if (isWhole(1)) room.say('The answer is in there, but so is a lot of other text. Keep pieces to three lines at most.', 'is-bad');
      else room.say(`The question finds ${range}. ${MISSING[1]}`, 'is-bad');
      return;
    }
    const good = NEEDS.filter((_, q) => isWhole(q)).length;
    if (good === 3 && !long) {
      room.reach(1);
      room.say('All three questions find a whole answer. You cut where the topic changes, and that’s where a heading would be.', 'is-good');
    } else if (!isWhole(question)) room.say(`The closest piece is ${range}. ${MISSING[question]}`, 'is-bad');
    else if (good === 3) room.say('All three find an answer, but one piece is longer than three lines. Cut it where the topic changes.');
    else room.say(`The closest piece is ${range}. ${FULL[question]} ${good} of 3 questions work. Look at another one.`);
  }

  // One finger for the whole page: tap between two lines to cut or join, or slide a cut up and down.
  const paper = shape('rect', { x: 0, y: TOP, width: 300, height: LINE * LINES.length, fill: 'transparent' });
  let held = null;
  let isNew = false;
  const nearest = ({ y }) => clamp(Math.round((y - TOP) / LINE), 1, LINES.length - 1);
  onDrag(stage, paper, {
    start: (at) => {
      held = nearest(at);
      isNew = !cuts.has(held);
      cuts.add(held);
      showPage();
      showHands();
    },
    move: (at) => {
      const line = nearest(at);
      if (line === held || cuts.has(line)) return;
      cuts.delete(held);
      cuts.add(line);
      held = line;
      isNew = true;
      showPage();
      showHands();
    },
    end: () => {
      if (!isNew) cuts.delete(held);
      afterCut();
    },
  });

  /* Task 3: everything the handbook can and can't answer. */
  const LEFT = 20;
  const WIDE = 320;
  const barX = (value) => LEFT + ((value - 0.4) / 0.5) * WIDE;
  const line = group({}, shape('rect', { x: -22, y: 20, width: 44, height: 300, fill: 'transparent' }), shape('path', { d: 'M0 34V312', class: 'cut-line' }), shape('path', { d: 'M-15 20h30v14l-15 12l-15 -12z', class: 'tool-brass' }));
  const found = HANDBOOK.questions.map(() => 0);

  function showRows() {
    redraw(
      rows,
      label('Closest piece for each question', LEFT, 15, { class: 's-tiny', 'text-anchor': 'start' }),
      ...HANDBOOK.questions.flatMap((text, q) => {
        const y = 54 + q * 44;
        const isIn = found[q] >= threshold;
        return [
          label(text, LEFT, y + 6, { class: `s-line is-light ${isIn ? '' : 'is-dim'}`, 'text-anchor': 'start' }),
          shape('rect', { x: LEFT, y: y + 12, width: WIDE, height: 14, class: 't-head' }),
          shape('rect', { x: LEFT, y: y + 12, width: barX(found[q]) - LEFT, height: 14, class: isIn ? 'chance-bar' : 'chance-bar is-dim' }),
          label(found[q].toFixed(2), barX(found[q]) - 18, y + 23, { class: 's-ink is-small' }),
        ];
      }),
      line
    );
    line.setAttribute('transform', `translate(${barX(threshold)} 0)`);
    setLine(threshold);
  }

  function setThreshold(value) {
    threshold = clamp(Math.round(value * 100) / 100, 0.4, 0.9);
    showRows();
    const [kept, turned] = [found.slice(0, 3).filter((close) => close >= threshold).length, found.slice(3).filter((close) => close < threshold).length];
    if (kept === 3 && turned === 3) {
      if (!room.isMet(2)) room.sound('seal');
      room.reach(2);
      room.say(`At ${threshold.toFixed(2)}, the three real questions get their notes. For the others, the app says “Our notes don’t cover that” and doesn’t even call the model.`, 'is-good');
    } else if (turned < 3) room.say(`${3 - turned} of the questions without an answer still get a note, just because it’s the closest one. The model may build an answer from it.`, 'is-bad');
    else room.say(`Now ${3 - kept} of the questions that do have an answer get turned away. That’s too strict.`, 'is-bad');
  }
  onDrag(stage, line, { move: ({ x }) => setThreshold(0.4 + ((x - LEFT) / WIDE) * 0.5) });
  const setLine = asSlider(line, { name: 'Threshold', min: 0.4, max: 0.9, step: 0.01, read: (value) => value.toFixed(2), change: setThreshold });

  const ask = room.bench.choice({
    name: 'Question', options: SHORT.map((text, q) => [String(q), text]), value: '1',
    pick: (value) => {
      question = Number(value);
      showPage();
      judge();
    },
  });
  ask.el.querySelector('.room-choice')?.classList.add('is-wrapped');

  room.onTask = (task) => {
    const isPage = task < 2;
    for (const part of [page, hands, paper]) part.setAttribute('display', isPage ? 'inline' : 'none');
    rows.setAttribute('display', isPage ? 'none' : 'inline');
    ask.el.hidden = task !== 1;
    if (isPage) {
      showPage();
      showHands();
    } else {
      HANDBOOK.questions.forEach((_, q) => (found[q] = best(q).close));
      showRows();
    }
    if (task === 0) room.say('“How long does a refund take to arrive?” Every line is a piece of its own, and the closest one is lit. It isn’t enough. Tap a cut to remove it, or slide it.');
    if (task === 1) room.say('Now switch between the questions. The lamps at the top show which of them find a whole answer.');
    if (task === 2) room.say('Three more questions, and the handbook answers none of them. A search still returns its closest piece. Drag the line to where a match is no longer good enough.');
  };
  stage.insertBefore(paper, hands);
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('rect', { x: -34, y: -42, width: 68, height: 32, class: 'tag-paper' }), shape('rect', { x: -34, y: -2, width: 68, height: 20, class: 'tag-paper is-lit' }), shape('rect', { x: -34, y: 26, width: 68, height: 18, class: 'tag-paper' }), shape('path', { d: 'M-24 -32h48M-24 -22h38M-24 8h46M-24 35h36', class: 'tool-lines' }), shape('path', { d: 'M-46 -6H46M-46 22H46', class: 'cut-line' }));

export const notesLab = {
  title: 'Cut the handbook',
  invite: 'You hold the scissors. Cut a handbook into pieces, watch which piece each question finds, and decide when none is good enough.',
  emblem,
  goals: ['Cut so that the refund question finds its whole answer', 'Cut so that all three questions do, three lines at most', 'Set a threshold that turns away what the notes don’t cover'],
  build,
};
