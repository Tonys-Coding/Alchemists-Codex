/** The phone screens outside a lesson: the four tabs and the pages under them. Each function returns HTML. */
import { escapeHtml } from './lab-log.mjs?v=2';
import {
  QUIZ_BANKS,
  buildFlashcards,
  buildRealmCatalog,
  computeTelemetry,
  findQuizLesson,
  formatRelativeDate,
  getLastVisited,
  resolveContinueTarget,
} from './dashboard.mjs?v=27';
import { courseFront } from './course-form.mjs?v=11';
import { renderMarkdown } from './markdown.mjs?v=24';
import { DONE_SEAL, EMBLEM, ICONS, WAX_SEAL, bar, beads, group, row, tile, titleHtml } from './phone-parts.mjs?v=6';
import { renderRatings } from './recall-card.mjs?v=15';
import { buildReviewQueue, dayKey, describeDay, reviewDay } from './review.mjs?v=1';
import { countFinishedLabs, LAB_COUNT } from './sandboxes.mjs?v=24';
import { isShort, minutesOf, sizeOf, smallSlate } from './slate.mjs?v=8';

export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const courseHref = ({ category, slug }) => `#/${category}/${slug}`;
export const lessonHref = (topic, lesson) => `${courseHref(topic)}/lesson/${lesson.number}`;
export const fileHref = (topic, file) => `${courseHref(topic)}/file/${encodeURIComponent(file)}`;

const allTopics = (workspace) => workspace.categories.flatMap((category) => category.topics);
const isStarted = (topic) => topic.progress.completed > 0;
const isFinished = (topic) => topic.progress.total > 0 && topic.progress.completed === topic.progress.total;
const nextLesson = (topic, after = 0) => {
  const open = topic.lessons.filter((lesson) => lesson.hasContent && !lesson.completed);
  return open.find((lesson) => lesson.number > after) || open[0] || null;
};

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

const notice = (title, text, { picture = '', action = '' } = {}) => `
  <section class="ph-notice">
    ${picture}
    <h2 class="ph-notice-title">${escapeHtml(title)}</h2>
    <p class="ph-muted">${escapeHtml(text)}</p>
    ${action}
  </section>`;

/* ---------- Today ---------- */

/** The lesson to carry on with: the one last open, or the next one that isn't done yet. */
function findUpNext(workspace) {
  const last = resolveContinueTarget(workspace);
  if (last?.lesson && !last.lesson.completed) return last;
  const others = allTopics(workspace).filter((topic) => topic !== last?.topic);
  const inOrder = [last?.topic, ...others.filter(isStarted), ...others].filter(Boolean);
  const topic = inOrder.find((candidate) => nextLesson(candidate));
  return topic ? { topic, lesson: nextLesson(topic, topic === last.topic ? last.lesson?.number : 0) } : null;
}

function upNextCard({ topic, lesson }, buttonText) {
  const position = topic.lessons.indexOf(lesson);
  return `
    <section class="ph-card ph-next ${isShort(topic) ? 'is-slate' : ''}">
      <p class="ph-ribbon">Your next quest</p>
      <p class="ph-next-course">${tile(topic.category)}<span>${escapeHtml(topic.title)}</span></p>
      <div class="ph-stack">
        <h2 class="ph-heading">${titleHtml(lesson.title)}</h2>
        ${beads(topic.lessons.map((item) => item.completed), position)}
        <p class="ph-small">Lesson ${lesson.number} of ${topic.lessons.length}</p>
      </div>
      <a class="ph-button is-primary" href="${escapeHtml(lessonHref(topic, lesson))}">${buttonText}</a>
    </section>`;
}

function reviewRow(workspace) {
  const { due, nextDay } = buildReviewQueue(allTopics(workspace), dayKey());
  if (!due.length && !nextDay) return '';
  const lead = `<span class="ph-tile">${ICONS.review}</span>`;
  const text = due.length
    ? { title: `${count(due.length, 'lesson')} to review`, detail: 'Answer from memory, then check' }
    : { title: 'All caught up', detail: `Next review ${describeDay(nextDay, dayKey())}` };
  return `<div class="ph-list">${row({ href: '#/review', lead, ...text })}</div>`;
}

export function todayScreen(workspace) {
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const topics = allTopics(workspace);
  const upNext = findUpNext(workspace);
  const isFirstVisit = !getLastVisited() && !topics.some(isStarted);
  let main;
  if (!topics.length) {
    const action = '<button type="button" class="ph-button is-primary" data-act="add-course">Add a course</button>';
    main = notice('No courses yet', 'Add one to start learning.', { action });
  } else if (upNext) {
    main = upNextCard(upNext, isFirstVisit ? 'Start' : 'Continue');
  } else {
    const action = '<a class="ph-button is-primary" href="#/quiz">Take a quiz</a>';
    main = notice('Every lesson is done', 'Reviews and quizzes keep them fresh.', { picture: WAX_SEAL, action });
  }

  const others = topics
    .filter((topic) => topic !== upNext?.topic && isStarted(topic) && nextLesson(topic))
    .map((topic) => {
      const lesson = nextLesson(topic);
      return row({
        href: lessonHref(topic, lesson),
        lead: tile(topic.category),
        title: lesson.title,
        detail: `${topic.title}, lesson ${lesson.number} of ${topic.lessons.length}`,
      });
    });
  const elsewhere = isFirstVisit && topics.length > 1 ? `<div class="ph-list">${row({ href: '#/courses', title: 'Or pick another course' })}</div>` : '';
  return `<div class="ph-page">${tabHead('Today', { emblem: EMBLEM, above: date })}${main}${reviewRow(workspace)}${group('Also started', others)}${elsewhere}</div>`;
}

/* ---------- Courses ---------- */

const courseRow = (topic) =>
  isStarted(topic)
    ? row({
        href: courseHref(topic),
        lead: tile(topic.category),
        title: topic.title,
        extra: bar(topic.progress.completed / topic.progress.total),
        detail: `${topic.progress.completed} of ${count(topic.progress.total, 'lesson')} done`,
      })
    : row({ href: courseHref(topic), lead: tile(topic.category), title: topic.title, detail: count(topic.lessons.length, 'lesson') });

const shortCourses = (topics) =>
  topics.length
    ? `
      <section class="ph-group">
        <h2 class="ph-group-title">Short courses</h2>
        <p class="ph-small">One to three short lessons each</p>
        ${topics.map((topic) => smallSlate(topic, 'a', `href="${escapeHtml(courseHref(topic))}"`)).join('')}
      </section>`
    : '';

export function coursesScreen(workspace) {
  const topics = allTopics(workspace).filter((topic) => !isShort(topic));
  const actions = `
    <div class="ph-head-actions">
      <a class="ph-top-button" href="#/search" aria-label="Search lessons">${ICONS.search}</a>
      <button type="button" class="ph-top-button" data-act="add-course" aria-label="Add a course">${ICONS.plus}</button>
    </div>`;
  return `
    <div class="ph-page">
      ${tabHead('Courses', { actions })}
      ${group('In progress', topics.filter((topic) => isStarted(topic) && !isFinished(topic)).map(courseRow))}
      ${group('Not started', topics.filter((topic) => !isStarted(topic)).map(courseRow))}
      ${shortCourses(allTopics(workspace).filter(isShort))}
      ${group('Finished', topics.filter(isFinished).map(courseRow))}
      <div class="ph-list">${row({ href: '#/ideas', title: 'Ideas for your next course' })}</div>
    </div>`;
}

/** What the course is about, without the note on its length and level that comes first. */
export function describeCourse(scopeNote) {
  const text = String(scopeNote || '').replace(/^[^:]*(?:lesson|arc|curriculum)[^:]*:\s*/i, '').replace(/\p{Extended_Pictographic}/gu, '').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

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

export function searchScreen(query) {
  return page(
    '#/courses',
    'Search',
    `<input class="ph-field" type="search" id="ph-search" aria-label="Search lessons" placeholder="A lesson or a topic" value="${escapeHtml(query)}" autocomplete="off" enterkeyhint="search">
     <div id="ph-search-results" aria-live="polite"></div>`
  );
}

export function searchResults(workspace, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const topics = allTopics(workspace);
  if (!words.length) {
    return `<p class="ph-muted">Search all ${count(topics.reduce((sum, topic) => sum + topic.lessons.length, 0), 'lesson')} by name or by what they cover.</p>`;
  }
  const matches = (...texts) => words.every((word) => texts.join(' ').toLowerCase().includes(word));
  const courses = topics.filter((topic) => matches(topic.title)).map(courseRow);
  const lessons = topics.flatMap((topic) =>
    topic.lessons
      .filter((lesson) => matches(lesson.title, lesson.covers || ''))
      .map((lesson) => row({ href: lessonHref(topic, lesson), title: lesson.title, detail: `${topic.title}, lesson ${lesson.number}` }))
  );
  if (!courses.length && !lessons.length) return `<p class="ph-muted">Nothing matches “${escapeHtml(query.trim())}”.</p>`;
  return `<div class="ph-page-groups">${group('Courses', courses)}${group('Lessons', lessons)}</div>`;
}

export function ideasScreen(workspace) {
  const subjects = buildRealmCatalog(workspace)
    .filter((realm) => realm.blueprints.length)
    .map((realm) =>
      group(
        realm.label,
        realm.blueprints.map((idea, i) => row({ action: 'idea', value: `${realm.slug}/${i}`, title: idea.title, detail: idea.scope }))
      )
    );
  return page('#/courses', 'Ideas for your next course', subjects.join(''));
}

export function findIdea(workspace, value) {
  const [slug, index] = value.split('/');
  return buildRealmCatalog(workspace).find((realm) => realm.slug === slug).blueprints[Number(index)];
}

/* ---------- Review ---------- */

export const cardPath = ({ topic, lesson }) => `${topic.category}/${topic.slug}/${lesson.number}`;

export function modelAnswer(lesson) {
  if (!lesson.modelAnswer) return '<p class="ph-muted">This lesson has no model answer, so check yourself against the lesson.</p>';
  return `<div class="prose">${renderMarkdown(lesson.modelAnswer)}</div>`;
}

export const ratingButtons = (lesson) => `<p class="ph-small">How well did you remember it?</p>${renderRatings(lesson)}`;

/** One question to answer from memory. `isShown` is whether the learner has asked for the answer. */
function recallCard(card, isShown, extra = '') {
  const { topic, lesson } = card;
  if (lesson.quiz) {
    return `
      <section class="ph-card ph-recall" data-card="${escapeHtml(cardPath(card))}">
        <div data-review-quiz></div>
        <a class="ph-link" href="${escapeHtml(lessonHref(topic, lesson))}">Read the lesson again</a>
        ${extra}
      </section>`;
  }
  return `
    <section class="ph-card ph-recall" data-card="${escapeHtml(cardPath(card))}">
      <p class="ph-small">${escapeHtml(`${topic.title}, lesson ${lesson.number}: ${lesson.title}`)}</p>
      <div class="prose ph-question">${renderMarkdown(lesson.activeRecallPrompt || lesson.covers || 'Explain the main idea of this lesson in your own words.')}</div>
      ${
        isShown
          ? `<div class="ph-answer" tabindex="-1">${modelAnswer(lesson)}</div>
             <div class="ph-stack">${ratingButtons(lesson)}</div>
             <a class="ph-link" href="${escapeHtml(lessonHref(topic, lesson))}">Read the lesson again</a>`
          : '<button type="button" class="ph-button is-primary" data-act="show-answer">Show the answer</button>'
      }
      ${extra}
    </section>`;
}

export function reviewScreen(workspace, shownCard) {
  const topics = allTopics(workspace);
  const { due, nextDay, nextCount } = buildReviewQueue(topics, dayKey());
  const cards = buildFlashcards(topics);
  let below = '';
  let main;
  if (due.length) {
    below = `${due.length} ready today`;
    main = recallCard(due[0], shownCard === cardPath(due[0]));
  } else if (nextDay) {
    const text = `Next up: ${count(nextCount, 'lesson')} ${describeDay(nextDay, dayKey())}.`;
    main = notice('All caught up', text, { picture: WAX_SEAL });
  } else {
    main = notice('Nothing to review yet', 'Finish a lesson and it comes back here the next day, so it stays with you.');
  }
  const practice = [row({ href: '#/quiz', title: 'Quick quiz', aside: count(Object.keys(QUIZ_BANKS).length, 'course') })];
  if (cards.length) practice.push(row({ href: '#/cards', title: 'All review cards', aside: String(cards.length) }));
  return `<div class="ph-page">${tabHead('Review', { below })}${main}${group('More practice', practice)}</div>`;
}

export function findCard(workspace, path) {
  return allTopics(workspace)
    .flatMap((topic) => topic.lessons.map((lesson) => ({ topic, lesson })))
    .find((card) => cardPath(card) === path);
}

export function cardsScreen(workspace, index, shownCard) {
  const cards = buildFlashcards(allTopics(workspace));
  if (!cards.length) return page('#/review', 'All review cards', '<p class="ph-muted">Add a course with lessons to fill this deck.</p>');
  const position = index % cards.length;
  const skip = '<button type="button" class="ph-button" data-act="skip-card">Skip</button>';
  return `
    ${topBar('#/review', `Card ${position + 1} of ${cards.length}`)}
    <div class="ph-page is-under-bar">
      <h1 class="ph-title" tabindex="-1">All review cards</h1>
      ${recallCard(cards[position], shownCard === cardPath(cards[position]), skip)}
    </div>`;
}

/* ---------- Quiz ---------- */

export function quizListScreen() {
  const rows = Object.values(QUIZ_BANKS).map((bank) =>
    row({ href: `#/quiz-${bank.id}`, lead: tile(bank.category), title: bank.title, detail: count(bank.questions.length, 'question') })
  );
  return page('#/review', 'Quick quiz', `<div class="ph-list">${rows.join('')}</div>`, { below: 'Each right answer earns 20 XP.' });
}

function quizFeedback(workspace, bank, question, isRight) {
  const today = dayKey();
  const lesson = findQuizLesson(workspace, bank, question);
  const back = !isRight && lesson && reviewDay(lesson, today);
  return `
    <div class="ph-feedback" role="status">
      <p><strong>${isRight ? 'Right.' : 'Not quite.'}</strong> ${escapeHtml(question.explanation)}</p>
      ${back ? `<p class="ph-small">Lesson ${lesson.number} comes back for review ${describeDay(back, today)}.</p>` : ''}
      ${lesson && !isRight ? `<a class="ph-link" href="#/${bank.category}/${bank.topicSlug}/lesson/${lesson.number}">Read lesson ${lesson.number} again</a>` : ''}
    </div>`;
}

export function quizScreen(workspace, { bank, index, picked, score }) {
  const total = bank.questions.length;
  if (index === total) {
    const buttons = `
      <button type="button" class="ph-button is-primary" data-act="restart-quiz">Try again</button>
      <a class="ph-button" href="#/review" data-act="up">Back to Review</a>`;
    return `
      ${topBar('#/quiz', bank.title)}
      <div class="ph-page is-under-bar">
        ${notice(`${score} of ${total} right`, score === total ? 'A perfect round.' : 'Read those lessons again, then have another go.', { picture: WAX_SEAL, action: buttons })}
      </div>`;
  }
  const question = bank.questions[index];
  const isAnswered = picked !== null;
  const options = question.options.map((text, i) => {
    const look = !isAnswered ? '' : i === question.correctIndex ? 'is-right' : i === picked ? 'is-wrong' : '';
    const said = { 'is-right': 'Right answer: ', 'is-wrong': 'Your answer: ' }[look] || '';
    return `<button type="button" class="ph-option ${look}" data-act="pick-option" data-value="${i}" ${isAnswered ? 'disabled' : ''}><span class="visually-hidden">${said}</span>${escapeHtml(text)}</button>`;
  });
  return `
    ${topBar('#/quiz', `Question ${index + 1} of ${total}`)}
    <div class="ph-page is-under-bar">
      ${bar((index + (isAnswered ? 1 : 0)) / total)}
      <h1 class="ph-quiz-question" tabindex="-1">${escapeHtml(question.question)}</h1>
      <div class="ph-options">${options.join('')}</div>
      ${isAnswered ? quizFeedback(workspace, bank, question, picked === question.correctIndex) : ''}
      ${isAnswered ? `<button type="button" class="ph-button is-primary" data-act="next-question">${index + 1 < total ? 'Next question' : 'See your score'}</button>` : ''}
    </div>`;
}

/* ---------- You ---------- */

function weekStrip(days, streak) {
  const studied = days.filter((day) => day.count > 0);
  const label = studied.length ? `Days you studied this week: ${studied.map((day) => day.fullLabel).join('; ')}` : 'You haven’t studied in the last 7 days';
  return `
    <div class="ph-week" role="img" aria-label="${escapeHtml(label)}">
      ${days.map((day) => `<span class="${day.count ? 'is-on' : ''}">${escapeHtml(day.shortLabel.slice(0, 1))}<i></i></span>`).join('')}
    </div>
    ${streak > 1 ? `<p class="ph-small">${streak} days in a row</p>` : ''}`;
}

const switchRow = (title, action, isOn) => `
  <button type="button" class="ph-row" role="switch" aria-checked="${isOn}" data-act="${action}">
    <span class="ph-row-text">${title}</span><span class="ph-switch" aria-hidden="true"></span>
  </button>`;

export function youScreen(workspace, { scheme, sound, offline }) {
  const { totalXp, rankObj, nextRank, rankPct, streak, heatmapDays } = computeTelemetry(workspace);
  const looks = [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(
    ([value, label]) => `<button type="button" data-act="look" data-value="${value}" aria-pressed="${value === scheme}">${label}</button>`
  );
  const settings = [
    `<div class="ph-row ph-look">
      <span id="ph-look-label">Appearance</span>
      <div class="ph-segments" role="group" aria-labelledby="ph-look-label">${looks.join('')}</div>
    </div>`,
    switchRow('Sound', 'sound', sound),
    offline ? row({ action: 'offline', title: 'Offline copy', aside: offline.short }) : '',
    row({ action: 'tools', title: 'AI key and course tools' }),
  ];
  const xp = totalXp.toLocaleString();
  return `
    <div class="ph-page">
      ${tabHead('You')}
      <section class="ph-card ph-rank">
        <div class="ph-rank-line">
          ${WAX_SEAL}
          <div class="ph-stack">
            <p class="ph-group-title">Guild rank</p>
            <p class="ph-rank-facts"><strong class="ph-rank-name">${escapeHtml(rankObj.name)}</strong> <span class="ph-small">${rankObj === nextRank ? `${xp} XP` : `${xp} of ${rankObj.maxXp.toLocaleString()} XP`}</span></p>
            ${bar(rankPct / 100)}
          </div>
        </div>
        ${weekStrip(heatmapDays.slice(-7), streak)}
      </section>
      <div class="ph-list">
        ${row({ href: '#/notes', title: 'My notes', aside: workspace.stats.totalNotes ? String(workspace.stats.totalNotes) : '' })}
        ${row({ href: '#/history', title: 'Study history' })}
      </div>
      ${group('Settings', settings.filter(Boolean))}
    </div>`;
}

/** Everything the learner has written, by course. `details` are the full courses, because the library lists only a few notes. */
export function notesScreen(details) {
  const courses = details.map((detail) => {
    const answers = Object.entries(detail.notes?.lessons || {})
      .filter(([, note]) => note?.answer?.trim())
      .map(([number, note]) => {
        const lesson = detail.lessons.find((item) => item.number === Number(number));
        return row({
          href: `${courseHref(detail)}/lesson/${number}`,
          title: lesson?.title || `Lesson ${number}`,
          extra: `<span class="ph-note">${escapeHtml(note.answer.trim())}</span>`,
          detail: note.updatedAt ? formatRelativeDate(note.updatedAt) : '',
        });
      });
    const selfTest = detail.notes?.selfTest?.trim();
    if (selfTest) {
      answers.push(row({ href: fileHref(detail, 'capstone/self-test.md'), title: 'Self-test', extra: `<span class="ph-note">${escapeHtml(selfTest)}</span>` }));
    }
    return group(detail.title, answers);
  });
  const isEmpty = courses.every((html) => !html);
  return page('#/you', 'My notes', isEmpty ? '<p class="ph-muted">Your answers to “Check yourself” questions show up here.</p>' : courses.join(''));
}

export function historyScreen(workspace) {
  const { stats, quizAccuracy, quizStats, heatmapDays, totalXp } = computeTelemetry(workspace);
  const busiest = Math.max(1, ...heatmapDays.map((day) => day.count));
  const facts = [
    ['Lessons done', `${stats.completedLessons} of ${stats.lessons}`],
    ['Labs finished', `${countFinishedLabs()} of ${LAB_COUNT}`],
    ['Quiz answers right', quizAccuracy === null ? 'None yet' : `${quizAccuracy}% of ${quizStats.answered}`],
    ['Notes written', String(stats.totalNotes)],
    ['XP', totalXp.toLocaleString()],
  ];
  const days = heatmapDays.map(
    (day) => `
      <li class="${day.isToday ? 'is-today' : ''}">
        <span class="visually-hidden">${escapeHtml(day.fullLabel)}: ${count(day.count, 'thing')} done</span>
        <i aria-hidden="true" style="block-size: ${Math.round((day.count / busiest) * 100)}%"></i>
      </li>`
  );
  return page(
    '#/you',
    'Study history',
    `<section class="ph-card">
       <h2 class="ph-group-title">Last 14 days</h2>
       <ol class="ph-days">${days.join('')}</ol>
       <p class="ph-days-ends ph-small" aria-hidden="true"><span>${escapeHtml(heatmapDays[0].fullLabel)}</span><span>Today</span></p>
     </section>
     <dl class="ph-list ph-facts">${facts.map(([name, value]) => `<div class="ph-row"><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`
  );
}
