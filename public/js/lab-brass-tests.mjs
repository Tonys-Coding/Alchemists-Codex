/** The Brass Barkeeper at work: orders that test its program, and a wall with every program that could still be meant. */
import { MOST_MUGS, NEARLY, PROGRAMS, isFree, passing, rightPrice, wrongFor } from './code-engine.mjs?v=1';
import { codeText } from './lab-brass-page.mjs?v=1';
import { showIf, sprite } from './lab-pieces.mjs?v=4';
import { asSlider, clamp, glide, group, isCalm, label, onDrag, onTap, pause, set, shape } from './lab-scene.mjs?v=2';

/** The barkeeper, from the chest up. `mood` takes 'is-good', 'is-bad', or nothing. */
export function barkeeper(x, y, size = 1) {
  const head = group(
    { class: 'brass-head' },
    shape('path', { d: 'M-26 -34a26 24 0 0 1 52 0z', class: 'brass-hat' }),
    shape('path', { d: 'M-34 -35h68v5h-68z', class: 'brass-hat' }),
    shape('path', { d: 'M-22 -30h44v32q0 10 -10 10h-24q-10 0 -10 -10z', class: 'brass-metal' }),
    shape('path', { d: 'M-28 -18h6v12h-6zM22 -18h6v12h-6z', class: 'brass-metal is-dark' }),
    ...[-10, 10].flatMap((at) => [shape('circle', { cx: at, cy: -17, r: 7, class: 'brass-socket' }), shape('circle', { cx: at, cy: -17, r: 4, class: 'brass-eye' })]),
    shape('path', { d: 'M0 -7C-5 -10 -14 -9 -18 -2C-11 -2 -5 0 0 -4C5 0 11 -2 18 -2C14 -9 5 -10 0 -7z', class: 'brass-beard' }),
    shape('path', { d: 'M-8 4h16M-4 4v4M0 4v4M4 4v4', class: 'brass-ridge' })
  );
  const el = group(
    { class: 'brass-keeper', transform: `translate(${x} ${y}) scale(${size})`, 'aria-hidden': 'true' },
    shape('path', { d: 'M-10 10h20v9h-20z', class: 'brass-metal is-dark' }),
    shape('path', { d: 'M-44 46q0 -28 26 -30h36q26 2 26 30z', class: 'brass-coat' }),
    shape('path', { d: 'M-10 16L0 30L10 16z', class: 'brass-shirt' }),
    shape('path', { d: 'M0 22l-9 -5v10zM0 22l9 -5v10z', class: 'brass-tie' }),
    head
  );
  return {
    el,
    mood: (look) => {
      el.classList.remove('is-good', 'is-bad');
      if (look) el.classList.add(look);
    },
    nod: () => glide(360, (t) => set(head, { transform: `translate(0 ${(Math.sin(t * Math.PI) * 5).toFixed(1)})` })),
  };
}

const COUNTER = 238; // the upper edge of the counter
const MUG = 21;
const FIRST = 12;
const COLUMNS = 42;
const CARD = [7.1, 5.7];
const WALL = [8, 132];
const MOST_COINS = 40;
const GIVEN = [1, 4, 5, 7]; // what has been tested before the learner comes in
const FEW = 3;

/** A mug of beer that stands at `x`, `y`. A ribbon says that it's free. */
export const mugShape = (x, y, isOnHouse) =>
  group(
    { class: `brass-mug ${isOnHouse ? 'is-free' : ''}`, transform: `translate(${x} ${y})` },
    shape('path', { d: 'M13 -20h5v12h-5', class: 'brass-handle' }),
    shape('path', { d: 'M0 -25h14v25h-14z', class: 'brass-beer' }),
    shape('path', { d: 'M-1 -25a3.5 3.5 0 0 1 4 -4a4 4 0 0 1 7 0a3.5 3.5 0 0 1 5 4v3h-16z', class: 'brass-foam' }),
    isOnHouse ? shape('path', { d: 'M-2 -15h18v8h-18zM5 -15v8M9 -15v8', class: 'brass-ribbon' }) : null
  );

const plural = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const order = (mugs) => {
  const free = Math.floor(mugs / 5);
  return `${plural(mugs, 'mug')}${free ? `, ${free === 1 ? 'one' : 'two'} of them free` : ''}`;
};

export function testScene(room, stage) {
  const layer = group({});
  let task = 3;
  let mugs = 3;
  let tests = [];
  let current = NEARLY;
  let isBusy = false;

  /* The program, and the one who follows it */
  const program = group({});
  const keeper = barkeeper(304, 60, 0.9);
  const rule = group(
    {},
    shape('rect', { x: 8, y: 108, width: 344, height: 19, class: 'brass-slate' }),
    label('House rule: 3 coins a mug, every 5th is free', 180, 121.5, { class: 's-small' })
  );
  layer.append(shape('rect', { x: 8, y: 6, width: 242, height: 96, class: 'brass-sheet' }), program, keeper.el, rule);

  /* Every program that could be meant, each as a small card */
  const cards = PROGRAMS.map((_, i) =>
    shape('rect', { x: (i % COLUMNS) * CARD[0], y: Math.floor(i / COLUMNS) * CARD[1], width: CARD[0] - 1.3, height: CARD[1] - 1.3, class: 'brass-card' })
  );
  const left = label('', 331, 158, { class: 's-big' });
  const leftUnder = label('pass', 331, 173, { class: 's-tiny' });
  const wall = group(
    {},
    shape('rect', { x: WALL[0] - 2, y: WALL[1] - 2, width: COLUMNS * CARD[0] + 3, height: 10 * CARD[1] + 3, class: 'brass-wall' }),
    group({ transform: `translate(${WALL[0]} ${WALL[1]})` }, ...cards),
    left,
    leftUnder
  );
  const tests4 = group({}, shape('rect', { x: 8, y: 132, width: 344, height: 56, class: 'brass-slate' }), label('The program has passed all tests so far:', 180, 153, { class: 's-small' }), label('orders of 1, 4, 5, and 7 mugs.', 180, 173, { class: 's-small' }));
  layer.append(wall, tests4);

  /* The counter */
  const mugsOn = group({});
  const paddle = group(
    { class: 'brass-paddle' },
    shape('rect', { x: -14, y: -44, width: 32, height: 52, class: 'brass-grasp' }),
    shape('path', { d: 'M-2 -36h7v36h-7z', class: 'brass-metal' }),
    shape('circle', { cx: 1.5, cy: -36, r: 7, class: 'brass-knob' })
  );
  const bell = group(
    { class: 'brass-bell', transform: `translate(326 ${COUNTER})` },
    shape('rect', { x: -30, y: -42, width: 60, height: 46, class: 'brass-grasp' }),
    shape('path', { d: 'M-22 -6a22 20 0 0 1 44 0z', class: 'brass-knob' }),
    shape('path', { d: 'M-26 -6h52v6h-52z', class: 'brass-metal is-dark' }),
    shape('path', { d: 'M-3 -32h6v7h-6z', class: 'brass-metal' })
  );
  const asked = group({});
  const due = group({});
  layer.append(
    shape('rect', { y: COUNTER, width: 360, height: 50, class: 's-counter' }),
    shape('rect', { y: COUNTER, width: 360, height: 4, class: 's-counter-edge' }),
    mugsOn,
    paddle,
    bell,
    asked,
    due
  );

  /* Which orders have been tested */
  const pegs = Array.from({ length: MOST_MUGS }, (_, i) => {
    const ticket = shape('rect', { x: 1, y: 15, width: 25, height: 19, class: 'brass-ticket' });
    const price = label('', 13.5, 28.5, { class: 's-ink is-small is-strong' });
    const el = group({ class: 'brass-peg', transform: `translate(${10 + i * 28.4} 302)` }, label(i + 1, 13.5, 9, { class: 's-tiny' }), ticket, price);
    layer.append(el);
    return { el, price };
  });
  layer.append(label('Tested orders, and the right price for each', 10, 300, { class: 's-tiny', 'text-anchor': 'start' }));
  stage.append(layer);

  const paddleAt = (count) => FIRST + count * MUG + 2;
  const sayMugs = asSlider(paddle, { name: 'How many mugs are ordered', min: 1, max: MOST_MUGS, big: 4, read: (n) => order(n), change: setMugs });
  onDrag(stage, paddle, { move: (at) => setMugs(clamp(Math.round((at.x - FIRST - 6) / MUG), 1, MOST_MUGS)) });
  onTap(bell, 'Ring the bell, and let the barkeeper name its price', serve);

  function setMugs(count) {
    if (isBusy) return;
    mugs = count;
    mugsOn.replaceChildren(...Array.from({ length: mugs }, (_, i) => mugShape(FIRST + i * MUG, COUNTER, isFree(i + 1))));
    set(paddle, { transform: `translate(${paddleAt(mugs)} ${COUNTER})` });
    sayMugs(mugs);
    asked.replaceChildren();
    due.replaceChildren();
    keeper.mood('');
  }

  /** A row of coins. The ones from `same` on are more than in the other row. */
  const coins = (name, count, y, same, look) => {
    const shown = clamp(count, 0, MOST_COINS);
    return [
      label(name, 12, y + 4, { class: 's-tiny is-lit', 'text-anchor': 'start' }),
      ...Array.from({ length: shown }, (_, i) => shape('circle', { cx: 78 + i * 6.1, cy: y, r: 6, class: `brass-coin ${i >= same ? look : ''}` })),
      label(count, 350, y + 4.5, { class: 's-label', 'text-anchor': 'end' }),
    ];
  };

  /** Write a program onto the sheet, line after line. */
  async function write(index, isNew) {
    current = index;
    const { code } = PROGRAMS[index];
    const lines = code.map((text, i) => codeText(text, 18, 23 + i * 16, 'is-ink'));
    program.replaceChildren(...lines);
    if (!isNew || isCalm()) return;
    const full = lines.map((line) => line.textContent);
    lines.slice(1, -1).forEach((line) => { line.textContent = ''; });
    for (const [i, line] of lines.entries()) {
      if (i && i < lines.length - 1) await glide(190, (t) => { line.textContent = full[i].slice(0, Math.round(t * full[i].length)); }, (t) => t);
      line.textContent = full[i];
    }
  }

  function showWall() {
    const still = new Set(passing(tests));
    cards.forEach((card, i) => {
      card.classList.toggle('is-out', !still.has(i));
      card.classList.toggle('is-now', i === current);
      card.style.transitionDelay = `${(i % COLUMNS) * 8}ms`;
    });
    left.textContent = still.size;
    return still.size;
  }
  function showPegs() {
    pegs.forEach(({ el, price }, i) => {
      const isTested = tests.includes(i + 1);
      el.classList.toggle('is-tested', isTested);
      price.textContent = isTested ? rightPrice(i + 1) : '';
    });
  }

  async function serve() {
    if (isBusy) return;
    if (task === 5 && tests.length >= FEW) {
      room.say('You’ve used your three tests. Throw them away, and choose others.');
      return;
    }
    isBusy = true;
    const mine = mugs;
    const [asks, right] = [PROGRAMS[current].run(mine), rightPrice(mine)];
    const same = Math.min(asks, right);
    room.sound('select');
    await keeper.nod();
    const most = Math.max(asks, right);
    await glide(Math.min(700, most * 30), (t) => {
      const part = Math.ceil(t * most);
      asked.replaceChildren(...coins('It asks', Math.min(asks, part), 256, same, 'is-wrong'));
      due.replaceChildren(...coins('Right is', Math.min(right, part), 277, same, 'is-missing'));
    });
    keeper.mood(asks === right ? 'is-good' : 'is-bad');
    await pause(160);
    isBusy = false;
    if (task === 3) judgeNearly(mine, asks, right);
    else await learn(mine, asks, right);
  }

  function judgeNearly(count, asks, right) {
    if (!tests.includes(count)) {
      tests.push(count);
      showPegs();
    }
    if (asks !== right) {
      room.say(`${order(count)}: that’s ${right} coins. It asks ${asks}, because it only ever gives one mug away. All the tests were green, and the program is wrong all the same.`, 'is-good');
      room.reach(3);
    } else room.say(`${order(count)}: ${right} coins, and that’s what it asks. ${count < 9 ? 'Read its program. Where might it part ways with the rule?' : 'You’re very close to the edge.'}`);
  }

  async function learn(count, asks, right) {
    if (tests.includes(count)) {
      room.say(`You already have a test for ${plural(count, 'mug')}. Asking twice tells the model nothing new.`);
      return;
    }
    const before = passing(tests).length;
    tests.push(count);
    const still = passing(tests);
    const hasFailed = asks !== right;
    const isDone = still.length === 1;
    isBusy = true;
    if (hasFailed) write(still[0], true);
    showPegs();
    showWall();
    layer.classList.toggle('is-solved', isDone);
    room.sound(hasFailed ? 'select' : 'confirm');
    isBusy = false;
    const { onlyFor } = PROGRAMS[current];
    const many = `${still.length} of ${PROGRAMS.length} programs pass`;
    if (isDone) {
      room.say(`${hasFailed ? `It asked for ${asks} instead of ${right}, and wrote a new program. ` : ''}Out of ${PROGRAMS.length} programs, this is the only one that passes your ${plural(tests.length, 'test')}. It’s right for every order.${task === 4 && tests.length <= FEW && !room.isMet(5) ? ' And you needed no more than three tests, so the next task is done, too.' : ''}`, 'is-good');
      room.reach(4);
      if (tests.length <= FEW) room.reach(5);
    } else if (task === 5 && tests.length === FEW) {
      const miss = wrongFor(current);
      room.say(`Three tests, and ${many}. The model takes the shortest of them, and ${miss ? `that one is wrong for ${plural(miss, 'mug')}` : 'was lucky this time'}. Throw the tests away, and choose others.`, 'is-bad');
    } else if (hasFailed) {
      room.say(`It asked for ${asks}, and ${right} is right. So the model wrote the shortest program that passes ${tests.length === 1 ? 'your test' : `all ${tests.length} tests`}.${onlyFor ? ` Look at it: it made an exception for just ${plural(onlyFor, 'mug')}.` : ''} ${many}.`);
    } else if (still.length === before) room.say(`Passed, and you’re no wiser: ${many}, as before. Ask for something that the rule treats differently.`);
    else room.say(`Passed. That ruled out ${plural(before - still.length, 'program')}, and ${many}. Is this one right for every order?`);
  }

  function clearTests() {
    tests = [];
    layer.classList.remove('is-solved');
    write(0, false);
    showPegs();
    showWall();
    setMugs(mugs);
    room.say(
      task === 5
        ? 'Three tests are all you get. Where does the rule do something new, and where does it do it again?'
        : 'Each card is a program that the model could write, with the shortest ones at the top. Order some mugs, and ring the bell. That becomes a test, and every card that fails it falls.'
    );
  }

  return {
    show(next) {
      task = next;
      showIf(layer, true);
      room.bench.clear();
      showIf(wall, task > 3);
      showIf(tests4, task === 3);
      if (task === 3) {
        tests = [...GIVEN];
        layer.classList.remove('is-solved');
        write(NEARLY, false);
        showPegs();
        setMugs(3);
        room.say('Push the brass paddle to order mugs, and ring the bell. The ribbon marks the free ones.');
        return;
      }
      room.bench.buttons([['Throw the tests away', clearTests]]);
      clearTests();
    },
    hide: () => showIf(layer, false),
  };
}
