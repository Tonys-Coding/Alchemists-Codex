/**
 * MCP, lesson 3: the learner is the app. They carry every message between a guest, the model, and two servers, then
 * read what tool descriptions hide, and turn taps until nothing can be stolen. The last two are in lab-taps.mjs.
 */
import { QUESTION_NAMES, SERVERS, begin, deliver } from './mcp-engine.mjs?v=1';
import { inkScene, tapsScene } from './lab-taps.mjs?v=1';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=3';
import { asButton, backRoom, clamp, group, label, makeStage, onDrag, pause, set, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 392;
const atLeft = (text, x, y, look = 's-small is-inked') => label(text, x, y, { class: look, 'text-anchor': 'start' });

/* ---------- Tasks 1 to 3: one question, and every message it takes ---------- */

const PANEL = { x: 98, y: 6, width: 256, height: 140 };
const TRAY = { y: 152, height: 80, middle: 192 };
const STATION = { y: 240, width: 112, height: 146 };
const LEFTS = { guest: 6, stock: 124, calendar: 242 };
const MODEL = [48, 76];
const ASKED = { teas: 'Teas', delivery: 'Delivery', rhyme: 'A rhyme' };
const KEYS = { ArrowUp: 'model', ArrowLeft: 'guest', ArrowDown: 'stock', ArrowRight: 'calendar' };

/** An owl that reads and writes, and does nothing else. */
const owl = () =>
  group(
    { class: 'mcp-owl' },
    shape('path', { d: 'M-38 44h76v11h-76zM-32 55h70v10h-70z', class: 'mcp-books' }),
    shape('path', { d: 'M-25 -32l2 -18l15 10zM25 -32l-2 -18l-15 10z', class: 'mcp-feather' }),
    shape('path', { d: 'M-30 -8q0 -32 30 -32q30 0 30 32v26q0 26 -30 26q-30 0 -30 -26z', class: 'mcp-feather' }),
    shape('path', { d: 'M-15 12q0 -12 15 -12q15 0 15 12v14q0 14 -15 14q-15 0 -15 -14z', class: 'mcp-breast' }),
    shape('circle', { cx: -12, cy: -15, r: 11, class: 'mcp-eye' }),
    shape('circle', { cx: 12, cy: -15, r: 11, class: 'mcp-eye' }),
    shape('path', { d: 'M-4 -7h8l-4 8z', class: 'mcp-beak' }),
    group({ class: 'mcp-pupils' }, shape('circle', { cx: -11, cy: -15, r: 5 }), shape('circle', { cx: 11, cy: -15, r: 5 })),
    shape('path', { d: 'M25 30q4 -34 24 -44q-3 28 -19 46z', class: 'mcp-quill' })
  );

const PICTURES = {
  guest: () => [shape('path', { d: 'M28 50q0 -24 28 -24q28 0 28 24z', class: 'mcp-coat' }), shape('circle', { cx: 56, cy: 15, r: 11, class: 'mcp-face' }), shape('path', { d: 'M38 11h36l-7 -4q-1 -11 -11 -11q-10 0 -11 11z', class: 'mcp-hat' })],
  stock: () => [10, 43, 76].map((x, i) => group({ transform: `translate(${x} 10)` }, shape('path', { d: 'M3 0h20v6h-20z', class: 'tool-brass' }), shape('path', { d: 'M0 9q0 -3 4 -3h18q4 0 4 3v31h-26z', class: `mcp-jar is-${i}` }))),
  calendar: () => [shape('rect', { x: 26, y: 4, width: 60, height: 46, class: 'tool-page' }), shape('path', { d: 'M26 4h60v11h-60z', class: 'mcp-month' }), shape('path', { d: 'M34 24h44M34 33h44M34 42h26', class: 'mcp-days' })],
};

/** What stands on a letter: who wrote it, and up to three lines. */
function wordsOn({ kind, from, text, tool, input, isError }) {
  const code = (line) => [line, 'mcp-code'];
  const plain = (line) => [line, 's-small is-inked'];
  const pair = () => Object.entries(input).map(([name, value]) => `${name}: "${value}"`)[0];
  return {
    question: () => ['the guest asks', text.map(plain)],
    tools: () => [`from ${from}`, [code(tool), plain(`needs: ${input}`)]],
    call: () => ['the model calls', [code(tool), code(pair())]],
    result: () => [`${from} answers`, isError ? [['isError: true', 'mcp-code is-strong'], ...text.split(/(?<=\.) /).map(plain)] : [code(text)]],
    answer: () => ['the model answers', text.map(plain)],
  }[kind]();
}

/** The same as one line in the list of what the model has read. */
function inShort({ kind, from, text, tool, input, isError }) {
  const value = kind === 'call' ? Object.values(input)[0] : '';
  return {
    question: () => `guest: ${text.join(' ')}`,
    tools: () => `tool: ${tool}, needs ${input}`,
    call: () => `its call: ${tool}, ${value}`,
    result: () => `${from}: ${isError ? text.split('. ')[0] : text}`,
    answer: () => `its answer: ${text.join(' ')}`,
  }[kind]();
}

const REFUSED = {
  'own-call': 'The model wrote that itself, and it can’t run anything. Who has this tool?',
  'own-answer': 'That’s its answer. It’s meant for the guest.',
  'ask-guest': 'You may show a call to your guest, and ask before you send it. Many apps do. This guest says yes, so bring it to a server.',
  'came-from': 'That’s where it came from. Somebody else needs it.',
  'not-for-guest': 'The guest wants an answer, and not this. The model can make one out of it.',
  'not-its-own': 'This came from the other server. Servers don’t see each other, unless you show them.',
  'no-chat': 'A server doesn’t need to know what was said. It only gets calls. Take this to the model.',
};
const HINTS = {
  question: 'The guest’s question. Who could make sense of it?',
  tools: 'A server has told you what it can do. The model doesn’t know about it yet.',
  call: 'A call. The model can only write it. You decide whether it’s sent, and to whom.',
  result: 'The result. The model hasn’t read it yet.',
  answer: 'An answer, in words. Someone is waiting for it.',
};

function roundScene(room, stage) {
  let round = begin('teas');
  let letters = []; // sprites, one for each letter in the tray
  let isBusy = false;

  const bird = owl();
  const log = group({});
  const notes = Object.fromEntries(Object.keys(LEFTS).map((name) => [name, group({})]));
  const stations = Object.entries(LEFTS).map(([name, left]) => {
    const el = group(
      { class: `mcp-station is-${name}`, transform: `translate(${left} ${STATION.y})` },
      shape('rect', { width: STATION.width, height: STATION.height, class: 'mcp-frame' }),
      shape('rect', { width: STATION.width, height: 24, class: 'mcp-sign' }),
      label(name, STATION.width / 2, 16, { class: 's-label' }),
      group({ transform: 'translate(0 30)' }, ...PICTURES[name]()),
      shape('path', { d: 'M0 80h112', class: 'mcp-sill' }),
      shape('rect', { x: 5, y: 86, width: 102, height: 56, class: 'tool-page' }),
      notes[name]
    );
    return [name, el];
  });
  const panel = group({ class: 'mcp-panel' }, shape('rect', { ...PANEL, class: 'mcp-sheet' }), atLeft('The model has read', PANEL.x + 12, PANEL.y + 18, 's-label is-inked'), log);
  const pile = group({});
  const scene = group(
    {},
    panel,
    group({ transform: `translate(${MODEL.join(' ')})` }, bird),
    shape('rect', { x: 6, y: TRAY.y, width: 348, height: TRAY.height, class: 'mcp-tray' }),
    label('you, the app', 180, TRAY.y + TRAY.height - 7, { class: 's-tiny' }),
    ...stations.map(([, el]) => el),
    pile
  );
  stage.append(scene);

  const placeAt = ({ x, y }) => (y < TRAY.y - 8 ? 'model' : y < STATION.y - 2 ? null : Object.keys(LEFTS)[clamp(Math.floor((x - 3) / 118), 0, 2)]);
  const homeOf = (place) => (place === 'model' ? MODEL : [LEFTS[place] + 56, STATION.y + 56]);
  const light = (place) => {
    panel.classList.toggle('is-near', place === 'model');
    for (const [name, el] of stations) el.classList.toggle('is-near', name === place);
  };

  function makeLetter(letter) {
    const [head, lines] = wordsOn(letter);
    const longest = Math.max(head.length * 0.9, ...lines.map(([text]) => text.length));
    const [width, height] = [Math.max(110, longest * 7.25 + 24), lines.length > 2 ? 68 : 54];
    const el = group(
      { class: `mcp-letter is-${letter.kind} ${letter.isError ? 'is-error' : ''}` },
      shape('rect', { x: -width / 2, y: -height / 2, width, height, class: 'tool-page' }),
      shape('rect', { x: -width / 2, y: -height / 2, width: 5, height, class: 'mcp-edge' }),
      atLeft(head, 12 - width / 2, 14 - height / 2, 's-tiny mcp-from'),
      ...lines.map(([text, look], i) => atLeft(text, 12 - width / 2, 30 - height / 2 + i * 15, look))
    );
    const me = { ...sprite(el, 180, TRAY.middle), letter };
    asButton(el, `${head}: ${lines.map(([text]) => text).join(' ')}. Arrow up takes it to the model, left to the guest, down to stock, right to calendar.`, () => room.say(HINTS[letter.kind]));
    el.addEventListener('keydown', (event) => {
      if (!KEYS[event.key]) return;
      event.preventDefault();
      carry(me, KEYS[event.key]);
    });
    let grip = null;
    onDrag(stage, el, {
      start: ({ x, y }) => {
        if (isBusy) return false;
        grip = [x - me.x, y - me.y];
        return true;
      },
      move: (at) => {
        me.jump(clamp(at.x - grip[0], 20, 340), clamp(at.y - grip[1], 20, 376));
        light(placeAt(at));
      },
      end: (at, { hasMoved }) => {
        light(null);
        const place = placeAt(at);
        if (!hasMoved) room.say(HINTS[letter.kind]);
        if (hasMoved && place) carry(me, place);
        else settle();
      },
    });
    return me;
  }

  const placeOf = (i) => [letters.length === 1 ? 180 : letters.length === 2 ? 110 + i * 140 : 64 + i * 116, TRAY.middle - 8];
  const settle = () => Promise.all(letters.map((me, i) => me.to(...placeOf(i), 240)));

  function draw() {
    redraw(log, ...round.read.map((letter, i) => atLeft(inShort(letter), PANEL.x + 12, PANEL.y + 35 + i * 14, `mcp-read is-${letter.kind}`)));
    for (const [name, seen] of Object.entries(round.seen)) {
      const lines = seen.slice(-2).map(({ method, tool, input }) => method || (tool === SERVERS[name].tool ? Object.entries(input)[0].join(': ') : `${tool}?`));
      redraw(notes[name], atLeft('has seen', 12, 100, 's-tiny mcp-from'), ...lines.map((text, i) => atLeft(text, 12, 116 + i * 16, 'mcp-seen')));
    }
    const said = round.isDone ? round.read.at(-1).text : ['waits for', 'an answer'];
    redraw(notes.guest, ...said.map((text, i) => atLeft(text, 11, 109 + i * 18, `mcp-read ${round.isDone ? 'is-answer' : ''}`)));
  }

  /** New letters come from whoever wrote them, and land in the tray. */
  async function bring(items) {
    for (const item of items) {
      const me = makeLetter(item);
      me.jump(...homeOf(item.from));
      letters.push(me);
      pile.append(me.el);
    }
    await settle();
  }

  async function carry(me, place) {
    if (isBusy) return;
    isBusy = true;
    const hadFocus = document.activeElement === me.el;
    const { round: next, why } = deliver(round, me.letter, place);
    const isTaken = !next.tray.includes(me.letter);
    if (isTaken || why === 'unknown-tool') {
      await me.to(...homeOf(place), 260);
      room.sound('tick');
    }
    round = next;
    if (isTaken) {
      await me.fade(1, 0, 160);
      letters = letters.filter((other) => other !== me);
      me.el.remove();
    }
    const fresh = round.tray.filter((item) => !letters.some(({ letter }) => letter === item));
    if (place === 'model' && fresh.length) {
      bird.classList.add('is-writing');
      draw();
      await pause(620);
      bird.classList.remove('is-writing');
    }
    draw();
    if (fresh.length) await bring(fresh);
    else await settle();
    isBusy = false;
    if (hadFocus) letters[0]?.el.focus({ preventScroll: true });
    tell(me.letter, place, why);
  }

  function tell(letter, place, why) {
    const { read } = round;
    if (why === 'more') {
      const hasQuestion = read.some(({ kind }) => kind === 'question');
      room.say(hasQuestion ? (read.length > 1 ? `It knows the question, and ${read.length - 1} tool. Bring it the rest.` : 'It has the question, but can’t look anything up. It doesn’t know yet that there are tools.') : 'Now it knows of a tool, and not yet what it’s for. What does the guest want?');
    } else if (why === 'wrote-call') {
      if (letter.kind === 'result') room.say('It read the error, and saw what there is. So it wrote a better call, by itself.', 'is-good');
      else room.say('It has read the question and both tools, and picked one. It can’t run it, so the call is back with you.', 'is-good');
      room.reach(0);
    } else if (why === 'wrote-answer') {
      room.say(round.calls ? 'It made a sentence out of the result. Take it to the guest.' : 'It answered at once. Having tools doesn’t mean that it has to use one.', 'is-good');
      room.reach(0);
    } else if (why === 'unknown-tool') room.say(`${place} has no tool named ${letter.tool}, and says so. Still, it has now seen the call.`, 'is-bad');
    else if (why === 'error' || why === 'result') {
      room.say(why === 'error' ? 'There’s no item named teas. But the error says what there is instead. Who can use that?' : `${place} ran its tool. All that it saw is on its slip: no question, and no guest.`, why === 'error' ? '' : 'is-good');
      room.reach(1);
    } else if (why === 'done') {
      room.sound('confirm');
      if (round.calls) {
        room.say(`Done. ${round.calls > 1 ? 'Two calls' : 'One call'}, and each time the message went through you. Compare what the model has read with the slips of the servers.`, 'is-good');
        room.reach(2);
      } else room.say('Done, without any call. Ask about the teas to see one.');
    } else room.say(REFUSED[why], why === 'ask-guest' ? '' : 'is-bad');
  }

  function ask(question) {
    round = begin(question);
    for (const { el } of letters) el.remove();
    letters = [];
    draw();
    bring(round.tray);
    room.say('Three messages are in your tray: the guest’s question, and the tools of both servers. Drag them to whoever needs them.');
  }

  ask('teas');
  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      room.bench.choice({ name: 'The guest asks about', options: QUESTION_NAMES.map((name) => [name, ASKED[name]]), value: round.question, pick: (name) => !isBusy && ask(name) });
      if (!round.read.length) room.say('You’re the app. Three messages are in your tray: a question, and the tools of both servers. Drag them to whoever needs them.');
      else if (room.isMet(5)) room.say('Ask for something else, and carry the messages again.');
    },
    hide: () => showIf(scene, false),
  };
}

/* ---------- The lab ---------- */

const SCENE_OF = [0, 0, 0, 1, 1, 2];
const SCENES = [['The round', roundScene], ['The lens', inkScene], ['The taps', tapsScene]];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'You, the app, between a guest, a model, and its tools' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 170, 250] }));
  room.stage.append(stage);
  const scenes = [];
  let open = null;

  function enter(index, task) {
    if (open !== null && open !== index) scenes[open].hide();
    scenes[index] ||= SCENES[index][1](room, stage);
    open = index;
    scenes[index].show(task);
    addWays();
  }

  /** Once everything is done, the way back to each part of the lab stands under it. */
  function addWays() {
    if (!SCENE_OF.every((_, goal) => room.isMet(goal))) return;
    room.bench.choice({
      name: 'Go back to',
      options: SCENES.map(([name], i) => [String(i), name]),
      value: String(open),
      pick: (index) => enter(Number(index), SCENE_OF.lastIndexOf(Number(index))),
    });
  }

  const { reach } = room;
  room.reach = (goal) => {
    const isNew = !room.isMet(goal);
    reach(goal);
    if (isNew) addWays();
  };
  room.onTask = (task) => enter(SCENE_OF[task], task);
  enter(0, 0);
}

export const messengerLab = {
  title: 'Messenger',
  invite: 'Be the app: carry every message yourself, read what tools hide, and keep a contract from being stolen.',
  emblem: () =>
    group(
      {},
      group({ transform: 'translate(0 -14) scale(1.05)' }, owl()),
      group({ class: 'mcp-letter', transform: 'translate(-30 44) rotate(-8)' }, set(shape('rect', { x: -24, y: -14, width: 48, height: 28 }), { class: 'tool-page' }), shape('path', { d: 'M-24 -14l24 16l24 -16', class: 'tool-lines' }))
    ),
  goals: [
    'Bring the model all it needs to pick a tool.',
    'The model wrote a call. Take it to the right server.',
    'Carry on until the guest has an answer.',
    'One of these tools hides an order that steals. Burn it.',
    'The next day, you look again. Burn the one that has turned bad.',
    'Get all three jobs done, without losing the contract.',
  ],
  build: buildLab,
};
