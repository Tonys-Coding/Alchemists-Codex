/** Every course, a search through their lessons, ideas for new ones, and how to add one. */
import { appIdeas, courseIdeas, togglePin } from './ideas.mjs?v=1';
import { isStarted } from './next-lesson.mjs?v=1';
import { button, escapeHtml, frame, line, plural, pxIcon, stack } from './panels.mjs?v=1';
import { courseWords } from './progress-page.mjs?v=1';
import { courseMastery, topicsOf } from './progress.mjs?v=1';
import { isShort, smallSlate } from './slate.mjs?v=9';
import { subjectIcon } from './sprites.mjs?v=1';

const courseHref = ({ category, slug }) => `#/${category}/${slug}`;
const isFinished = ({ progress }) => progress.total > 0 && progress.completed === progress.total;

const group = (title, rows, look = '') =>
  rows.length ? `<section class="gh-group"><h2>${escapeHtml(title)}</h2><div class="gh-sheet is-list"><ul class="gh-lines ${look}">${rows.map((row) => `<li>${row}</li>`).join('')}</ul></div></section>` : '';

/* ---------- The courses ---------- */

/** What the course is about, without the note on its length and level that comes first. */
export function describeCourse(scopeNote) {
  const text = String(scopeNote || '').replace(/^[^:]*(?:lesson|arc|curriculum)[^:]*:\s*/i, '').replace(/\p{Extended_Pictographic}/gu, '').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function courseLine(topic) {
  const mastery = courseMastery(topic);
  const about = describeCourse(topic.scopeNote);
  return line({
    href: courseHref(topic),
    lead: frame(subjectIcon(topic.category)),
    title: topic.title,
    extra: `${about ? `<span class="gh-about">${escapeHtml(about)}</span>` : ''}${isStarted(topic) ? stack(mastery) : ''}`,
    detail: isStarted(topic) ? courseWords(mastery) : plural(topic.lessons.length, 'lesson'),
  });
}

function coursesPage(workspace) {
  const topics = topicsOf(workspace);
  const courses = topics.filter((topic) => !isShort(topic));
  const slates = topics.filter(isShort);
  const lines = (wanted) => courses.filter(wanted).map(courseLine);
  return `
    ${group('In progress', lines((topic) => isStarted(topic) && !isFinished(topic)), 'gh-courses')}
    ${group('Not started', lines((topic) => !isStarted(topic)), 'gh-courses')}
    ${
      slates.length
        ? `<section class="gh-group">
            <h2>Short courses</h2>
            <p>One to three short lessons each</p>
            <div class="slate-shelf">${slates.map((topic) => smallSlate(topic, 'a', `href="${escapeHtml(courseHref(topic))}"`)).join('')}</div>
          </section>`
        : ''
    }
    ${group('Finished', lines(isFinished), 'gh-courses')}
    <div class="gh-sheet is-list">${line({ href: '#/ideas', title: 'Ideas for your next course' })}</div>`;
}

/* ---------- Search ---------- */

function searchResults(workspace, search) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const topics = topicsOf(workspace);
  if (!words.length) {
    return `<p class="gh-note">Search all ${plural(topics.reduce((sum, topic) => sum + topic.lessons.length, 0), 'lesson')} by name or by what they cover.</p>`;
  }
  const matches = (...texts) => words.every((word) => texts.join(' ').toLowerCase().includes(word));
  const courses = topics.filter((topic) => matches(topic.title)).map(courseLine);
  const lessons = topics.flatMap((topic) =>
    topic.lessons
      .filter((lesson) => matches(lesson.title, lesson.covers || ''))
      .map((lesson) => line({ href: `${courseHref(topic)}/lesson/${lesson.number}`, title: lesson.title, detail: `${topic.title}, lesson ${lesson.number}` }))
  );
  return `${group('Courses', courses, 'gh-courses')}${group('Lessons', lessons)}` || `<p class="gh-note">Nothing matches “${escapeHtml(search.trim())}”.</p>`;
}

const searchPage = (workspace, search) => `
  <div class="gh-search"><label class="visually-hidden" for="gh-search">Search lessons</label><input id="gh-search" type="search" placeholder="A lesson or a topic" value="${escapeHtml(search)}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
  <div class="gh-results" data-results aria-live="polite">${searchResults(workspace, search)}</div>`;

/* ---------- Ideas ---------- */

function ideasPage(workspace) {
  const pin = ({ id, title, text, isPinned }) => `
    <li><div class="gh-line">
      <span class="gh-line-text"><b>${escapeHtml(title)}</b><small>${escapeHtml(text)}</small></span>
      <button type="button" class="gh-pin" data-act="pin" data-value="${id}" aria-pressed="${isPinned}" aria-label="Pin: ${escapeHtml(title)}">${pxIcon('pin')}</button>
    </div></li>`;
  return `
    ${courseIdeas(workspace)
      .map(({ slug, label, ideas }) => group(label, ideas.map(({ title, scope }) => line({ act: 'idea', value: `${slug}/${title}`, title, detail: scope }))))
      .join('')}
    <section class="gh-group">
      <h2>For the Codex itself</h2>
      <p>Pin what you’d like to have first.</p>
      <div class="gh-sheet is-list"><ul class="gh-lines">${appIdeas().map(pin).join('')}</ul></div>
    </section>`;
}

/* ---------- Adding a course ---------- */

/** Three ways to begin. With an `idea`, its name and what it covers are filled in. */
function waysToAdd({ category = '', idea = null }, isPublished) {
  const value = idea ? JSON.stringify({ category, idea }) : '';
  const ways = [
    idea ? '' : line({ act: 'add-paste', title: 'Paste from an AI chat', detail: isPublished ? 'Keep it as a page in one of your courses' : 'Turn lessons you already have into a course' }),
    line({ act: 'add-generate', value, title: 'Generate with AI', detail: isPublished ? 'Only when you run the app on your computer' : 'Name a topic and get a course outline' }),
    line({ act: 'add-empty', value, title: 'Start empty', detail: 'Write it yourself, one lesson at a time' }),
  ];
  return `${idea ? `<p class="gh-soft">${escapeHtml(idea.scope)}</p>` : ''}<ul class="gh-lines">${ways.filter(Boolean).map((way) => `<li>${way}</li>`).join('')}</ul>`;
}

/** Writing with AI goes through the app's own server, which the published site doesn't have. */
const ABOUT_AI = `
  <p>Writing a course with AI only works when you run this app on your computer, with your own Gemini key.</p>
  <p>On this site you can still add pages of your own. Paste a page from any AI chat, and it is saved in this browser.</p>
  ${button({ text: 'Paste from an AI chat', act: 'add-paste' })}`;

/* ---------- The pages ---------- */

/** `app` is described in guild.mjs. */
export function makeCoursesPages(app) {
  const { state } = app;
  let search = '';
  const given = (el) => (el.dataset.value ? JSON.parse(el.dataset.value) : {});
  const openWays = (title, what = {}) => app.openPanel({ title, html: waysToAdd(what, app.isPublished()) });
  const explainAi = () => app.openPanel({ title: 'AI key and course tools', html: ABOUT_AI });

  const pages = {
    courses: {
      load: () => ({
        title: 'Courses',
        isTab: true,
        isWide: true,
        corner: [
          { href: '#/search', label: 'Search lessons', icon: pxIcon('search') },
          { act: 'add-course', label: 'Add a course', icon: pxIcon('plus') },
        ],
        html: coursesPage(state.workspace),
      }),
    },
    search: {
      load: () => ({ title: 'Search', up: '#/courses', isWide: true, html: searchPage(state.workspace, search), signature: 'search', startAt: '#gh-search' }),
      setUp: (root) => {
        root.querySelector('#gh-search').addEventListener('input', (event) => {
          search = event.target.value;
          root.querySelector('[data-results]').innerHTML = searchResults(state.workspace, search);
        });
      },
    },
    ideas: {
      load: () => ({ title: 'Ideas', up: '#/courses', below: 'Choose one to start a course on it.', html: ideasPage(state.workspace) }),
    },
  };
  for (const page of Object.values(pages)) page.tab = 'courses';

  const actions = {
    'add-course': () => openWays('Add a course'),
    idea: (el) => {
      const [category] = el.dataset.value.split('/');
      const title = el.dataset.value.slice(category.length + 1);
      const idea = courseIdeas(state.workspace).find(({ slug }) => slug === category).ideas.find((item) => item.title === title);
      openWays(title, { category, idea });
    },
    'add-paste': () => {
      app.closePanel();
      app.openIngest();
    },
    'add-generate': (el) => {
      app.closePanel();
      if (app.isPublished()) {
        explainAi();
        return;
      }
      const { category, idea } = given(el);
      app.openGenerate(category || 'databases', idea ? { title: idea.title, scopeHint: idea.scope } : {});
    },
    'add-empty': (el) => {
      app.closePanel();
      const { category, idea } = given(el);
      app.openNewCourse(category || 'system-design', idea ? { title: idea.title, scopeNote: idea.scope, familiarity: idea.familiarity } : {});
    },
    pin: async (el, host) => {
      togglePin(el.dataset.value);
      app.playSfx('select');
      await host.redraw(`[data-act="pin"][data-value="${el.dataset.value}"]`, { keepPlace: true });
    },
  };

  return { pages, actions, explainAi };
}
