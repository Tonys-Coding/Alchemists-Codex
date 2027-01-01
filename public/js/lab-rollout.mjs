/** Shipping Code Safely, lesson 9: a lever decides how many people get the new version. When have you seen enough? */
import { redraw } from './lab-pieces.mjs?v=3';
import { asSlider, backRoom, clamp, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';
import { Rollout } from './shipping-engine.mjs?v=1';

const HEIGHT = 336;
const SHARES = [0, 1, 5, 25, 50, 100];
const SLOT = { x: 34, top: 40, bottom: 160 };
const slotY = (i) => SLOT.bottom - (i / (SHARES.length - 1)) * (SLOT.bottom - SLOT.top);
const AXIS = { left: 20, right: 340, y: 262, low: 0.3, high: 0.8 };
const axisX = (share) => clamp(AXIS.left + ((share - AXIS.low) / (AXIS.high - AXIS.low)) * (AXIS.right - AXIS.left), 6, 354);
const VERSIONS = ['crash', 'worse', 'fine'];
const FEW = 100;
const SOME = 1000;
const percent = (share, digits = 0) => `${(share * 100).toFixed(digits)}%`;
const many = (n) => n.toLocaleString('en-US');
/* The people on the way: 40 dots, always with the same small differences. */
const WALKERS = Array.from({ length: 40 }, (_, i) => ({ late: ((i * 37) % 40) / 80, off: ((i * 23) % 17) - 8 }));

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A lever that divides the visitors between two versions, and how many of them finish' });
  const back = group({});
  const people = group({});
  const chart = group({});
  stage.append(backRoom({ height: HEIGHT, light: [210, 110, 230] }), back, people, chart);
  room.stage.append(stage);

  let run = new Rollout(VERSIONS[0]);
  let at = 0;
  let isBusy = false;
  let isOver = false;

  const lever = group(
    {},
    shape('rect', { x: -30, y: -22, width: 60, height: 44, fill: 'transparent' }),
    shape('rect', { x: -20, y: -8, width: 40, height: 16, rx: 3, class: 'tool-brass' }),
    shape('path', { d: 'M-12 -2.5h24M-12 2.5h24', class: 'tool-lines' })
  );
  const tellLever = asSlider(lever, { name: 'Share of people on the new version', min: 0, max: SHARES.length - 1, big: 2, read: (i) => `${SHARES[i]} percent`, change: (i) => pull(i) });
  onDrag(stage, lever, { move: ({ y }) => pull(clamp(Math.round(((SLOT.bottom - y) / (SLOT.bottom - SLOT.top)) * (SHARES.length - 1)), 0, SHARES.length - 1)) });

  const hasManyErrors = () => run.new.errors >= 3 && run.new.share('errors') > 5 * run.old.share('errors');

  function pull(i) {
    if (i === at || isBusy || isOver) return;
    at = i;
    room.sound('tick');
    show();
    room.say(i ? `${SHARES[i]}% of 2,000 people an hour: ${many(SHARES[i] * 20)} get the new version. Let an hour go by.` : 'Nobody gets the new version. That’s safe, and you learn nothing.');
  }

  function show() {
    const share = SHARES[at];
    back.replaceChildren(
      shape('rect', { x: SLOT.x - 5, y: SLOT.top - 10, width: 10, height: SLOT.bottom - SLOT.top + 20, class: 'machine' }),
      ...SHARES.map((value, i) => label(`${value}%`, SLOT.x + 27, slotY(i) + 4, { class: `s-tiny ${i === at ? 'is-lit' : ''}`, 'text-anchor': 'start' })),
      shape('path', { d: 'M108 100C150 100 150 62 200 62H350', class: 'stream', 'stroke-width': share ? 10 + share * 0.24 : 2 }),
      shape('path', { d: 'M108 100C150 100 150 142 200 142H350', class: 'stream', 'stroke-width': share === 100 ? 2 : 34 - share * 0.24 }),
      label(`new version: ${many(run.new.people)} people`, 350, 36, { class: 's-small', 'text-anchor': 'end' }),
      label(`old version: ${many(run.old.people)} people`, 350, 178, { class: 's-small', 'text-anchor': 'end' }),
      label(`${run.hours} ${run.hours === 1 ? 'hour' : 'hours'}`, 350, 104, { class: 's-tiny is-lit', 'text-anchor': 'end' })
    );
    set(lever, { transform: `translate(${SLOT.x} ${slotY(at)})` });
    tellLever(at);

    const [now, before] = [run.new, run.old];
    const hasBoth = now.people > 0 && before.people > 0;
    const [mine, theirs] = [now.share('finished'), before.share('finished')];
    const verdict = run.verdict();
    redraw(
      chart,
      label('How many finish their order?', 20, 212, { class: 's-small', 'text-anchor': 'start' }),
      shape('path', { d: `M${AXIS.left} ${AXIS.y}H${AXIS.right}`, class: 'chart-axis' }),
      ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8].flatMap((share_) => [shape('path', { d: `M${axisX(share_)} ${AXIS.y}v5`, class: 'chart-axis' }), label(percent(share_), axisX(share_), AXIS.y + 18, { class: 's-tiny' })]),
      before.people ? group({}, shape('path', { d: `M${axisX(theirs)} 222V${AXIS.y}`, class: 'tuning-line' }), hasBoth ? null : label('old', axisX(theirs) + 8, 234, { class: 's-tiny is-lit', 'text-anchor': 'start' })) : null,
      hasBoth
        ? group(
            { class: `luck-range is-${verdict}` },
            shape('rect', { x: axisX(mine - run.range), y: 235, width: axisX(mine + run.range) - axisX(mine - run.range), height: 16 }),
            shape('circle', { cx: axisX(mine), cy: 243, r: 6 })
          )
        : null,
      label(hasBoth ? `new: ${percent(mine)}, and luck could move it by ${Math.max(1, Math.round(run.range * 100))} points` : 'nobody has tried the new version yet', 20, 302, { class: 's-tiny', 'text-anchor': 'start' }),
      label(`errors: new ${percent(now.share('errors'), now.people ? 1 : 0)}, old ${percent(before.share('errors'), before.people ? 1 : 0)}`, 20, 322, { class: `s-small ${hasManyErrors() ? 'is-alarm' : ''}`, 'text-anchor': 'start' })
    );
  }

  /** People stream in, and the lever divides them. */
  function streamIn(share) {
    const above = share ? Math.max(1, Math.round((WALKERS.length * share) / 100)) : 0;
    const errors = VERSIONS[room.task()] === 'crash' ? 5 : 100;
    const dots = WALKERS.map(({ late, off }, i) => {
      const isNew = i < above;
      return { late, off, end: isNew ? 62 : 142, isNew, el: shape('circle', { r: 3.5, class: `walker ${isNew ? 'is-new' : ''} ${isNew && i % errors === 0 && errors < 100 ? 'is-hurt' : ''}` }) };
    });
    people.replaceChildren(...dots.map(({ el }) => el));
    return glide(1100, (t) => {
      for (const { late, off, end, el, isNew } of dots) {
        const way = clamp((t * 1.5 - late) / 1, 0, 1);
        const x = 100 + way * 250;
        const bend = clamp((x - 108) / 92, 0, 1);
        const width = isNew ? 0.1 + share / 250 : 1 - share / 125;
        const y = 100 + (end - 100) * bend * bend * (3 - 2 * bend) + off * (1 - bend + bend * width);
        set(el, { cx: x.toFixed(1), cy: y.toFixed(1), opacity: way > 0 && way < 1 ? 1 : 0 });
      }
    }, (t) => t).then(() => people.replaceChildren());
  }

  async function letAnHourGoBy() {
    if (isBusy || isOver) return;
    isBusy = true;
    await streamIn(SHARES[at]);
    run.hour(SHARES[at]);
    isBusy = false;
    room.sound('tick');
    show();
    comment();
  }

  function comment() {
    const { people: seen } = run.new;
    const verdict = run.verdict();
    const points = Math.max(1, Math.round(run.range * 100));
    if (!seen) room.say('An hour later, you know as much as before. Someone has to try it.');
    else if (hasManyErrors() && verdict === 'worse') room.say(`${run.new.errors} of ${many(seen)} people got an error. On the old version, it’s about one in a hundred. You don’t need more people to see that.`, 'is-bad');
    else if (!run.old.people) room.say('Everyone is on the new version, so there’s nothing to compare it with. Leave some people on the old one.', 'is-bad');
    else if (verdict === 'worse') room.say(`After ${many(seen)} people, the old version’s line is outside the range. Luck can hardly explain that anymore.`);
    else if (verdict === 'fine') room.say(`After ${many(seen)} people, luck only moves it by ${points} points, and the new version isn’t behind. You won’t find a big difference anymore.`);
    else room.say(`${percent(run.new.share('finished'))} finished, compared with ${percent(run.old.share('finished'))}. But after ${many(seen)} ${seen === 1 ? 'person' : 'people'}, luck alone could move it by ${points} points. The old line is still within that range.`);
  }

  function decide(isForAll) {
    if (isBusy || isOver) return;
    const id = VERSIONS[room.task()];
    const verdict = run.verdict();
    const { people: seen } = run.new;
    const start = () => {
      room.sound('crack');
      run = new Rollout(id);
      at = 0;
      show();
    };
    const allowed = [FEW, SOME, Infinity][room.task()];
    if (verdict === 'unclear') {
      room.say(seen ? 'That would be a guess. The old version’s line is still inside the range, so both could be equally good. Let more people try it.' : 'You haven’t seen anyone use it yet.', 'is-bad');
      return;
    }
    if (isForAll !== (id === 'fine')) {
      start();
      room.say(isForAll ? 'Now 2,000 people an hour have the worse version. You had the evidence in front of you. We’ll turn back the clock.' : 'You took back a good version, although the figures were in its favor. We’ll turn back the clock.', 'is-bad');
      return;
    }
    if (seen > allowed) {
      start();
      room.say(`The decision is right, but ${many(seen)} people had to put up with it first. Try it with fewer. We’ll turn back the clock.`, 'is-bad');
      return;
    }
    isOver = true;
    at = isForAll ? SHARES.length - 1 : 0;
    show();
    room.say(
      [
        `Taken back after ${run.hours === 1 ? 'one hour' : `${run.hours} hours`} and only ${many(seen)} people. Released to everyone at once, it would have been 2,000 an hour. A big problem shows with very few people.`,
        `Nothing failed, and still fewer people finished. It took ${many(seen)} of them to see that, and ${run.hours} ${run.hours === 1 ? 'hour' : 'hours'}. A larger share gets you there sooner, and lets more people run into it.`,
        'Everyone can have it. Among the first few people, fewer finished, and that was only bad luck. Whoever decides at that point throws away good work.',
      ][room.task()],
      'is-good'
    );
    room.reach(room.task());
  }

  function furnish() {
    room.bench.clear();
    room.bench.buttons([['Let an hour go by', letAnHourGoBy, 'is-main']]);
    room.bench.buttons([['Take it back', () => decide(false)], ['Give it to all', () => decide(true)]]);
  }

  room.onTask = (task) => {
    run = new Rollout(VERSIONS[task]);
    at = 0;
    isOver = false;
    show();
    room.say(task === 1 ? 'A new version, and this one doesn’t crash. But do as many people finish? No more than 1,000 should have to try it.' : 'The last one. Start small, and don’t let the first few people fool you.');
  };

  stage.append(lever);
  furnish();
  show();
  room.say('2,000 people come every hour, and all of them get the old version. Push the lever up a little and let an hour go by.');
}

export const rolloutLab = {
  title: 'How Many Are Enough?',
  invite: 'Hold the lever that lets people onto a new version. Is it broken, or was it only bad luck?',
  emblem: () =>
    group(
      {},
      shape('rect', { x: -7, y: -46, width: 14, height: 92, class: 'machine' }),
      ...[-34, -12, 10, 32].map((y) => shape('path', { d: `M14 ${y}h16`, class: 'chart-axis' })),
      shape('rect', { x: -26, y: 4, width: 52, height: 20, rx: 3, class: 'tool-brass' }),
      shape('path', { d: 'M-16 11h32M-16 17h32', class: 'tool-lines' })
    ),
  goals: ['Find out whether this version is broken, with no more than 100 people.', 'No errors this time. Is it as good as the old one? Decide with no more than 1,000 people.', 'And this one? Give it to everyone, or take it back.'],
  build,
};
