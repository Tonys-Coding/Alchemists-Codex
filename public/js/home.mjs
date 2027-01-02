/** The top of the home page: who you are, your room, and today's plan. Each function returns HTML. */
import { getLastVisited, isStarted, nextLesson } from './next-lesson.mjs?v=1';
import { glance } from './progress-page.mjs?v=1';
import { button, choices, escapeHtml, frame, levelLine, line, plural, pxIcon, rod } from './panels.mjs?v=1';
import { MINUTES } from './profile.mjs?v=1';
import { doneOn } from './plan.mjs?v=1';
import { roomWords } from './room.mjs?v=1';
import { isShort } from './slate.mjs?v=9';
import { portrait, subjectIcon } from './sprites.mjs?v=1';

export const lessonHref = (topic, lesson) => `#/${topic.category}/${topic.slug}/lesson/${lesson.number}`;

/* ---------- Who and when ---------- */

function greeting(hour) {
  if (hour >= 5 && hour < 12) return 'Good morning';
  return hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** The learner, the day, and how many of the week's days are done. */
export function homeHead({ profile, week }, now = new Date()) {
  const date = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const words = `${week.count} of ${week.goal} days this week`;
  return `
    <header class="gh-hello">
      <a class="gh-face" href="#/you" aria-label="You">${portrait(profile.portrait)}</a>
      <div>
        <p>${escapeHtml(date)}</p>
        <h1 tabindex="-1">${greeting(now.getHours())}${profile.name ? `, ${escapeHtml(profile.name)}` : ''}</h1>
      </div>
      <p class="gh-fire ${week.count >= week.goal ? 'is-high' : ''}" role="img" aria-label="${words}">
        ${pxIcon('flame')}<b>${week.count} of ${week.goal}</b><small>days</small>
      </p>
    </header>`;
}

/* ---------- The room ---------- */

const MOST_COURSES = 4;

/** What the room shows, from what the learner has done. Started courses come first if there are more than fit. */
export function roomState({ topics, standing, week, solid }, now = new Date()) {
  const regular = topics.filter((topic) => !isShort(topic));
  const shown = regular.length > MOST_COURSES ? [...regular].sort((a, b) => isStarted(b) - isStarted(a)).slice(0, MOST_COURSES) : regular;
  return {
    level: standing.level,
    days: week.count,
    goal: week.goal,
    hour: now.getHours(),
    courses: shown.map((topic) => ({ category: topic.category, title: topic.title, share: topic.progress.total ? topic.progress.completed / topic.progress.total : 0 })),
    slates: topics.filter((topic) => isShort(topic) && topic.progress.total > 0 && topic.progress.completed === topic.progress.total).length,
    books: solid,
  };
}

/** `news` is what has come into the room since the learner last saw it. */
export function roomPanel(progress, news = []) {
  const text = news.map((unlock) => unlock.text).join(' ');
  return `
    <section class="gh-room" aria-label="Your room">
      <div class="gh-room-view"><canvas data-room role="img" aria-label="${escapeHtml(roomWords(roomState(progress)))}"></canvas></div>
      <div class="gh-room-foot">
        <div data-part="level">${levelLine(progress.standing)}</div>
        ${text ? `<p class="gh-news"><b>New in your room.</b> ${escapeHtml(text)}</p>` : ''}
      </div>
    </section>`;
}

/* ---------- Today's plan ---------- */

/** The lesson that was finished last today, for a plan whose reading is done. */
function finishedToday({ journal, today, topics }) {
  const last = doneOn(journal, today, 'lesson').at(-1);
  const [category, slug, number] = last ? last.id.slice('lesson:'.length).split('/') : [];
  const topic = topics.find((item) => item.category === category && item.slug === slug);
  return { topic, lesson: topic?.lessons.find((item) => String(item.number) === number) };
}

/** What one thing on the plan says: a picture, a name, and how far along it is. */
export function describeItem(item, progress) {
  const { isDone, count, done, minutes } = item;
  const soFar = done && !isDone ? `${done} of ${count} done` : `${minutes} min`;
  switch (item.kind) {
    case 'reviews':
      return { icon: pxIcon('scroll'), title: `${isDone ? 'Reviewed' : 'Review'} ${plural(count, 'lesson')}`, detail: isDone ? '' : soFar };
    case 'mistakes':
      return { icon: pxIcon('bolt'), title: `${isDone ? 'Tried' : 'Fix'} ${plural(count, 'mistake')}${isDone ? ' again' : ''}`, detail: isDone ? '' : soFar };
    case 'mixed':
      return { icon: pxIcon('spark'), title: isDone ? 'Took a mixed quiz' : 'Mixed quiz', detail: isDone ? '' : '5 questions from all your courses' };
    default: {
      const finished = isDone ? finishedToday(progress) : {};
      if (finished.lesson) return { icon: subjectIcon(finished.topic.category), title: `Finished ${finished.lesson.title}`, detail: finished.topic.title };
      if (isDone) return { icon: pxIcon('books'), title: `Read for ${minutes} minutes`, detail: '' };
      const { topic, lesson, isWhole, read } = item;
      const place = topic.lessons.length > 1 ? `Lesson ${lesson.number} of ${topic.lessons.length}, ` : '';
      const time = isWhole ? `about ${minutes} min` : read ? `${read} of ${minutes} min read` : `${minutes} min of it`;
      return { icon: subjectIcon(topic.category), title: lesson.title, detail: `${place}${time}`, above: topic.title, href: lessonHref(topic, lesson) };
    }
  }
}

function planItem(item, progress) {
  const { icon, title, detail, above, href } = describeItem(item, progress);
  return `<li>${line({
    href,
    lead: frame(item.isDone ? pxIcon('seal-done') : icon, item.isDone ? 'is-sealed' : ''),
    title,
    extra: above ? `<small class="gh-above">${escapeHtml(above)}</small>` : '',
    detail: item.isDone && !detail ? 'Done' : detail,
    look: item.isDone ? 'is-done' : '',
  })}</li>`;
}

/** `next` is the lesson to go on with once the plan is done, and `practice` is where the main button leads then. */
export function planSheet(plan, progress, { next, practice }) {
  const { minutes, items, isDone, isStarted: isUnderWay } = plan;
  if (!items.length && !isDone) return '';
  const main = isDone
    ? button({ text: 'Keep practicing', href: practice })
    : button({ text: isUnderWay ? 'Carry on' : `Start, ${minutes} minutes`, act: 'start-plan', isPrimary: true });
  const goOn = isDone && next ? `<div class="gh-after">${line({ href: lessonHref(next.topic, next.lesson), title: 'Or read on', detail: next.lesson.title })}</div>` : '';
  return `
    <section class="gh-sheet gh-plan ${isDone ? 'is-done' : ''}" aria-labelledby="gh-plan-title">
      <div class="gh-split">
        <h2 id="gh-plan-title">Today’s plan</h2>
        ${isDone ? '<p class="gh-good">Done</p>' : `<div class="gh-minutes">${choices({ label: 'Minutes for today', act: 'minutes', options: MINUTES.map((n) => [n, n]), chosen: minutes })}<span aria-hidden="true">min</span></div>`}
      </div>
      <ul class="gh-lines">${items.map((item) => planItem(item, progress)).join('')}</ul>
      ${main}
      ${goOn}
    </section>`;
}

/** In place of the plan, while there is nothing to study. */
export const noCourses = () => `
  <section class="gh-sheet gh-plan">
    <h2>No courses yet</h2>
    <p>Add one, and your plan for the day starts here.</p>
    ${button({ text: 'Add a course', act: 'add-course', isPrimary: true })}
  </section>`;

/* ---------- Under the plan ---------- */

/** The other courses that are open, and how it's going. `next` is the lesson that is on the plan already. */
export function homeMore(progress, next) {
  const { topics } = progress;
  const open = topics
    .filter((topic) => topic !== next?.topic && isStarted(topic) && nextLesson(topic))
    .map((topic) => {
      const lesson = nextLesson(topic);
      return `<li>${line({ href: lessonHref(topic, lesson), lead: frame(subjectIcon(topic.category)), title: lesson.title, detail: `${topic.title}, lesson ${lesson.number} of ${topic.lessons.length}` })}</li>`;
    });
  const isFirstVisit = !getLastVisited() && !topics.some(isStarted) && topics.length > 1;
  return `
    ${open.length ? `<section class="gh-sheet"><h2>Also started</h2><ul class="gh-lines">${open.join('')}</ul></section>` : ''}
    ${isFirstVisit ? `<div class="gh-sheet is-list">${line({ href: '#/courses', title: 'Or pick another course' })}</div>` : ''}
    ${glance(progress)}`;
}

/* ---------- The bar under a lesson that belongs to today's plan ---------- */

export function planBar(plan) {
  if (plan.isDone) return `<p><b>Today’s plan is done</b></p>${button({ text: 'See what you earned', href: '#/done', isPrimary: true })}`;
  const item = plan.items.find(({ kind }) => kind === 'lesson');
  if (!item) return '';
  if (item.isDone) return `<p><b>That’s the reading done</b></p>${button({ text: 'Carry on', href: '#/session', isPrimary: true })}`;
  const share = item.isWhole ? 0 : item.read / item.minutes;
  return item.isWhole
    ? '<p><b>Today’s plan</b> Finish this lesson</p>'
    : `<p><b>Today’s plan</b> ${item.read} of ${item.minutes} minutes</p>${rod(share)}`;
}
