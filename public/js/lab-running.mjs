/**
 * The second half of the Containers and Docker lab: packing the final stage of an image, and three containers that
 * share one image. The first half, and the lab itself, are in lab-image.mjs.
 */
import { GOODS, IMAGE, LIMIT, SLIM, complaint, hasWritten, readIn, start, weigh, writeIn } from './container-engine.mjs?v=1';
import { showIf, sprite } from './lab-pieces.mjs?v=2';
import { asButton, clamp, easeInOut, glide, group, label, onDrag, pause, set, shape } from './lab-scene.mjs?v=2';

const atLeft = (text, x, y, look = 's-small') => label(text, x, y, { class: look, 'text-anchor': 'start' });
const megabytes = (size) => `${size.toLocaleString('en-US')} MB`;

/* ---------- Task 4: a build stage full of things, and a final stage on a scale ---------- */

const CRATE = { width: 144, gap: 5 };
const TALL = { tools: 62, dev: 42, run: 32, dist: 27, src: 27 };
const SHELF = { x: 18, y: 34 };
const PAN = { x: 200, y: 232, base: 34 };
const HALF = 180; // a crate let go to the right of this is in the final stage
const GAUGE = { x: 200, y: 262, width: 144, max: LIMIT * 2 };

export function stagesScene(room, stage) {
  let taken = []; // from the bottom of the pile up
  const ids = Object.keys(GOODS);
  const shelfY = (id) => ids.slice(0, ids.indexOf(id)).reduce((y, other) => y + TALL[other] + CRATE.gap, SHELF.y);

  const crates = new Map(
    ids.map((id) => {
      const { names, size } = GOODS[id];
      const middle = TALL[id] / 2;
      const el = group(
        { class: `pane-crate is-${id}` },
        shape('rect', { width: CRATE.width, height: TALL[id], class: 'pane-box' }),
        shape('path', { d: `M4 4V${TALL[id] - 4}M${CRATE.width - 4} 4V${TALL[id] - 4}`, class: 'pane-nails' }),
        atLeft(names.join(', '), 12, middle + (TALL[id] > 40 ? -3 : 4), 's-small'),
        TALL[id] > 40 ? atLeft(megabytes(size), 12, middle + 13, 's-tiny') : label(megabytes(size), CRATE.width - 12, middle + 4, { class: 's-tiny', 'text-anchor': 'end' })
      );
      const crate = sprite(el, SHELF.x, shelfY(id));
      asButton(el, '', () => carry(id));
      let grip = null;
      onDrag(stage, el, {
        start: ({ x, y }) => {
          grip = [x - crate.x, y - crate.y];
        },
        move: ({ x, y }) => crate.jump(clamp(x - grip[0], 2, 358 - CRATE.width), clamp(y - grip[1], 4, 300)),
        end: (at, { hasMoved }) => {
          const isOver = crate.x + CRATE.width / 2 > HALF;
          if (!hasMoved || isOver !== taken.includes(id)) carry(id);
          else settle();
        },
      });
      return [id, crate];
    })
  );

  const total = label('', GAUGE.x + GAUGE.width / 2, 298, { class: 's-big' });
  const filling = shape('rect', { x: GAUGE.x, y: GAUGE.y, width: 0, height: 10 });
  const mark = GAUGE.x + (GAUGE.width * LIMIT) / GAUGE.max;
  const file = group({});
  const scene = group(
    {},
    shape('rect', { x: 8, y: 6, width: 164, height: 242, class: 'pane-bay' }),
    label('build stage: node:26', 90, 24, { class: 's-small' }),
    label('final stage', 272, 24, { class: 's-small' }),
    shape('path', { d: `M${PAN.x - 8} ${PAN.y}h${CRATE.width + 16}l-10 8h-${CRATE.width - 4}z`, class: 'pane-pan' }),
    shape('rect', { x: PAN.x, y: PAN.y - PAN.base, width: CRATE.width, height: PAN.base, class: 'pane-slab' }),
    atLeft('node:26-slim', PAN.x + 12, PAN.y - PAN.base + 14),
    atLeft(megabytes(SLIM), PAN.x + 12, PAN.y - PAN.base + 28, 's-tiny'),
    shape('rect', { x: GAUGE.x, y: GAUGE.y, width: GAUGE.width, height: 10, class: 'pane-gauge' }),
    filling,
    shape('path', { d: `M${mark} ${GAUGE.y - 5}v20`, class: 'pane-mark' }),
    label(String(LIMIT), mark, GAUGE.y - 8, { class: 's-tiny' }),
    total,
    shape('rect', { x: 8, y: 308, width: 344, height: 80, class: 'pane-sheet' }),
    file,
    ...[...crates.values()].map(({ el }) => el)
  );
  stage.append(scene);

  /** Crates in the final stage are piled up, and the rest stand on their shelf. */
  function settle() {
    let top = PAN.y - PAN.base;
    for (const id of taken) {
      top -= TALL[id];
      crates.get(id).to(PAN.x, top, 220);
    }
    for (const id of ids) {
      if (!taken.includes(id)) crates.get(id).to(SHELF.x, shelfY(id), 220);
      crates.get(id).el.setAttribute('aria-label', `${GOODS[id].names.join(' and ')}, ${megabytes(GOODS[id].size)}, ${taken.includes(id) ? 'in the final stage. Put it back' : 'in the build stage. Copy it over'}`);
    }
    const size = weigh(taken);
    const isLight = size < LIMIT;
    total.textContent = megabytes(size);
    set(filling, { width: (GAUGE.width * Math.min(1, size / GAUGE.max)).toFixed(1), class: isLight ? 'pane-good' : 'pane-bad' });
    // Two columns, so that even five lines fit on the sheet.
    const lines = taken.map((id) => GOODS[id].names.join(', '));
    file.replaceChildren(
      atLeft('FROM node:26-slim', 20, 327, 'pane-code'),
      lines.length ? atLeft('COPY --from=build', 20, 347, 'pane-code') : atLeft('nothing copied yet', 20, 347, 's-small is-inked'),
      ...lines.map((text, i) => atLeft(text, 152 + (i % 2) * 104, 347 + Math.floor(i / 2) * 16, 'pane-code is-strong'))
    );
  }

  function carry(id) {
    const isGoing = !taken.includes(id);
    taken = isGoing ? [...taken, id] : taken.filter((other) => other !== id);
    room.sound('tick');
    settle();
    const size = weigh(taken);
    if (!isGoing) room.say(`Back in the build stage. The image weighs ${megabytes(size)} now.`);
    else if (id === 'tools') room.say('Compilers turn source code into programs. Once that’s done, does a running app need them?', 'is-bad');
    else if (size >= LIMIT) room.say(`${megabytes(size)}. That’s over the line. Drag something back.`, 'is-bad');
    else room.say(`${GOODS[id].names.join(' and ')}: one more COPY --from=build. Does it start now?`);
  }

  function run() {
    const size = weigh(taken);
    const error = complaint(taken);
    room.sound('select');
    if (error) room.say(`It stops at once: ${error}. Something is still in the build stage.`, 'is-bad');
    else if (size >= LIMIT) room.say(`It starts, but it weighs ${megabytes(size)}. What’s in there that only the build needed?`, 'is-bad');
    else {
      room.say(`It starts, and weighs ${megabytes(size)}. Every server that runs it downloads that much, and not the ${megabytes(1425)} of the build stage.`, 'is-good');
      room.reach(3);
    }
  }

  settle();
  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      room.bench.buttons([['Start it', run, 'is-main']]);
      if (room.isMet(3)) room.say('Drag the crates from one stage to the other, and start it again.');
      else room.say('Everything on the left was needed to build the app. Drag over only what it needs to run dist/server.js.');
    },
    hide: () => showIf(scene, false),
  };
}

/* ---------- Tasks 5 and 6: one image, and three containers ---------- */

const MENU = 'menu.json';
const NEW_PRICE = 'Soup $8';
const COLUMNS = [62, 180, 298];
const SIGN = { y: 26, width: 100, height: 44 };
const OWN = { y: 146, reach: 52, lean: 14 };
const SHARED = { y: 238, reach: 168, lean: 26, step: 9 };
const TAG = [72, 353];
const FIRE = { x: 292, y: 350 };

const diamond = (reach, lean, thick) => [
  shape('path', { d: `M${-reach} 0v${thick}l${reach} ${lean}l${reach} ${-lean}v${-thick}l${-reach} ${lean}z`, class: 'pane-side' }),
  shape('path', { d: `M${-reach} 0l${reach} ${-lean}l${reach} ${lean}l${-reach} ${lean}z`, class: 'pane-top' }),
];

/** A file, lying on a sheet of glass. */
const paper = (text) => {
  const words = label(text, 0, 5, { class: 's-small is-inked' });
  return { words, el: group({}, shape('rect', { x: -37, y: -11, width: 74, height: 22, class: 'pane-tile' }), words) };
};

export function runningScene(room, stage) {
  const places = COLUMNS.map(() => start(IMAGE)); // null where no container is
  let chosen = 0;
  let isBusy = false;
  let wasBurnt = null; // the place of a changed container that was removed
  let buttons = [];

  const views = COLUMNS.map((x, i) => {
    const price = label('', 0, SIGN.y + 30, { class: 's-big is-inked' });
    const beam = shape('path', { class: 'pane-beam' });
    const note = label('', 0, OWN.y + 32, { class: 's-tiny pane-over' });
    const file = paper('');
    const board = group({}, shape('rect', { x: -SIGN.width / 2, y: SIGN.y, width: SIGN.width, height: SIGN.height, class: 'pane-sign' }), price);
    const body = group(
      { class: 'pane-run' },
      shape('rect', { x: -56, y: 4, width: 112, height: 180, class: 'pane-frame' }),
      label(`web-${i + 1}`, 0, 20, { class: 's-small' }),
      beam,
      group({ class: 'pane-plate is-own', transform: `translate(0 ${OWN.y})` }, ...diamond(OWN.reach, OWN.lean, 4)),
      group({ transform: `translate(0 ${OWN.y})` }, file.el),
      note,
      board
    );
    asButton(body, '', () => choose(i));
    const me = { ...sprite(body, x, 0), price, beam, note, file };
    let grip = null;
    onDrag(stage, body, {
      start: (at) => {
        if (isBusy || !places[i]) return false;
        grip = at;
        return true;
      },
      move: (at) => {
        me.jump(x + at.x - grip.x, clamp(at.y - grip.y, -10, 210));
        hearth.classList.toggle('is-near', isOverFire(at));
      },
      end: (at, { hasMoved }) => {
        hearth.classList.remove('is-near');
        choose(i);
        if (hasMoved && isOverFire(at)) remove(i);
        else if (hasMoved) me.to(x, 0, 200);
      },
    });
    return me;
  });
  const isOverFire = ({ x, y }) => x > FIRE.x - 62 && y > FIRE.y - 48;

  const flame = (x, tall) => shape('path', { d: `M${x} ${18 - tall}q${tall * 0.42} ${tall * 0.55} 0 ${tall}q${-tall * 0.42} ${-tall * 0.45} 0 ${-tall}z`, class: 'flame pane-flame' });
  const hearth = group(
    { class: 'pane-hearth', transform: `translate(${FIRE.x} ${FIRE.y})`, 'aria-hidden': 'true' },
    shape('path', { d: 'M-58 34v-64h116v64z', class: 'pane-brick' }),
    shape('path', { d: 'M-58 -14h16M42 -14h16M-58 4h12M46 4h12M-58 20h16M42 20h16M-30 -30v8M4 -30v8M34 -30v8', class: 'pane-mortar' }),
    shape('path', { d: 'M-42 34v-40q0 -14 14 -14h56q14 0 14 14v40z', class: 'pane-mouth' }),
    flame(-16, 26),
    flame(14, 28),
    flame(0, 36),
    shape('path', { d: 'M-28 24h56', class: 'pane-log' })
  );
  const shared = paper(readIn(places[0], MENU));
  const flying = paper('');
  const tag = sprite(
    group({ class: 'pane-tag' }, shape('path', { d: 'M-46 -15h80l12 15l-12 15h-80z', class: 'tool-page' }), shape('circle', { cx: 34, r: 3, class: 'pane-hole' }), label(NEW_PRICE, -4, 5, { class: 's-small is-inked' })),
    ...TAG
  );
  const scene = group(
    {},
    ...[2, 1, 0].map((i) => group({ class: `pane-plate ${['is-code', 'is-packages', 'is-base'][i]}`, transform: `translate(180 ${SHARED.y + i * SHARED.step})` }, ...diamond(SHARED.reach, SHARED.lean, 5))),
    group({ transform: `translate(180 ${SHARED.y})` }, shared.el),
    label('one image, read by all of them', 180, 296, { class: 's-small' }),
    shape('rect', { y: 306, width: 360, height: 86, class: 'pane-shelf' }),
    shape('rect', { y: 306, width: 360, height: 4, class: 'pane-ledge' }),
    hearth,
    label('new price', TAG[0], 384, { class: 's-tiny' }),
    label('remove', 200, 356, { class: 's-tiny' }),
    shape('path', { d: 'M196 364h26m-6 -5l7 5l-7 5', class: 'pane-hint' }),
    ...views.map(({ el }) => el),
    group({ opacity: 0 }, flying.el),
    tag.el
  );
  stage.append(scene);
  const flight = sprite(flying.el.parentNode);

  /* Drawing. */
  function draw() {
    views.forEach((view, i) => {
      const box = places[i];
      showIf(view.el, Boolean(box));
      if (!box) return;
      const isOwn = hasWritten(box);
      const text = readIn(box, MENU);
      view.price.textContent = text;
      showIf(view.file.el, isOwn);
      view.file.words.textContent = isOwn ? text : '';
      view.note.textContent = isOwn ? `own ${MENU}` : 'own layer: empty';
      set(view.beam, { d: `M0 ${SIGN.y + SIGN.height}V${isOwn ? OWN.y - 12 : SHARED.y - 14}` });
      view.el.classList.toggle('is-chosen', i === chosen);
      view.el.setAttribute('aria-label', `Container web-${i + 1}. It reads ${text}, from ${isOwn ? 'its own layer' : 'the image'}.`);
      view.el.setAttribute('aria-pressed', i === chosen);
    });
    const [again, off, fresh] = buttons;
    if (!again) return;
    again.disabled = isBusy || !places[chosen];
    off.disabled = isBusy || !places[chosen];
    fresh.disabled = isBusy || places.every(Boolean);
  }

  function choose(i) {
    chosen = i;
    draw();
  }

  async function during(step) {
    if (isBusy) return;
    isBusy = true;
    draw();
    await step();
    isBusy = false;
    draw();
  }

  /** Copy-on-write, step by step: the file comes up from the image, and the copy is what changes. */
  const write = (i) =>
    during(async () => {
      const x = COLUMNS[i];
      if (hasWritten(places[i])) {
        room.say(`web-${i + 1} has ${NEW_PRICE} already, in its own layer.`);
        return;
      }
      choose(i);
      flying.words.textContent = readIn(places[i], MENU);
      flight.jump(180, SHARED.y);
      flight.el.setAttribute('opacity', 1);
      await flight.to(x, OWN.y, 620);
      await pause(260);
      flying.words.textContent = NEW_PRICE;
      room.sound('confirm');
      await pause(260);
      places[i] = writeIn(places[i], MENU, NEW_PRICE);
      flight.el.setAttribute('opacity', 0);
      if (isOneChanged()) {
        room.say(`web-${i + 1} copied menu.json up into its own layer, and changed the copy. The image is as before, so the other two still read Soup $6.`, 'is-good');
        room.reach(4);
      } else if (changed().length > 1) room.say(`Now ${changed().length} containers have a copy of their own, and the image still says Soup $6. To begin again with one of them, remove it, and start a new one.`);
      else room.say(`web-${i + 1} has its own copy now. The image still says Soup $6.`);
    });

  const changed = () => places.filter((box) => box && hasWritten(box));
  const isOneChanged = () => changed().length === 1 && places.every(Boolean);

  const restart = (i) =>
    during(async () => {
      const { el } = views[i];
      el.classList.add('is-off');
      room.sound('tick');
      await pause(700);
      el.classList.remove('is-off');
      room.sound('tick');
      room.say(hasWritten(places[i]) ? `Stopped, and started again. Its own layer was kept, so web-${i + 1} still says ${NEW_PRICE}.` : 'Stopped, and started again. Nothing has changed.');
    });

  const remove = (i) =>
    during(async () => {
      const view = views[i];
      await view.to(FIRE.x, 250, 260);
      await glide(420, (t) => view.el.setAttribute('transform', `translate(${FIRE.x} ${250 + 110 * t}) scale(${(1 - 0.9 * t).toFixed(3)})`), easeInOut);
      room.sound('select');
      if (hasWritten(places[i])) wasBurnt = i;
      const hadWritten = hasWritten(places[i]);
      places[i] = null;
      view.jump(COLUMNS[i], 0);
      room.say(hadWritten ? `web-${i + 1} is gone, and its own layer with it. The image isn’t touched. Start a new one in its place.` : `web-${i + 1} is gone. It had written nothing, so nothing is lost.`);
    });

  const begin = () =>
    during(async () => {
      const i = places[chosen] ? places.indexOf(null) : chosen;
      places[i] = start(IMAGE);
      chosen = i;
      draw();
      await views[i].fade(0, 1, 360);
      room.sound('confirm');
      if (wasBurnt === i) {
        wasBurnt = null;
        room.say('A new container begins with an empty layer, so it reads the image again: Soup $6. What has to stay, such as orders, belongs in a volume.', 'is-good');
        room.reach(5);
      } else room.say(`web-${i + 1} is new. Its layer is empty, and it reads what’s in the image.`);
      if (isOneChanged()) room.reach(4);
    });

  asButton(tag.el, `A new price, ${NEW_PRICE}. Write it in the chosen container`, () => places[chosen] && write(chosen));
  const placeAt = ({ x, y }) => (y < 200 ? COLUMNS.findIndex((middle, i) => places[i] && Math.abs(x - middle) < 57) : -1);
  onDrag(stage, tag.el, {
    start: () => !isBusy,
    move: (at) => {
      tag.jump(at.x, at.y);
      views.forEach(({ el }, i) => el.classList.toggle('is-near', i === placeAt(at)));
    },
    end: (at, { hasMoved }) => {
      views.forEach(({ el }) => el.classList.remove('is-near'));
      const i = placeAt(at);
      if (hasMoved && i >= 0) {
        tag.jump(...TAG);
        write(i);
      } else {
        tag.to(...TAG, 220);
        room.say('Drag the new price up to one of the containers.');
      }
    },
  });

  return {
    show(task) {
      showIf(scene, true);
      room.bench.clear();
      buttons = room.bench.buttons([
        ['Stop and start', () => restart(chosen)],
        ['Remove', () => remove(chosen)],
        ['Start a new one', begin],
      ]);
      draw();
      if (room.isMet(4) && room.isMet(5)) room.say('Change prices, and remove and start containers as you like.');
      else if (task === 4) room.say('Three containers from one image. Each has an empty layer of its own, and looks through it. Drag the new price to one of them.');
      else if (!changed().length) room.say('The container with the new price is gone. Start a new one in its place.');
      else room.say(`One container still says ${NEW_PRICE}. What happens if you stop it and start it? And if you remove it?`);
    },
    hide: () => showIf(scene, false),
  };
}
