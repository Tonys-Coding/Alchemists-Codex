/**
 * The third part of the CDN lab: requests in piles. Whoever has the same key gets the same copy, and the learner tears
 * parts off the key until the right readers share one. The lab itself is in lab-keeper.mjs.
 */
import { PARTS, REQUESTS, pile } from './cdn-engine.mjs?v=1';
import { redraw, showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, clamp, group, label, onDrag, onTap, set, shape } from './lab-scene.mjs?v=2';

const TAGS = {
  path: { x: 8, width: 72, text: '/menu', name: 'path' },
  campaign: { x: 84, width: 94, text: '?utm=mail', name: 'campaign' },
  language: { x: 182, width: 84, text: 'lang: de', name: 'language' },
  cookie: { x: 270, width: 82, text: 'id: anna', name: 'cookie' },
};
const [IN_KEY, LEFT_OUT, TAG_HEIGHT] = [24, 78, 30];
const slotOf = (i) => [8 + (i % 3) * 116, 118 + Math.floor(i / 3) * 77];
const [PILE_WIDTH, PILE_HEIGHT] = [112, 71];
const STAMP = [306, 369];
const MOST = 5;
const LANGUAGES = { de: 'German', en: 'English' };
const PAGES = { '/menu': 'the menu', '/hours': 'the opening hours', '/account': 'the account page' };

const titleOf = ({ path, language, reader }) => (path === '/account' ? `${reader}’s account` : `${path.slice(1)}, ${LANGUAGES[language]}`);
const list = (names) => (names.length > 2 ? `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}` : names.join(' and '));

export function keyScene(room, stage) {
  let key = [...PARTS];
  let unkept = [];
  let isHolding = false; // the stamp was picked up with a tap, and the next pile gets it
  let now = pile(key, unkept);

  const piles = group({});
  const count = label('', 10, 373, { class: 's-label', 'text-anchor': 'start' });
  const faces = new Map(
    REQUESTS.map((request) => {
      const el = group({ class: 'cdn-face' }, shape('circle', { r: 9.5 }), label(request.reader[0], 0, 4, { class: 'cdn-initial' }));
      return [request, sprite(el, 180, 230)];
    })
  );

  const tags = PARTS.map((part) => {
    const { x, width, text, name } = TAGS[part];
    const edge = Array.from({ length: 6 }, (_, i) => `L${width + (i % 2 ? -3 : 1)} ${(i + 1) * 5}`).join('');
    const el = group(
      { class: 'cdn-tag' },
      shape('path', { d: `M0 0H${width}${edge}H0z`, class: 'cdn-sheet' }),
      label(text, width / 2, 19, { class: 'cdn-code' })
    );
    return Object.assign(sprite(el, x, IN_KEY), { part, name, home: x });
  });

  const stampEl = group(
    { class: 'cdn-stamp' },
    shape('rect', { x: -38, y: -14, width: 76, height: 28, class: 'cdn-stamp-face' }),
    label('no-store', 0, 4, { class: 's-small' }),
    shape('rect', { x: -44, y: -21, width: 88, height: 42, fill: 'transparent' })
  );
  const stamp = sprite(stampEl, ...STAMP);

  const slots = (y) => PARTS.map((part) => shape('rect', { x: TAGS[part].x, y, width: TAGS[part].width, height: TAG_HEIGHT, class: 'cdn-slot' }));
  const scene = group(
    {},
    label('the key: same key, same copy', 10, 17, { class: 's-tiny is-lit', 'text-anchor': 'start' }),
    ...slots(IN_KEY),
    label('left out', 10, 71, { class: 's-tiny', 'text-anchor': 'start' }),
    ...slots(LEFT_OUT),
    piles,
    ...[...faces.values()].map(({ el }) => el),
    count,
    ...tags.map(({ el }) => el),
    stampEl
  );
  stage.append(scene);

  function draw() {
    now = pile(key, unkept);
    redraw(
      piles,
      ...now.piles.map(({ isKept, first, readers }, i) => {
        const [x, y] = slotOf(i);
        const el = group(
          { class: `cdn-pile ${isKept ? '' : 'is-unkept'}`, transform: `translate(${x} ${y})` },
          isKept && readers.length > 1 ? shape('rect', { x: 4, y: 4, width: PILE_WIDTH, height: PILE_HEIGHT, class: 'cdn-card is-under' }) : null,
          shape('rect', { width: PILE_WIDTH, height: PILE_HEIGHT, class: 'cdn-card' }),
          label(titleOf(first), 8, 16, { class: 'cdn-code is-tiny', 'text-anchor': 'start' }),
          isKept ? null : label('not kept', PILE_WIDTH - 8, PILE_HEIGHT - 8, { class: 'cdn-code is-tiny is-wax', 'text-anchor': 'end' })
        );
        onTap(el, `${titleOf(first)}, for ${list(readers.map(({ request }) => request.reader))}${isKept ? '' : ', not kept'}`, () => pressPile(i));
        el.dataset.key = `pile-${i}`;
        readers.forEach(({ request, isRight }, n) => {
          const face = faces.get(request);
          face.to(x + 17 + (n % 5) * 20, y + 34 + Math.floor(n / 5) * 22, 380);
          face.el.classList.toggle('is-wrong', !isRight);
        });
        return el;
      })
    );
    count.textContent = `${now.asked} requests to you`;
    for (const { el, part, name } of tags) set(el, { 'aria-pressed': key.includes(part), 'aria-label': `${name}, ${key.includes(part) ? 'part of the key' : 'left out'}` });
  }

  function judge() {
    const { asked, wrong, leak } = now;
    const { request, first } = leak ?? wrong[0] ?? {};
    if (leak && request.path === '/account') room.say(`${request.reader} opened the account page, and saw ${first.reader}’s. They had the same key, so the edge took it for the same page.`, 'is-bad');
    else if (request && request.path !== first.path) room.say(`${request.reader} wanted ${PAGES[request.path]}, and got ${PAGES[first.path]}. Without the path, everything is the same page.`, 'is-bad');
    else if (request) room.say(`${request.reader} reads ${LANGUAGES[request.language]}, and got ${PAGES[first.path]} in ${LANGUAGES[first.language]}, because ${first.reader} came first.`, 'is-bad');
    else if (asked > MOST) {
      const wasted = unkept.find((path) => path !== '/account');
      if (wasted) room.say(`Everything is right, but ${PAGES[wasted]} is no longer kept, so every reader is a request. Stamp only what’s different for everyone.`);
      else if (asked === REQUESTS.length) room.say(`Everyone gets the right page, but nobody shares one: ${asked} readers, ${asked} requests. What could you tear off without changing a page?`);
      else room.say(`Everyone gets the right page, with ${asked} requests. Some piles still hold the same page.`);
    } else {
      room.say('The key has only what changes the page, and account pages are never kept. With nine thousand readers, the menu and the hours would still be three requests.', 'is-good');
      room.reach(5);
    }
  }

  function change() {
    draw();
    room.sound('tick');
    judge();
  }

  /* ---------- Tearing parts off, and putting them back ---------- */

  function settle(tag, isIn) {
    const wasIn = key.includes(tag.part);
    tag.to(tag.home, isIn ? IN_KEY : LEFT_OUT, 160);
    tag.el.classList.toggle('is-out', !isIn);
    if (isIn === wasIn) return;
    key = PARTS.filter((part) => (part === tag.part ? isIn : key.includes(part)));
    change();
  }

  for (const tag of tags) {
    asButton(tag.el, tag.name, () => settle(tag, !key.includes(tag.part)));
    let grip = null;
    onDrag(stage, tag.el, {
      start: ({ x, y }) => {
        grip = [x - tag.x, y - tag.y];
        return true;
      },
      move: ({ x, y }) => tag.jump(clamp(x - grip[0], tag.home - 14, tag.home + 14), clamp(y - grip[1], 10, 130)),
      end: (_at, { hasMoved }) => settle(tag, hasMoved ? tag.y < (IN_KEY + LEFT_OUT) / 2 : !key.includes(tag.part)),
    });
  }

  /* ---------- The stamp ---------- */

  const pileAt = (x, y) => now.piles.findIndex((_, i) => {
    const [left, top] = slotOf(i);
    return x >= left && x < left + 116 && y >= top && y < top + 77;
  });
  const hold = (isOn) => {
    isHolding = isOn;
    stampEl.classList.toggle('is-ready', isOn);
    stampEl.setAttribute('aria-pressed', isOn);
  };

  function press(index) {
    const { path } = now.piles[index].first;
    hold(false);
    if (unkept.includes(path)) return;
    unkept = [...unkept, path];
    change();
  }

  function pressPile(index) {
    const { first, readers, isKept } = now.piles[index];
    if (isHolding) press(index);
    else if (!isKept) {
      unkept = unkept.filter((path) => path !== first.path);
      change();
    } else room.say(readers.length > 1 ? `${list(readers.map(({ request }) => request.reader))} get one copy: ${titleOf(first)}.` : `Only ${first.reader} gets this copy: ${titleOf(first)}.`);
  }

  asButton(stampEl, 'The stamp no-store. Press it, and then the pile it’s for.', () => hold(!isHolding));
  let grip = null;
  onDrag(stage, stampEl, {
    start: ({ x, y }) => {
      grip = [x - stamp.x, y - stamp.y];
      return true;
    },
    move: ({ x, y }) => {
      stamp.jump(clamp(x - grip[0], 30, 330), clamp(y - grip[1], 20, 376));
      const index = pileAt(stamp.x, stamp.y);
      [...piles.children].forEach((el, i) => el.classList.toggle('is-near', i === index));
    },
    end: (_at, { hasMoved }) => {
      const index = pileAt(stamp.x, stamp.y);
      stamp.to(...STAMP, 200);
      for (const el of piles.children) el.classList.remove('is-near');
      if (!hasMoved) {
        hold(!isHolding);
        if (isHolding) room.say('Now tap the page that must never be kept.');
      } else if (index >= 0) press(index);
    },
  });

  draw();
  return {
    show() {
      showIf(scene, true);
      room.bench.clear();
      if (room.isMet(5)) room.say('Tear parts off, put them back, and see who shares a copy.');
      else room.say('Nine readers, and a key with four parts. Each pile is a page that the edge has to get from you. Pull a part of the key down to tear it off.');
    },
    hide: () => showIf(scene, false),
  };
}
