/** Modern AI, lesson 11: train a finished network further on eight names, too far, and back to the best moment. */
import { LetterNet, describeWriting, examplesFrom, unpackWeights } from './ai-engine.mjs?v=1';
import { OTHER_STARS, PLANTS, PLANT_NET, STARS } from './ai-numbers.mjs?v=1';
import { redraw } from './lab-pieces.mjs?v=4';
import { asSlider, backRoom, clamp, group, label, makeStage, onDrag, shape } from './lab-scene.mjs?v=2';

const RATE = 0.05;
const STOPS = 80;
/** The stops lie close together at the beginning, where most of it happens, and end at 400 passes. */
const passesAt = (stop) => Math.round(400 * (stop / STOPS) ** 2);
const CHART = { left: 34, right: 344, top: 40, bottom: 188 };
const stars = STARS.split(' ');
const sets = { own: examplesFrom(stars), other: examplesFrom(OTHER_STARS.split(' ')), plants: examplesFrom(PLANTS.split(' ')) };
const LOOKS = { own: 'is-own', other: 'is-other', plants: 'is-plants' };
const share = (part) => `${Math.round(part * 100)}%`;

function build(room) {
  const stage = makeStage({ height: 324, name: 'How well the network knows three groups of names, while it is trained on one of them' });
  const chart = group({});
  const handle = group({}, shape('rect', { x: -22, y: 26, width: 44, height: 180, fill: 'transparent' }), shape('path', { d: `M0 38V${CHART.bottom}`, class: 'tuning-line' }), shape('path', { d: `M-15 ${CHART.bottom - 2}l15 -13l15 13v16h-30z`, class: 'tool-brass' }));
  const sheet = group({});
  stage.append(backRoom({ height: 324, light: [180, 110, 220] }), chart, handle, sheet);
  room.stage.append(stage);

  const net = new LetterNet({ weights: unpackWeights(PLANT_NET) });
  let passes = 0;
  const kept = []; // what was measured at each stop
  let at = 0;
  let wanted = 0; // where the finger is
  let frame = 0;
  let isSeen = false;

  /** Train on until this stop is reached. Earlier stops are kept, so going back is free. */
  function trainTo(stop) {
    while (kept.length <= stop) {
      const goal = passesAt(kept.length);
      for (; passes < goal; passes += 1) net.train(sets.own, RATE);
      kept.push({ own: net.loss(sets.own), other: net.loss(sets.other), plants: net.loss(sets.plants), ...describeWriting(net, stars) });
    }
  }

  const x = (stop) => CHART.left + ((CHART.right - CHART.left) * stop) / STOPS;
  const y = (loss) => CHART.bottom - ((CHART.bottom - CHART.top) * loss) / 3.8;

  function show() {
    const { names, inStyle, copied, ...now } = kept[at];
    const lines = isSeen ? ['plants', 'other', 'own'] : ['own'];
    const shown = [...new Set(names)].slice(0, 12);
    redraw(
      chart,
      label(`${passesAt(at)} ${passesAt(at) === 1 ? 'pass' : 'passes'}`, CHART.right, 20, { class: 's-label', 'text-anchor': 'end' }),
      label('Loss', CHART.left, 20, { class: 's-small', 'text-anchor': 'start' }),
      shape('path', { d: `M${CHART.left} ${CHART.top - 6}V${CHART.bottom}H${CHART.right}`, class: 'chart-axis' }),
      ...[1, 2, 3].map((loss) => label(loss, CHART.left - 8, y(loss) + 4, { class: 's-tiny', 'text-anchor': 'end' })),
      ...lines.map((name) => shape('path', { d: `M${kept.map((one, stop) => `${x(stop).toFixed(1)} ${y(one[name]).toFixed(1)}`).join('L')}`, class: `tuning-curve ${LOOKS[name]}` })),
      ...lines.map((name) => shape('circle', { cx: x(at), cy: y(now[name]), r: 5, class: `tuning-dot ${LOOKS[name]}` })),
      ...(isSeen ? [['own', 'the 8 names'], ['other', '12 other stars'], ['plants', 'plants']] : []).map(([name, text], i) =>
        group({ transform: `translate(${CHART.left + 8 + [0, 102, 224][i]} ${CHART.top - 4})` }, shape('rect', { y: -7, width: 9, height: 9, class: `tuning-dot ${LOOKS[name]}` }), label(text, 13, 1.5, { class: 's-tiny', 'text-anchor': 'start' }))
      )
    );
    handle.setAttribute('transform', `translate(${x(at)} 0)`);
    setAt(at);
    redraw(
      sheet,
      shape('rect', { x: 12, y: 218, width: 336, height: 98, class: 'tool-page' }),
      ...shown.map((name, i) => label(name, 68 + (i % 3) * 112, 236 + Math.floor(i / 3) * 18, { class: `s-ink ${stars.includes(name) ? 'is-copied' : name.startsWith('al') ? 'is-strong' : 'is-plain'}` })),
      label(`${share(inStyle)} begin with “al”`, 24, 308, { class: 's-ink is-strong is-small', 'text-anchor': 'start' }),
      label(`${share(copied)} copied`, 336, 308, { class: `s-ink is-small ${copied > 0.1 ? 'is-copied' : ''}`, 'text-anchor': 'end' })
    );
  }

  function goTo(stop) {
    wanted = clamp(Math.round(stop), 0, STOPS);
    cancelAnimationFrame(frame);
    follow();
  }

  /** Train a few stops in each frame, so a quick pull doesn't hold everything up, and go on until the marker has caught up. */
  function follow() {
    const reached = Math.min(wanted, kept.length + 5);
    if (reached !== at) {
      trainTo(reached);
      at = reached;
      show();
      tell();
    }
    if (at !== wanted && stage.isConnected) frame = requestAnimationFrame(follow);
  }

  function tell() {
    const { inStyle, copied, own } = kept[at];
    const task = room.task();
    if (room.isMet(task)) return;
    if (task === 0) {
      if (Math.round(inStyle * 100) >= 70) {
        room.reach(0);
        room.say('About twenty passes over eight names, and most of what it writes sounds like a star. None of it is copied. It picked up the style.', 'is-good');
      } else room.say(`Loss ${own.toFixed(2)} on the eight names. ${share(inStyle)} begin with “al”. ${at < 8 ? 'It still writes mostly plants.' : 'It’s getting there.'}`);
    } else if (task === 1) {
      if (Math.round(copied * 100) >= 40) {
        room.reach(1);
        room.say(`The loss is down to ${own.toFixed(2)}, the best so far. But ${share(copied)} of the names are simply copied from the training data. It learned the examples by heart.`, 'is-good');
      } else room.say(`Loss ${own.toFixed(2)}, still falling. ${share(copied)} copied. ${copied > 0.03 ? 'Whole training names turn up, in red.' : ''}`);
    }
  }

  function stopHere() {
    const best = Math.min(...kept.map(({ other }) => other));
    const { other, plants } = kept[at];
    if (other <= best + 0.03) {
      room.reach(2);
      room.say(`After ${passesAt(at)} passes, it’s at its best with stars it has never seen: ${other.toFixed(2)}. Its plants went from ${kept[0].plants.toFixed(2)} to ${plants.toFixed(2)}, and that’s the price. Whatever isn’t practiced fades.`, 'is-good');
    } else if (at < kept.findIndex((one) => one.other <= best + 0.03)) room.say(`Too early. On the other stars, the loss is ${other.toFixed(2)}, and it still goes down from here.`, 'is-bad');
    else room.say(`Too late. On the other stars, the loss is ${other.toFixed(2)}, and it has been better. Go back to the lowest point of that line.`, 'is-bad');
  }

  onDrag(stage, handle, { move: (point) => goTo(((point.x - CHART.left) / (CHART.right - CHART.left)) * STOPS), end: () => room.sound('tick') });
  const setAt = asSlider(handle, { name: 'Training so far', min: 0, max: STOPS, step: 1, big: 5, read: (stop) => `${passesAt(stop)} passes`, change: goTo });
  const [stopButton] = room.bench.buttons([['Use the network from here', stopHere, 'is-main']]);

  room.onTask = (task) => {
    stopButton.parentElement.hidden = task !== 2;
    if (task === 2) {
      isSeen = true;
      trainTo(STOPS);
    }
    show();
    if (task === 0) room.say('This is the network from lesson 1, and it writes plants. Pull the marker to the right to train it further, on just eight names of stars.');
    if (task === 1) room.say('The loss is still falling, so more must be better? Keep pulling and watch the names.');
    if (task === 2) room.say('Here’s what the falling line didn’t tell you. Two more groups were measured all along, and neither is part of this training. Go back to the best moment to stop.');
  };
  trainTo(0);
  room.onTask(0);
}

const emblem = () =>
  group({}, shape('path', { d: 'M-40 -36V34H42', class: 'chart-axis' }), shape('path', { d: 'M-38 -30C-20 10 6 22 40 26', class: 'tuning-curve is-own' }), shape('path', { d: 'M-38 -22C-24 4 -8 6 4 0S30 -18 40 -28', class: 'tuning-curve is-other' }), shape('path', { d: 'M-12 -34V34', class: 'tuning-line' }), shape('path', { d: 'M-22 32l10 -10l10 10v10h-20z', class: 'tool-brass' }));

export const tuningLab = {
  title: 'When to stop training',
  invite: 'Retrain a network from plants to stars, push it until it only copies, and then find the moment you should have stopped.',
  emblem,
  goals: ['Train until 70% of its names sound like stars', 'Keep going until it copies its training names', 'Go back to the best moment to stop'],
  build,
};
