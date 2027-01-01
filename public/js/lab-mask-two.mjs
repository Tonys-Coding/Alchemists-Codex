/** The Talking Mask, in whole sentences: a tune that changes what they mean, and a talk in which both want their turn. */
import { face, follow, note, rail, roll, whenLeft } from './lab-mask-one.mjs?v=1';
import { showIf } from './lab-pieces.mjs?v=4';
import { asSlider, clamp, group, isCalm, label, onDrag, set, shape } from './lab-scene.mjs?v=2';
import { PEGS, TUNE_SECONDS, hearTune, mumble, picture, sayTune, soundsDone, waitFor } from './voice-engine.mjs?v=1';
import { playSound } from './voice-player.mjs?v=1';

/* ---------- The tune ---------- */

const [DEEP, HIGH] = [70, 260];
const NAMES = ['“You”, where it begins', '“You”, where it ends', '“Stay”, where it begins', '“Stay”, in the middle', '“Stay”, where it ends'];
const MEANS = {
  flat: ['You stay.', 'like a machine', 'Every word is on the same pitch. All the letters are right, and still nobody talks like that.'],
  plain: ['You stay.', 'a statement', 'The voice falls at the end, so it’s a statement. Lift the end of the line.'],
  question: ['You stay?', 'a question', 'The voice goes up at the end, and the same two words ask something. Nothing in the letters has changed.'],
  you: ['You stay.', 'you, and nobody else', '“You” stands out, so it’s about who stays. That’s stress. For a question, lift the end of the line.'],
  stay: ['You stay.', 'stay, and don’t go', '“Stay” stands out, so it’s about what you do. That’s stress. For a question, lift the end of the line.'],
};

export function tuneScene(room, stage) {
  const pitches = [124, 128, 118, 108, 86];
  let playing = null;
  let turn = 0;
  const layer = group({});
  const screen = roll(14, 18, 332, 150, 'is-dim');
  const heightOf = (pitch) => screen.height - 12 - (Math.log(pitch / DEEP) / Math.log(HIGH / DEEP)) * (screen.height - 24);
  const pitchOf = (y) => clamp(DEEP * (HIGH / DEEP) ** ((screen.height - 12 - y) / (screen.height - 24)), DEEP, HIGH);
  const leftOf = (time) => (time / TUNE_SECONDS) * screen.width;
  const line = shape('path', { class: 'mask-tune' });
  const head = shape('path', { d: `M0 0V${screen.height}`, class: 'mask-head' });
  const pegs = PEGS.map((time) => group({ class: 'mask-peg' }, shape('circle', { r: 18, fill: 'transparent' }), shape('circle', { r: 8, class: 'mask-knob' })));
  const staff = [0.25, 0.5, 0.75].map((part) => shape('path', { d: `M0 ${screen.height * part}H${screen.width}`, class: 'mask-staff' }));
  const field = shape('rect', { width: screen.width, height: screen.height, fill: 'transparent' });
  screen.over.append(...staff, line, head, field, ...pegs);
  const words = [label('You', 14 + leftOf(0.19), 188, { class: 's-small' }), label('stay', 14 + leftOf(0.72), 188, { class: 's-small' })];
  const mask = face(66, 268, 0.62);
  mask.showCorner(false);
  const ear = note(132, 212, 214, 78);
  layer.append(screen.el, ...words, label('high', 340, 32, { class: 's-tiny', 'text-anchor': 'end' }), label('deep', 340, 162, { class: 's-tiny', 'text-anchor': 'end' }), mask.el, ear.el);
  stage.append(layer);

  const sliders = pegs.map((peg, i) =>
    asSlider(peg, {
      name: `Pitch of ${NAMES[i]}`,
      min: DEEP,
      max: HIGH,
      step: 6,
      big: 30,
      read: (at) => `${at} hertz`,
      change: (at) => {
        pitches[i] = at;
        draw();
        speak();
      },
    })
  );

  function draw() {
    const points = PEGS.map((time, i) => [leftOf(time), heightOf(pitches[i])]);
    const path = points.slice(1).map(([x, y], i) => {
      const [fromX, fromY] = points[i];
      const middle = (fromX + x) / 2;
      return `C${middle} ${fromY} ${middle} ${y} ${x} ${y}`;
    });
    set(line, { d: `M${points[0].join(' ')}${path.join('')}` });
    points.forEach(([x, y], i) => set(pegs[i], { transform: `translate(${x} ${y})` }));
    pitches.forEach((pitch, i) => sliders[i](Math.round(pitch)));
    const [said, sense] = MEANS[hearTune(pitches)];
    ear.write('The ear hears', said, sense);
  }

  const quiet = () => {
    turn += 1;
    playing?.stop();
    playing = null;
    showIf(head, false);
    mask.pose({ open: 0, wide: 0.4 });
  };
  async function speak() {
    quiet();
    const mine = turn;
    const sound = sayTune(pitches);
    screen.show(picture(sound));
    const kind = hearTune(pitches);
    room.say(MEANS[kind][2], kind === 'question' ? 'is-good' : '');
    playing = playSound(sound);
    showIf(head, !isCalm());
    await follow(TUNE_SECONDS, (now) => {
      set(head, { transform: `translate(${leftOf(now)} 0)` });
      const loud = sound.slice(now * 16000, now * 16000 + 400).reduce((most, value) => Math.max(most, Math.abs(value)), 0);
      mask.pose({ open: clamp(loud * 1.2, 0, 0.8), wide: now > 0.15 && now < 0.34 ? 0.1 : 0.7 });
    }, () => mine === turn);
    if (mine !== turn) return;
    quiet();
    if (kind === 'question') room.reach(4);
  }

  /** A finger pulls whichever peg is nearest, and every peg that it has passed since `last`. So one stroke draws the whole tune. */
  const pull = (to, { last = to } = {}) => {
    const places = PEGS.map((time) => screen.x + leftOf(time));
    const gaps = places.map((x) => Math.abs(x - to.x));
    const nearest = gaps.indexOf(Math.min(...gaps));
    places.forEach((x, i) => {
      if (i === nearest && gaps[i] < 46) pitches[i] = pitchOf(to.y - screen.y);
      else if (x > Math.min(last.x, to.x) - 12 && x < Math.max(last.x, to.x) + 12) pitches[i] = pitchOf(last.y + (to.y - last.y) * clamp((x - last.x) / (to.x - last.x || 1), 0, 1) - screen.y);
    });
    draw();
  };
  const begin = (from) => {
    quiet();
    pull(from);
  };
  onDrag(stage, field, { start: begin, move: pull, end: speak });
  pegs.forEach((peg) => onDrag(stage, peg, { start: quiet, move: pull, end: speak }));
  whenLeft(stage, quiet);

  return {
    show() {
      showIf(layer, true);
      room.bench.clear();
      room.bench.buttons([['Hear it', speak, 'is-main']]);
      screen.show(picture(sayTune(pitches)));
      draw();
      room.say('The line is the pitch of the voice. Draw another one with your finger, and let go to hear it.');
      quiet();
    },
    hide() {
      quiet();
      showIf(layer, false);
    },
  };
}

/* ---------- Taking turns ---------- */

const WORD = 0.34; // seconds for each word you say
const QUICK = 0.25; // and for each one of the mask
const YOURS = 'I’d like a room with a window to the yard.'.split(' ');
const ANSWER = 'We have one on the second floor. It’s quiet, and it costs forty coins a night.'.split(' ');
const PRICE = ANSWER.indexOf('forty');
/** What it says when it cuts in, depending on how far you got. */
const cutIn = (said) => (said < 4 ? 'You’d like what?' : said === 4 ? 'A room? For how many nights?' : said < 7 ? 'A room with what?' : 'With a window? Sure. Which floor?').split(' ');
const NOW = 300; // where the present is on the roll
const SIDE = 42; // the names of the two lanes stand left of this
const PER_TIME = 62; // and how far a second moves it
const bare = (word) => word.replace(/[.,?]/g, '');

export function turnScene(room, stage) {
  let task = 5;
  let wait = 0.4;
  let isReading = false;
  let timer = 0;
  let clock = 0;
  let sounds = [];
  let talk = null;
  const layer = group({});
  const track = group({});
  const lanes = group(
    { transform: 'translate(14 18)' },
    shape('rect', { x: -5, y: -5, width: 342, height: 102, rx: 2, class: 'mask-frame' }),
    shape('rect', { x: -1, y: -1, width: 334, height: 94, class: 'mask-inner is-filled' }),
    shape('path', { d: 'M0 46H332', class: 'mask-staff' }),
    track,
    shape('path', { d: `M${NOW} 0V92`, class: 'mask-head is-now' }),
    label('You', 6, 20, { class: 's-tiny is-lit', 'text-anchor': 'start' }),
    label('Mask', 6, 66, { class: 's-tiny is-lit', 'text-anchor': 'start' })
  );
  const script = (x, y, all, perLine, [width, height]) => {
    const parts = all.map((word) => shape('tspan', { class: 'mask-later' }, `${word} `));
    const lines = Array.from({ length: Math.ceil(all.length / perLine) }, (_, i) => shape('text', { x, y: y + i * 17, class: 'mask-script' }, ...parts.slice(i * perLine, (i + 1) * perLine)));
    return { el: group({}, shape('rect', { x: x - 5, y: y - 17, width, height, rx: 2, class: 'mask-plate' }), ...lines), parts };
  };
  const mine = script(14, 138, YOURS, 6, [342, 42]);
  const answer = script(136, 189, ANSWER, 4, [220, 76]);
  const mask = face(66, 250, 0.66);
  mask.showCorner(false);
  const sand = shape('path', { class: 'mask-sand' });
  const clockFace = group({ transform: 'translate(66 250)' }, sand);
  const tube = group(
    { class: 'mask-tube', transform: 'translate(132 266)' },
    shape('rect', { width: 214, height: 62, rx: 4, class: 'mask-tube-edge' }),
    shape('path', { d: 'M20 27h16q12 0 20 -14v36q-8 -14 -20 -14h-16z', class: 'mask-horn' }),
    shape('ellipse', { cx: 57, cy: 31, rx: 5, ry: 19, class: 'mask-horn is-mouth' }),
    label('Hold to speak', 134, 37, { class: 's-label mask-word' })
  );
  layer.append(lanes, mine.el, answer.el, mask.el, clockFace, tube);
  stage.append(layer);

  function reset() {
    talk = { phase: 'ready', said: 0, part: 0, silence: 0, longest: 0, pausedAfter: 0, words: ANSWER, heard: 0, blocks: [] };
    clock = 0;
  }

  const play = (index, voice) => {
    const sound = playSound(mumble(index, voice));
    sounds = [...sounds.slice(-3), sound];
  };
  /** A block on the roll: who made sound, from when until when. */
  const begin = (lane) => talk.blocks.push({ lane, from: clock, to: clock });

  function draw() {
    const { phase, blocks } = talk;
    track.replaceChildren(
      ...blocks.flatMap(({ lane, from, to, isLost }) => {
        const right = NOW - Math.max(0, clock - to) * PER_TIME;
        const left = NOW - (clock - from) * PER_TIME;
        if (isLost) return [shape('rect', { x: Math.min(NOW + 2, 332), y: lane * 46 + 7, width: 30, height: 18, class: 'mask-lost' })];
        if (right < SIDE) return [];
        return [shape('rect', { x: Math.max(SIDE, left), y: lane * 46 + 7, width: Math.max(1, right - Math.max(SIDE, left)), height: 18, rx: 2, class: lane ? 'mask-speech is-mask' : 'mask-speech' })];
      }),
      ...(phase === 'answering' ? [shape('rect', { x: NOW, y: 53, width: 32, height: 18, class: 'mask-made' })] : []),
      ...(talk.gaps || []).flatMap(({ from, to, text }) => {
        const [left, right] = [NOW - (clock - from) * PER_TIME, NOW - (clock - to) * PER_TIME];
        return left < SIDE ? [] : [shape('path', { d: `M${left} 20v6H${right}v-6`, class: 'mask-bracket' }), label(text, (left + right) / 2, 39, { class: 's-tiny is-lit' })];
      })
    );
    mine.parts.forEach((part, i) => set(part, { class: i < talk.said ? 'mask-said-word' : 'mask-later' }));
    showIf(answer.el, phase !== 'ready' && phase !== 'speaking' && phase !== 'waiting');
    if (answer.words !== talk.words) {
      answer.words = talk.words;
      answer.parts.forEach((part, i) => (part.textContent = talk.words[i] ? `${talk.words[i]} ` : ''));
    }
    answer.parts.forEach((part, i) => set(part, { class: i < talk.heard ? 'mask-said-word' : talk.phase === 'cut' ? 'mask-gone' : 'mask-later' }));
    const most = phase === 'waiting' ? waitFor(YOURS.slice(0, talk.said).map(bare), { wait, isReading }) : 1;
    const part = phase === 'waiting' ? clamp(talk.silence / most, 0, 1) : 0;
    const angle = part * 2 * Math.PI;
    set(sand, { d: part > 0.01 ? `M0 -80A60 80 0 ${part > 0.5 ? 1 : 0} 1 ${(Math.sin(Math.min(angle, 6.27)) * 60).toFixed(1)} ${(-Math.cos(Math.min(angle, 6.27)) * 80).toFixed(1)}` : 'M0 0' });
    mask.pose(phase === 'answering' ? { open: isCalm() ? 0.4 : 0.15 + 0.5 * Math.abs(Math.sin(clock * 13)), wide: 0.5 } : { open: 0, wide: 0.4 });
    tube.classList.toggle('is-lit', phase === 'speaking');
  }

  /** Time goes on in small steps, for as long as something is happening. */
  function tick() {
    const now = performance.now();
    const by = Math.min(0.2, (now - tick.last) / 1000);
    tick.last = now;
    clock += by;
    const last = talk.blocks.at(-1);
    if (talk.phase === 'speaking') {
      last.to = clock;
      talk.part += by;
      if (talk.part >= WORD) {
        talk.part -= WORD;
        talk.said += 1;
        if (talk.said < YOURS.length) play(talk.said, { pitch: 190, size: 0.92 });
        else fallSilent();
      }
    } else if (talk.phase === 'waiting') {
      talk.silence += by;
      if (talk.silence >= waitFor(YOURS.slice(0, talk.said).map(bare), { wait, isReading })) answerNow();
    } else if (talk.phase === 'answering') {
      last.to = clock;
      talk.part += by;
      if (talk.part >= QUICK) {
        talk.part -= QUICK;
        talk.heard += 1;
        if (talk.heard < talk.words.length) play(talk.heard + 20, { pitch: 92, size: 1.18 });
        else finish();
      }
    }
    draw();
  }
  function run() {
    if (timer) return;
    tick.last = performance.now();
    timer = setInterval(tick, 40);
  }
  function quiet() {
    clearInterval(timer);
    timer = 0;
    for (const sound of sounds) sound.stop();
    sounds = [];
  }

  function fallSilent() {
    talk.phase = 'waiting';
    talk.silence = 0;
    talk.silentFrom = clock;
  }
  const bracketSilence = () => {
    talk.gaps = [...(talk.gaps || []), { from: talk.silentFrom, to: clock, text: `${talk.silence.toFixed(1)} s` }];
  };
  const listed = () => `“${YOURS.slice(0, talk.said).join(' ')}”`;

  function answerNow() {
    bracketSilence();
    const isCut = talk.said < YOURS.length;
    Object.assign(talk, { phase: 'answering', part: 0, heard: 0, isCut, delay: talk.silence, words: isCut ? cutIn(talk.said) : ANSWER });
    begin(1);
    play(20, { pitch: 92, size: 1.18 });
    if (isCut) {
      room.say(
        isReading && talk.delay > 2
          ? `It knew that ${listed()} can’t be the end, and waited for ${talk.delay.toFixed(1)} seconds. But nobody waits forever.`
          : isReading
          ? `${listed()} sounds like a whole sentence, so the mask took its turn. A person might have done the same. Pause where nobody would stop for good.`
          : `You were only thinking, but ${talk.delay.toFixed(1)} seconds of silence are all it goes by. So it cut in after ${listed()}.`,
        'is-bad'
      );
      return;
    }
    if (task === 6) {
      room.say('It’s talking now. Hold the horn to cut in, before it gets to the price.');
      return;
    }
    const isQuick = talk.delay <= 0.5;
    if (talk.longest < 1) room.say(`An answer after ${talk.delay.toFixed(1)} seconds. But you ${talk.longest ? `only paused for ${talk.longest.toFixed(1)} seconds` : 'never paused'}. Let go of the horn after “with”, count to one, and go on.`);
    else if (!isQuick) room.say(`It let you think. But then you waited ${talk.delay.toFixed(1)} seconds for your answer, and that feels slow. With silence alone, you get one or the other.`, 'is-bad');
    else {
      room.say(`You thought for ${talk.longest.toFixed(1)} seconds, and it let you. At the end, it took ${talk.delay.toFixed(1)} seconds.${isReading ? ` After “${YOURS[talk.pausedAfter - 1]}”, a sentence can’t be over, and after “yard” it can.` : ''}`, 'is-good');
      room.reach(5);
    }
  }
  function finish() {
    talk.phase = 'over';
    if (task === 6 && !talk.isCut) room.say('It got through its whole answer. Start over, and hold the horn while it talks.');
    draw();
    quiet();
  }

  function press() {
    if (talk.phase === 'over' || talk.phase === 'cut') reset();
    if (talk.phase === 'speaking') return;
    if (talk.phase === 'answering') {
      quiet();
      if (talk.isCut) {
        reset();
      } else {
        const [heard, left] = [talk.heard, talk.words.length - talk.heard];
        talk.phase = 'cut';
        talk.blocks.push({ lane: 1, from: clock, to: clock, isLost: true });
        draw();
        if (heard > PRICE) room.say('The price was already out. Start over, and cut in earlier.');
        else {
          room.say(`It stopped at once. All ${talk.words.length} words were ready, and you heard ${heard}. The other ${left} are gone from its memory, too. So it knows that it hasn’t told you the price yet.`, 'is-good');
          room.reach(6);
        }
        return;
      }
    }
    if (talk.phase === 'waiting') {
      if (talk.said >= YOURS.length) return;
      bracketSilence();
      if (talk.silence > talk.longest) Object.assign(talk, { longest: talk.silence, pausedAfter: talk.said });
    }
    talk.phase = 'speaking';
    talk.part = 0;
    begin(0);
    play(talk.said, { pitch: 190, size: 0.92 });
    run();
    draw();
  }
  function release() {
    if (talk.phase !== 'speaking') return;
    if (talk.part > WORD * 0.45 && talk.said < YOURS.length) talk.said += 1;
    if (talk.said) fallSilent();
    else {
      reset();
      room.say('That was too short for a word. Keep holding the horn for as long as you want to speak.');
    }
    draw();
  }

  onDrag(stage, tube, { start: press, end: release });
  set(tube, { tabindex: 0, role: 'button', 'aria-label': 'Hold to speak. With keys, hold the space bar, or press Enter to start and to stop' });
  tube.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === 'Enter' && talk.phase === 'speaking') release();
    else press();
  });
  tube.addEventListener('keyup', (event) => event.key === ' ' && release());
  tube.addEventListener('blur', release);
  whenLeft(stage, () => {
    quiet();
    reset();
  });

  function again() {
    quiet();
    reset();
    draw();
    room.say(task === 5 ? 'Hold the horn, and your sentence runs. Let go, and you’re silent. Try a pause after “with”.' : 'Say your whole sentence. Then wait for the answer, and hold the horn to cut in.');
  }
  return {
    show(next) {
      task = next;
      showIf(layer, true);
      room.bench.clear();
      if (task === 6 && !room.isMet(6)) isReading = true;
      const slide = room.bench.slide({ name: 'Silence before it answers', min: 0.2, max: 2, step: 0.1, value: wait, read: (at) => `${at.toFixed(1)} s`, change: (at) => { wait = at; } });
      const showSlide = () => {
        slide.input.disabled = isReading;
        slide.el.classList.toggle('is-off', isReading);
      };
      room.bench.choice({
        name: 'It goes by',
        options: [['silence', 'Silence'], ['words', 'The words, too']],
        value: isReading ? 'words' : 'silence',
        pick: (value) => {
          isReading = value === 'words';
          showSlide();
          again();
        },
      });
      showSlide();
      room.bench.buttons([['Start over', again]]);
      again();
    },
    hide() {
      quiet();
      showIf(layer, false);
    },
  };
}
