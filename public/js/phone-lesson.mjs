/** The phone screens for reading: a lesson, and a course's cheat sheet, self-test, and guides. */
import { escapeHtml } from './lab-log.mjs?v=3';
import { lessonCard, lessonEnd } from './course-form.mjs?v=12';
import { renderMarkdown } from './markdown.mjs?v=25';
import { DONE_SEAL, ICONS, WAX_SEAL, titleHtml } from './phone-parts.mjs?v=7';
import { courseHref, fileHref, lessonHref, modelAnswer, ratingButtons, topBar } from './phone-screens.mjs?v=17';
import { extraWords, ownXp } from './panels.mjs?v=1';
import { dayKey, describeDay, reviewDay } from './review.mjs?v=1';

/** Shorter names for the sections every lesson has. */
const SECTION_NAMES = {
  'Definition & Framing': 'What it is',
  'Deep Explanation': 'How it works',
  'Real-World Code Snippet': 'In real code',
  'Gotchas / Common Misconceptions': 'Common mistakes',
};
const LAB_SECTION = 'Interactive Sandbox Lab';

const readingBar = (up, title) => {
  const contents = `<button type="button" class="ph-top-button" data-act="contents" aria-label="Contents and text size">${ICONS.contents}</button>`;
  return topBar(up, title, contents).replace('</header>', '<div class="ph-read" aria-hidden="true"><i id="ph-read-line"></i></div></header>');
};

const answerBox = (label) => `
  <label class="visually-hidden" for="ph-answer">${label}</label>
  <textarea class="ph-field" id="ph-answer" rows="4" placeholder="Answer in your own words…"></textarea>
  <p class="ph-small" id="ph-answer-status" aria-live="polite"></p>`;

export function lessonScreen(detail, lesson, markdown, assetBaseUrl) {
  const bar = readingBar(courseHref(detail), `Lesson ${lesson.number} of ${detail.lessons.length || lesson.number}`);
  const title = `<h1 class="ph-lesson-title" tabindex="-1">${titleHtml(lesson.title)}</h1>`;
  if (!lesson.hasContent) {
    return `
      ${bar}
      <article class="ph-lesson">
        ${title}
        <p class="ph-muted">${escapeHtml(lesson.covers || 'This lesson hasn’t been written yet.')}</p>
        <button type="button" class="ph-button is-primary" data-act="paste-into-course">Paste this lesson from an AI chat</button>
        <button type="button" class="ph-button" data-act="write-lesson">Write it with AI</button>
      </article>`;
  }
  // A lesson with a quiz ends in it. The rest still end with one question to answer in your own words.
  const check = `
      <section class="ph-check" id="ph-check">
        <h2 class="ph-section-title">Check yourself</h2>
        <div class="prose">${renderMarkdown(lesson.activeRecallPrompt || 'Explain the main idea of this lesson, and one mistake to avoid, in your own words.')}</div>
        ${answerBox('Your answer')}
        <div class="ph-stack" id="ph-compare"></div>
      </section>`;
  return `
    ${bar}
    <article class="ph-lesson">
      ${lessonCard(detail, lesson)}
      ${title}
      <div class="prose" id="ph-prose">${renderMarkdown(markdown, { skipFirstHeading: true, stripActiveRecall: true, keepListNumbers: true, assetBaseUrl })}</div>
      ${lesson.quiz ? '' : check}
      <section class="ph-finish" id="ph-finish"></section>
    </article>`;
}

/** The model answer and the ratings, once the learner asks to compare. */
export function comparePart(lesson, isShown) {
  if (!isShown) return '<button type="button" class="ph-button" data-act="compare">Compare with the model answer</button>';
  return `<h3 class="ph-section-title is-small" tabindex="-1">Model answer</h3>${modelAnswer(lesson)}<div class="ph-stack">${ratingButtons(lesson)}</div>`;
}

const followUp = (detail, lesson) => {
  const next = detail.lessons.find((item) => item.number === lesson.number + 1);
  if (next) return { href: lessonHref(detail, next), text: `Next: ${next.title}` };
  const ending = detail.form?.ending;
  if (ending) return { href: fileHref(detail, ending.file), text: `Next: ${ending.name}` };
  const [cheatSheet] = detail.capstone;
  return cheatSheet ? { href: fileHref(detail, cheatSheet.filePath), text: 'Next: the cheat sheet' } : null;
};
const followUpLink = (detail, lesson, look = 'is-primary') => {
  const next = followUp(detail, lesson);
  return next ? `<a class="ph-button ${look}" href="${escapeHtml(next.href)}" data-act="swap"><span>${titleHtml(next.text)}</span></a>` : '';
};

export function finishPart(detail, lesson) {
  if (!lesson.completed) return '<button type="button" class="ph-button is-primary" data-act="finish">Finish lesson</button>';
  const today = dayKey();
  const day = reviewDay(lesson, today);
  return `
    <p class="ph-done-line">${DONE_SEAL}<span>Done. ${day ? `Next review ${describeDay(day, today)}.` : ''}</span></p>
    ${followUpLink(detail, lesson)}
    <button type="button" class="ph-button is-quiet" data-act="reopen">Mark as not done</button>`;
}

/** `result` is what the journal made of it: the XP, and anything else it brought. A planned lesson leads to the end of the plan. */
export function finishedSheet(detail, lesson, review, result, { isPlanned = false } = {}) {
  const isLast = detail.lessons.every((item) => item.completed);
  const end = lessonEnd(detail, lesson);
  const title = end ? `Lesson ${lesson.number} is done` : isLast ? `${detail.title}, finished` : `${lesson.title}, sealed`;
  const text = `${end?.takeaway ? `${end.takeaway} ` : ''}${isLast ? `That was the last of ${detail.lessons.length} lessons. ` : ''}${review ? `You’ll review it ${describeDay(review.due, dayKey())}.` : 'It’s in today’s reviews.'}`;
  return {
    title,
    html: `
      <div class="ph-sealed">
        ${end ? end.art : WAX_SEAL}
        <h2 class="ph-notice-title">${titleHtml(title)}</h2>
        <p class="ph-muted">${escapeHtml(text)}</p>
        ${ownXp(result) ? `<p class="gh-earned">+${ownXp(result)} XP</p>` : ''}
        ${extraWords(result) ? `<p>${escapeHtml(extraWords(result))}</p>` : ''}
      </div>
      <div class="ph-stack">
        ${isPlanned ? '<a class="ph-button is-primary" href="#/session" data-act="swap">See what you earned</a>' : ''}
        ${followUpLink(detail, lesson, isPlanned ? '' : 'is-primary')}
        ${isPlanned ? '' : `<a class="ph-button" href="${escapeHtml(courseHref(detail))}" data-act="up">Back to the course</a>`}
      </div>`,
  };
}

const hasQuiz = (markdown) => /^```quiz\b/m.test(markdown);

export function fileScreen(detail, filePath, content, assetBaseUrl) {
  const isSelfTest = filePath === 'capstone/self-test.md' && !hasQuiz(content);
  return `
    ${readingBar(courseHref(detail), detail.title)}
    <article class="ph-lesson">
      <div class="prose" id="ph-prose">${renderMarkdown(content, { keepListNumbers: true, assetBaseUrl })}</div>
      ${isSelfTest ? `<section class="ph-check" id="ph-check"><h2 class="ph-section-title">Your answers</h2>${answerBox('Your self-test answers')}</section>` : ''}
    </article>`;
}

/** A cheat sheet or guide opens with a heading of its own. Make it the page's title. */
export function liftTitle(prose) {
  const heading = prose.firstElementChild;
  if (!heading?.matches('h1, h2, h3')) return;
  const title = document.createElement('h1');
  title.className = 'ph-lesson-title';
  title.tabIndex = -1;
  title.append(...heading.childNodes);
  heading.remove();
  prose.before(title);
}

/** Use the short section names, and let each lab's card stand in for its section heading. */
export function tidyHeadings(prose) {
  for (const heading of prose.querySelectorAll('h2')) {
    const name = heading.textContent.trim();
    if (SECTION_NAMES[name]) heading.textContent = SECTION_NAMES[name];
    if (name !== LAB_SECTION) continue;
    const lab = heading.nextElementSibling;
    if (!lab?.matches('.door-wall')) continue;
    lab.id = heading.id;
    heading.remove();
  }
}

/** The lesson's parts, in order, for the contents sheet. */
export function listSections(root) {
  return [...root.querySelectorAll('#ph-prose > h2[id], #ph-prose > .door-wall, #ph-prose > .quiz, #ph-check')].map((section, i) => {
    if (!section.id) section.id = `ph-part-${i}`;
    if (section.matches('.door-wall')) return { id: section.id, title: `Lab: ${section.querySelector('.door-title').textContent}` };
    if (section.matches('.quiz')) return { id: section.id, title: 'Sage’s scroll: the quiz' };
    return { id: section.id, title: (section.querySelector('h2') || section).textContent.trim() };
  });
}
