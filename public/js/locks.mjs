/** The Encryption course's own shape: a wall of locks, one for each lesson, that open as the lessons are finished. */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';

/** What is on the front of each lock, drawn in a box of 60 by 48 around the middle. */
const FACES = {
  box: '<path class="lk-red" d="M-4 -26h8v52h-8zM-32 -4h64v8h-64z"/><path class="lk-red" d="M0 -4q-16 -18 -20 -6q0 9 20 6q20 3 20 -6q-4 -12 -20 6"/>',
  wheel: '<circle class="lk-dark" r="22"/><circle class="lk-brass" r="13"/><path class="lk-mark" d="M0 -22v6M0 16v6M-22 0h6M16 0h6M-15.5 -15.5l4 4M11.5 11.5l4 4M-15.5 15.5l4 -4M11.5 -11.5l4 -4"/><circle class="lk-dark" r="3.5"/>',
  grid: '<path class="lk-dark" d="M-22 -22h44v44h-44z"/><path class="lk-pale" d="M-19 -19h8v8h-8zM-8 -19h8v8h-8zM3 -19h8v8h-8zM-19 -8h8v8h-8zM14 -8h5v8h-5zM-8 3h8v8h-8zM3 3h8v8h-8zM-19 14h8v5h-8zM14 14h5v5h-5z"/><path class="lk-red" d="M3 -8h8v8h-8zM-8 -8h8v8h-8zM14 3h5v8h-5zM-19 3h8v8h-8z"/>',
  mosaic: '<path class="lk-dark" d="M-26 -20h52v40h-52z"/><path class="lk-pale" d="M-2 -17h5v19h-5zM3 -14h12v5h-12zM3 -9h8v5h-8zM-20 4h40v5h-40zM-15 9h30v6h-30z" opacity=".75"/><path class="lk-mark" d="M-26 -10h52M-26 0h52M-26 10h52M-16 -20v40M-6 -20v40M4 -20v40M14 -20v40"/>',
  stamp: '<path class="lk-pale" d="M-22 -22h44v44h-44z"/><circle class="lk-red" r="16"/><path class="lk-shade" d="M-10 -8h6v4h-6zM-1 -11h4v8h-4zM5 -5h6v4h-6zM-7 -1h10v4h-10zM6 2h4v5h-4zM-10 6h5v4h-5zM-2 7h6v4h-6z"/>',
  paint: '<path class="lk-blue" d="M-14 -20q14 17 14 26a14 14 0 0 1 -28 0q0 -9 14 -26z" transform="translate(2 0)"/><path class="lk-gold" d="M14 -20q14 17 14 26a14 14 0 0 1 -28 0q0 -9 14 -26z" transform="translate(-2 0)"/><path class="lk-green" d="M0 -5q5.500 7 5.500 13q-1 6 -5.500 9q-4.500 -3 -5.500 -9q0 -6 5.500 -13z"/>',
  wax: '<path class="lk-red" d="M0 -24l9 4l10 1l3 10l5 9l-5 9l-3 10l-10 1l-9 4l-9 -4l-10 -1l-3 -10l-5 -9l5 -9l3 -10l10 -1z"/><circle class="lk-redlit" r="15"/><path class="lk-shade" d="M-9 -8h4l5 9l5 -9h4v16h-4v-9l-5 8l-5 -8v9h-4z"/>',
  door: '<path class="lk-pale" d="M-20 24v-26a20 22 0 0 1 40 0v26z"/><path class="lk-wood" d="M-14 24v-25a14 16 0 0 1 28 0v25z"/><path class="lk-mark" d="M0 -16v40"/><circle class="lk-brass" cx="8" cy="8" r="2.500"/>',
  ratchet: '<path class="lk-brass" d="M0 -25l4 8l10 -4l-1 9l11 0l-5 8l9 5l-8 4l5 9l-9 0l0 10l-8 -5l-5 9l-6 -8l-8 6l-1 -9l-11 2l4 -9l-10 -4l8 -5l-6 -9l9 -1l-1 -10l9 4z"/><circle class="lk-dark" cx="0" cy="1" r="12"/><circle class="lk-red" cx="0" cy="1" r="6"/>',
  vault: '<path class="lk-dark" d="M-26 -22h52v44h-52z"/><circle class="lk-brass" r="13"/><circle class="lk-dark" r="8"/><path class="lk-spoke" d="M0 -19v38M-19 0h38"/><circle class="lk-brass" r="4"/>',
};
const BODIES = { box: 'wood', stamp: 'wood', wheel: 'brass', paint: 'brass', door: 'brass', wax: 'wood' };

/** A lesson's title. Names like "Public-Key" and "End-to-End" stay on one line. */
export const titleHtml = (title) => escapeHtml(title).replace(/\w+(-\w+)+/g, '<span class="lock-keep">$&</span>');

/** A padlock for one lesson. An open one has its shackle swung out. */
export function lockArt(art, isOpen) {
  return `
    <svg class="lock-art ${isOpen ? 'is-open' : ''}" viewBox="0 0 100 116" aria-hidden="true">
      <g class="lk-shackle"><path class="lk-rim" d="M28 62v-22a22 24 0 0 1 44 0v22"/><path class="lk-iron" d="M28 62v-22a22 24 0 0 1 44 0v22"/></g>
      <path class="lk-body is-${BODIES[art] || 'iron'}" d="M16 50h68l6 6v48l-6 6h-68l-6 -6v-48z"/>
      <path class="lk-glint" d="M17 54h66"/>
      <g transform="translate(50 81)">${FACES[art] || FACES.box}</g>
    </svg>`;
}

/** The lock that belongs to a lesson, in a course that is a wall of locks: { art, teaches, takeaway }. */
export const lockOf = (detail, lesson) => (detail.form?.kind === 'locks' && detail.form.locks[lesson.number - 1]) || null;

/** What a lesson shows above its title: what it teaches, or its main idea once it is finished. */
export function lockCard(detail, lesson) {
  const lock = lockOf(detail, lesson);
  if (!lock) return '';
  return `
    <aside class="lock-card" id="lesson-card">
      ${lockArt(lock.art, lesson.completed)}
      <div>
        <p class="lock-kicker">${lesson.completed ? 'The main idea' : 'What you’ll learn'}</p>
        <p class="lock-line">${escapeHtml(lesson.completed ? lock.takeaway : lock.teaches)}</p>
      </div>
    </aside>`;
}

/**
 * The whole wall, as the course's front page. `linkTo` turns a lesson or a file path into the attributes of its link.
 */
export function lockWall(detail, linkTo) {
  const { form, lessons } = detail;
  const next = lessons.find((lesson) => lesson.hasContent && !lesson.completed);
  const done = lessons.filter((lesson) => lesson.completed).length;
  const items = lessons.map((lesson) => {
    const lock = lockOf(detail, lesson);
    const state = lesson.completed ? 'is-open' : lesson === next ? 'is-next' : '';
    return `
      <li class="${state}">
        <a ${linkTo({ lesson })} ${lesson === next ? 'aria-current="step"' : ''}>
          ${lockArt(lock.art, lesson.completed)}
          <span class="lock-words">
            <span class="lock-kicker">Lesson ${lesson.number}${lesson.completed ? ', done' : ''}</span>
            <span class="lock-name">${titleHtml(lesson.title)}</span>
            <span class="lock-line">${escapeHtml(lesson.completed ? lock.takeaway : lock.teaches)}</span>
          </span>
        </a>
      </li>`;
  });
  const { ending } = form;
  return `
    <section class="lock-wall" aria-label="Lessons">
      <p class="lock-intro">${escapeHtml(form.intro)}</p>
      <p class="lock-count">${done ? `${done} of ${lessons.length} lessons done` : `${lessons.length} lessons`}</p>
      <ol>${items.join('')}</ol>
      ${
        ending
          ? `<a class="lock-ending" ${linkTo({ filePath: ending.file })}>
               <span class="lock-name">${escapeHtml(ending.name)}</span>
               <span class="lock-line">${escapeHtml(done === lessons.length ? ending.ready : ending.line)}</span>
             </a>`
          : ''
      }
    </section>`;
}

/** Number a lesson's stops, so a reader on the move can see how much is left. */
export function numberStops(prose) {
  const stops = prose.querySelectorAll(':scope > h2:not(.page-heading)');
  stops.forEach((stop, i) => {
    stop.dataset.stop = `${i + 1} of ${stops.length}`;
  });
}
