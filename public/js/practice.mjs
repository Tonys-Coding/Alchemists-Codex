/** Everything to practice with: reviews, old mistakes, quizzes, labs, and words. Each function returns HTML. */
import { lessonHref } from './home.mjs?v=1';
import { button, escapeHtml, frame, line, number, plural, pxIcon, rod, stack } from './panels.mjs?v=1';
import { courseMastery } from './progress.mjs?v=1';
import { QUIZ_BANKS } from './quiz-banks.mjs?v=1';
import { describeDay } from './review.mjs?v=1';
import { recallCard } from './session.mjs?v=1';
import { isShort } from './slate.mjs?v=9';
import { subjectIcon } from './sprites.mjs?v=1';

/** A few words on a sheet, with a seal when something has been done. */
export const notice = ({ title, text, isDone = false, action = '' }) => `
  <section class="gh-sheet gh-notice">
    ${isDone ? `<span class="gh-seal" aria-hidden="true">${pxIcon('seal-done')}</span>` : ''}
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(text)}</p>
    ${action}
  </section>`;

/* ---------- The Practice page ---------- */

/** When the next lessons come back, in a sentence. */
export const nextWords = ({ nextDay, nextCount }, today) => (nextDay ? `Next up: ${plural(nextCount, 'lesson')} ${describeDay(nextDay, today)}.` : '');

/** What matters most today comes first: lessons that are due, then old mistakes, then anything. */
function first({ queue, mistakes, today }) {
  if (queue.due.length) {
    return `
      <section class="gh-sheet gh-first">
        ${frame(pxIcon('scroll'), 'is-big')}
        <div><h2>${plural(queue.due.length, 'lesson')} to review</h2><p class="gh-soft">Answer from memory. What you still know stays away longer.</p></div>
        ${button({ text: 'Start reviewing', href: '#/reviews', isPrimary: true })}
      </section>`;
  }
  const words = nextWords(queue, today) || 'Finish a lesson and it comes back here the next day, so it stays with you.';
  const isNew = !queue.nextDay;
  return `
    <section class="gh-sheet gh-first">
      ${frame(pxIcon(isNew ? 'scroll' : 'seal-done'), 'is-big')}
      <div><h2>${isNew ? 'Nothing to review yet' : 'All caught up'}</h2><p class="gh-soft">${escapeHtml(words)}</p></div>
      ${mistakes ? button({ text: `Fix ${plural(mistakes, 'mistake')}`, href: '#/mistakes', isPrimary: true }) : button({ text: 'Take a mixed quiz', href: '#/mixed', isPrimary: true })}
    </section>`;
}

/** `waiting` is how many questions were missed today and come back tomorrow. */
export function practicePage({ queue, mistakes, waiting, cards, labs, labCount, today }) {
  const missed = mistakes ? `${plural(mistakes, 'question')} you once missed` : waiting ? `${number(waiting)} from today, ready tomorrow` : 'None right now';
  return `
    ${first({ queue, mistakes, today })}
    <section class="gh-sheet is-list">
      ${line({ href: '#/mistakes', lead: frame(pxIcon('quill')), title: 'Mistakes to fix', detail: missed })}
      ${line({ href: '#/mixed', lead: frame(pxIcon('bolt')), title: 'Mixed quiz', detail: '5 questions from all your courses' })}
      ${line({ href: '#/quiz', lead: frame(pxIcon('spark')), title: 'Quick quizzes', detail: `One for each of ${Object.keys(QUIZ_BANKS).length} courses` })}
    </section>
    <section class="gh-sheet is-list">
      ${line({ href: '#/labs', lead: frame(pxIcon('castle')), title: 'Labs', extra: rod(labCount ? labs / labCount : 0), detail: `${labs} of ${labCount} finished` })}
      ${line({ href: '#/words', lead: frame(pxIcon('books')), title: 'Word list', detail: 'Every word your lessons explain' })}
      ${cards ? line({ href: '#/cards', lead: frame(pxIcon('scroll')), title: 'Review any lesson', detail: 'Before it’s due' }) : ''}
    </section>`;
}

/* ---------- Reviews ---------- */

/** One lesson after another. `done` and `all` say how far along they are. */
export const reviewPage = (card, { done, all, isShown }) => `
  <h1 class="gh-step-title" tabindex="-1">${all > 1 ? `Review ${done + 1} of ${all}` : 'One lesson to review'}</h1>
  ${all > 1 ? rod(done / all) : ''}
  ${recallCard(card, isShown)}`;

/** Every lesson there is, in courses. */
export function cardsPage(topics, today) {
  const started = topics.filter((topic) => topic.lessons.some((lesson) => lesson.completed));
  const fold = (topic) => {
    const lessons = topic.lessons.filter((lesson) => lesson.completed);
    return `
      <details class="gh-sheet gh-fold" ${started.length === 1 ? 'open' : ''}>
        <summary>${frame(subjectIcon(topic.category))}<span><b>${escapeHtml(topic.title)}</b>${stack(courseMastery(topic, today))}</span></summary>
        <ul class="gh-lines">${lessons.map((lesson) => `<li>${line({ href: `#/card-${encodeURIComponent(`${topic.category}/${topic.slug}/${lesson.number}`)}`, title: lesson.title, detail: lesson.review ? `Comes back ${describeDay(lesson.review.due, today)}` : '' })}</li>`).join('')}</ul>
      </details>`;
  };
  return started.map(fold).join('') || notice({ title: 'Nothing here yet', text: 'The lessons you finish show up here.' });
}

/* ---------- Quick quizzes ---------- */

export const quizzesPage = () => `
  <section class="gh-sheet is-list">
    ${Object.values(QUIZ_BANKS).map((bank) => line({ href: `#/quiz-${bank.id}`, lead: frame(subjectIcon(bank.category)), title: bank.title, detail: plural(bank.questions.length, 'question') })).join('')}
  </section>`;

/* ---------- The lab hall ---------- */

/** Every lab in the library, as { name, topic, lesson or file } with the page it belongs to. */
export const labsOf = (topics) =>
  topics.flatMap((topic) =>
    (topic.labs || []).map(({ name, lesson: number, file }) => ({ name, topic, file, lesson: topic.lessons.find((lesson) => lesson.number === number) }))
  );

/** The rows of the hall: one for each course, and one for all the short courses together. */
const hallRows = (labs) => {
  const rows = new Map();
  for (const lab of labs) {
    const title = isShort(lab.topic) ? 'Short courses' : lab.topic.title;
    rows.set(title, [...(rows.get(title) || []), lab]);
  }
  return [...rows.entries()].sort(([, [a]], [, [b]]) => isShort(a.topic) - isShort(b.topic));
};

/** How many labs are finished, for the whole hall and for each of its rows. */
export function hallCounts(labs, finished) {
  const count = (list) => `${list.filter(({ name }) => finished.has(name)).length} of ${list.length}`;
  return { all: count(labs), share: labs.length ? labs.filter(({ name }) => finished.has(name)).length / labs.length : 0, rows: hallRows(labs).map(([, list]) => count(list)) };
}

/** Labs in the order in which their doors hang. */
export const inHallOrder = (labs) => hallRows(labs).flatMap(([, list]) => list);

/** The doors themselves are hung by the lab room, which also knows what a lab is called. */
export function hallPage(labs, finished) {
  if (!labs.length) return notice({ title: 'No labs here', text: 'They come with the lessons of a course.' });
  const counts = hallCounts(labs, finished);
  const sign = ({ topic, lesson }) => (isShort(topic) ? topic.title : lesson ? `Lesson ${lesson.number}` : 'The whole course');
  return `
    <div class="gh-hall-count"><p><span data-hall-all>${counts.all}</span> finished</p>${rod(counts.share)}</div>
    ${hallRows(labs)
      .map(
        ([title, list], i) => `
          <section class="gh-hall" aria-labelledby="hall-${i}">
            <h2 id="hall-${i}">${escapeHtml(title)} <small><span data-hall-row>${counts.rows[i]}</span><span class="visually-hidden"> finished</span></small></h2>
            <ul class="gh-doors">
              ${list.map((lab) => `<li><section data-sandbox-type="${escapeHtml(lab.name)}" data-sign="${escapeHtml(sign(lab))}"></section><span class="gh-door-seal" aria-hidden="true">${pxIcon('seal-done')}</span></li>`).join('')}
            </ul>
          </section>`
      )
      .join('')}`;
}

/* ---------- The word list ---------- */

/** The words of every course, as [{ detail, words: [{ word, meaning, lesson }] }], courses the learner has started first. */
export function wordsOf(details) {
  const isStarted = (detail) => detail.lessons.some((lesson) => lesson.completed);
  return details
    .map((detail) => {
      const seen = new Set();
      const words = detail.lessons.flatMap((lesson) => (lesson.words || []).map(([word, meaning]) => ({ word, meaning, lesson })));
      return { detail, words: words.filter(({ word }) => !seen.has(word.toLowerCase()) && seen.add(word.toLowerCase())).sort((a, b) => a.word.localeCompare(b.word)) };
    })
    .filter(({ words }) => words.length)
    .sort((a, b) => isStarted(b.detail) - isStarted(a.detail));
}

const wordItem = (detail, { word, meaning, lesson }) => `
  <details class="gh-word">
    <summary>${escapeHtml(word)}</summary>
    <p>${escapeHtml(meaning)}</p>
    <a class="gh-link" href="${escapeHtml(lessonHref(detail, lesson))}">Lesson ${lesson.number}: ${escapeHtml(lesson.title)}</a>
  </details>`;

/** The courses as folds, or with a search, every word that has it in its name or its meaning. */
export function wordLists(courses, search = '') {
  const wanted = search.trim().toLowerCase();
  if (!wanted) {
    return courses
      .map(
        ({ detail, words }) => `
          <details class="gh-sheet gh-fold">
            <summary>${frame(subjectIcon(detail.category))}<span><b>${escapeHtml(detail.title)}</b><small>${plural(words.length, 'word')}</small></span></summary>
            <div class="gh-words">${words.map((item) => wordItem(detail, item)).join('')}</div>
          </details>`
      )
      .join('');
  }
  const rank = ({ word, meaning }) => (word.toLowerCase().startsWith(wanted) ? 0 : word.toLowerCase().includes(wanted) ? 1 : meaning.toLowerCase().includes(wanted) ? 2 : 3);
  const found = courses
    .flatMap(({ detail, words }) => words.map((item) => ({ detail, item, at: rank(item) })))
    .filter(({ at }) => at < 3)
    .sort((a, b) => a.at - b.at || a.item.word.localeCompare(b.item.word));
  if (!found.length) return `<p class="gh-soft" role="status">No word like “${escapeHtml(search.trim())}” in your lessons.</p>`;
  return `<section class="gh-sheet"><p class="gh-soft" role="status">${plural(found.length, 'word')}</p><div class="gh-words">${found.map(({ detail, item }) => wordItem(detail, item)).join('')}</div></section>`;
}

export function wordsPage(courses, search) {
  if (!courses.length) return notice({ title: 'No words yet', text: 'They come with the lessons of a course.' });
  return `
    <div class="gh-search"><label class="visually-hidden" for="gh-word-search">Find a word</label><input id="gh-word-search" type="search" placeholder="Find a word" value="${escapeHtml(search)}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
    <div data-words>${wordLists(courses, search)}</div>`;
}
