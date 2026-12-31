/** The Modern AI course's own shape: a clockwork. Each lesson is a wheel on one long drive belt, and finished wheels turn. */
import { escapeHtml } from './lab-log.mjs?v=1';
import { gearPath } from './lab-scene.mjs?v=2';
import { titleHtml } from './locks.mjs?v=4';

/** The drawing in the middle of each wheel, in a box of 48 by 48 around the middle. */
const INK = {
  next: 'M-22 -8h12v16h-12zM-6 -8h12v16h-12zM10 -8h4M18 -8h4M10 8h4M18 8h4M10 -8v5M10 3v5M22 -8v5M22 3v5',
  pieces: 'M-22 -8h9v16h-9zM-9 -8h15v16h-15zM10 -8h12v16h-12zM-9 14v4h15v-4',
  links: 'M-19 12h6M-3 12h6M13 12h6M-16 6Q0 -26 16 6M0 6Q8 -10 16 6M16 6l-6 -3M16 6l1 -7',
  dice: 'M-16 -16h32v32h-32zM-8 -8.500a1.500 1.500 0 1 0 .1 0M8 -8.500a1.500 1.500 0 1 0 .1 0M0 -.5a1.500 1.500 0 1 0 .1 0M-8 7.500a1.500 1.500 0 1 0 .1 0M8 7.500a1.500 1.500 0 1 0 .1 0',
  letter: 'M-14 -20h28v40h-28zM-8 -13h8M-8 -5h16M-8 2h16M-8 9h11',
  stars: 'M-14 -15a3 3 0 1 0 .1 0M-3 -8a3 3 0 1 0 .1 0M-17 -2a3 3 0 1 0 .1 0M14 6a3 3 0 1 0 .1 0M7 14a3 3 0 1 0 .1 0M-11 -11l5 4M-14 -9l-2 7M12 11l-3 4',
  search: 'M4 -20h-20v36h12M-10 -12h9M-10 -5h5M17 6a9 9 0 1 1 -18 0a9 9 0 1 1 18 0M14 13l7 7',
  wrench: 'M-19 14L0 -5A10 10 0 0 1 12 -18L6 -12L12 -6L18 -12A10 10 0 0 1 5 0L-14 19z',
  loop: 'M-16 3A16 16 0 0 1 11 -11M11 -20v9h-9M16 -3A16 16 0 0 1 -11 11M-11 20v-9h9',
  eye: 'M-21 0Q0 -23 21 0Q0 23 -21 0zM7 0a7 7 0 1 1 -14 0a7 7 0 1 1 14 0',
  fork: 'M-8 -20v16a8 8 0 0 0 16 0v-16M0 4v16M-16 -14q-4 6 0 12M16 -14q4 6 0 12',
  scales: 'M0 -18V17M-9 17h18M-15 -13h30M-15 -13l-6 15h12zM15 -13l-6 15h12z',
  shield: 'M0 -20L17 -14V0Q17 13 0 20Q-17 13 -17 0V-14zM-7 0l5 6l9 -11',
  glass: 'M-13 -19h26M-13 19h26M-9 -19c0 14 18 24 18 38M9 -19c0 14 -18 24 -18 38M-4 14h8',
  plan: 'M-19 -19h14v14h-14zM5 -19h14v14h-14zM-19 5h14v14h-14zM5 5h14v14h-14zM-5 -12h10M12 -5v10M-5 12h10',
};

/** A wheel with its drawing. The rim can turn, and the drawing in the middle stays upright. */
const wheel = (art, look = '') => `
  <svg class="wheel ${look}" viewBox="-52 -52 104 104" aria-hidden="true">
    <g class="wheel-rim"><path d="${gearPath(50, 14, 0.15)}"/><path class="wheel-holes" d="M0 -39.500a3 3 0 1 0 .1 0M0 33.500a3 3 0 1 0 .1 0M-36.500 -3a3 3 0 1 0 .1 0M36.500 -3a3 3 0 1 0 .1 0"/></g>
    <circle class="wheel-face" r="30"/>
    <path class="wheel-ink" d="${INK[art] || INK.next}"/>
  </svg>`;

export const wheelOf = (detail, lesson) => (detail.form?.kind === 'clockwork' && detail.form.wheels[lesson.number - 1]) || null;

/** The engraved plate above a lesson's title: what it teaches, or its main idea once it is finished. */
export function namePlate(detail, lesson) {
  const own = wheelOf(detail, lesson);
  if (!own) return '';
  return `
    <aside class="name-plate is-lesson ${lesson.completed ? 'is-done' : ''}" id="lesson-card">
      ${wheel(own.art, lesson.completed ? 'is-turning' : '')}
      <div>
        <p class="plate-kicker">${lesson.completed ? 'The main idea' : 'What you’ll learn'}</p>
        <p class="plate-line">${escapeHtml(lesson.completed ? own.takeaway : own.teaches)}</p>
      </div>
    </aside>`;
}

/** The whole clockwork, as the course's front page. `linkTo` turns a lesson or a file path into the attributes of its link. */
export function clockwork(detail, linkTo) {
  const { form, lessons } = detail;
  const next = lessons.find((lesson) => lesson.hasContent && !lesson.completed);
  const done = lessons.filter((lesson) => lesson.completed).length;
  const row = (lesson) => {
    const own = wheelOf(detail, lesson);
    const state = lesson.completed ? 'is-done' : lesson === next ? 'is-next' : '';
    return `
      <li class="${state}">
        <a class="clock-row" ${linkTo({ lesson })} ${lesson === next ? 'aria-current="step"' : ''}>
          ${wheel(own.art, lesson.completed ? 'is-turning' : '')}
          <span class="name-plate ${state}">
            <span class="plate-kicker">Lesson ${lesson.number}${lesson.completed ? ', done' : ''}</span>
            <span class="plate-name">${titleHtml(lesson.title)}</span>
            <span class="plate-line">${escapeHtml(lesson.completed ? own.takeaway : own.teaches)}</span>
          </span>
        </a>
      </li>`;
  };
  let first = 0;
  const sections = form.sections.map(({ name, about, lessons: size }) => {
    const own = lessons.slice(first, first + size);
    first += size;
    return `
      <section class="clock-section">
        <div class="clock-heading"><h2>${escapeHtml(name)}</h2><p>${escapeHtml(about)}</p></div>
        <ol start="${own[0].number}">${own.map(row).join('')}</ol>
      </section>`;
  });
  const { ending } = form;
  return `
    <div class="clockwork">
      <div class="clock-top">
        <p class="clock-intro">${escapeHtml(form.intro)}</p>
        <p class="clock-count">${done ? `${done} of ${lessons.length} lessons done` : `${lessons.length} lessons`}</p>
      </div>
      ${sections.join('')}
      <a class="clock-ending" ${linkTo({ filePath: ending.file })}>
        <span class="plate-name">${escapeHtml(ending.name)}</span>
        <span class="plate-line">${escapeHtml(done === lessons.length ? ending.ready : ending.line)}</span>
      </a>
    </div>`;
}

/** A new wheel that slides into place and starts to turn with the one beside it, for the moment a lesson is finished. Its teeth fit the other's gaps. */
export const wheelTurns = (art) => `
  <svg class="wheel-joins" viewBox="0 0 180 116" aria-hidden="true">
    <g transform="translate(50 58)"><g class="wj-first"><path class="wj-iron" d="${gearPath(48, 14, 0.15)}"/><path class="wj-hole" d="M0 -30a7 7 0 1 0 .1 0M0 16a7 7 0 1 0 .1 0M-23 -7a7 7 0 1 0 .1 0M23 -7a7 7 0 1 0 .1 0"/></g><circle class="wj-hole" r="6"/></g>
    <g class="wj-new"><g transform="translate(133.500 58)"><g class="wj-second"><path class="wj-brass" transform="rotate(7)" d="${gearPath(42, 12, 0.17)}"/></g><circle class="wj-face" r="25"/><path class="wj-ink" transform="scale(0.8)" d="${INK[art] || INK.next}"/></g></g>
  </svg>`;
