/**
 * What a CDN Does, lesson 2: servers on a map of the world, a timeline of copies, and a key torn into its parts.
 * This is the map, and the lab itself. The other two are in lab-copy-clock.mjs and lab-copy-key.mjs.
 */
import { MORE, ORIGIN, READERS, visit } from './cdn-engine.mjs?v=1';
import { clockScene } from './lab-copy-clock.mjs?v=1';
import { keyScene } from './lab-copy-key.mjs?v=1';
import { inScenes, showIf, sprite } from './lab-pieces.mjs?v=4';
import { LANDS, ashore, projection } from './lab-world.mjs?v=1';
import { asButton, backRoom, clamp, easeInOut, glide, group, label, makeStage, newId, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 392;

/* ---------- Tasks 1 and 2: distance ---------- */

const MAP = { left: 6, top: 6, width: 348 };
const { height: MAP_HEIGHT, around, toPoint, toPlace } = projection(MAP);
const BARS = { left: 92, top: 214, step: 29, scale: 0.325 }; // units for each millisecond
const LIMITS = [50, 250];
const TRAY = [[22, 160], [52, 160], [82, 160]];
const PARTS = ['connect', 'encrypt', 'ask', 'fetch'];
const NAME_AT = { Sydney: [-6, 15], Tokyo: [8, -7], Mumbai: [-4, 15], Lagos: [-2, 15], London: [-6, -9], 'São Paulo': [14, 15] };

const inTray = ({ x, y }) => x < 96 && y > 128;
const ms = (n) => `${Math.round(n)} ms`;

/** A way between two places, as an arc. Over the Pacific, it leaves the map on one side and comes back on the other. */
function route(from, to) {
  const [ax, ay] = toPoint(from);
  const [bx, by] = toPoint(to);
  const shift = Math.abs(from[0] - to[0]) > 180 ? Math.sign(ax - bx) * around : 0;
  const ex = bx + shift;
  const lift = Math.min(40, Math.hypot(ex - ax, by - ay) * 0.22);
  const [mx, my] = [(ax + ex) / 2, (ay + by) / 2 - lift];
  const line = (by_) => `M${(ax - by_).toFixed(1)} ${ay.toFixed(1)}Q${(mx - by_).toFixed(1)} ${my.toFixed(1)} ${(ex - by_).toFixed(1)} ${by.toFixed(1)}`;
  return {
    d: shift ? line(0) + line(shift) : line(0),
    at(t) {
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t ** 2 * ex;
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t ** 2 * by;
      return [x > MAP.left + MAP.width ? x - around : x < MAP.left ? x + around : x, y];
    },
  };
}

const pinShape = () =>
  group(
    { class: 'cdn-pin' },
    shape('path', { d: 'M-5 -8L0 0L5 -8z', class: 'cdn-pin-tip' }),
    shape('circle', { cy: -17, r: 11, class: 'cdn-pin-head' }),
    shape('path', { d: 'M-5 -23h10v12h-10zM-5 -17h10', class: 'cdn-pin-mark' }),
    shape('circle', { cy: -12, r: 21, class: 'cdn-grasp' })
  );

function mapScene(room, stage) {
  let isBusy = false;
  let isFull = false;
  const clip = newId('map');
  const links = group({});
  const pulses = group({});
  const landing = shape('circle', { r: 5, class: 'cdn-landing', display: 'none' });
  const crowd = group({ 'aria-hidden': 'true' });
  const limit = shape('path', { class: 'cdn-limit' });
  const trayName = label('edge servers', 52, 174, { class: 'cdn-place' });
  const limitText = label('', 0, 0, { class: 's-tiny is-lit' });
  const pins = TRAY.map(([x, y], i) => {
    const el = pinShape();
    return Object.assign(sprite(el, x, y), { home: [x, y], name: `server ${i + 1}`, at: null, hasCopy: false });
  });

  const rows = READERS.map(({ name, at }, i) => {
    const y = BARS.top + i * BARS.step;
    const bars = PARTS.map((part) => shape('rect', { y: y - 7, height: 14, class: `cdn-bar is-${part}` }));
    const time = label('', 352, y + 4, { class: 's-small', 'text-anchor': 'end' });
    const [x, top] = toPoint(at);
    const person = group(
      { class: 'cdn-reader', transform: `translate(${x.toFixed(1)} ${top.toFixed(1)})` },
      shape('circle', { r: 15, fill: 'transparent' }),
      shape('circle', { r: 4.5, class: 'cdn-dot' }),
      label(name, NAME_AT[name][0], NAME_AT[name][1], { class: 'cdn-place', 'text-anchor': NAME_AT[name][0] > 7 ? 'start' : 'middle' })
    );
    onTap(person, `Send a reader from ${name}`, () => send([READERS[i]]));
    const row = group({ class: 'cdn-row' }, shape('rect', { x: 8, y: y - 14, width: 344, height: BARS.step, fill: 'transparent' }), label(name, 12, y + 4, { class: 's-small', 'text-anchor': 'start' }), ...bars, time);
    // The row does the same, for a finger: on the map, a server can stand right on top of its reader.
    row.addEventListener('click', () => send([READERS[i]]));
    return { name, at, y, bars, time, person, row, link: shape('path', { class: 'cdn-link' }) };
  });
  links.append(...rows.map(({ link }) => link));

  const [homeX, homeY] = toPoint(ORIGIN.at);
  const world = LANDS.map((coast) => `M${coast.map((place) => toPoint(place).map((n) => n.toFixed(1)).join(' ')).join('L')}z`).join('');
  const legend = [['connect', 84], ['encrypt', 145], ['ask', 206], ['fetch', 244]];
  const scene = group(
    {},
    shape('clipPath', { id: clip }, shape('rect', { x: MAP.left, y: MAP.top, width: MAP.width, height: MAP_HEIGHT })),
    shape('rect', { x: MAP.left, y: MAP.top, width: MAP.width, height: MAP_HEIGHT, class: 'cdn-sea' }),
    group(
      { 'clip-path': `url(#${clip})` },
      shape('path', { d: [-120, -60, 0, 60, 120].map((lon) => `M${toPoint([lon, 0])[0].toFixed(1)} 0v200`).join('') + [60, 30, 0, -30].map((lat) => `M0 ${toPoint([0, lat])[1].toFixed(1)}h360`).join(''), class: 'cdn-grid' }),
      shape('path', { d: world, class: 'cdn-land' }),
      crowd,
      links,
      pulses
    ),
    shape('rect', { x: MAP.left, y: MAP.top, width: MAP.width, height: MAP_HEIGHT, class: 'cdn-frame' }),
    group({ transform: `translate(${homeX.toFixed(1)} ${homeY.toFixed(1)})`, class: 'cdn-origin' }, shape('path', { d: 'M-8 5v-10l8 -7l8 7v10z' }), shape('path', { d: 'M-2 5v-6h4v6z', class: 'cdn-origin-door' }), label('your server', -12, 4, { class: 'cdn-place', 'text-anchor': 'end' })),
    ...rows.map(({ person }) => person),
    landing,
    trayName,
    ...pins.map(({ el }) => el),
    ...legend.flatMap(([part, x]) => [shape('rect', { x, y: 189, width: 9, height: 9, class: `cdn-bar is-${part}` }), label(part === 'fetch' ? 'from your server' : part, x + 13, 197, { class: 's-tiny is-tight', 'text-anchor': 'start' })]),
    ...rows.map(({ row }) => row),
    limit,
    limitText
  );
  stage.append(scene);

  const edges = () => [...pins.filter(({ at }) => at).map((pin) => ({ pin, at: pin.at, hasCopy: pin.hasCopy })), ...(isFull ? MORE.map((at) => ({ at, hasCopy: true })) : [])];
  const look = (place, servers = edges()) => visit(place, servers);
  const withCopy = (place) => look(place, edges().map((edge) => ({ ...edge, hasCopy: true }))).total;
  const limitNow = () => LIMITS[Math.min(room.task(), 1)];

  /** How long the next visit takes from each place, as bars and as lines on the map. */
  function draw() {
    for (const { name, at, y, bars, time, person, row, link } of rows) {
      const { server, near, far, total } = look(at);
      let x = BARS.left;
      [near, near, near, far].forEach((n, i) => {
        set(bars[i], { x: x.toFixed(1), width: (n ? Math.max(1.4, n * BARS.scale - 0.8) : 0).toFixed(1) });
        x += n ? Math.max(1.8, n * BARS.scale) : 0;
      });
      time.textContent = ms(total);
      const isLate = total > limitNow() && (room.task() > 0 || name === 'Sydney');
      row.classList.toggle('is-late', isLate);
      row.classList.toggle('is-idle', room.task() === 0 && name !== 'Sydney');
      person.classList.toggle('is-late', isLate);
      set(link, { d: route(at, server.at).d, class: `cdn-link ${isLate ? 'is-late' : ''}` });
      if (name === 'Sydney' && room.task() === 0) set(limit, { d: `M${BARS.left + LIMITS[0] * BARS.scale} ${y - 11}v22` });
    }
    showIf(trayName, pins.some(({ at }) => !at));
    const x = BARS.left + limitNow() * BARS.scale;
    if (room.task() > 0) set(limit, { d: `M${x} ${BARS.top - 11}V${BARS.top + 5 * BARS.step + 11}` });
    set(limitText, { x, y: room.task() > 0 ? 387 : BARS.top + 21 });
    limitText.textContent = ms(limitNow());
  }

  /* ---------- Sending readers ---------- */

  async function travel(from, to, time, look_ = '') {
    const way = route(from, to);
    const dot = shape('circle', { r: 4, class: `cdn-pulse ${look_}` });
    pulses.append(dot);
    await glide(Math.max(160, time * 2.2), (t) => {
      const [cx, cy] = way.at(t);
      set(dot, { cx: cx.toFixed(1), cy: cy.toFixed(1) });
    }, easeInOut);
    dot.remove();
  }

  async function send(readers) {
    if (isBusy) return;
    isBusy = true;
    room.sound('tick');
    const trips = readers.map(({ name, at }) => ({ name, at, ...look(at) }));
    await Promise.all(
      trips.map(async ({ at, server, near, far }) => {
        await travel(at, server.at, near * 2.5);
        if (far) {
          await travel(server.at, ORIGIN.at, far / 2, 'is-asking');
          await travel(ORIGIN.at, server.at, far / 2, 'is-page');
        }
        if (server.pin) {
          server.pin.hasCopy = true;
          server.pin.el.classList.add('has-copy');
        }
        await travel(server.at, at, near / 2, 'is-page');
      })
    );
    isBusy = false;
    draw();
    if (trips.length > 1) tellAll();
    else tell(trips[0]);
  }

  function tell({ name, server, near, far, total }) {
    if (server === ORIGIN) room.say(`All the way to your server in Virginia, three times over: ${ms(total)}. Drag an edge server close to ${name}.`);
    else if (far) room.say(`A miss. Three short trips took ${ms(near * 3)}, and then the edge had to ask your server: ${ms(far)} more. But it has kept a copy. Send another reader from ${name}.`);
    else if (name === 'Sydney' && total < LIMITS[0]) {
      room.say(`A hit, after ${ms(total)}. Nobody had to go to Virginia, and your server never heard of it.`, 'is-good');
      room.reach(0);
    } else room.say(`A hit, after ${ms(total)}. ${total > limitNow() ? 'The way to this edge is still too long.' : 'This copy was close enough.'}`);
  }

  const late = (times) => READERS.map(({ name, at }) => [name, times(at)]).filter(([, time]) => time > LIMITS[1]).sort((a, b) => b[1] - a[1]);

  function tellAll() {
    const still = late((at) => look(at).total);
    if (!still.length) {
      room.say('From every place, a page now begins in less than 250 ms, with three servers and your own. Real CDNs have hundreds of them.', 'is-good');
      room.reach(1);
      offerMore();
    } else room.say(`${still[0][0]} waits the longest: ${ms(still[0][1])}. ${late(withCopy).length ? 'Could one server stand between two readers?' : 'Send everyone once more, now that there are copies.'}`);
  }

  function tellPlace(pin) {
    if (room.task() === 0) {
      const { near, far } = look(READERS[0].at);
      if (near * 3 > LIMITS[0]) room.say(`From Sydney, connecting, encrypting, and asking take ${ms(near)} each. That adds up to ${ms(near * 3)}, so go closer.`);
      else if (far) room.say('That’s close. But this server has no copy yet, so the first page still comes from Virginia. Tap Sydney to send a reader.');
      else room.say('There’s a copy here already. Tap Sydney, and see how long it takes.');
      return;
    }
    const far = late(withCopy);
    if (far.length) room.say(`${far[0][0]} is the farthest from a server now: ${ms(far[0][1])}, even with a copy. ${far.length > 1 ? `${far.length} places are still over the line.` : 'It’s the last one over the line.'}`);
    else if (late((at) => look(at).total).length || !pin?.hasCopy) room.say('That’s short enough for everyone. Now the servers need copies, so send everyone a page.');
    else tellAll();
  }

  /* ---------- Placing servers ---------- */

  /** A tap on a server is meant for the reader next to it, if there is one. */
  function press(pin) {
    if (!pin.at) return room.say('Drag it to the map, and leave it on land.');
    const [x, y] = toPoint(pin.at);
    const [next, away] = READERS.map((reader) => {
      const [rx, ry] = toPoint(reader.at);
      return [reader, Math.hypot(rx - x, ry - y)];
    }).sort((a, b) => a[1] - b[1])[0];
    if (away < 30) send([next]);
    else tellPlace(pin);
  }

  function settle(pin, { x, y }) {
    landing.setAttribute('display', 'none');
    if (inTray({ x, y })) {
      pin.at = null;
      pin.to(...pin.home, 200);
    } else {
      pin.at = ashore(toPlace([x, y]));
      pin.to(...toPoint(pin.at), 160);
      room.sound('tick');
      tellPlace(pin);
    }
    draw();
  }
  const within = (x, y) => [clamp(x, MAP.left + 2, MAP.left + MAP.width - 2), clamp(y, MAP.top + 4, MAP.top + MAP_HEIGHT - 4)];

  pins.forEach((pin) => {
    const { el, name } = pin;
    asButton(el, `Edge ${name}. Move it with the arrow keys, or press Delete to take it off the map.`, () => press(pin));
    el.addEventListener('keydown', (event) => {
      const by = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, -9], ArrowDown: [0, 9] }[event.key];
      const isOff = event.key === 'Delete' || event.key === 'Backspace';
      if ((!by && !isOff) || isBusy) return;
      event.preventDefault();
      if (isOff) settle(pin, { x: 0, y: 200 });
      else {
        // The keys move a point of their own, or a pin could never cross the sea.
        pin.keys = within((pin.keys?.[0] ?? pin.x) + by[0], (pin.keys?.[1] ?? pin.y) + by[1]);
        pin.at = ashore(toPlace(pin.keys));
        pin.jump(...toPoint(pin.at));
        draw();
        tellPlace(pin);
      }
    });
    let grip = null;
    onDrag(stage, el, {
      start: ({ x, y }) => {
        if (isBusy) return false;
        grip = [x - pin.x, y - pin.y];
        pin.keys = null;
        return true;
      },
      move: (at) => {
        const [x, y] = within(at.x - grip[0], at.y - grip[1]);
        pin.jump(x, y);
        const isOut = inTray({ x, y });
        pin.at = isOut ? null : ashore(toPlace([x, y]));
        showIf(landing, !isOut);
        if (pin.at) {
          const [cx, cy] = toPoint(pin.at);
          set(landing, { cx: cx.toFixed(1), cy: cy.toFixed(1) });
        }
        draw();
      },
      end: (_at, { hasMoved }) => (hasMoved ? settle(pin, pin) : press(pin)),
    });
  });

  const SEND = ['Send everyone', () => send(READERS), 'is-main'];

  function offerMore() {
    room.bench.clear();
    room.bench.buttons([
      SEND,
      [isFull ? 'Take them away' : `Add ${MORE.length} servers`, () => {
        if (isBusy) return;
        isFull = !isFull;
        crowd.replaceChildren(...(isFull ? MORE.map((at) => toPoint(at)).map(([cx, cy]) => shape('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 2.6, class: 'cdn-extra' })) : []));
        draw();
        offerMore();
        room.say(isFull ? 'Now there’s one close to everybody. That’s what you get on Cloudflare, Fastly, or CloudFront, and you don’t place any of them yourself.' : 'Back to three.');
      }],
    ]);
  }
  return {
    show(task) {
      showIf(scene, true);
      room.bench.clear();
      if (room.isMet(1)) offerMore();
      else if (task > 0) room.bench.buttons([SEND]);
      draw();
      if (room.isMet(5)) room.say('Move the servers, and send readers as you like.');
      else if (task === 0) room.say('A page for Sydney makes three round trips to Virginia, and that takes 617 ms. Drag an edge server to the map.');
      else room.say('Six places, and three edge servers. A bar over the line is too long. The bars move while you drag.');
    },
    hide: () => showIf(scene, false),
  };
}

/* ---------- The lab ---------- */

const SCENE_OF = [0, 0, 1, 1, 1, 2];
const SCENES = [['Map', mapScene], ['Timeline', clockScene], ['Key', keyScene]];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Copies of your pages: where they are, how long they stay, and who shares them' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 120, 250] }));
  room.stage.append(stage);
  inScenes(room, stage, SCENES, SCENE_OF);
}

export const keeperLab = {
  title: 'Copy Keeper',
  invite: 'Put servers on a map of the world, decide how long copies stay, and take a cache key apart.',
  emblem: () =>
    group(
      { class: 'cdn-emblem' },
      shape('path', { d: 'M-26 52h52M0 52v-12M-34 34q34 22 62 -12', class: 'cdn-stand' }),
      shape('circle', { cy: -2, r: 36, class: 'cdn-globe' }),
      shape('path', { d: 'M-30 -18q10 -14 24 -15l6 8l-8 10l4 8l-10 6l-6 12q-14 -12 -10 -29zM6 2l12 -6l14 4q2 14 -10 26l-8 -4z', class: 'cdn-land' }),
      group({ transform: 'translate(16 2) scale(1.3)' }, pinShape()),
      group({ transform: 'translate(-20 -10) scale(0.9)' }, pinShape())
    ),
  goals: [
    'Get a page to Sydney in less than 50 ms.',
    'Three edge servers, six places: nobody waits longer than 250 ms.',
    'At most 6 requests reach your server, and no price is older than a minute.',
    'Only the first reader waits, and no price is older than 90 seconds.',
    'Nobody sees an old price, with at most 3 requests. Purge the copies by hand.',
    'Everyone gets the right page, with only 5 requests to your server.',
  ],
  build: buildLab,
};
