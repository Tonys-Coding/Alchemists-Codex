/** The phone screens outside a lesson: the four tabs and the pages under them. Each function returns HTML. */
import { escapeHtml } from './lab-log.mjs?v=3';
import { describeCourse } from './courses.mjs?v=1';
import { courseFront } from './course-form.mjs?v=12';
import { renderMarkdown } from './markdown.mjs?v=25';
import { DONE_SEAL, ICONS, bar, beads, group, row } from './phone-parts.mjs?v=7';
import { cornerButton } from './panels.mjs?v=1';
import { isStarted, nextLesson } from './next-lesson.mjs?v=1';
import { renderRatings } from './recall-card.mjs?v=16';
import { isShort, minutesOf, sizeOf } from './slate.mjs?v=9';

export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const courseHref = ({ category, slug }) => `#/${category}/${slug}`;
export const lessonHref = (topic, lesson) => `${courseHref(topic)}/lesson/${lesson.number}`;
export const fileHref = (topic, file) => `${courseHref(topic)}/file/${encodeURIComponent(file)}`;


const tabHead = (title, { emblem = '', above = '', below = '', actions = '' } = {}) => `
  <header class="ph-head">
    ${emblem}
    <div>
      ${above ? `<p class="ph-small">${escapeHtml(above)}</p>` : ''}
      <h1 class="ph-title" tabindex="-1">${escapeHtml(title)}</h1>
      ${below ? `<p class="ph-muted">${escapeHtml(below)}</p>` : ''}
    </div>
    ${actions}
  </header>`;

/** The bar at the top of every page that isn't a tab. `up` is where Back goes when there is no page to go back to. */
export const topBar = (up, title = '', action = '') => `
  <header class="ph-top">
    <a class="ph-top-button" href="${escapeHtml(up)}" data-act="back" aria-label="Back">${ICONS.back}</a>
    <span class="ph-top-title">${escapeHtml(title)}</span>
    ${action || '<span class="ph-top-button" aria-hidden="true"></span>'}
  </header>`;

const page = (up, title, html, { below = '' } = {}) => `${topBar(up)}<div class="ph-page is-under-bar">${tabHead(title, { below })}${html}</div>`;

/** One of the pages that the computer version has too. `screen` is what guild.mjs says about it. */
export function guildScreen({ up, title, below = '', html, corner, hasOwnTitle, isQuiet, isTab }) {
  if (isTab) {
    const actions = corner ? `<div class="ph-head-actions">${corner.map((item) => cornerButton(item, 'ph-top-button')).join('')}</div>` : '';
    return `<div class="ph-page">${tabHead(title, { actions })}${html}</div>`;
  }
  return `${isQuiet ? '' : topBar(up, hasOwnTitle ? title : '')}<div class="ph-page ${isQuiet ? 'is-quiet' : 'is-under-bar'}">${hasOwnTitle ? '' : tabHead(title, { below })}${html}</div>`;
}

const notice = (title, text, { picture = '', action = '' } = {}) => `
  <section class="ph-notice">
    ${picture}
    <h2 class="ph-notice-title">${escapeHtml(title)}</h2>
    <p class="ph-muted">${escapeHtml(text)}</p>
    ${action}
  </section>`;

const fileName = (file) => file.title.replace(/^Cheatsheet$/i, 'Cheat sheet').replace(/^Self Test$/i, 'Self-test');

function lessonRow(detail, lesson, upNext) {
  const mark = lesson.completed
    ? `${DONE_SEAL}<span class="visually-hidden">Done: </span>`
    : `<span class="ph-lesson-number">${lesson.number}</span>`;
  return `
    <a class="ph-row ph-lesson-row" href="${escapeHtml(lessonHref(detail, lesson))}" ${lesson === upNext ? 'aria-current="step"' : ''}>
      <span class="ph-mark">${mark}</span>
      <span class="ph-row-text">${escapeHtml(lesson.title)}</span>
    </a>`;
}

export function courseScreen(detail) {
  const upNext = nextLesson(detail);
  const { form } = detail;
  const levelOf = (lesson) => lesson.level?.label || 'Lessons';
  const levels = [...new Set(detail.lessons.map(levelOf))];
  const lessons = levels.map((level) =>
    group(level, detail.lessons.filter((lesson) => levelOf(lesson) === level).map((lesson) => lessonRow(detail, lesson, upNext)))
  );
  const files = [...detail.capstone, ...detail.references].filter((file) => file.filePath !== form?.ending?.file).map((file) => row({ href: fileHref(detail, file.filePath), title: fileName(file) }));
  const isUnfinished = !detail.lessons.length || detail.lessons.some((lesson) => !lesson.hasContent) || !detail.capstone.length;
  const started = isStarted(detail);
  const progress = detail.lessons.length
    ? `
      <div class="ph-stack">
        ${beads(detail.lessons.map((lesson) => lesson.completed), detail.lessons.indexOf(upNext))}
        <p class="ph-small">${started ? `${detail.progress.completed} of ${count(detail.progress.total, 'lesson')} done` : isShort(detail) ? sizeOf(detail.lessons.length, minutesOf(form)) : count(detail.lessons.length, 'lesson')}</p>
        ${upNext ? `<a class="ph-button is-primary" href="${escapeHtml(lessonHref(detail, upNext))}">${started ? `Continue lesson ${upNext.number}` : `Start lesson ${upNext.number}`}</a>` : ''}
      </div>`
    : '';
  const head = `
      <header class="ph-stack">
        <h1 class="ph-heading" tabindex="-1">${escapeHtml(detail.title)}</h1>
        ${form ? '' : `<p class="ph-muted">${escapeHtml(describeCourse(detail.scopeNote))}</p>`}
      </header>
      ${progress}`;
  const addRow = row({ action: 'paste-into-course', title: 'Paste lessons from an AI chat', detail: 'They go into this course' });
  return `
    ${topBar('#/courses')}
    <div class="ph-page is-under-bar">
      ${form ? courseFront(detail, ({ lesson, filePath }) => `href="${escapeHtml(lesson ? lessonHref(detail, lesson) : fileHref(detail, filePath))}"`, head) : head + lessons.join('')}
      ${group('Keep handy', files)}
      ${isUnfinished ? `<div class="ph-list">${addRow}</div>` : ''}
    </div>`;
}

/* ---------- Comparing an answer with the lesson's own ---------- */

export function modelAnswer(lesson) {
  if (!lesson.modelAnswer) return '<p class="ph-muted">This lesson has no model answer, so check yourself against the lesson.</p>';
  return `<div class="prose">${renderMarkdown(lesson.modelAnswer)}</div>`;
}

export const ratingButtons = (lesson) => `<p class="ph-small">How well did you remember it?</p>${renderRatings(lesson)}`;
