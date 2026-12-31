/** The Databases course's own shape: a filing cabinet, one drawer for each lesson. A finished lesson's drawer stands open. */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { titleHtml } from './locks.mjs?v=3';

/** The drawing on each drawer's label, in ink, in a box of 48 by 48 around the middle. */
const INK = {
  file: 'M-15 -19h30v38h-30zM-15 0h30M-5 -10h10M-5 10h10',
  shapes: 'M-20 -18h17v15h-17zM-20 -12h17M-12 -18v15M6 -18h13v15h-13zM-20 5q-3 7 0 14M-4 5q3 7 0 14M-14 12h4M7 9a3 3 0 1 0 .1 0M18 5a3 3 0 1 0 .1 0M16 17a3 3 0 1 0 .1 0M10 11l5 -2M9 14l5 4',
  tables: 'M-21 -16h18v21h-18zM-21 -9h18M-21 -2h18M3 -6h18v21h-18zM3 1h18M3 8h18M-3 -5h3v9h3',
  funnel: 'M-19 -18h38l-14 16v14l-10 7v-21z',
  page: 'M-14 -20h20l8 8v32h-28zM6 -20v8h8M-8 -5h16M-8 2h16M-8 9h16',
  tree: 'M-7 -20h14v10h-14zM-21 9h12v11h-12zM-6 9h12v11h-12zM9 9h12v11h-12zM0 -10v19M0 -10L-15 9M0 -10L15 9',
  layers: 'M-19 -19h11v11h-11zM-5.500 -19h11v11h-11zM8 -19h11v11h-11zM-13 -5L-4 4M0 -5V4M13 -5L4 4M-19 8h38v11h-38z',
  routes: 'M-17 19V6Q-17 -4 -7 -4T3 -14V-18M3 -19l-5 6M3 -19l5 6M-17 19Q17 19 17 2M17 0l-5 6M17 0l5 6',
  log: 'M-13 -20h26v40h-26zM-7 -13h14M-7 -7h14M-7 -1h14M-7 9l4 5l9 -10',
  lock: 'M-6 -5v-5a6 6 0 0 1 12 0v5M-9 -5h18v15h-18zM-22 2h8M-18 -2l4 4l-4 4M22 2h-8M18 -2l-4 4l4 4',
  eye: 'M-21 0Q0 -23 21 0Q0 23 -21 0zM7 0a7 7 0 1 1 -14 0a7 7 0 1 1 14 0',
  copies: 'M-8 -20h16v13h-16zM-21 7h16v13h-16zM5 7h16v13h-16zM0 -7v7M-13 7V0H13V7',
  compass: 'M19 0a19 19 0 1 1 -38 0a19 19 0 1 1 38 0M-7 7L-3 -3L7 -7L3 3z',
};
const inkDrawing = (art, look = '') => `<svg class="ink-drawing ${look}" viewBox="-24 -24 48 48" aria-hidden="true"><path d="${INK[art] || INK.file}"/></svg>`;

export const drawerOf = (detail, lesson) => (detail.form?.kind === 'cabinet' && detail.form.drawers[lesson.number - 1]) || null;

/** The index card above a lesson's title: what it teaches, or its main idea once it is finished. */
export function indexCard(detail, lesson) {
  const drawer = drawerOf(detail, lesson);
  if (!drawer) return '';
  return `
    <aside class="index-card" id="lesson-card">
      <p class="index-kicker">${lesson.completed ? 'The main idea' : 'What you’ll learn'}</p>
      <p class="index-line">${escapeHtml(lesson.completed ? drawer.takeaway : drawer.teaches)}</p>
      ${inkDrawing(drawer.art)}
    </aside>`;
}

/** The whole cabinet, as the course's front page. `linkTo` turns a lesson or a file path into the attributes of its link. */
export function cabinet(detail, linkTo) {
  const { form, lessons } = detail;
  const next = lessons.find((lesson) => lesson.hasContent && !lesson.completed);
  const done = lessons.filter((lesson) => lesson.completed).length;
  const drawerHtml = (lesson) => {
    const drawer = drawerOf(detail, lesson);
    return `
      <li class="${lesson.completed ? 'is-open' : lesson === next ? 'is-next' : ''}">
        <a class="drawer" ${linkTo({ lesson })} ${lesson === next ? 'aria-current="step"' : ''}>
          ${lesson.completed ? '<span class="drawer-cards" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
          <span class="drawer-front">
            <span class="drawer-label">
              <span class="index-kicker">Lesson ${lesson.number}${lesson.completed ? ', done' : ''}</span>
              ${inkDrawing(drawer.art)}
              <span class="drawer-name">${titleHtml(lesson.title)}</span>
              <span class="index-line">${escapeHtml(lesson.completed ? drawer.takeaway : drawer.teaches)}</span>
            </span>
            <span class="drawer-pull" aria-hidden="true"></span>
          </span>
        </a>
      </li>`;
  };
  let first = 0;
  const sections = form.sections.map(({ name, about, lessons: size }) => {
    const own = lessons.slice(first, first + size);
    first += size;
    return `
      <section class="cabinet-section">
        <h2>${escapeHtml(name)}</h2>
        <p>${escapeHtml(about)}</p>
        <ol start="${own[0].number}">${own.map(drawerHtml).join('')}</ol>
      </section>`;
  });
  const { ending } = form;
  return `
    <div class="cabinet">
      <div class="cabinet-top">
        <p class="cabinet-intro">${escapeHtml(form.intro)}</p>
        <p class="cabinet-count">${done ? `${done} of ${lessons.length} lessons done` : `${lessons.length} lessons`}</p>
      </div>
      ${sections.join('')}
      <a class="cabinet-ending" ${linkTo({ filePath: ending.file })}>
        <span class="drawer-name">${escapeHtml(ending.name)}</span>
        <span class="index-line">${escapeHtml(done === lessons.length ? ending.ready : ending.line)}</span>
      </a>
    </div>`;
}

/** A drawer that slides open and lifts out its card, for the moment a lesson is finished. */
export const openDrawer = (art) => `
  <svg class="drawer-opens" viewBox="0 0 140 112" aria-hidden="true">
    <path class="dr-dark" d="M6 48h128v60h-128z"/>
    <g class="dr-card"><path class="dr-paper" d="M32 6h76v70h-76z"/><path class="dr-rule" d="M32 20h76"/><g transform="translate(70 42) scale(0.8)"><path class="dr-ink" d="${INK[art] || INK.file}"/></g></g>
    <path class="dr-wood" d="M2 60h136v50h-136z"/>
    <path class="dr-brass" d="M44 70h52v18h-52z"/><path class="dr-paper" d="M48 74h44v10h-44z"/>
    <circle class="dr-brass" cx="70" cy="99" r="5"/>
  </svg>`;
