/** Modern AI, lesson 2: join pairs of letters into tokens, try them on new words, then pack a context window. */
import { TOKEN_WORDS, countPairs, joinPair, tokenize } from './ai-engine.mjs?v=1';
import { redraw, sprite } from './lab-pieces.mjs?v=4';
import { backRoom, group, label, makeStage, onDrag, onTap, pause, shape } from './lab-scene.mjs?v=2';

const JOINS = 4;
const FEW = 20;
const CELL = 20;
const HEIGHT = 316;

/* The window, and what could go into it. */
const WINDOW = { x: 206, y: 34, width: 140, tokens: 8000, tall: 264 };
const ANSWER = 1500;
const PACKS = {
  rules: { text: 'rules', tokens: 800, look: 'is-rules' },
  chat: { text: 'chat so far', tokens: 5000, short: 600, look: 'is-chat' },
  returns: { text: 'note: returns', tokens: 1200, look: 'is-notes' },
  refunds: { text: 'note: refunds', tokens: 1200, look: 'is-notes' },
  parking: { text: 'note: parking', tokens: 1200, look: 'is-other' },
  question: { text: 'question', tokens: 600, look: 'is-question' },
};
const thousands = (number) => number.toLocaleString('en-US');

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Eight words, cut into pieces' });
  const layer = group({});
  stage.append(backRoom({ height: HEIGHT, light: [180, 120, 210] }), layer);
  room.stage.append(stage);

  let words = TOKEN_WORDS.map((word) => [...word]);
  let joins = [];
  let chosen = null; // the pair that is lit up
  let typed = 'ringing';
  const found = new Set();
  const inWindow = new Set();
  let isShort = false;
  let answer = null;
  let isBusy = false;

  const pieceCount = () => words.reduce((sum, pieces) => sum + pieces.length, 0);

  /** One word as a row of pieces. `press` hears which piece was tapped. */
  function drawWord(pieces, x, y, { cell = CELL, press, isLit = () => false, key = '' } = {}) {
    let at = 0;
    return pieces.map((piece, i) => {
      const left = x + at;
      const width = piece.length * cell - 2;
      at += piece.length * cell;
      const el = group(
        { transform: `translate(${left} ${y})` },
        press ? shape('rect', { x: -1, y: -5, width: width + 2, height: 38, fill: 'transparent' }) : null,
        shape('rect', { width, height: 28, class: `token ${isLit(i) ? 'is-lit' : piece.length > 1 ? 'is-whole' : ''}` }),
        label(piece, width / 2, 19, { class: 's-ink is-strong' })
      );
      if (press) {
        onTap(el, `${piece}, in ${pieces.join('')}`, () => press(i));
        el.dataset.key = `piece-${key}-${i}`;
      }
      return el;
    });
  }

  /* Task 1: join the pairs. */
  function showJoins() {
    const isPair = (pieces, i) => chosen && pieces[i] === chosen[0] && pieces[i + 1] === chosen[1];
    const count = pieceCount();
    redraw(
      layer,
      label(`${count} pieces`, 14, 24, { class: 's-big', 'text-anchor': 'start' }),
      label(`${joins.length} of ${JOINS} joins used`, 346, 22, { class: 's-small', 'text-anchor': 'end' }),
      ...words.flatMap((pieces, w) =>
        drawWord(pieces, 12 + (w % 2) * 174, 42 + Math.floor(w / 2) * 44, {
          key: w,
          isLit: (i) => isPair(pieces, i) || isPair(pieces, i - 1),
          press: (i) => choose(pieces, i),
        })
      ),
      ...joins.map(([left, right], i) =>
        group(
          { transform: `translate(${14 + i * 85} 238)` },
          shape('rect', { width: 78, height: 62, class: 'result-board' }),
          label(`${left} + ${right}`, 39, 22, { class: 's-small' }),
          label(left + right, 39, 47, { class: 's-label' })
        )
      )
    );
  }

  function choose(pieces, i) {
    if (joins.length >= JOINS || room.isMet(0)) return;
    const at = i < pieces.length - 1 ? i : i - 1;
    if (at < 0) return;
    chosen = [pieces[at], pieces[at + 1]];
    const { count } = countPairs(words).find(({ pair }) => pair[0] === chosen[0] && pair[1] === chosen[1]);
    room.sound('tick');
    showJoins();
    joinButton.disabled = false;
    room.say(`“${chosen[0]}” and “${chosen[1]}” stand together ${count === 1 ? 'only once' : `${count} times`}. ${count >= 4 ? 'Join them?' : 'Is there a more common pair?'}`);
  }

  function join() {
    if (!chosen) return;
    const before = pieceCount();
    words = words.map((pieces) => joinPair(pieces, chosen));
    joins.push(chosen);
    const saved = before - pieceCount();
    const made = chosen.join('');
    chosen = null;
    joinButton.disabled = true;
    room.sound('seal');
    showJoins();
    if (pieceCount() <= FEW) {
      room.say(`From 46 pieces to ${pieceCount()}, with ${joins.length} joins. You found “ing” just by counting, without knowing any grammar.`, 'is-good');
      room.reach(0);
      againButton.hidden = true;
    } else if (joins.length === JOINS) room.say(`Four joins are used up, and ${pieceCount()} pieces are left. Start again, and always take the pair that stands together most often.`, 'is-bad');
    else room.say(`“${made}” is a piece of its own now. That saved ${saved}. A new piece can be joined again.`);
  }

  /* Task 2: other words. */
  function showTyped() {
    const pieces = tokenize(typed, joins);
    const cell = Math.min(30, 330 / Math.max(1, typed.length));
    const width = typed.length * cell;
    redraw(
      layer,
      label(typed ? `${pieces.length} ${pieces.length === 1 ? 'token' : 'tokens'}` : 'Type a word', 180, 44, { class: 's-big' }),
      ...drawWord(pieces, 180 - width / 2, 66, { cell }),
      label('Pieces it knows, besides single letters', 180, 140, { class: 's-tiny' }),
      ...joins.map((pair, i) =>
        group({ transform: `translate(${14 + (i % 4) * 84} ${154 + Math.floor(i / 4) * 40})` }, shape('rect', { width: 78, height: 32, class: `token is-whole ${pieces.includes(pair.join('')) ? 'is-lit' : ''}` }), label(pair.join(''), 39, 21, { class: 's-ink is-strong' }))
      ),
      ...[['two', '6 letters or more, but only 2 tokens'], ['many', '6 tokens or more']].map(([id, text], i) =>
        group({ transform: `translate(24 ${264 + i * 24})` }, shape('circle', { r: 7, cy: -4, class: found.has(id) ? 'order-dot' : 'memory-slot' }), label(text, 16, 0, { class: 's-small', 'text-anchor': 'start' }))
      )
    );
  }

  function read(text) {
    typed = text.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14);
    const pieces = tokenize(typed, joins);
    if (typed.length >= 6 && pieces.length <= 2) found.add('two');
    if (pieces.length >= 6) found.add('many');
    showTyped();
    if (found.size === 2) {
      room.reach(1);
      room.say(`Words that look like the training text need few tokens. “${pieces.length >= 6 ? typed : 'zither'}” doesn’t, so it’s read almost letter by letter. It costs more, too.`, 'is-good');
    } else if (!typed) room.say('Type any word. It’s cut with the eight joins below.');
    else room.say(`“${typed}” becomes ${pieces.join(' | ')}. ${found.has('two') ? 'Now find a word that needs six tokens or more.' : found.has('many') ? 'Now find a long word that needs only two.' : ''}`);
  }

  /* Task 3: the window. */
  const sizeOf = (id) => (id === 'chat' && isShort ? PACKS.chat.short : PACKS[id].tokens);
  const tallOf = (tokens) => (tokens / WINDOW.tokens) * WINDOW.tall;
  const used = () => [...inWindow].reduce((sum, id) => sum + sizeOf(id), 0);

  function showWindow() {
    let y = WINDOW.y;
    const parts = [];
    const pack = (id, x, top, width, height) => {
      const { text, look } = PACKS[id];
      const el = group(
        {},
        shape('rect', { x: -width / 2, y: -Math.max(height, 34) / 2, width, height: Math.max(height, 34), fill: 'transparent' }),
        shape('rect', { x: -width / 2, y: -height / 2 + 1, width, height: height - 2, class: `token pack ${look}` }),
        height > 40 || !inWindow.has(id) ? label(thousands(sizeOf(id)), 0, 15, { class: 's-ink is-small' }) : null,
        label(id === 'chat' && isShort ? 'chat, short' : text, 0, height > 40 || !inWindow.has(id) ? 0 : 4, { class: 's-ink is-strong' })
      );
      const piece = sprite(el, x, top + height / 2);
      const home = [piece.x, piece.y];
      const toggle = () => {
        if (isBusy) return;
        if (inWindow.has(id)) inWindow.delete(id);
        else if (used() + sizeOf(id) > WINDOW.tokens) {
          room.say(`That doesn’t fit. ${thousands(WINDOW.tokens - used())} tokens are free, and this needs ${thousands(sizeOf(id))}.`, 'is-bad');
          return;
        } else inWindow.add(id);
        answer = null;
        room.sound('select');
        showWindow();
        room.say(`${thousands(used())} of 8,000 tokens are used. ${thousands(WINDOW.tokens - used())} are left for the answer.`);
      };
      el.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        toggle();
      });
      for (const [name, value] of [['tabindex', 0], ['role', 'button'], ['aria-label', `${text}, ${sizeOf(id)} tokens, ${inWindow.has(id) ? 'in the window' : 'outside'}`]]) el.setAttribute(name, value);
      el.dataset.key = `pack-${id}`;
      onDrag(stage, el, {
        start: () => !isBusy,
        move: (at, { last }) => piece.jump(piece.x + at.x - last.x, piece.y + at.y - last.y),
        end: (_, { hasMoved }) => {
          const isOver = piece.x > WINDOW.x - 30;
          if (!hasMoved || isOver !== inWindow.has(id)) toggle();
          if (el.isConnected) piece.to(...home, 160);
        },
      });
      return el;
    };
    for (const id of Object.keys(PACKS).filter((name) => inWindow.has(name))) {
      const height = tallOf(sizeOf(id));
      parts.push(pack(id, WINDOW.x + WINDOW.width / 2, y, WINDOW.width - 8, height));
      y += height;
    }
    const waiting = Object.keys(PACKS).filter((name) => !inWindow.has(name));
    const answerTall = answer ? tallOf(answer.shown) : 0;
    redraw(
      layer,
      label('Window: 8,000 tokens', WINDOW.x + WINDOW.width / 2, 22, { class: 's-small' }),
      shape('rect', { x: WINDOW.x, y: WINDOW.y - 3, width: WINDOW.width, height: WINDOW.tall + 6, class: 'result-board' }),
      answer ? shape('rect', { x: WINDOW.x + 4, y: y + 1, width: WINDOW.width - 8, height: Math.max(3, answerTall - 2), class: `token pack ${answer.isCut ? 'is-cut' : 'is-answer'}` }) : label(`${thousands(WINDOW.tokens - used())} free`, WINDOW.x + WINDOW.width / 2, Math.min(y + 22, 290), { class: 's-tiny' }),
      answer && answerTall > 14 ? label(answer.isCut ? 'answer, cut off' : 'answer', WINDOW.x + WINDOW.width / 2, y + answerTall / 2 + 4, { class: 's-ink is-strong' }) : null,
      ...waiting.map((id, i) => pack(id, 98, 34 + i * 45, 168, 40)),
      ...parts
    );
  }

  async function ask() {
    if (isBusy) return;
    const free = WINDOW.tokens - used();
    const missing = ['question', 'rules', 'returns', 'refunds', 'chat'].find((id) => !inWindow.has(id));
    if (missing === 'question') {
      room.say('There’s no question in the window. The model sees nothing else.', 'is-bad');
      return;
    }
    isBusy = true;
    const goal = Math.min(ANSWER, free);
    for (let part = 1; part <= 5; part += 1) {
      answer = { shown: (goal * part) / 5, isCut: false };
      showWindow();
      room.sound('tick');
      await pause(110);
    }
    answer.isCut = goal < ANSWER;
    showWindow();
    isBusy = false;
    if (answer.isCut) room.say(`“You can return the boots, and the money will arr” … The answer needed 1,500 tokens, and only ${thousands(free)} were free.`, 'is-bad');
    else if (missing === 'rules') room.say('It answered, but not like a shop assistant. Nobody told it to be one. The rules are missing.', 'is-bad');
    else if (missing === 'chat') room.say('“Which boots do you mean?” That was said earlier in the chat, and the model can’t see it.', 'is-bad');
    else if (missing) room.say(`The question was about returning boots and getting the money back. The note on ${missing} is missing.`, 'is-bad');
    else {
      room.reach(2);
      room.say(`A full answer, with everything it needed${inWindow.has('parking') ? '. The note on parking was only ballast' : ''}. The long chat became a short summary, and that made the room.`, 'is-good');
    }
  }

  const [joinButton, againButton] = room.bench.buttons([
    ['Join this pair', join, 'is-main'],
    ['Start again', () => {
      words = TOKEN_WORDS.map((word) => [...word]);
      joins = [];
      chosen = null;
      joinButton.disabled = true;
      showJoins();
      room.say('Back to single letters. Tap a letter to see how often it stands next to its neighbor.');
    }],
  ]);
  const typing = room.bench.part('room-field');
  typing.innerHTML = '<label class="room-name" for="token-word">Any word, a to z</label><input id="token-word" class="room-type" type="text" maxlength="14" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done">';
  const input = typing.querySelector('input');
  input.addEventListener('input', () => read(input.value));
  input.addEventListener('keydown', (event) => event.key === 'Enter' && input.blur());
  const tries = room.bench.buttons(['stringing', 'swing', 'zither'].map((word) => [word, () => { input.value = word; read(word); }]));
  const [shortButton, askButton] = room.bench.buttons([
    ['Summarize the chat', () => {
      isShort = !isShort;
      if (!isShort && used() > WINDOW.tokens) inWindow.delete('chat');
      answer = null;
      shortButton.textContent = isShort ? 'Use the full chat' : 'Summarize the chat';
      showWindow();
      room.say(isShort ? 'The chat takes 600 tokens instead of 5,000. Small details are lost.' : 'The full chat is back, with 5,000 tokens.');
    }],
    ['Ask the model', ask, 'is-main'],
  ]);

  room.onTask = (task) => {
    joinButton.parentElement.hidden = task !== 0;
    typing.hidden = task !== 1;
    tries[0].parentElement.hidden = task !== 1;
    shortButton.parentElement.hidden = task !== 2;
    if (task === 0) {
      joinButton.disabled = true;
      showJoins();
      room.say('Tap a letter to see how often it stands next to its neighbor. You have four joins, so make them count.');
    }
    if (task === 1) {
      // The same rule goes on by itself until eight joins are learned.
      while (joins.length < 8) {
        const { pair } = countPairs(words)[0];
        joins.push(pair);
        words = words.map((pieces) => joinPair(pieces, pair));
      }
      input.value = typed;
      showTyped();
      room.say('The same rule made four more joins. Now try them on words that weren’t in the text. Type one, or take one from below.');
    }
    if (task === 2) {
      showWindow();
      room.say('“Can I return my boots, and when do I get my money?” Put in what the model needs. The answer takes about 1,500 tokens, and it has to fit in the window too.');
    }
  };
  room.onTask(0);
}

const emblem = () =>
  group({}, ...[['s', -46, -26, 20], ['t', -24, -26, 20], ['r', -2, -26, 20], ['ing', 20, -26, 34], ['string', -34, 10, 68]].map(([text, x, y, width]) => group({ transform: `translate(${x} ${y})` }, shape('rect', { width, height: 28, class: `token ${text.length > 1 ? 'is-whole' : ''}` }), label(text, width / 2, 19, { class: 's-ink is-strong' }))));

export const tokensLab = {
  title: 'From letters to tokens',
  invite: 'Join letters into tokens the way a tokenizer does, test them on your own words, and pack a context window.',
  emblem,
  goals: [`Get the eight words down to ${FEW} pieces, with four joins`, 'Find a long word with two tokens, and one with six or more', 'Pack the window so that the answer still fits'],
  build,
};
