/** The Brass Barkeeper, before its program runs: a gap that a small model fills by candlelight, and an edit that must fit in one place. */
import { CATALOG, NAME_PAGE, PRICE_LIST, RULE_PAGE, SURE, guessName, guessRule, linesOf, placesOf } from './code-engine.mjs?v=1';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, clamp, group, label, onDrag, set, shape } from './lab-scene.mjs?v=2';

const LETTER = 7.2; // how wide a letter of code is

/** A line of code. Spaces at its start move it to the right. */
export function codeText(text, x, y, look = '') {
  const indent = text.length - text.trimStart().length;
  return shape('text', { x: x + indent * LETTER, y, class: `brass-code ${look}` }, text.trimStart());
}

/* ---------- Tasks 1 and 2: what the model gets to see ---------- */

const LEFT = 36;
const WIDE = 288;

/** A candle on a brass arm. Seen from the right, it's the other way round. */
function candle(isRight) {
  return group(
    { class: 'brass-candle' },
    shape('rect', { x: -20, y: -24, width: 40, height: 46, class: 'brass-grasp' }),
    group(
      { transform: isRight ? 'scale(-1 1)' : 'scale(1 1)' },
      shape('circle', { cx: 6, cy: -8, r: 15, class: 'brass-halo' }),
      shape('path', { d: 'M-15 -7h5v17h-5z', class: 'brass-metal' }),
      shape('path', { d: 'M-10 3H14v4H-10z', class: 'brass-metal' }),
      shape('rect', { x: 2, y: -5, width: 8, height: 8, class: 'brass-tallow' }),
      shape('path', { d: 'M6 -20q6 8 0 14q-6 -6 0 -14z', class: 'flame' })
    )
  );
}

/** A page with a gap, and candles beside it. The model sees the lines they shine on. `tell` hears what it would write. */
function litPage(room, stage, { page, top, row, candles, guess, tagOf, tell }) {
  const lines = linesOf(page);
  const gap = lines.findIndex(({ text }) => text === null);
  const layer = group({});
  let y = top;
  const rows = lines.map(({ file, text, isFirst }, i) => {
    if (isFirst) {
      y += i ? 17 : 12;
      layer.append(label(file, LEFT + 2, y - 4, { class: 's-tiny is-lit', 'text-anchor': 'start' }));
    }
    const sheet = shape('rect', { x: LEFT, y, width: WIDE, height: row - 1, class: text === null ? 'brass-gap' : 'brass-line' });
    const words = text === null ? codeText(page.start, LEFT + 7, y + row / 2 + 4, 'is-now') : codeText(text, LEFT + 7, y + row / 2 + 4);
    layer.append(sheet, words);
    const place = { text, sheet, words, middle: y + row / 2, top: y };
    y += row;
    return place;
  });
  const start = LEFT + 7 + page.start.length * LETTER;
  const ghost = shape('text', { x: start, y: rows[gap].middle + 4, class: 'brass-code brass-ghost' });
  const end = shape('text', { y: rows[gap].middle + 4, class: 'brass-code is-now' }, page.end);
  const board = group({ transform: `translate(${LEFT} ${y + 21})` });
  layer.append(ghost, end, label('What the model would write', LEFT + 2, y + 15, { class: 's-tiny', 'text-anchor': 'start' }), board);
  stage.append(layer);

  const places = rows.map((_, i) => i).filter((i) => i !== gap);
  const nearest = (at) => places.reduce((best, i) => (Math.abs(rows[i].middle - at) < Math.abs(rows[best].middle - at) ? i : best));

  let hasMoved = false;
  const lights = candles.map((line, which) => {
    const me = Object.assign(sprite(candle(which === 1), which ? 340 : 20, rows[line].middle), { line });
    const name = candles.length === 1 ? 'The candle' : which ? 'The candle on the right' : 'The candle on the left';
    // The higher up, the larger the number, so that the arrow keys go the way the candle goes.
    const say = asSlider(me.el, {
      name,
      min: 0,
      max: places.length - 1,
      read: (value) => `shines on ${rows[places[places.length - 1 - value]].text.trim()}`,
      change: (value) => {
        me.line = places[places.length - 1 - value];
        me.to(me.x, rows[me.line].middle, 160);
        hasMoved = true;
        update();
      },
    });
    me.tell = () => say(places.length - 1 - places.indexOf(me.line));
    onDrag(stage, me.el, {
      move(at) {
        me.jump(me.x, clamp(at.y, rows[0].middle, rows.at(-1).middle));
        const line = nearest(at.y);
        if (line === me.line) return;
        me.line = line;
        hasMoved = true;
        update(true);
      },
      end() {
        me.to(me.x, rows[me.line].middle, 160);
        update();
      },
    });
    layer.append(me.el);
    return me;
  });

  /** A candle that only passes a line on its way doesn't count yet: then `isHeld` is true. */
  function update(isHeld = false) {
    const lit = [...new Set(lights.map(({ line }) => line))];
    rows.forEach(({ sheet, words }, i) => {
      if (i === gap) return;
      sheet.classList.toggle('is-lit', lit.includes(i));
      words.classList.toggle('is-lit', lit.includes(i));
    });
    for (const light of lights) light.tell();
    const guesses = guess(lit.map((i) => ({ text: rows[i].text, side: i < gap ? 'above' : 'below' })));
    const [best] = guesses;
    ghost.textContent = best.text;
    ghost.classList.toggle('is-sure', best.share >= SURE);
    end.setAttribute('x', start + best.text.length * LETTER);
    board.replaceChildren(
      ...guesses.slice(0, 4).map(({ text, share }, i) =>
        group(
          { transform: `translate(0 ${i * 25})` },
          shape('rect', { width: WIDE, height: 23, class: 'brass-plate' }),
          shape('rect', { y: 19, width: WIDE, height: 4, class: 'brass-groove' }),
          shape('rect', { y: 19, width: Math.max(1, share * WIDE), height: 4, class: text === page.right && share >= SURE ? 'brass-bar is-right' : 'brass-bar' }),
          codeText(text, 7, 14, 'is-now'),
          tagOf ? label(tagOf(text)[0], 118, 13.5, { class: `s-tiny brass-tag ${tagOf(text)[1]}`, 'text-anchor': 'start' }) : null,
          label(`${Math.round(share * 100)}%`, WIDE - 7, 14, { class: 's-small', 'text-anchor': 'end' })
        )
      )
    );
    tell({ lit, guesses, best, rows, isHeld, hasMoved });
  }
  return { layer, update };
}

const COMMENT = 2;
const RETURN = 5;

export function ruleScene(room, stage) {
  const { layer, update } = litPage(room, stage, {
    page: RULE_PAGE,
    top: 2,
    row: 17,
    candles: [0, 8],
    guess: guessRule,
    tell({ lit, guesses, best, rows, isHeld, hasMoved }) {
      const sees = (line) => lit.includes(line);
      const percent = Math.round(best.share * 100);
      const number = best.text.match(/\d+/)?.[0];
      if (sees(COMMENT) && sees(RETURN)) {
        room.say(`One line from above the gap, and one from below. “Every fifth” gives it the 5. And since “free” gets subtracted, it has to be a count. Now it’s ${percent}% sure, and right.`, 'is-good');
        if (!isHeld) room.reach(0);
      } else if (lit.length === 1) {
        room.say('Both candles shine on the same line, so the model sees no more than with one.');
      } else if (sees(COMMENT)) {
        const isTied = best.share - guesses[1].share < 0.02;
        room.say(`It has the number now. But is “free” a yes or no, or is it a count? ${isTied ? 'The first two guesses are equally likely.' : 'It can’t be sure.'} Where is “free” used?`);
      } else if (sees(RETURN)) {
        const from = lit.find((line) => line !== RETURN && new RegExp(`\\b(${number}|two)\\b`).test(rows[line].text));
        room.say(
          best.text === '0'
            ? 'It sees what “free” is for, but not the rule. So its guess is as simple as can be.'
            : `“free” gets subtracted, so it’s a count. But of every how many? The model can’t see the rule, so it takes ${from === undefined ? `${number}, the number it has read most often` : `the ${number} from “${rows[from].text.trim()}”`}.`
        );
      } else room.say(`${hasMoved ? 'Nothing it sees' : 'Drag the candles up and down. So far, nothing that it sees'} has to do with “free”. So it writes what often stands in such a place: “${best.text}”.`);
    },
  });
  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      update();
    },
    hide: () => showIf(layer, false),
  };
}

const TAGS = { yours: ['in your project', 'is-good'], none: ['doesn’t exist', 'is-bad'] };

export function nameScene(room, stage) {
  const { layer, update } = litPage(room, stage, {
    page: NAME_PAGE,
    top: 8,
    row: 23,
    candles: [3],
    guess: guessName,
    tagOf: (name) => TAGS[CATALOG[name] || 'none'] || [CATALOG[name], 'is-bad'],
    tell({ lit, best, rows, isHeld }) {
      if (best.text === NAME_PAGE.right) {
        room.say('Now it copies the real name. The model is no smarter than before. It just got to see the right line.', 'is-good');
        if (!isHeld) room.reach(1);
      } else if (rows[lit[0]].text.includes('-')) {
        room.say(`That package is real, but it has nothing to do with splitting. So the model makes up “${best.text}”.`);
      } else if (CATALOG[best.text]) {
        room.say(`“${best.text}” fits perfectly, and your project has never used it. Somebody noticed that models keep making up this name, and published it. Would you install that?`);
      } else room.say(`“${best.text}” sounds right, but there’s no such package. The name of the real one is on this page.`);
    },
  });
  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      update();
    },
    hide: () => showIf(layer, false),
  };
}

/* ---------- Task 3: an edit that fits only once ---------- */

const SHEET = { left: 30, top: 8, row: 17, width: 226 };
const TARGET = 5; // the price of a bowl
const HOME = [312, 284];

/** A stamp with the new price on its foot. */
const stampShape = () =>
  group(
    { class: 'brass-stamp' },
    shape('rect', { x: -34, y: -58, width: 68, height: 94, class: 'brass-grasp' }),
    shape('path', { d: 'M-9 -14C-5 -24 -15 -32 -15 -41a15 13 0 0 1 30 0C15 -32 5 -24 9 -14z', class: 'brass-knob' }),
    shape('rect', { x: -25, y: -14, width: 50, height: 11, rx: 2, class: 'brass-metal' }),
    shape('rect', { x: -28, y: -3, width: 56, height: 27, class: 'brass-foot' }),
    label('3 → 4', 0, 15.5, { class: 's-label is-inked' })
  );

export function editScene(room, stage) {
  const layer = group({});
  const lines = PRICE_LIST;
  const edge = (i) => SHEET.top + i * SHEET.row; // the upper edge of a line
  let [from, to] = [TARGET, TARGET];
  let changed = null;

  const sheet = group({});
  const others = group({});
  const frame = shape('rect', { x: SHEET.left - 3, width: SHEET.width + 6, class: 'brass-frame' });
  const count = group({ transform: 'translate(312 62)' }, shape('circle', { r: 30, class: 'brass-dial' }));
  const howMany = label('', 0, 3, { class: 's-big is-inked' });
  const unit = label('', 0, 16, { class: 's-tiny is-inked' });
  count.append(howMany, unit);
  const diff = group({});
  layer.append(shape('rect', { x: SHEET.left - 4, y: SHEET.top - 4, width: SHEET.width + 8, height: lines.length * SHEET.row + 8, class: 'brass-sheet' }), sheet, others, count, frame, diff);

  const jaw = (name, x) => {
    const el = group({ class: 'brass-jaw' }, shape('circle', { r: 20, class: 'brass-grasp' }), shape('circle', { r: 11, class: 'brass-knob' }), shape('path', { d: 'M-5 -2h10M-5 2h10', class: 'brass-ridge' }));
    const me = Object.assign(sprite(el, x, 0), { name });
    layer.append(el);
    return me;
  };
  const upper = jaw('The upper jaw', SHEET.left - 10);
  const lower = jaw('The lower jaw', SHEET.left + SHEET.width + 10);
  const last = lines.length - 1;
  const tellUpper = asSlider(upper.el, { name: 'The upper jaw', min: 0, max: last, read: (v) => `above ${lines[last - v]}`, change: (v) => clampTo(Math.min(last - v, to), to) });
  const tellLower = asSlider(lower.el, { name: 'The lower jaw', min: 0, max: last, read: (v) => `below ${lines[last - v]}`, change: (v) => clampTo(from, Math.max(last - v, from)) });
  onDrag(stage, upper.el, { move: (at) => clampTo(clamp(Math.round((at.y - SHEET.top) / SHEET.row), 0, to), to) });
  onDrag(stage, lower.el, { move: (at) => clampTo(from, clamp(Math.round((at.y - SHEET.top) / SHEET.row) - 1, from, last)) });

  const pricesIn = () => [1, 5, 9].filter((line) => line >= from && line <= to);
  const withNew = (text) => text.replace('= 3', '= 4');

  function draw() {
    const places = placesOf(lines, from, to);
    redraw(
      sheet,
      ...lines.map((text, i) => {
        const isNew = i === changed;
        return group(
          {},
          shape('rect', { x: SHEET.left, y: edge(i), width: SHEET.width, height: SHEET.row, class: `brass-row ${i >= from && i <= to ? 'is-held' : ''}` }),
          codeText(isNew ? withNew(text) : text, SHEET.left + 8, edge(i) + 12.5, isNew ? 'is-ink is-new' : 'is-ink')
        );
      })
    );
    others.replaceChildren(
      ...places.filter((i) => i !== from).flatMap((i) => {
        const [top, height] = [edge(i), (to - from + 1) * SHEET.row];
        return [
          shape('rect', { x: SHEET.left + 1, y: top + 1, width: SHEET.width - 2, height: height - 2, class: 'brass-also' }),
          shape('path', { d: `M${SHEET.left + SHEET.width} ${top + height / 2}C280 ${top + height / 2} 272 62 283 62`, class: 'brass-thread' }),
        ];
      })
    );
    set(frame, { y: edge(from) - 1, height: (to - from + 1) * SHEET.row + 2 });
    upper.jump(upper.x, edge(from));
    lower.jump(lower.x, edge(to + 1));
    tellUpper(last - from);
    tellLower(last - to);
    howMany.textContent = places.length;
    unit.textContent = places.length === 1 ? 'place' : 'places';
    count.classList.toggle('is-one', places.length === 1);
    const held = lines.slice(from, to + 1);
    // There's room for three lines. With more of them, the first one and the one with the price stand for the rest.
    const [price = from] = pricesIn();
    const shown = held.length > 3 ? [held[0], lines[Math.max(price, from + 1)]] : held;
    const more = held.length > 3 ? [`and ${held.length - 2} more`] : [];
    const half = (items, sign, look, top) => items.map((text, i) =>
      group({}, shape('rect', { x: 12, y: top + i * 14, width: 252, height: 14, class: `brass-diff ${look}` }), codeText(sign, 17, top + 10.5 + i * 14, look), codeText(text, 31, top + 10.5 + i * 14, look))
    );
    const second = 236 + (shown.length + more.length) * 14 + 3;
    diff.replaceChildren(label('The edit', 13, 231, { class: 's-tiny', 'text-anchor': 'start' }), ...half([...shown, ...more], '-', 'is-old', 236), ...half([...shown.map(withNew), ...more], '+', 'is-new', second));
  }

  function clampTo(first, end) {
    if (first === from && end === to) return;
    [from, to, changed] = [first, end, null];
    draw();
    const places = placesOf(lines, from, to).length;
    if (!pricesIn().length) room.say('There’s no price between the jaws, so there’s nothing to change.');
    else if (places > 1) room.say(`These ${to - from + 1 === 1 ? 'words' : `${to - from + 1} lines`} are in the file ${places} times. Which one do you mean?`);
    else room.say('This passage is there only once. Now stamp it.');
  }

  function press() {
    const places = placesOf(lines, from, to);
    const [price, second] = pricesIn();
    const many = to - from + 1;
    room.sound('select');
    if (price === undefined) room.say('The stamp makes a 4 out of a 3, and there’s no 3 between the jaws.', 'is-bad');
    else if (places.length > 1) room.say(`Error: found ${places.length} matches. Nothing was changed. The edit needs more of the lines around the price, so that it fits only once.`, 'is-bad');
    else if (second !== undefined) room.say('There’s more than one price between the jaws. Take fewer lines.', 'is-bad');
    else {
      changed = price;
      draw();
      if (price !== TARGET) room.say(`It fits only once, so the edit went through. But now ${price < TARGET ? 'a mug' : 'a candle'} costs 4. Only once doesn’t mean right. Move a jaw to undo it.`, 'is-bad');
      else if (many > 2) room.say(`The bowl costs 4 now. But the model had to write ${many} lines, and each of them twice: once as they were, and once as they should be. It works with two. Move a jaw to undo it.`);
      else {
        room.say('Two lines, and the edit fits in one place. The line below would have been no help, since it’s the same in all three. The name above makes the difference.', 'is-good');
        room.reach(2);
      }
    }
  }

  const stamp = sprite(asButton(stampShape(), 'Stamp the new price onto the lines between the jaws', press), ...HOME);
  onDrag(stage, stamp.el, {
    move: (at, { last: before }) => stamp.jump(stamp.x + at.x - before.x, stamp.y + at.y - before.y),
    end(at, { hasMoved }) {
      const isOverPage = stamp.x < SHEET.left + SHEET.width + 20 && stamp.y < edge(lines.length) + 24;
      stamp.to(...HOME, 260);
      if (isOverPage) press();
      else if (hasMoved) room.say('Carry the stamp up to the program, and let go.');
      else room.say('Carry the stamp onto the program. It changes what’s between the jaws.');
    },
  });
  layer.append(stamp.el);
  stage.append(layer);

  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      draw();
      room.say('The model wants to change “const price = 3;”. But that line is there three times. Move the two brass knobs to clamp more lines around it, and then stamp them.');
    },
    hide: () => showIf(layer, false),
  };
}
