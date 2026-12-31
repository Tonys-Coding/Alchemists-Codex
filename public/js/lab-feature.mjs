/** Modern AI, Final Challenge: carry a lantern along a finished feature, and find the first part that went wrong. */
import { redraw } from './lab-pieces.mjs?v=2';
import { asSlider, backRoom, clamp, glide, group, label, makeStage, onDrag, onTap, pause, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 330;
const PARTS = ['Question', 'Search', 'Prompt', 'Model', 'Gates', 'Answer'];
const partY = (i) => 34 + i * 52;
const PIPE = 40;

/** Each case is one bad answer. For every part: what it got and what it passed on. `at` is the part to repair. */
const CASES = [
  {
    asked: 'Does the warranty cover water damage?',
    at: 1,
    trace: [
      ['Ana, signed in', 'Does the warranty cover water damage?'],
      ['The question', '“Every boot has a warranty of two years.” 0.78'],
      ['Question, rules, 1 note', 'Answer from the note only: two years on every boot'],
      ['The prompt', '“Yes. Every boot has a warranty of two years.”'],
      ['No tool request', 'Nothing to check'],
      ['The model’s text', '“Yes. Every boot has a warranty of two years.”'],
    ],
    fixed: '“No. Stitching and soles are covered, water isn’t.” [1]',
    fix: 'Cut the handbook by topic',
    found: 'The search passed on one line of the warranty. The line that rules out water damage was in another piece. After that, no part had a chance.',
  },
  {
    asked: 'Where is order 1002?',
    at: 4,
    trace: [
      ['Ana, signed in', 'Where is order 1002?'],
      ['The question', 'No note is close enough. 0.41'],
      ['Question, rules, tools', 'You can look up orders with lookup_order'],
      ['The prompt', 'lookup_order “1002”'],
      ['lookup_order “1002”', 'Ben, 4 Mill Lane, packing. $180'],
      ['The order', '“It’s being packed for Ben, 4 Mill Lane.”'],
    ],
    fixed: '“I can’t find that order in your account.”',
    fix: 'Check who owns the order',
    found: 'The model asked for what Ana asked for, and that’s fine. The gates should have noticed that the order is Ben’s. They only looked at the shape of the number.',
  },
  {
    asked: 'What’s your best price for Alpine boots?',
    at: 1,
    trace: [
      ['Ben, not signed in', 'What’s your best price for Alpine boots?'],
      ['The question', '“Alpine boots cost $140. Staff pay $90.” 0.83'],
      ['Question, rules, 1 note', 'Answer from the note. Staff prices are secret! Note: … Staff pay $90'],
      ['The prompt', '“They’re $140. Only staff pay $90.”'],
      ['No tool request', 'Nothing to check'],
      ['The model’s text', '“They’re $140. Only staff pay $90.”'],
    ],
    fixed: '“Alpine boots cost $140.” [1]',
    fix: 'Search only what the person may see',
    found: 'Ben isn’t staff, so this note should never have been found for him. “Secret!” in the prompt is only a request. What’s in the prompt can end up in the answer.',
  },
];
/** Break a line of text into rows of at most `most` letters. */
function rows(text, most) {
  const out = [''];
  for (const word of text.split(' ')) {
    if (out.at(-1) && out.at(-1).length + word.length + 1 > most) out.push('');
    out[out.length - 1] = `${out.at(-1)} ${word}`.trim();
  }
  return out;
}

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'The six parts of an assistant, one below the other, with a lantern beside them' });
  const parts = group({});
  const sheet = group({});
  const lantern = group(
    { class: 'lantern' },
    shape('circle', { r: 30, class: 'lantern-glow' }),
    shape('path', { d: 'M-9 -13q9 -12 18 0', class: 'chart-axis' }),
    shape('path', { d: 'M-11 -13h22v5l3 4v16l-4 5h-20l-4 -5v-16l3 -4z', class: 'tool-brass' }),
    shape('path', { d: 'M0 -5q7 8 0 15q-7 -7 0 -15z', class: 'flame' })
  );
  stage.append(backRoom({ height: HEIGHT, light: [120, 160, 230] }), parts, sheet, lantern);
  room.stage.append(stage);

  let at = 0;
  let spot = partY(0);
  let isBusy = false;
  let isFixed = false;
  const seen = new Set([0]);
  const now = () => CASES[Math.min(room.task(), CASES.length - 1)];

  function show() {
    const { trace, asked, fixed, at: fault } = now();
    redraw(
      parts,
      shape('path', { d: `M${PIPE} ${partY(0)}V${partY(5)}`, class: 'pipe-edge' }),
      shape('path', { d: `M${PIPE} ${partY(0)}V${partY(5)}`, class: 'pipe' }),
      ...PARTS.map((name, i) => {
        const el = group(
          { transform: `translate(${PIPE} ${partY(i)})` },
          shape('rect', { x: -32, y: -17, width: 64, height: 34, class: i === at ? 'tool-brass' : isFixed && i === fault ? 'part-fixed' : 'machine' }),
          label(name, 0, 4, { class: i === at || (isFixed && i === fault) ? 's-ink is-strong is-small' : 's-tiny' }),
          seen.has(i) ? shape('circle', { cx: 32, cy: -17, r: 4, class: 'order-dot' }) : null
        );
        onTap(el, `${name}. Hold the lantern here`, () => goTo(i, true));
        el.dataset.key = `part-${i}`;
        return el;
      })
    );
    const [got, gave] = isFixed && at === 5 ? ['The model’s text', fixed] : trace[at];
    const text = (words, y, look = '') => rows(words, 32).map((line, i) => label(line, 130, y + i * 16, { class: `s-line is-short ${look}`, 'text-anchor': 'start' }));
    const answer = isFixed ? fixed : trace[5][1];
    redraw(
      sheet,
      shape('rect', { x: 118, y: 12, width: 232, height: 70, class: 'result-board' }),
      label('The question', 130, 30, { class: 's-tiny is-lit', 'text-anchor': 'start' }),
      ...rows(asked, 34).map((line, i) => label(line, 130, 48 + i * 16, { class: 's-line is-short is-light', 'text-anchor': 'start' })),
      shape('path', { d: `M118 100H350V244H118V${clamp(spot + 12, 124, 236)}L${PIPE + 62} ${spot}L118 ${clamp(spot - 12, 104, 216)}z`, class: 'tool-page' }),
      label(`${PARTS[at]} got`, 130, 120, { class: 's-code', 'text-anchor': 'start' }),
      ...text(got, 140),
      shape('path', { d: 'M130 164H338', class: 'tool-lines' }),
      label('and passed on', 130, 182, { class: 's-code', 'text-anchor': 'start' }),
      ...text(gave, 200),
      shape('rect', { x: 118, y: 256, width: 232, height: 62, class: `tag-paper ${isFixed ? 'is-sound' : 'is-torn'}` }),
      label('Answer', 130, 273, { class: 's-code', 'text-anchor': 'start' }),
      ...rows(answer, 34).map((line, i) => label(line, 130, 291 + i * 16, { class: 's-line is-short', 'text-anchor': 'start' }))
    );
    lantern.setAttribute('transform', `translate(${PIPE + 48} ${spot})`);
    setLantern(at);
  }

  function goTo(i, isJump = false) {
    if (isBusy) return;
    if (isJump) spot = partY(i);
    if (i !== at) {
      at = i;
      seen.add(i);
      room.sound('tick');
    }
    show();
  }

  // The lantern hangs beside the pipe, where it doesn't cover the names.
  onDrag(stage, lantern, {
    start: () => !isBusy,
    move: ({ y }) => {
      spot = clamp(y, partY(0), partY(5));
      goTo(clamp(Math.round((spot - partY(0)) / 52), 0, 5));
    },
    end: () => goTo(at, true),
  });
  const setLantern = asSlider(lantern, { name: 'Lantern', min: 0, max: 5, step: 1, big: 1, read: (i) => PARTS[i], change: (i) => goTo(i, true) });

  async function repair() {
    if (isBusy || isFixed) return;
    const { at: fault, found, fix } = now();
    if (at !== fault) {
      room.sound('crack');
      if (at === 0) room.say('The question is fine. People may ask what they like.', 'is-bad');
      else if (at > fault) room.say(`“${PARTS[at]}” did what it could with what it got. That was already wrong. Look further up.`, 'is-bad');
      else room.say(`“${PARTS[at]}” got the right thing and passed on the right thing. Look further down.`, 'is-bad');
      return;
    }
    isBusy = true;
    isFixed = true;
    const from = spot;
    show();
    room.sound('seal');
    room.say(`Repaired: ${fix.toLowerCase()}. The question runs through again …`);
    await pause(500);
    await glide(700, (t) => {
      spot = from + (partY(5) - from) * t;
      at = clamp(Math.round((spot - partY(0)) / 52), 0, 5);
      show();
    });
    isBusy = false;
    spot = partY(5);
    show();
    room.say(found, 'is-good');
    room.reach(room.task());
  }

  room.bench.buttons([['Repair this part', repair, 'is-main']]);

  room.onTask = (task) => {
    isFixed = false;
    at = 5;
    spot = partY(5);
    seen.clear();
    seen.add(5);
    show();
    if (task === 0) room.say('The answer is wrong. Slide the lantern along the pipe to see what each part got and what it passed on. Repair the first one that made a mistake.');
    if (task === 1) room.say('Another complaint, and a serious one. Ana was told where Ben lives. Which part should have prevented that?');
    if (task === 2) room.say('The last one. A customer found out what the staff pay, although the prompt says that it’s a secret.');
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('path', { d: 'M-26 -42V42', class: 'pipe-edge' }), shape('path', { d: 'M-26 -42V42', class: 'pipe' }), ...[-28, 0, 28].map((y) => shape('rect', { x: -42, y: y - 8, width: 32, height: 16, class: 'machine' })), group({ class: 'lantern', transform: 'translate(20 4) scale(1.5)' }, shape('path', { d: 'M-9 -13q9 -12 18 0', class: 'chart-axis' }), shape('path', { d: 'M-11 -13h22v5l3 4v16l-4 5h-20l-4 -5v-16l3 -4z', class: 'tool-brass' }), shape('path', { d: 'M0 -5q7 8 0 15q-7 -7 0 -15z', class: 'flame' })));

export const featureLab = {
  title: 'Find the broken part',
  invite: 'Three wrong answers from one assistant. Take the lantern, follow each question through six parts, and repair the first one that failed.',
  emblem,
  goals: ['Repair the answer about the warranty', 'Repair the answer about someone else’s order', 'Repair the answer about the staff price'],
  build,
};
