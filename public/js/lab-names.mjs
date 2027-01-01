/**
 * The first two parts of the Git lab. In one, the learner turns the words of a file, and its name changes with them. In the
 * other, they carry a new name from a file to its folder, and on to the commit. The lab itself is in lab-lanterns.mjs.
 */
import { MENU, NEW_STYLE, SITE, WANTED, WORDS, blobOf, commitOf, fromHex, menuText, short, treeOf } from './git-engine.mjs?v=1';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, clamp, glide, group, label, newId, onDrag, onTap, set, shape, waxStamp } from './lab-scene.mjs?v=2';

/* ---------- Task 1: the content makes the name ---------- */

const ROW = 30;
const WINDOW = { top: 42, height: 82 };
const DRUMS = {
  word: { x: 50, width: 128, options: WORDS, name: 'the word' },
  price: { x: 210, width: 56, options: Array.from({ length: 10 }, (_, i) => String(i)), name: 'the price' },
};
const wrap = (n, count) => ((n % count) + count) % count;

/** Seven letters, each in a little window of its own. */
function tumblers(x, y) {
  const letters = Array.from({ length: 7 }, (_, i) => label('', x + i * 17, y + 5, { class: 'git-letter' }));
  const el = group({}, ...letters.map((_, i) => shape('rect', { x: x - 8 + i * 17, y: y - 11, width: 16, height: 22, class: 'git-tumbler' })), ...letters);
  return { el, show: (id) => letters.forEach((letter, i) => { letter.textContent = id[i]; }) };
}

export function namesScene(room, stage) {
  const at = { ...MENU };
  const wanted = blobOf(menuText(WANTED)).id;
  const mine = group({ transform: 'translate(92 206)' });
  const nameOfMine = tumblers(41, 282);
  const nameOfWanted = tumblers(217, 282);
  const whole = label('', 180, 340, { class: 'git-code is-light' });
  const sign = label('', 180, 214, { class: 's-big' });
  const clip = newId('drum');
  let tries = 0;

  const drums = Object.entries(DRUMS).map(([part, { x, width, options, name }]) => {
    const texts = group({ 'clip-path': `url(#${clip}-${part})` });
    const el = group(
      { class: 'git-drum' },
      shape('clipPath', { id: `${clip}-${part}` }, shape('rect', { x, y: WINDOW.top, width, height: WINDOW.height })),
      shape('rect', { x, y: WINDOW.top, width, height: WINDOW.height, class: 'git-drum-face' }),
      texts,
      shape('path', { d: `M${x} ${WINDOW.top + 26}h${width}M${x} ${WINDOW.top + 56}h${width}`, class: 'git-drum-line' }),
      shape('rect', { x, y: WINDOW.top, width, height: WINDOW.height, class: 'git-drum-edge' })
    );
    const read = asSlider(el, { name, min: 0, max: options.length - 1, big: 3, read: (n) => options[n], change: (n) => turnTo(n, true) });
    /** `n` may lie between two rows while the drum is turning. */
    function turnTo(n, isDone) {
      const middle = Math.round(n);
      const value = wrap(middle, options.length);
      texts.replaceChildren(
        ...[-2, -1, 0, 1, 2].map((by) =>
          label(options[wrap(middle + by, options.length)], x + width / 2, WINDOW.top + 50 + (middle + by - n) * ROW, { class: `git-drum-text ${by ? 'is-off' : ''}` })
        )
      );
      if (at[part] !== value) {
        at[part] = value;
        room.sound('tick');
        draw();
      }
      read(value);
      if (isDone) judge();
    }
    let from = 0;
    onDrag(stage, el, {
      start: () => {
        from = at[part];
        return true;
      },
      move: ({ y }, { from: start }) => turnTo(from - (y - start.y) / ROW, false),
      end: ({ y }, { from: start, hasMoved }) => {
        const turned = from - (y - start.y) / ROW;
        // A tap above or below the middle turns it by one.
        const goal = hasMoved ? Math.round(turned) : from + (y < WINDOW.top + 26 ? -1 : y > WINDOW.top + 56 ? 1 : 0);
        const begin = hasMoved ? turned : from;
        glide(140, (t) => turnTo(begin + (goal - begin) * t, t === 1));
      },
    });
    return { el, turnTo };
  });

  const scene = group(
    {},
    shape('rect', { x: 16, y: 10, width: 328, height: 126, class: 'git-paper' }),
    label('menu.txt', 32, 31, { class: 'git-code is-soft', 'text-anchor': 'start' }),
    ...drums.map(({ el }) => el),
    label('$', 194, WINDOW.top + 50, { class: 'git-drum-text' }),
    label('this file', 92, 156, { class: 's-tiny is-lit' }),
    label('wanted', 268, 156, { class: 's-tiny is-lit' }),
    mine,
    group({ transform: 'translate(268 206)' }, waxStamp(fromHex(wanted), { size: 84 })),
    sign,
    nameOfMine.el,
    nameOfWanted.el,
    label('git hash-object menu.txt', 180, 320, { class: 's-tiny' }),
    whole
  );
  stage.append(scene);
  nameOfWanted.show(wanted);

  function draw() {
    const { id } = blobOf(menuText(at));
    mine.replaceChildren(waxStamp(fromHex(id), { size: 84 }));
    nameOfMine.show(id);
    whole.textContent = id;
    sign.textContent = id === wanted ? '=' : '≠';
  }

  function judge() {
    const text = menuText(at).trim();
    const { id } = blobOf(menuText(at));
    if (id === wanted) {
      room.say(`“${text}”. The same content has the same name everywhere. Try it: echo '${text}' | git hash-object --stdin`, 'is-good');
      room.reach(0);
      return;
    }
    tries += 1;
    const lines = [
      `“${text}” is named ${short(id)}. One step further, and nothing of that name is left.`,
      `“${text}” is named ${short(id)}. There’s no warmer and no colder, so you have to try.`,
      `“${text}” is named ${short(id)}, and the other one ${short(wanted)}. Compare the seals while you turn.`,
    ];
    room.say(lines[tries % lines.length]);
  }

  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      drums[0].turnTo(at.word, false);
      drums[1].turnTo(at.price, false);
      draw();
      room.say(room.isMet(0) ? 'Turn the words, and watch the name.' : 'Turn the word and the price. Git makes the name from the content, and the seal shows the name as a picture.');
    },
    hide: () => showIf(scene, false),
  };
}

/* ---------- Task 2: a new name climbs up to the commit ---------- */

const before = treeOf(SITE);
const after = treeOf({ ...SITE, 'css/site.css': NEW_STYLE });
const within = (tree, name) => tree.entries.find((entry) => entry.name === name).object;
const first = commitOf({ files: SITE, message: 'Add the site', wrote: 1767603600 });
const second = commitOf({ files: { ...SITE, 'css/site.css': NEW_STYLE }, parents: [first.id], message: 'Green text', wrote: 1767603660 });

// From the file up to the commit: which line of which card gets the new name, and what the card is called then.
const STEPS = [
  { name: 'site.css', top: 276, old: within(within(before, 'css'), 'site.css').id, now: within(within(after, 'css'), 'site.css').id, tone: 'is-moss' },
  { name: 'css', top: 190, line: 'site.css', old: within(before, 'css').id, now: within(after, 'css').id, tone: 'is-brass' },
  { name: 'the top folder', top: 88, line: 'css', old: before.id, now: after.id, tone: 'is-brass' },
  { name: 'the commit', top: 10, line: 'tree', old: first.id, now: second.id, tone: '' },
];
const CARD = { x: 12, width: 206 };
const TAG = { x: 286, width: 104 };
const LINE_HEIGHT = 19;

const linesOf = (tree) => tree.entries.map(({ name, object }) => [name, object.id, object.type]);

export function carryScene(room, stage) {
  let done = 0; // how many cards have the new name of what's below them
  let isHolding = false;
  const cards = group({});
  const ghosts = group({});
  const tagLayer = group({});
  const count = label('', 12, 366, { class: 's-label', 'text-anchor': 'start' });
  const scene = group({}, ghosts, cards, count, tagLayer);
  stage.append(scene);
  let spots = [];
  let tag = null;

  const nameTag = (id, tone, look = '') =>
    group(
      { class: `git-name ${look}` },
      shape('rect', { x: -TAG.width / 2, y: -15, width: TAG.width, height: 30, class: 'git-paper' }),
      group({ transform: `translate(${-TAG.width / 2 + 18} 0)` }, waxStamp(fromHex(id), { size: 28, tone })),
      label(short(id), 15, 4, { class: 'git-code' })
    );

  /** The cards, from the commit at the top to the file at the bottom. */
  function rowsOf(step) {
    if (step === 1) return linesOf(within(before, 'css')).map(([name, id]) => [name, name === 'site.css' && done >= 1 ? STEPS[0].now : id]);
    if (step === 2) return linesOf(before).map(([name, id]) => [name, name === 'css' && done >= 2 ? STEPS[1].now : id]);
    return [['tree', done >= 3 ? STEPS[2].now : before.id], ['parent', first.id]];
  }

  function card(step) {
    const { top, line, name } = STEPS[step];
    const title = { 1: 'folder css', 2: 'top folder', 3: 'commit' }[step];
    const rows = rowsOf(step);
    const height = 22 + rows.length * LINE_HEIGHT + 4;
    return group(
      { transform: `translate(${CARD.x} ${top})` },
      shape('rect', { width: CARD.width, height, class: 'git-paper' }),
      label(title, 10, 15, { class: 's-tiny is-inked', 'text-anchor': 'start' }),
      step === 3 ? label('“Green text”', CARD.width - 10, 15, { class: 's-tiny is-inked', 'text-anchor': 'end' }) : null,
      ...rows.map(([what, id], i) => {
        const y = 20 + i * LINE_HEIGHT;
        const isOld = what === line && done < step;
        const isNew = what === line && done >= step;
        const el = group(
          { class: `git-line ${isOld && done === step - 1 ? 'is-old' : ''} ${isNew ? 'is-new' : ''}`, transform: `translate(0 ${y})` },
          shape('rect', { x: 4, width: CARD.width - 8, height: LINE_HEIGHT, class: 'git-line-back' }),
          label(what, 12, 14, { class: 'git-code', 'text-anchor': 'start' }),
          label(short(id), CARD.width - 12, 14, { class: 'git-code', 'text-anchor': 'end' })
        );
        onTap(el, `${title}, ${what}: ${short(id)}`, () => {
          if (isHolding) place({ step, what });
          else room.say(what === 'parent' ? 'The commit before this one. It stays as it was.' : `${title === 'commit' ? 'The top folder' : what} has the name ${short(id)}.`);
        });
        el.dataset.key = `${name}-${what}`;
        spots.push({ step, what, el, x: CARD.x, y: top + y, height: LINE_HEIGHT });
        return el;
      })
    );
  }

  function draw() {
    spots = [];
    const file = STEPS[0];
    redraw(
      cards,
      card(3),
      card(2),
      card(1),
      group(
        { transform: `translate(${CARD.x} ${file.top})` },
        shape('rect', { width: CARD.width, height: 46, class: 'git-paper' }),
        label('file site.css', 10, 15, { class: 's-tiny is-inked', 'text-anchor': 'start' }),
        label(NEW_STYLE.trim(), 12, 34, { class: 'git-code', 'text-anchor': 'start' }),
        shape('rect', { x: 113, y: 37, width: 36, height: 3, class: 'git-green' })
      )
    );
    ghosts.replaceChildren(
      ...STEPS.slice(0, done + 1).flatMap(({ top, old, tone }, i) => [
        group({ transform: `translate(${TAG.x + 4} ${top + 44})`, opacity: 0.5 }, nameTag(old, tone, 'is-past')),
        i < done ? group({ transform: `translate(${TAG.x} ${top + 16})` }, nameTag(STEPS[i].now, tone)) : null,
      ].filter(Boolean)),
      ...STEPS.slice(done + 1).map(({ top, old, tone }) => group({ transform: `translate(${TAG.x} ${top + 16})` }, nameTag(old, tone)))
    );
    count.textContent = `new objects: ${done + 1}`;
    makeTag();
  }

  /** The newest name. It can be carried, until it has reached the commit. */
  function makeTag() {
    const { now, top, tone, name } = STEPS[done];
    const el = nameTag(now, tone, done < 3 ? 'is-fresh' : 'is-last');
    tag = sprite(el, TAG.x, top + 16);
    const home = [TAG.x, top + 16];
    tagLayer.replaceChildren(el);
    if (done === 3) return;
    asButton(el, `The new name of ${name}, ${short(now)}. Press it, and then the line it belongs in.`, () => hold(!isHolding));
    let grip = null;
    onDrag(stage, el, {
      start: ({ x, y }) => {
        grip = [x - tag.x, y - tag.y];
        return true;
      },
      move: ({ x, y }) => {
        tag.jump(clamp(x - grip[0], 40, 320), clamp(y - grip[1], 14, 378));
        const near = spotAt(tag);
        for (const spot of spots) spot.el.classList.toggle('is-near', spot === near);
      },
      end: (_at, { hasMoved }) => {
        for (const spot of spots) spot.el.classList.remove('is-near');
        if (!hasMoved) return hold(!isHolding);
        const near = spotAt(tag);
        if (!near || !place(near)) tag.to(...home, 220);
      },
    });
  }

  const spotAt = ({ x, y }) => (x > 236 ? null : spots.find((spot) => y >= spot.y - 1 && y < spot.y + spot.height + 1));
  function hold(isOn) {
    isHolding = isOn;
    tag.el.classList.toggle('is-ready', isOn);
    tag.el.setAttribute('aria-pressed', isOn);
    if (isOn) room.say('Now tap the line that should have this name.');
  }

  function place({ step, what }) {
    hold(false);
    const { name } = STEPS[done];
    if (step === done + 1 && what === STEPS[step].line) {
      done += 1;
      room.sound('select');
      draw();
      tag.el.focus?.({ preventScroll: true });
      const { now } = STEPS[done];
      if (done === 3) {
        room.say(`The commit is ${short(now)}. One changed word made four new objects. The rest was used again, even the whole folder img. And the four old ones are still there, for the commit before.`, 'is-good');
        room.reach(1);
      } else room.say(`That line has changed, so ${STEPS[done].name} has other content, and a new name: ${short(now)}. Who needs to know?`);
      return true;
    }
    if (what === 'parent') room.say('The parent is the commit before. It stays as it was.', 'is-bad');
    else if (step !== done + 1) room.say(step > done + 1 ? `${step === 3 ? 'A commit only knows its top folder' : 'The top folder only knows what’s right inside it'}. Which card lists ${name}?` : 'That card has its new name already.', 'is-bad');
    else room.say(`That line leads to ${what}, and ${what} hasn’t changed.`, 'is-bad');
    return false;
  }

  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      if (room.isMet(1) && done === 3) {
        room.bench.buttons([['Start again', () => { done = 0; draw(); room.say('Carry the new name of site.css to the line that leads to it.'); }]]);
      }
      draw();
      room.say(room.isMet(1) ? 'Four new names for one changed word.' : 'The text is green now, so the file has a new name. But the folder css still leads to the old one. Drag the new name to the right line.');
    },
    hide: () => showIf(scene, false),
  };
}
