/**
 * The second part of the CDN lab: five minutes at one edge server. The learner pulls on a copy to say how long it stays,
 * and throws copies away by hand. The lab itself is in lab-keeper.mjs.
 */
import { CHANGES, PRICES, SPAN, watch } from './cdn-engine.mjs?v=1';
import { showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, asSlider, clamp, group, label, onDrag, set, shape } from './lab-scene.mjs?v=2';

const LEFT = 24;
const UNIT = 1.04; // for each second
const FIRST = 3; // when the first reader comes
const STEP = 5;
const SERVER = { top: 82, height: 22 };
const EDGE = { top: 150, height: 26 };
const READER = 226;
const PURGES = [[134, 356], [226, 356]];
const MOST_STALE = 120;
// What goals 3 to 5 allow: requests, waiting readers, seconds, and readers with an old price.
const LIMITS = { 2: { asked: 6, worst: 60 }, 3: { waited: 1, worst: 90 }, 4: { asked: 3, old: 0 } };

const toX = (time) => LEFT + time * UNIT;
const toTime = (x) => (x - LEFT) / UNIT;
const near = (seconds) => Math.round(seconds / STEP) * STEP;
const one = (n) => n.toFixed(1);

export function clockScene(room, stage) {
  let maxAge = 20;
  let stale = 0;
  let task = 2;

  const header = label('', 20, 48, { class: 'cdn-code', 'text-anchor': 'start' });
  const bands = group({});
  const asks = group({});
  const dots = group({});
  const counters = [8, 126, 244].map((x) => {
    const [number, name, most] = [label('', 54, 24, { class: 's-big' }), label('', 54, 41, { class: 's-tiny' }), label('', 54, 54, { class: 's-tiny is-lit' })];
    return { el: group({ class: 'cdn-counter', transform: `translate(${x} 258)` }, shape('rect', { width: 108, height: 62, class: 'cdn-plaque' }), number, name, most), number, name, most };
  });

  const knob = (text, by) => {
    const words = label(text, 15, by + 4, { class: 's-tiny is-lit', 'text-anchor': 'start' });
    const el = group(
      { class: 'cdn-knob' },
      shape('path', { d: `M0 ${by}V${by > 0 ? -EDGE.height : EDGE.height}`, class: 'cdn-stem' }),
      shape('circle', { cy: by, r: 10, class: 'cdn-knob-head' }),
      shape('path', { d: `M-3 ${by - 4}v8M0 ${by - 4}v8M3 ${by - 4}v8`, class: 'cdn-knob-mark' }),
      words,
      shape('circle', { cy: by, r: 20, fill: 'transparent' })
    );
    return { el, words };
  };
  const ageKnob = knob('max-age', -13);
  const staleKnob = knob('stale', 13);

  const stamps = PURGES.map(([x, y], i) => {
    const el = group(
      { class: 'cdn-purge' },
      shape('path', { d: 'M0 -24V24', class: 'cdn-cut' }),
      shape('circle', { r: 12, class: 'cdn-purge-head' }),
      shape('path', { d: 'M-4.5 -4.5l9 9M4.5 -4.5l-9 9', class: 'cdn-purge-mark' }),
      shape('circle', { r: 21, fill: 'transparent' })
    );
    return Object.assign(sprite(el, x, y), { home: [x, y], time: null, name: i ? 'second' : 'first' });
  });
  const trayText = label('two purges: drag each to where a copy has to go', 180, 334, { class: 's-tiny' });
  const tray = group({}, trayText, ...stamps.map(({ el }) => el));

  const minutes = Array.from({ length: 6 }, (_, i) => i);
  const scene = group(
    {},
    shape('rect', { x: 8, y: 8, width: 344, height: 52, class: 'cdn-sheet' }),
    label('CDN-Cache-Control:', 20, 28, { class: 'cdn-code is-soft', 'text-anchor': 'start' }),
    header,
    label('the price on your server', LEFT, 76, { class: 's-tiny', 'text-anchor': 'start' }),
    ...CHANGES.map((from, i) => {
      const until = CHANGES[i + 1] ?? SPAN;
      return group({}, shape('rect', { x: toX(from), y: SERVER.top, width: (until - from) * UNIT, height: SERVER.height, class: `cdn-price is-${i}` }), label(PRICES[i], toX((from + until) / 2), SERVER.top + 16, { class: 'cdn-code' }));
    }),
    asks,
    label('the copy at the edge', LEFT, 122, { class: 's-tiny cdn-over', 'text-anchor': 'start' }),
    shape('rect', { x: LEFT, y: EDGE.top, width: SPAN * UNIT, height: EDGE.height, class: 'cdn-shelf' }),
    bands,
    label('readers', LEFT, 212, { class: 's-tiny cdn-over', 'text-anchor': 'start' }),
    dots,
    shape('path', { d: `M${LEFT} 240h${SPAN * UNIT}${minutes.map((m) => `M${toX(m * 60)} 237v6`).join('')}`, class: 'cdn-axis' }),
    ...minutes.slice(1).map((m) => label(`${m} min`, toX(m * 60) - (m === 5 ? 8 : 0), 253, { class: 's-tiny is-tight' })),
    ...counters.map(({ el }) => el),
    staleKnob.el,
    ageKnob.el,
    tray
  );
  stage.append(scene);

  const purges = () => stamps.filter(({ time }) => time !== null).map(({ time }) => time);
  const result = () => watch({ maxAge, stale, purges: purges() });
  const readAge = asSlider(ageKnob.el, { name: 'max-age, in seconds', min: STEP, max: SPAN, step: STEP, big: 30, read: (n) => `${n} seconds`, change: (n) => { setAge(n); judge(); } });
  const readStale = asSlider(staleKnob.el, { name: 'stale-while-revalidate, in seconds', min: 0, max: MOST_STALE, step: STEP, big: 30, read: (n) => `${n} seconds`, change: (n) => { setStale(n); judge(); } });

  function setAge(n) {
    maxAge = clamp(near(n), STEP, SPAN);
    draw();
  }
  function setStale(n) {
    stale = clamp(near(n), 0, MOST_STALE);
    draw();
  }

  function draw() {
    const now = result();
    header.textContent = `max-age=${maxAge}${stale ? `, stale-while-revalidate=${stale}` : ''}`;
    bands.replaceChildren(
      ...now.copies.flatMap(({ from, freshUntil, staleUntil, until, version }) => {
        const end = Math.min(until, SPAN);
        const band = (start, stop, look) => (Math.min(stop, end) > start ? shape('rect', { x: one(toX(start)), y: EDGE.top + 3, width: one((Math.min(stop, end) - start) * UNIT), height: EDGE.height - 6, class: `cdn-price is-${version} ${look}` }) : null);
        return [band(from, freshUntil, ''), band(freshUntil, staleUntil, 'is-stale')].filter(Boolean);
      })
    );
    asks.replaceChildren(...now.fetches.map(({ at, isQuiet }) => shape('path', { d: `M${one(toX(at))} ${isQuiet ? EDGE.top : READER - 6}V${SERVER.top + SERVER.height}`, class: `cdn-ask ${isQuiet ? 'is-quiet' : ''}` })));
    dots.replaceChildren(
      ...now.visits.map(({ at, version, isOld, waits }, i) =>
        shape('circle', { cx: one(toX(at)), cy: READER + (i % 2 ? 5 : -2), r: waits ? 4.2 : 3.2, class: `cdn-visit is-${version} ${isOld ? 'is-old' : ''} ${waits ? 'is-waiting' : ''}` })
      )
    );
    const limits = LIMITS[task];
    const isByHand = task === 4;
    const rows = [
      [now.asked, 'requests', limits.asked],
      [now.waited, 'had to wait', limits.waited],
      isByHand ? [now.old, 'saw an old price', limits.old] : [`${now.worst} s`, 'oldest price', limits.worst, ' s', now.worst],
    ];
    rows.forEach(([number, name, most, unit = '', value = number], i) => {
      const counter = counters[i];
      counter.number.textContent = number;
      counter.name.textContent = name;
      counter.most.textContent = most === undefined ? '' : `at most ${most}${unit}`;
      counter.el.classList.toggle('is-over', most !== undefined && value > most);
      counter.el.classList.toggle('is-fine', most !== undefined && value <= most);
    });
    showIf(trayText, purges().length < 2);
    place(ageKnob, toX(FIRST + maxAge), EDGE.top);
    place(staleKnob, toX(FIRST + maxAge + stale), EDGE.top + EDGE.height);
    readAge(maxAge);
    readStale(stale);
  }

  /** The words stand to the right of a knob, or to the left where there is no more room. */
  function place({ el, words }, x, y) {
    const at = Math.min(x, toX(SPAN) + 6);
    set(el, { transform: `translate(${one(at)} ${y})` });
    const isLate = at > 285;
    set(words, { x: isLate ? -15 : 15, 'text-anchor': isLate ? 'end' : 'start' });
  }

  function judge() {
    const { asked, waited, old, worst } = result();
    if (task === 2) {
      if (worst > 60) room.say(`Few requests, but a price can be ${worst} seconds old. The dots with a red edge are readers who got an old one.`, 'is-bad');
      else if (asked > 6) room.say(`${asked} requests, and each time a reader waits for your server. Let a copy stay longer.`, 'is-bad');
      else {
        room.say(`${asked} requests for 44 readers, and after ${maxAge} seconds at most, every price is right again. That’s what max-age promises. But look at the red lines: ${waited} readers had to wait.`, 'is-good');
        room.reach(2);
      }
    } else if (task === 3) {
      if (!stale) room.say('When a copy is too old, a reader has to wait. Pull the lower knob to the right, so that the old copy may be used a little longer.');
      else if (worst > 90) room.say(`After a quiet time, a price can be ${worst} seconds old: fresh for ${maxAge}, and then stale for ${stale}.`, 'is-bad');
      else if (waited > 1) room.say(`${waited} readers waited. There’s a time when nobody comes, and after that, the copy was too old even for this.`, 'is-bad');
      else {
        room.say('Nobody waits but the first. The dashed lines are requests in the background: the reader already has the old copy, and the next one gets the new one.', 'is-good');
        room.reach(3);
      }
    } else if (old || purges().length < 2) {
      if (!purges().length) room.say('Your server knows when a price changes. Drag a purge to that moment on the timeline.');
      else room.say(`${old} readers saw an old price. ${purges().length < 2 ? 'There’s another change.' : 'A purge has to come right when the price changes.'}`, old ? 'is-bad' : '');
    } else if (asked > 3) room.say(`Nobody sees an old price, but that took ${asked} requests. Copies may stay much longer now, since you take them back yourself.`);
    else {
      room.say('Three prices, three requests, and never an old one. That’s how a shop does it: a long time for copies, and a purge by tag whenever something changes.', 'is-good');
      room.reach(4);
    }
  }

  const follow = ({ el }, from, setTo) => {
    let grip = 0;
    onDrag(stage, el, {
      start: ({ x }) => {
        grip = x - toX(from());
        return true;
      },
      move: ({ x }) => setTo(toTime(x - grip)),
      end: (_at, { hasMoved }) => hasMoved && judge(),
    });
  };
  follow(ageKnob, () => FIRST + maxAge, (time) => setAge(time - FIRST));
  follow(staleKnob, () => FIRST + maxAge + stale, (time) => setStale(time - FIRST - maxAge));

  /* ---------- Purges ---------- */

  function settle(stamp, time) {
    const change = CHANGES.slice(1).find((at) => time !== null && Math.abs(at - time) <= 8);
    stamp.time = time === null ? null : (change ?? clamp(Math.round(time), 0, SPAN));
    if (stamp.time === null) stamp.to(...stamp.home, 200);
    else stamp.to(toX(stamp.time), EDGE.top + EDGE.height / 2, 140);
    stamp.el.classList.toggle('is-placed', stamp.time !== null);
    draw();
    if (stamp.time === null) return;
    room.sound('select');
    const next = CHANGES.slice(1).find((at) => at > stamp.time && at - stamp.time < 60);
    if (change === undefined && next) room.say('Too early. The next reader made the edge ask again, and the price was still the old one. Now that copy stays.', 'is-bad');
    else judge();
  }

  stamps.forEach((stamp) => {
    const { el, name } = stamp;
    asButton(el, `The ${name} purge. Arrow keys move it along the timeline, and Delete takes it off.`, () => settle(stamp, CHANGES[name === 'first' ? 1 : 2] - 20));
    el.addEventListener('keydown', (event) => {
      const by = { ArrowLeft: -10, ArrowRight: 10 }[event.key];
      if (!by && event.key !== 'Delete' && event.key !== 'Backspace') return;
      event.preventDefault();
      settle(stamp, by ? clamp((stamp.time ?? 0) + by, 0, SPAN) : null);
    });
    let grip = null;
    onDrag(stage, el, {
      start: ({ x, y }) => {
        grip = [x - stamp.x, y - stamp.y];
        return true;
      },
      move: ({ x, y }) => stamp.jump(clamp(x - grip[0], 14, 346), clamp(y - grip[1], 70, 376)),
      end: (_at, { hasMoved }) => {
        if (hasMoved) settle(stamp, stamp.y > 256 ? null : toTime(stamp.x));
      },
    });
  });

  return {
    show(next) {
      task = next;
      showIf(scene, true);
      showIf(staleKnob.el, task > 2);
      showIf(tray, task === 4);
      if (task !== 4) for (const stamp of stamps) if (stamp.time !== null) settle(stamp, null);
      room.bench.clear();
      draw();
      if (room.isMet(5)) room.say('Pull on the copy, and see who waits and who gets an old price.');
      else if (task === 2) room.say('Five minutes, 44 readers, and a price that changes twice. Each red line is a request to your server. Pull the knob to say how long a copy stays.');
      else judge();
    },
    hide: () => showIf(scene, false),
  };
}
