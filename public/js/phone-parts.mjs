/**
 * Small pieces that every phone screen is built from: icons, seals, progress beads, and list rows.
 * Each one returns HTML.
 */
import { escapeHtml } from './lab-log.mjs?v=3';
import { pxIcon } from './pixel-icons.mjs';
import { paint, subjectIcon } from './sprites.mjs?v=1';

/* ---------- Pixel pictures ---------- */

export const ICONS = {
  today: pxIcon('castle'),
  courses: pxIcon('shelf'),
  practice: pxIcon('scroll'),
  you: pxIcon('capstone'),
  plus: pxIcon('plus'),
  back: paint([
    '................',
    '................',
    '.......##.......',
    '......###.......',
    '.....###........',
    '....###.........',
    '...############.',
    '..#############.',
    '..#############.',
    '...############.',
    '....###.........',
    '.....###........',
    '......###.......',
    '.......##.......',
    '................',
    '................',
  ]),
  close: paint([
    '................',
    '................',
    '..##........##..',
    '..###......###..',
    '...###....###...',
    '....###..###....',
    '.....######.....',
    '......####......',
    '......####......',
    '.....######.....',
    '....###..###....',
    '...###....###...',
    '..###......###..',
    '..##........##..',
    '................',
    '................',
  ]),
  search: paint([
    '................',
    '....#####.......',
    '...#######......',
    '..###...###.....',
    '.###.....###....',
    '.##.......##....',
    '.##.......##....',
    '.##.......##....',
    '.###.....###....',
    '..###...###.....',
    '...#########....',
    '....#####.###...',
    '...........###..',
    '............###.',
    '.............##.',
    '................',
  ]),
  contents: paint([
    '................',
    '................',
    '..##..########..',
    '..##..########..',
    '................',
    '................',
    '................',
    '..##..########..',
    '..##..########..',
    '................',
    '................',
    '................',
    '..##..########..',
    '..##..########..',
    '................',
    '................',
  ]),
  chevron: paint(['##....', '.##...', '..##..', '...##.', '....##', '...##.', '..##..', '.##...', '##....'], 'ph-chevron'),
};

/** The square picture that stands for a course's subject. */
export const tile = (category) => `<span class="ph-tile">${subjectIcon(category)}</span>`;

/** The mark on a finished lesson. */
export const DONE_SEAL = `<span class="ph-done-seal">${pxIcon('seal-done')}</span>`;

/** The wavy edge of a wax seal, as an SVG path. */
function sealEdge(center, radius, wave, waves) {
  const points = Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 120) * 2 * Math.PI;
    const reach = radius + wave * Math.cos(waves * angle);
    return `${(center + reach * Math.cos(angle)).toFixed(1)} ${(center + reach * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

/** The big wax seal that marks a finished lesson, and a day with nothing left to review. */
export const WAX_SEAL = `<svg class="ph-wax-seal" viewBox="0 0 100 100" aria-hidden="true"><path d="${sealEdge(50, 45, 2.6, 13)}"/><circle cx="50" cy="50" r="33"/><text x="50" y="66" text-anchor="middle">§</text></svg>`;

/** A title as HTML. Names like "B-Tree" and "LSM-Tree" stay on one line. */
export const titleHtml = (text) => escapeHtml(text).replace(/\b\w{1,6}-\w+/g, '<span class="ph-keep">$&</span>');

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
