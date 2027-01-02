/**
 * Labs that have a room of their own. In a lesson such a lab is a door. Going through it fills the screen
 * with the room, and leaving puts the learner back at the door, on the same line of the lesson.
 *
 * A lab is { title, invite, emblem, goals, build }, and it shows what its lesson teaches, in the lesson's own words:
 *   emblem()     what can be seen through the half-open door
 *   goals        what to do in here, one at a time
 *   build(room)  draws the picture and its controls, and calls room.reach(n) when goal n is met
 */
import { escapeHtml, finishExperiment, getCompletedLabs } from './lab-log.mjs?v=3';
import { group, isCalm, shape } from './lab-scene.mjs?v=2';

const OPENING = 420;
const CLOSING = 260;

/* ---------- The door in the lesson ---------- */

/** Half-open double doors in a stone arch, with lantern light and the lab's emblem between them. */
function doorway(emblem) {
  const stones = Array.from({ length: 11 }, (_, i) => {
    const angle = Math.PI + (i / 10) * Math.PI;
    const [x, y] = [160 + Math.cos(angle) * 98, 118 + Math.sin(angle) * 98];
    return shape('path', { d: 'M-17 -12h34l-4 24h-26z', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((angle * 180) / Math.PI + 90).toFixed(0)})` });
  });
  const sides = [0, 1, 2, 3].flatMap((i) => [
    shape('rect', { x: 50, y: 129 + i * 20, width: 24, height: 20 }),
    shape('rect', { x: 246, y: 129 + i * 20, width: 24, height: 20 }),
  ]);
  const leaf = (isLeft) =>
    group(
      { class: `door-leaf ${isLeft ? 'is-left' : 'is-right'}` },
      shape('path', { d: 'M74 208V118a86 86 0 0 1 86-86V208z', class: 'door-wood', ...(isLeft ? {} : { transform: 'matrix(-1 0 0 1 320 0)' }) }),
      group(
        isLeft ? {} : { transform: 'matrix(-1 0 0 1 320 0)' },
        shape('path', { d: 'M103 208V56M131 208V38', class: 'door-seam' }),
        shape('path', { d: 'M74 128h62v9h-62zM74 180h62v9h-62z', class: 'door-iron' }),
        shape('circle', { cx: 147, cy: 150, r: 5.5, class: 'door-ring' })
      )
    );
  return shape(
    'svg',
    { class: 'door-art', viewBox: '40 6 240 204', 'aria-hidden': 'true' },
    shape('path', { d: 'M74 208V118a86 86 0 0 1 172 0V208z', class: 'door-light' }),
    group({ class: 'door-emblem', transform: 'translate(160 128)' }, emblem()),
    leaf(true),
    leaf(false),
    group({ class: 'door-stone' }, ...sides, ...stones),
    shape('path', { d: 'M40 208h240', class: 'door-step' })
  );
}

/** Turn a lab in the lesson into the door to its room. */
export function hangDoor(card, lab, hooks) {
  const type = card.dataset.sandboxType;
  const door = document.createElement('a');
  door.className = 'door';
  door.dataset.door = type;
  door.innerHTML = `
    <span class="door-words">
      <span class="door-sign">${escapeHtml(card.dataset.sign || 'Interactive lab')}</span>
      <span class="door-title" id="door-${type}">${escapeHtml(lab.title)}</span>
      <span class="door-invite">${escapeHtml(lab.invite)}</span>
      <span class="door-go"></span>
    </span>`;
  door.prepend(doorway(lab.emblem));
  card.className = 'door-wall';
  card.setAttribute('aria-labelledby', `door-${type}`);
  card.replaceChildren(door);

  const room = document.createElement('dialog');
  room.className = 'room';
  room.setAttribute('aria-label', lab.title);
  room.innerHTML = `
    <header class="room-bar">
      <button type="button" class="room-exit"><span aria-hidden="true"></span><span class="room-exit-name"></span></button>
      <p class="room-title">${escapeHtml(lab.title)}</p>
      <ol class="room-seals" aria-hidden="true">${lab.goals.map(() => '<li></li>').join('')}</ol>
    </header>
    <div class="room-floor">
      <div class="room-task"></div>
      <div class="room-stage"></div>
      <p class="room-say" role="status"></p>
      <div class="room-bench"></div>
    </div>
    <footer class="room-foot" hidden>
      <p role="status"></p>
      <button type="button" class="room-button room-next is-main"></button>
    </footer>`;
  // Outside the lesson's text, so that the room doesn't take on its typography.
  (card.closest('.ph-screen') || document.getElementById('main-content') || document.body).append(room);
  Object.assign(room, { lab, hooks, door });
}

function signDoor(door) {
  const isDone = getCompletedLabs().has(door.dataset.door);
  door.classList.toggle('is-done', isDone);
  door.querySelector('.door-go').textContent = isDone ? 'Go in again' : 'Step inside';
}

/**
 * Give every door in `root` its address, and say what the way out of a room should do.
 * `exit` and `back` are what the page outside is called, on the way out and after the last task.
 */
export function openForVisitors(root, { hrefOf, leave, exit = 'Lesson', back = 'Back to the lesson' }) {
  const cards = [...root.querySelectorAll('[data-sandbox-type]')];
  for (const room of root.querySelectorAll('dialog.room')) {
    const number = cards.indexOf(room.door.parentElement);
    room.dataset.lab = number;
    room.door.href = hrefOf(number);
    room.querySelector('.room-exit-name').textContent = exit;
    room.querySelector('.room-exit').addEventListener('click', leave);
    room.addEventListener('cancel', (event) => {
      event.preventDefault();
      leave();
    });
    Object.assign(room, { leave, back });
    signDoor(room.door);
  }
}

/* ---------- The room ---------- */

/** The controls under a picture. Each one returns what a lab needs to keep it up to date. */
function makeBench(el, playSfx) {
  const add = (html, className) => {
    const part = document.createElement('div');
    part.className = className;
    part.innerHTML = html;
    el.append(part);
    return part;
  };
  return {
    el,
    clear: () => el.replaceChildren(),
    /** A row of buttons: [['Send it', () => {}, 'is-main']]. */
    buttons(items) {
      const row = add('', 'room-buttons');
      return items.map(([text, press, look = '']) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `room-button ${look}`;
        button.textContent = text;
        button.addEventListener('click', () => {
          playSfx('select');
          press(button);
        });
        row.append(button);
        return button;
      });
    },
    /** One choice out of a few. `pick` hears the value. */
    choice({ name, options, value, pick }) {
      const part = add(
        `<span class="room-name">${escapeHtml(name)}</span><div class="room-choice" role="group" aria-label="${escapeHtml(name)}">${options
          .map(([id, text]) => `<button type="button" data-value="${escapeHtml(id)}">${escapeHtml(text)}</button>`)
          .join('')}</div>`,
        'room-field'
      );
      const show = (chosen) => {
        for (const button of part.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.value === String(chosen)));
      };
      part.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        playSfx('select');
        show(button.dataset.value);
        pick(button.dataset.value);
      });
      show(value);
      return { el: part, show };
    },
    /** A slider with its reading beside its name. */
    slide({ name, min, max, step = 1, value, read, change }) {
      const id = `slide-${Math.random().toString(36).slice(2, 8)}`;
      const part = add(
        `<label class="room-name" for="${id}">${escapeHtml(name)}</label><output for="${id}"></output>
         <input id="${id}" class="room-slide" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`,
        'room-field is-slide'
      );
      const input = part.querySelector('input');
      const show = (at) => {
        input.value = at;
        input.style.setProperty('--at', `${((at - min) / (max - min)) * 100}%`);
        const text = read(Number(at));
        part.querySelector('output').textContent = text;
        input.setAttribute('aria-valuetext', text);
      };
      input.addEventListener('input', () => {
        show(input.value);
        change(Number(input.value));
      });
      show(value);
      return { el: part, input, show };
    },
    /** Anything else. */
    part: (className) => add('', className),
  };
}

/**
 * Whoever works with keys must not lose their place when the thing they just pressed goes away.
 * The next thing to press takes over: beside the old one if possible, or else the way on.
 */
function keepPlace(room) {
  const areas = ['.room-stage', '.room-bench'].map((selector) => room.querySelector(selector));
  let area = null;
  let isByKeys = false;
  let timer = 0;
  const canPress = (el) => el.isConnected && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getClientRects().length > 0;
  const look = () => {
    timer = 0;
    const now = document.activeElement;
    if (!room.open || !isByKeys || !area || (now !== document.body && (!room.contains(now) || canPress(now)))) return;
    const places = [area, room.querySelector('.room-foot'), ...areas].flatMap((part) => [...part.querySelectorAll('button, input, [tabindex="0"]')]);
    (places.find(canPress) || room.querySelector('.room-task h2')).focus();
  };
  room.addEventListener('keydown', () => { isByKeys = true; });
  room.addEventListener('pointerdown', () => { isByKeys = false; });
  room.addEventListener('focusin', ({ target }) => { area = areas.find((part) => part.contains(target)) || null; });
  const watcher = new MutationObserver(() => { timer ||= setTimeout(look, 60); });
  for (const part of areas) watcher.observe(part, { subtree: true, childList: true, attributeFilter: ['hidden', 'disabled', 'aria-disabled', 'class', 'display'] });
}

function furnish(room) {
  const { lab, hooks } = room;
  const find = (selector) => room.querySelector(selector);
  const [task, say, foot] = ['.room-task', '.room-say', '.room-foot'].map(find);
  const next = find('.room-next');
  const met = lab.goals.map(() => false);
  let shown = 0;
  let hasFinished = false;

  const showTask = () => {
    task.innerHTML = `
      <p class="room-count">${met[shown] ? 'Done' : `Task ${shown + 1} of ${lab.goals.length}`}</p>
      <h2 tabindex="-1">${escapeHtml(lab.goals[shown])}</h2>`;
    task.classList.toggle('is-met', met[shown]);
    [...find('.room-seals').children].forEach((seal, i) => {
      seal.className = met[i] ? 'is-met' : i === shown ? 'is-now' : '';
    });
  };

  const showFoot = () => {
    const isAllMet = met.every(Boolean);
    foot.hidden = !met[shown];
    foot.querySelector('p').textContent = isAllMet ? `All ${met.length} done. Stay as long as you like.` : 'That’s it.';
    next.textContent = isAllMet ? room.back : 'Next task';
  };

  /** Bring what the lab says into view, but never pull the picture away from under a finger that is still dragging. */
  const showWords = () => {
    if (find('.s-handle.is-held')) requestAnimationFrame(showWords);
    else say.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'auto' : 'smooth' });
  };

  const place = {
    stage: find('.room-stage'),
    bench: makeBench(find('.room-bench'), hooks.playSfx),
    sound: hooks.playSfx,
    /** What the picture is showing right now, in a sentence or two. */
    say(text, mood = '') {
      say.className = `room-say ${mood}`;
      if (say.textContent !== text) say.textContent = text;
    },
    task: () => shown,
    isMet: (index) => met[index],
    /** The learner did what goal `index` asks. It counts even when another goal is showing. */
    reach(index) {
      if (met[index]) return;
      met[index] = true;
      showTask();
      showFoot();
      requestAnimationFrame(showWords); // once the lab has said what happened and the footer has made room for itself
      if (!met.every(Boolean) || hasFinished) {
        hooks.playSfx('confirm');
        return;
      }
      hasFinished = true;
      finishExperiment(room.door.dataset.door, hooks);
      signDoor(room.door);
    },
  };

  /** Something that keeps moving: `step` gets the seconds since the last frame, for as long as someone is in the room. */
  place.keepMoving = (step) => {
    let last = 0;
    const frame = (now) => {
      if (!room.open) return;
      step(last ? Math.min(0.1, (now - last) / 1000) : 0);
      last = now;
      requestAnimationFrame(frame);
    };
    const begin = () => {
      last = 0;
      if (!isCalm()) requestAnimationFrame(frame);
    };
    room.addEventListener('enter', begin);
    begin();
  };

  next.addEventListener('click', () => {
    if (met.every(Boolean)) {
      room.leave();
      return;
    }
    shown = met.indexOf(false);
    showTask();
    showFoot();
    place.onTask?.(shown);
    find('.room-floor').scrollTo({ top: 0, behavior: isCalm() ? 'auto' : 'smooth' });
    task.querySelector('h2').focus({ preventScroll: true });
  });

  showTask();
  lab.build(place);
  keepPlace(room);
  const { width, height } = place.stage.querySelector('svg.stage')?.viewBox.baseVal || lab.size;
  place.stage.style.setProperty('--stage-shape', width / height);
}

/** Light spreads from the doorway until the room fills the screen, or draws back into it. */
function passThrough(room, isEntering) {
  if (isCalm()) return Promise.resolve();
  const { left, top, width, height } = room.door.querySelector('.door-art').getBoundingClientRect();
  const isInView = top < window.innerHeight && top + height > 0;
  const at = isInView ? `${Math.round(left + width / 2)}px ${Math.round(top + height * 0.6)}px` : '50% 50%';
  const frames = [
    { clipPath: `circle(${isEntering ? 40 : 0}px at ${at})`, filter: 'brightness(2.2)' },
    { clipPath: `circle(150vmax at ${at})`, filter: 'brightness(1)' },
  ];
  const ease = { duration: isEntering ? OPENING : CLOSING, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' };
  return room.animate(isEntering ? frames : frames.reverse(), ease).finished.catch(() => {});
}

/** Go into a room. The first visit builds it, and later ones find it as it was left. */
export function enterRoom(room) {
  if (room.open) return;
  room.door.classList.add('is-open');
  room.showModal();
  if (!room.dataset.ready) {
    room.dataset.ready = 'true';
    furnish(room);
  } else {
    room.dispatchEvent(new Event('enter'));
  }
  room.hooks.playSfx('scroll');
  passThrough(room, true);
  room.querySelector('.room-task h2').focus({ preventScroll: true });
}

export async function leaveRoom(room) {
  if (!room.open || room.isLeaving) return;
  room.isLeaving = true;
  await passThrough(room, false);
  room.isLeaving = false;
  room.close();
  room.door.classList.remove('is-open');
  signDoor(room.door);
  room.door.focus({ preventScroll: true });
  // A door in view stays where it was. After coming in by the lab's address, it may be far down the page, or along a row.
  const { top, bottom, left, right } = room.door.getBoundingClientRect();
  const isAway = bottom < 0 || top > window.innerHeight;
  if (isAway || left < 0 || right > window.innerWidth) room.door.scrollIntoView({ block: isAway ? 'center' : 'nearest', inline: 'center', behavior: 'instant' });
}

/** Be in room number `index`, or in none of them when it is null. */
export function visit(root, index) {
  for (const room of root.querySelectorAll('dialog.room')) {
    if (Number(room.dataset.lab) === index) enterRoom(room);
    else leaveRoom(room);
  }
}
