/** The Shipping Code Safely course's own shape: a sea chart. Each lesson is an island on one long route, and your ship lies at the next one. */
import { escapeHtml } from './lab-log.mjs?v=3';
import { titleHtml } from './locks.mjs?v=6';

/** The drawing on each island, in a box of 48 by 48 around the middle. */
const INK = {
  ripple: 'M3 0a3 3 0 1 1 -6 0a3 3 0 1 1 6 0M11 0a11 11 0 1 1 -22 0a11 11 0 1 1 22 0M19 0a19 19 0 1 1 -38 0a19 19 0 1 1 38 0',
  check: 'M-16 -16h32v32h-32zM-9 1l7 7l12 -16',
  sizes: 'M0 -19L20 17H-20zM-6.700 -7h13.400M-13.400 5h26.800',
  mask: 'M-16 -15q16 6 32 0v14q-2 16 -16 20q-14 -4 -16 -20zM-9 -4q3 -4 7 0M2 -4q4 -4 7 0M-6 7q6 5 12 0',
  glass: 'M-13 -19h26M-13 19h26M-9 -19c0 14 18 24 18 38M9 -19c0 14 -18 24 -18 38M-4 14h8',
  branch: 'M-7 -15a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M-7 15a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M15 -8a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M-11 -11v22M11 -4c0 10 -22 4 -22 15',
  lens: 'M9 -4a12 12 0 1 1 -24 0a12 12 0 1 1 24 0M6 5l13 13',
  gate: 'M-17 19v-20a17 17 0 0 1 34 0v20M-8 -16v32M0 -18v34M8 -16v32M-17 -3h34M-17 8h34',
  tide: 'M-20 -10q5 -8 10 0t10 0t10 0t10 0M-20 1q5 -8 10 0t10 0t10 0t10 0M-20 12q5 -8 10 0t10 0t10 0t10 0',
  quill: 'M-15 19C-12 2 0 -14 17 -19C16 -4 6 8 -9 9M-15 19L4 -5M-3 19h16',
  anchor: 'M4 -15a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M0 -11v30M-8 -4h16M-17 5q2 14 17 14q15 0 17 -14M-17 5l-3 5M-17 5l5 3M17 5l3 5M17 5l-5 3',
  net: 'M-20 -14q20 8 40 0M-20 -14q4 30 20 32q16 -2 20 -32M-10 -11q2 18 10 29M10 -11q-2 18 -10 29M-17 -2q17 7 34 0M-12 9q12 5 24 0',
};

/** A coastline: a rough circle that looks different for every number, and the same each time. */
function coast(number, size = 38) {
  const corners = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2;
    const reach = size + 5 * Math.sin(number * 2.3 + i * 2.1) + 3 * Math.cos(number + i * 3.7);
    return [Math.cos(angle) * reach, Math.sin(angle) * reach * 0.92];
  });
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map((n) => n.toFixed(1)).join(' ');
  const curves = corners.map((corner, i) => `Q${corner.map((n) => n.toFixed(1)).join(' ')} ${middle(corner, corners[(i + 1) % 9])}`);
  return `M${middle(corners[8], corners[0])}${curves.join('')}z`;
}

const FLAG = 'M27 -14v-32M27 -46l19 6l-19 7';
const SHIP = `
  <path class="ship-sail" d="M-2 -27V-8H-17Q-6 -16 -2 -27zM2 -30Q17 -20 18 -8H2z"/>
  <path class="ship-hull" d="M-20 -4H22L15 8H-13z"/>
  <path class="ship-line" d="M0 -32V-4"/>`;

/** An island with its drawing. A flag marks that you have been there, and the ship that you are on the way. */
const island = (art, number, { isDone = false, isNext = false } = {}) => `
  <svg class="island" viewBox="-54 -54 108 108" aria-hidden="true">
    <path class="island-shallows" d="${coast(number, 45)}"/>
    <path class="island-shore" d="${coast(number, 41)}"/>
    <path class="island-land" d="${coast(number)}"/>
    <path class="island-ink" d="${INK[art] || INK.ripple}"/>
    ${isDone ? `<path class="island-flag" d="${FLAG}"/>` : ''}
    ${isNext ? `<g transform="translate(30 38)"><g class="ship">${SHIP}</g></g>` : ''}
  </svg>`;

export const stopOf = (detail, lesson) => (detail.form?.kind === 'chart' && detail.form.stops[lesson.number - 1]) || null;

/** The slip of chart above a lesson's title: what it teaches, or its main idea once it is finished. */
export function chartSlip(detail, lesson) {
  const own = stopOf(detail, lesson);
  if (!own) return '';
  return `
    <aside class="chart-slip ${lesson.completed ? 'is-done' : ''}" id="lesson-card">
      ${island(own.art, lesson.number, { isDone: lesson.completed })}
      <div>
        <p class="stop-kicker">${lesson.completed ? 'The main idea' : 'What you’ll learn'}</p>
        <p class="stop-line">${escapeHtml(lesson.completed ? own.takeaway : own.teaches)}</p>
      </div>
    </aside>`;
}

/* The route enters a row in the middle of its upper edge, bends to the island, and leaves in the middle of the lower edge. */
const bend = (look, d) => `<svg class="route ${look}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
const ROUTE = [bend('is-in', 'M100 0C40 0 0 20 0 100'), bend('is-down', 'M0 0V100'), bend('is-out', 'M0 0C0 80 40 100 100 100')].join('');

const COMPASS = `
  <svg class="compass" viewBox="-50 -50 100 100" aria-hidden="true">
    <circle r="30"/><circle r="26"/>
    <path class="compass-far" d="M0 0L-5 -14L24 -24zM0 0L14 -5L24 24zM0 0L5 14L-24 24zM0 0L-14 5L-24 -24z"/>
    <path class="compass-dark" d="M0 -44L8 -8L0 0zM44 0L8 8L0 0zM0 44L-8 8L0 0zM-44 0L-8 -8L0 0z"/>
    <path class="compass-light" d="M0 -44L-8 -8L0 0zM44 0L8 -8L0 0zM0 44L8 8L0 0zM-44 0L-8 8L0 0z"/>
  </svg>`;

const LIGHTHOUSE = `
  <svg class="island" viewBox="-54 -54 108 108" aria-hidden="true">
    <path class="island-shallows" d="${coast(20, 45)}"/><path class="island-shore" d="${coast(20, 41)}"/><path class="island-land" d="${coast(20)}"/>
    <path class="beam" d="M4 -21L52 -34V-6zM-4 -21L-52 -34V-6z"/>
    <path class="tower" d="M-7 -14H7L11 22H-11z"/><path class="tower-stripe" d="M-8 -4H8L9.200 6H-9.200z"/>
    <path class="tower-top" d="M-9 -15H9M-6 -15V-26H6V-15M-9 -26L0 -35L9 -26z"/>
  </svg>`;

/** The whole chart, as the course's front page. `linkTo` turns a lesson or a file path into the attributes of its link. */
export function seaChart(detail, linkTo) {
  const { form, lessons } = detail;
  const next = lessons.find((lesson) => lesson.hasContent && !lesson.completed);
  const done = lessons.filter((lesson) => lesson.completed).length;
  const row = (lesson) => {
    const own = stopOf(detail, lesson);
    const isNext = lesson === next;
    return `
      <li class="${lesson.completed ? 'is-done' : isNext ? 'is-next' : ''} ${lesson.number % 2 ? '' : 'is-right'}">
        ${ROUTE}
        <a class="stop" ${linkTo({ lesson })} ${isNext ? 'aria-current="step"' : ''}>
          ${island(own.art, lesson.number, { isDone: lesson.completed, isNext })}
          <span class="stop-text">
            <span class="stop-kicker">Lesson ${lesson.number}${lesson.completed ? ', done' : ''}</span>
            <span class="stop-name">${titleHtml(lesson.title)}</span>
            <span class="stop-line">${escapeHtml(lesson.completed ? own.takeaway : own.teaches)}</span>
          </span>
        </a>
      </li>`;
  };
  let first = 0;
  const sections = form.sections.map(({ name, about, lessons: size }) => {
    const own = lessons.slice(first, first + size);
    first += size;
    return `
      <section class="chart-section">
        <div class="cartouche"><h2>${escapeHtml(name)}</h2><p>${escapeHtml(about)}</p></div>
        <ol start="${own[0].number}">${own.map(row).join('')}</ol>
      </section>`;
  });
  const { ending } = form;
  return `
    <div class="sea-chart">
      <div class="chart-top">
        ${COMPASS}
        <p class="chart-intro">${escapeHtml(form.intro)}</p>
        <p class="chart-count">${done ? `${done} of ${lessons.length} lessons done` : `${lessons.length} lessons`}</p>
      </div>
      ${sections.join('')}
      <a class="chart-ending" ${linkTo({ filePath: ending.file })}>
        ${LIGHTHOUSE}
        <span class="stop-name">${escapeHtml(ending.name)}</span>
        <span class="stop-line">${escapeHtml(done === lessons.length ? ending.ready : ending.line)}</span>
      </a>
    </div>`;
}

/** The ship reaches an island and a flag goes up, for the moment a lesson is finished. */
export const shipArrives = (art) => `
  <svg class="arrival" viewBox="0 0 220 116" aria-hidden="true">
    <path class="arrival-sea" d="M0 0H220V116H0z"/>
    <path class="arrival-waves" d="M14 24q5 -6 10 0t10 0M58 98q5 -6 10 0t10 0M182 100q5 -6 10 0t10 0M88 18q5 -6 10 0t10 0"/>
    <path class="arrival-route" d="M-4 84C30 100 58 60 92 72"/>
    <g transform="translate(150 58)">
      <path class="island-shallows" d="${coast(3, 45)}"/><path class="island-shore" d="${coast(3, 41)}"/><path class="island-land" d="${coast(3)}"/>
      <path class="island-ink" d="${INK[art] || INK.ripple}"/>
      <path class="island-flag arrival-flag" d="${FLAG}"/>
    </g>
    <g transform="translate(86 68)"><g class="arrival-ship"><g class="ship">${SHIP}</g></g></g>
  </svg>`;
