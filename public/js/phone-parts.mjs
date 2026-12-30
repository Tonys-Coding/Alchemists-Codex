/**
 * Small pieces that every phone screen is built from: icons, seals, progress beads, and list rows.
 * Each one returns HTML.
 */
import { escapeHtml } from './ai-sandboxes.mjs?v=9';

const icon = (shapes, className = '') =>
  `<svg class="ph-icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${shapes}</svg>`;
const paths = (...lines) => lines.map((d) => `<path d="${d}"/>`).join('');

const BOOK_ICON = icon(
  paths('M12 6.5C10 5 7.3 4.5 4 4.5v13.5c3.3 0 6 .5 8 2 2-1.5 4.7-2 8-2V4.5c-3.3 0-6 .5-8 2Z', 'M12 6.5V20')
);

export const ICONS = {
  today: BOOK_ICON,
  courses: icon(paths('M5 4v16M9.5 4v16M14 5l4.5 14.5', 'M3.5 20h17')),
  you: icon(`<circle cx="12" cy="8.5" r="4"/>${paths('M4.5 20.5c1.2-3.6 4-5.3 7.5-5.3s6.3 1.7 7.5 5.3')}`),
  back: icon(paths('M15 5l-7 7 7 7'), 'ph-icon-back'),
  close: icon(paths('M6 6l12 12M18 6 6 18')),
  plus: icon(paths('M12 5v14M5 12h14')),
  contents: icon(paths('M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.01M4 12h.01M4 17.5h.01')),
  search: icon(`<circle cx="11" cy="11" r="6.5"/>${paths('M16 16l4.5 4.5')}`),
  cards: icon(`<rect x="4" y="7.5" width="13" height="13" rx="2.5"/>${paths('M8 4h9.5A2.5 2.5 0 0 1 20 6.5V16')}`),
  chevron: '<svg class="ph-chevron" viewBox="0 0 9 16" aria-hidden="true"><path d="M1.5 2l6 6-6 6"/></svg>',
};

const SUBJECT_ICONS = {
  databases: icon(
    `<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/>${paths('M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13', 'M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8')}`
  ),
  'artificial-intelligence': icon(
    paths('M12 3.5c.7 4.6 3.4 7.3 8 8-4.6.7-7.3 3.4-8 8-.7-4.6-3.4-7.3-8-8 4.6-.7 7.3-3.4 8-8Z', 'M19 3v3.5M17.25 4.75h3.5')
  ),
  'software-engineering': icon(paths('M12 3 4 7v10l8 4 8-4V7l-8-4Z', 'M4 7l8 4 8-4', 'M12 11v10')),
  security: icon(
    `<rect x="5" y="10.5" width="14" height="10" rx="2.5"/>${paths('M8 10.5V7.5a4 4 0 0 1 8 0v3', 'M12 14.5v2')}`
  ),
};

/** The square picture that stands for a course's subject. */
export const tile = (category) => `<span class="ph-tile">${SUBJECT_ICONS[category] || BOOK_ICON}</span>`;

/** The wavy edge of a wax seal, as an SVG path. */
function sealEdge(center, radius, wave, waves) {
  const points = Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 120) * 2 * Math.PI;
    const reach = radius + wave * Math.cos(waves * angle);
    return `${(center + reach * Math.cos(angle)).toFixed(1)} ${(center + reach * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

/** The small brass seal on a finished lesson. */
export const DONE_SEAL = `<svg class="ph-done-seal" viewBox="0 0 30 30" aria-hidden="true"><path d="${sealEdge(15, 13.4, 0.9, 11)}"/><path class="ph-done-tick" d="M10 15.3l3.5 3.5 6.7-7.3"/></svg>`;

/** The big wax seal that marks a finished lesson, and a day with nothing left to review. */
export const WAX_SEAL = `<svg class="ph-wax-seal" viewBox="0 0 100 100" aria-hidden="true"><path d="${sealEdge(50, 45, 2.6, 13)}"/><circle cx="50" cy="50" r="33"/><text x="50" y="66" text-anchor="middle">§</text></svg>`;

/** A title as HTML. Names like "B-Tree" stay on one line. */
export const titleHtml = (text) => escapeHtml(text).replace(/\b\w-\w+/g, '<span class="ph-keep">$&</span>');

/** A subject's folder name, written as people would write it. Saving turns it back into the folder name. */
export function plainSubject(slug) {
  const text = slug.replaceAll('-', ' ').replace(/^cs\b/, 'CS');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const MOST_BEADS = 24;

/** Progress as one bead per step. `now` is the step the learner is on. Long lists become a bar. */
export function beads(steps, now = -1) {
  if (steps.length > MOST_BEADS) return bar(steps.filter(Boolean).length / steps.length);
  const look = (done, i) => (done ? 'is-done' : i === now ? 'is-now' : '');
  return `<div class="ph-beads" aria-hidden="true">${steps.map((done, i) => `<i class="${look(done, i)}"></i>`).join('')}</div>`;
}

export const bar = (share) =>
  `<div class="ph-bar" aria-hidden="true"><i style="inline-size: ${Math.round(share * 100)}%"></i></div>`;

/**
 * One line of a list. It is a link when it has an address, and a button when it has an action.
 * `title` and `detail` are plain text. `lead` and `extra` are HTML.
 */
export function row({ href, action, value = '', title, detail = '', lead = '', extra = '', aside = '', current = false }) {
  const tag = href ? 'a' : 'button';
  const target = href ? `href="${escapeHtml(href)}"` : `type="button" data-act="${action}" data-value="${escapeHtml(String(value))}"`;
  return `
    <${tag} class="ph-row" ${target} ${current ? 'aria-current="step"' : ''}>
      ${lead}
      <span class="ph-row-text">
        <span class="ph-row-title">${escapeHtml(title)}</span>
        ${extra}
        ${detail ? `<span class="ph-small">${escapeHtml(detail)}</span>` : ''}
      </span>
      ${aside ? `<span class="ph-small">${escapeHtml(aside)}</span>` : ''}
      ${ICONS.chevron}
    </${tag}>`;
}

/** A titled group of rows. Nothing at all when there are no rows. */
export function group(title, rows) {
  if (!rows.length) return '';
  return `
    <section class="ph-group">
      ${title ? `<h2 class="ph-group-title">${escapeHtml(title)}</h2>` : ''}
      <div class="ph-list">${rows.join('')}</div>
    </section>`;
}
