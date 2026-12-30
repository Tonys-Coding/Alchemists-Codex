/** Encryption, lesson 1: three boxes that look alike. One was never locked, one is empty, and one is a real lock. */
import { asButton, backRoom, fromText, glide, group, keyShape, label, makeStage, onDrag, onTap, randomBytes, set, sha256, shape, shuffled, toHex, waxStamp } from './lab-scene.mjs?v=1';

const MESSAGES = ['MEET AT DAWN', 'TRUST THE COOK', 'BURN THIS NOTE', 'THE DUKE KNOWS', 'SELL THE HORSE', 'SHIP LEAVES AT 9', 'WATCH THE BAKER', 'TWO GUARDS ONLY'];
const PLACES = [66, 180, 294];
const COUNTER = 214;
const RACK = { book: 66, key: 180, stamp: 294 };
const RACK_Y = 292;

const PLAIN = 'encoded';
const EMPTY = 'hashed';
const LOCKED = 'encrypted';

const codeLines = (text) => text.match(/.{1,13}/g).slice(0, 4);
const wordLines = (text) => text.match(/\S.{0,9}(?=\s|$)/g);

function toolShape(name) {
  if (name === 'key') return group({ transform: 'scale(1.55)' }, keyShape());
  if (name === 'stamp') {
    return group(
      {},
      shape('path', { d: 'M-7 -22a7 7 0 0 1 14 0l3 18h-20z', class: 'tool-wood' }),
      shape('path', { d: 'M-17 -4h34v10h-34z', class: 'tool-brass' }),
      shape('path', { d: 'M-14 6h28v6h-28z', class: 's-wax-edge' })
    );
  }
  return group(
    {},
    shape('path', { d: 'M-24 -16q12 -7 24 0q12 -7 24 0v30q-12 -6 -24 1q-12 -7 -24 -1z', class: 'tool-page' }),
    shape('path', { d: 'M0 -16v31M-18 -9q6 -3 12 -1M-18 -2q6 -3 12 -1M-18 5q6 -3 12 -1M6 -10q6 -2 12 1M6 -3q6 -2 12 1M6 4q6 -2 12 1', class: 'tool-lines' })
  );
}

const TOOL_NAMES = { book: 'Code book', key: 'Brass key', stamp: 'Guess' };

function build(room) {
  const stage = makeStage({ height: 334, name: 'Three wooden boxes on a counter, with three tools in front of them' });
  const boxesLayer = group({});
  const toolsLayer = group({});
  stage.append(backRoom({ height: 334, counter: COUNTER, light: [180, 110, 200] }), boxesLayer, toolsLayer);
  room.stage.append(stage);

  const guesses = room.bench.part('room-guesses');
  const [again] = room.bench.buttons([['Three new boxes', () => setOut()]]);

  let boxes = [];
  let held = null;
  let key = null;

  async function fill(kind, message) {
    if (kind === PLAIN) return btoa(message);
    if (kind === EMPTY) return toHex(await sha256(fromText(message)));
    const iv = randomBytes(12);
    return toHex(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, fromText(message))));
  }

  function drawBox(box, x) {
    box.lid = group({ class: 'box-lid' }, shape('path', { d: 'M-46 -52h92v16h-92z', class: 'box-wood is-lid' }), shape('path', { d: 'M-46 -37h92', class: 'box-line' }));
    box.front = group({}, shape('rect', { x: -7, y: -40, width: 14, height: 16, class: 'box-plate' }));
    box.glow = shape('ellipse', { cy: -38, rx: 40, ry: 9, class: 'box-glow', opacity: 0 });
    box.paper = group({});
    box.tag = group(
      { transform: 'translate(0 -168)' },
      shape('path', { d: 'M0 -14v-10', class: 'tag-string' }),
      shape('rect', { x: -53, y: -14, width: 106, height: 84, class: 'tag-paper' }),
      box.paper
    );
    box.el = group(
      { class: 'box', transform: `translate(${x} ${COUNTER + 14})` },
      box.tag,
      shape('ellipse', { cy: 4, rx: 52, ry: 7, class: 'box-shadow' }),
      shape('rect', { x: -44, y: -38, width: 88, height: 42, class: 'box-inside' }),
      box.glow,
      shape('path', { d: 'M-44 -34h88v38h-88z', class: 'box-wood' }),
      shape('path', { d: 'M-44 -15h88M-32 -34v38M32 -34v38', class: 'box-line' }),
      box.lid,
      box.front,
      shape('rect', { x: -53, y: -186, width: 106, height: 196, fill: 'transparent' })
    );
    box.x = x;
    writeTag(box, codeLines(box.content), 's-code');
    onTap(box.el, '', () => use(held, box));
    return box.el;
  }

  function writeTag(box, rows, className) {
    const top = 28 - (rows.length - 1) * 8;
    box.paper.replaceChildren(...rows.map((row, i) => label(row, 0, top + i * 16, { class: className })));
  }

  /** Show what a box turned out to be. */
  function reveal(box) {
    box.isSolved = true;
    box.el.classList.add('is-solved');
    const faces = {
      [PLAIN]: () => [shape('path', { d: 'M-5 -52h10v56h-10zM-44 -20h88v8h-88zM0 -52q-20 -20 -22 -5q2 9 22 5q20 4 22 -5q-2 -15 -22 5', class: 'box-ribbon' })],
      [EMPTY]: () => [group({ transform: 'translate(0 -18)' }, waxStamp(box.bytes, { size: 34 }))],
      [LOCKED]: () => [shape('rect', { x: -13, y: -34, width: 26, height: 30, class: 'box-lock' }), shape('path', { d: 'M0 -25a4 4 0 0 1 2 7l2 8h-8l2 -8a4 4 0 0 1 2 -7z', class: 'box-keyhole' })],
    };
    box.front.replaceChildren(...faces[box.kind]());
    nameBox(box);
  }

  function nameBox(box) {
    const what = box.isSolved ? { [PLAIN]: 'was never locked', [EMPTY]: 'has nothing in it, only a stamp', [LOCKED]: 'is really locked' }[box.kind] : `tag reads ${box.content.slice(0, 12)}`;
    box.el.setAttribute('aria-label', `Box ${boxes.indexOf(box) + 1}, ${what}`);
  }

  function open(box) {
    reveal(box);
    room.sound('scroll');
    writeTag(box, wordLines(box.message), 'tag-message');
    return glide(420, (t) => {
      box.lid.setAttribute('transform', `translate(${-6 * t} ${-20 * t}) rotate(${-13 * t} -46 -44)`);
      box.glow.setAttribute('opacity', t);
    });
  }

  const shake = (box) =>
    glide(260, (t) => {
      box.el.setAttribute('transform', `translate(${box.x + Math.sin(t * Math.PI * 5) * 4 * (1 - t)} ${COUNTER + 14})`);
    }, (t) => t);

  function use(tool, box) {
    if (!tool) {
      room.say('Pick up a tool first. Drag it onto a box, or tap the tool and then the box.');
      return;
    }
    guesses.replaceChildren();
    if (box.isSolved && !(tool === 'stamp' && box.kind === EMPTY)) {
      room.say('You already know what this one is. Try the tool on another box.');
      return;
    }
    const outcome = {
      [`book ${PLAIN}`]: () => {
        open(box);
        room.reach(0);
        return ['It opened with a book anyone can buy. This box was never locked. Base64 only writes the same words in other letters.', 'is-good'];
      },
      [`key ${LOCKED}`]: () => {
        open(box);
        room.reach(1);
        return ['The key turned and the words came out. This is encryption: with the key it opens, and without it you have noise.', 'is-good'];
      },
      [`stamp ${EMPTY}`]: () => {
        offerGuesses(box);
        return ['Nothing will come out of this box, but you can stamp a guess and see if it leaves the same mark. What do you think went in?'];
      },
      [`book ${EMPTY}`]: () => [`The book turns the tag into rubbish. Whatever this is, it isn’t just another way of writing.`, 'is-bad'],
      [`book ${LOCKED}`]: () => [`Rubbish again. Knowing how it is written doesn’t help with this one.`, 'is-bad'],
      [`key ${PLAIN}`]: () => ['There’s no keyhole on this box. Think about what that means for anyone who picks it up.', 'is-bad'],
      [`key ${EMPTY}`]: () => ['No keyhole here either, and the box weighs nothing. There is nothing inside to let out.', 'is-bad'],
      [`stamp ${PLAIN}`]: () => ['You could guess, but why? Something simpler opens this one.', 'is-bad'],
      [`stamp ${LOCKED}`]: () => ['You lock the same guess twice and get two different tags. A real lock gives you nothing to compare.', 'is-bad'],
    }[`${tool} ${box.kind}`]();
    room.say(...outcome);
    if (outcome[1] === 'is-bad') {
      room.sound('crack');
      shake(box);
    }
    if (boxes.every((item) => item.isSolved)) again.hidden = false;
  }

  function offerGuesses(box) {
    const others = shuffled(MESSAGES.filter((message) => message !== box.message)).slice(0, 3);
    guesses.innerHTML = '<p class="room-name">Stamp a guess</p>';
    const row = document.createElement('div');
    row.className = 'room-choice is-wrapped';
    for (const guess of shuffled([...others, box.message])) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = guess;
      button.addEventListener('click', () => tryGuess(box, guess, button));
      row.append(button);
    }
    guesses.append(row);
    guesses.scrollIntoView({ block: 'nearest' });
  }

  async function tryGuess(box, guess, button) {
    const mark = toHex(await sha256(fromText(guess)));
    if (mark !== box.content) {
      room.sound('crack');
      button.disabled = true;
      room.say(`“${guess}” leaves the mark ${mark.slice(0, 10)}… and the tag says ${box.content.slice(0, 10)}… One different letter gives a completely different mark.`, 'is-bad');
      return;
    }
    guesses.replaceChildren();
    reveal(box);
    writeTag(box, wordLines(box.message), 'tag-message is-guess');
    room.reach(2);
    room.say('The same mark, so that’s what went in. You didn’t open the box. You guessed, and the stamp told you that you were right. That is all a hash can do.', 'is-good');
    if (boxes.every((item) => item.isSolved)) again.hidden = false;
  }

  function pickUp(name) {
    held = name;
    for (const tool of toolsLayer.children) {
      const isHeld = tool.dataset.tool === name;
      tool.classList.toggle('is-picked', isHeld);
      tool.setAttribute('aria-pressed', String(isHeld));
    }
  }

  for (const [name, x] of Object.entries(RACK)) {
    const art = group({ class: 'tool-art' }, toolShape(name));
    const tool = group(
      { class: 'tool', transform: `translate(${x} ${RACK_Y})`, 'data-tool': name },
      shape('ellipse', { cy: 16, rx: 34, ry: 6, class: 'box-shadow' }),
      shape('rect', { x: -50, y: -32, width: 100, height: 72, fill: 'transparent' }),
      art,
      label(TOOL_NAMES[name], 0, 36, { class: 's-small' })
    );
    asButton(tool, TOOL_NAMES[name], () => {
      pickUp(name);
      room.say(`You’re holding the ${TOOL_NAMES[name].toLowerCase()}. Choose a box.`);
    });
    const place = (dx, dy) => art.setAttribute('transform', `translate(${dx} ${dy})`);
    onDrag(stage, tool, {
      start: () => pickUp(name),
      move: (at, { from }) => {
        place(at.x - from.x, at.y - from.y);
        for (const box of boxes) box.el.classList.toggle('is-aimed', isOver(box, at));
      },
      end: (at, { from, hasMoved }) => {
        const target = boxes.find((box) => isOver(box, at));
        for (const box of boxes) box.el.classList.remove('is-aimed');
        glide(200, (t) => place((at.x - from.x) * (1 - t), (at.y - from.y) * (1 - t)));
        if (!hasMoved) room.say(`You’re holding the ${TOOL_NAMES[name].toLowerCase()}. Choose a box.`);
        else if (target) use(name, target);
      },
    });
    toolsLayer.append(tool);
  }
  const isOver = (box, { x, y }) => Math.abs(x - box.x) < 56 && y > 24 && y < COUNTER + 26;

  async function setOut() {
    again.hidden = true;
    guesses.replaceChildren();
    key ??= await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const messages = shuffled(MESSAGES);
    boxes = await Promise.all(
      shuffled([PLAIN, EMPTY, LOCKED]).map(async (kind, i) => {
        const content = await fill(kind, messages[i]);
        return { kind, message: messages[i], content, bytes: fromText(content) };
      })
    );
    boxesLayer.replaceChildren(...boxes.map((box, i) => drawBox(box, PLACES[i])));
    boxes.forEach(nameBox);
    room.say('Three boxes, three tags, no labels. Drag a tool onto a box and see what happens.');
  }

  set(guesses, { 'aria-live': 'polite' });
  return setOut();
}

const emblem = () =>
  group(
    { transform: 'translate(0 30)' },
    ...[-1, 1].map((side) =>
      group({ transform: `translate(${side * 25} 14) scale(0.62)` }, shape('path', { d: 'M-44 -34h88v38h-88z', class: 'box-wood' }), shape('path', { d: 'M-46 -52h92v18h-92z', class: 'box-wood is-lid' }), shape('rect', { x: -7, y: -40, width: 14, height: 16, class: 'box-plate' }))
    ),
    group({ transform: 'translate(0 -22) scale(0.7)' }, shape('path', { d: 'M-44 -34h88v38h-88z', class: 'box-wood' }), shape('path', { d: 'M-46 -52h92v18h-92z', class: 'box-wood is-lid' }), shape('rect', { x: -7, y: -40, width: 14, height: 16, class: 'box-plate' }))
  );

export const boxesLab = {
  title: 'Three sealed boxes',
  sign: 'The thief’s chair',
  invite: 'They look alike. Only one of them is locked. Find out which, using three tools.',
  emblem,
  goals: ['Open the box that was never locked', 'Open the box that has a real lock', 'Find out what went into the box that can’t be opened'],
  build,
};
