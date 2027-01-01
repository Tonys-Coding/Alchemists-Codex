/**
 * Short courses: one to three short lessons, written on a slate instead of a scroll.
 * Everything in their section gets this look, including courses the learner adds there.
 */
import { drawing, mark, sign, slateTicked } from './chalk.mjs?v=6';
import { escapeHtml } from './lab-log.mjs?v=2';
import { titleHtml } from './locks.mjs?v=5';

export const SHORT_COURSES = 'short-courses';
export const MOST_LESSONS = 3;

export const isShort = (course) => course?.category === SHORT_COURSES;

/** What the desktop calls a lesson. Nothing on a slate is a scroll. */
export const unitOf = (course) => (isShort(course) ? 'Lesson' : 'Scroll');

/** The form of a course. One in this section has the slate's even if its own data doesn't say so. */
export const formOf = (category, form) => form || (category === SHORT_COURSES ? { kind: 'slate' } : null);

/** How long the whole course takes, or 0 if nobody has said. */
export const minutesOf = (form) => (form?.lessons || []).reduce((sum, lesson) => sum + (lesson.minutes || 0), 0);

/** One line on the size of a course: how many lessons, and how long they take. */
export const sizeOf = (count, minutes) => `${count} short ${count === 1 ? 'lesson' : 'lessons'}${minutes ? `, about ${minutes} minutes` : ''}`;

/** What the slate says about a lesson. A course without notes of its own falls back on its syllabus. */
export function slateEntry(detail, lesson) {
  if (detail.form?.kind !== 'slate') return null;
  return detail.form.lessons?.[lesson.number - 1] || { art: 'board', teaches: lesson.covers || '', takeaway: '' };
}

const TRAY = '<div class="slate-tray" aria-hidden="true"><i></i><i></i><i></i><b></b></div>';

/** The whole course on one slate. `head` is the title, and whatever else belongs at the top. */
export function slateFront(detail, linkTo, head = '') {
  const { form, lessons } = detail;
  const next = lessons.find((lesson) => lesson.hasContent && !lesson.completed);
  const isDone = lessons.length > 0 && lessons.every((lesson) => lesson.completed);
  const row = (lesson) => {
    const { teaches, takeaway, minutes, hasLab } = slateEntry(detail, lesson);
    const text = (lesson.completed && takeaway) || teaches;
    const facts = [minutes ? `${minutes} minutes` : '', hasLab ? 'with a lab' : ''].filter(Boolean).join(', ');
    return `
      <li>
        <a class="slate-row" ${linkTo({ lesson })} ${lesson === next ? 'aria-current="step"' : ''}>
          ${mark(lesson.number, lesson.completed)}
          <span class="slate-text">
            <span class="slate-name">${lesson.completed ? '<span class="visually-hidden">Done: </span>' : ''}${titleHtml(lesson.title)}</span>
            ${text ? `<span>${escapeHtml(text)}</span>` : ''}
            ${facts ? `<span class="slate-facts">${facts}</span>` : ''}
          </span>
        </a>
      </li>`;
  };
  const { ending } = form;
  return `
    <div class="slate is-slate">
      <div class="slate-face">
        ${head}
        ${form.sketch ? drawing(form.sketch) : ''}
        <p class="slate-intro">${escapeHtml(form.intro || detail.scopeNote || '')}</p>
        ${lessons.length ? `<ol class="slate-list">${lessons.map(row).join('')}</ol>` : '<p>No lessons yet. Paste or write a syllabus with one to three of them.</p>'}
        ${ending ? `<a class="slate-ending" ${linkTo({ filePath: ending.file })}><span class="slate-name">${escapeHtml(ending.name)}</span><span>${escapeHtml(isDone ? ending.ready : ending.line)}</span></a>` : ''}
      </div>
      ${TRAY}
    </div>`;
}

/** The line above a lesson's title: what it teaches, or its main idea once it is finished. */
export function slateNote(detail, lesson) {
  const own = slateEntry(detail, lesson);
  const text = lesson.completed && own?.takeaway ? own.takeaway : own?.teaches;
  if (!text) return '';
  return `
    <aside class="slate-note" id="lesson-card">
      ${sign(own.art)}
      <p><span class="slate-facts">${lesson.completed && own.takeaway ? 'The main idea' : 'What you’ll learn'}</span> ${escapeHtml(text)}</p>
    </aside>`;
}

/** A small slate that stands for a short course in a list. `target` is the attributes of the link or button. */
export function smallSlate(topic, tag, target) {
  const { lessons, progress, minutes } = topic;
  const state = progress.completed === 0 ? `${lessons.length} ${lessons.length === 1 ? 'lesson' : 'lessons'}${minutes ? `, ${minutes} minutes` : ''}` : progress.completed === progress.total ? 'Finished' : `${progress.completed} of ${progress.total} lessons done`;
  return `
    <${tag} class="small-slate is-slate" ${target}>
      <span class="slate-name">${escapeHtml(topic.title)}</span>
      <span class="slate-facts">${lessons.length ? state : 'No lessons yet'}</span>
      <span class="slate-marks">${lessons.slice(0, 6).map((lesson) => mark(lesson.number, lesson.completed)).join('')}</span>
    </${tag}>`;
}

export { slateTicked };
