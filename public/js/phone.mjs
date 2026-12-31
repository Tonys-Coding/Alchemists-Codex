/**
 * The phone version of the site: which screen is showing, and what every button on it does.
 * Its screens are its own. What is saved, and how, is shared with the desktop version.
 */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { api } from './api.mjs?v=3';
import { QUIZ_BANKS, saveLastVisited, scoreQuizAnswer } from './dashboard.mjs?v=17';
import { showLab, tuckLabsAway } from './phone-lab.mjs?v=6';
import { comparePart, fileScreen, finishPart, finishedSheet, lessonScreen, liftTitle, listSections, tidyHeadings } from './phone-lesson.mjs?v=6';
import { lessonCard, numberStops } from './course-form.mjs?v=1';
import { ICONS, plainSubject, row } from './phone-parts.mjs?v=3';
import {
  cardPath,
  cardsScreen,
  courseHref,
  courseScreen,
  coursesScreen,
  fileHref,
  findCard,
  findIdea,
  historyScreen,
  ideasScreen,
  lessonHref,
  notesScreen,
  quizListScreen,
  quizScreen,
  reviewScreen,
  searchResults,
  searchScreen,
  todayScreen,
  youScreen,
} from './phone-screens.mjs?v=6';
import { mountQuestions, mountReview } from './quiz.mjs?v=3';
import { closeSheet, dropSheets, makeDraggable, openSheet } from './phone-sheet.mjs?v=2';
import {
  bindTypeScaleControls,
  mountHighlights,
  restoreReadingPosition,
  saveReadingPosition,
  stepTypeScale,
} from './reader.mjs?v=9';
import { buildReviewQueue, dayKey } from './review.mjs?v=1';
import { chooseScheme, getRenderedScheme, readStoredScheme } from './theme.mjs?v=2';

const TABS = [
  { id: 'today', href: '#/', label: 'Today', icon: ICONS.today },
  { id: 'courses', href: '#/courses', label: 'Courses', icon: ICONS.courses },
  { id: 'review', href: '#/review', label: 'Review', icon: ICONS.review },
  { id: 'you', href: '#/you', label: 'You', icon: ICONS.you },
];
const TAB_OF_SCREEN = {
  course: 'courses',
  search: 'courses',
  ideas: 'courses',
  quizzes: 'review',
  quiz: 'review',
  cards: 'review',
  notes: 'you',
  history: 'you',
};
const PAGES = { '': 'today', courses: 'courses', search: 'search', ideas: 'ideas', review: 'review', quiz: 'quizzes', cards: 'cards', you: 'you', notes: 'notes', history: 'history' };
const BROWSER_BAR = { light: '#412a1c', dark: '#20120a' };

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Read an address. One part names a page, and more parts name something inside a course. */
export function parseRoute(hash) {
  const [, page, labNumber] = hash.replace(/^#\/?/, '').match(/^(.*?)(?:\/lab\/(\d+))?$/);
  const parts = page.split('/');
  const lab = labNumber ? Number(labNumber) - 1 : null;
  try {
    const [first, topic, view, value] = parts.map(decodeURIComponent);
    if (!topic) {
      const bank = first.startsWith('quiz-') && QUIZ_BANKS[first.slice(5)];
      return bank ? { screen: 'quiz', bank } : { screen: PAGES[first] || 'today' };
    }
    const place = { category: first, topic };
    if (view === 'lesson') return { screen: 'lesson', ...place, number: Number(value), lab };
    if (view === 'file') return { screen: 'file', ...place, filePath: decodeURIComponent(parts.slice(3).join('/')), lab };
    return { screen: 'course', ...place };
  } catch {
    return { screen: 'today' }; // The address isn't valid text.
  }
}

/**
 * `app` is what the two versions share: { main, state, playSfx, showToast, bindNoteAutosave, flushPendingRecall,
 * refreshWorkspace, saveLessonDone, saveRating, saveReview, quizFor, wireLessonExtras, setSound, openIngest, openGenerate, openNewCourse, openSettings }.
 */
export function createPhoneUi(app) {
  const { main, state } = app;
  const quiz = { bank: null, index: 0, picked: null, score: 0 };
  const deck = { index: 0 };
  let shownCard = null; // the review card whose answer is showing
  let searchQuery = '';

  let tabs = null;
  let route = null;
  let drawn = null; // { signature, detail, lesson } of the screen on the page
  let latest = 0;
  let leaveScreen = new AbortController();

  /* ---------- Where the learner is, and how they got there ---------- */

  const scrollPositions = new Map();
  let entry = null; // { phoneId, from, hash } of this step in the browser's history
  let isSwapping = false;

  /** Note this step in the history. Returns whether the learner came back to it. */
  function noteStep() {
    const known = history.state?.phoneId ? history.state : null;
    const from = isSwapping ? entry?.from : entry?.hash;
    entry = known || { phoneId: Date.now() + Math.random(), from: from ?? null, hash: location.hash || '#/' };
    isSwapping = false;
    if (!known) history.replaceState(entry, '');
    return Boolean(known);
  }

  /** Open a page in place of this one, so Back skips it. */
  function swapTo(href) {
    if (href === location.hash) return;
    isSwapping = true;
    location.replace(href);
  }

  /** Go up to a page. If that is where the learner came from, step back to it as they left it. */
  function goUp(href) {
    if (entry.from === href) history.back();
    else swapTo(href);
  }

  /* ---------- Screens ---------- */


  async function loadLesson({ category, topic, number }) {
    const detail = await api.getTopic(category, topic);
    const lesson = detail.lessons.find((item) => item.number === number);
    if (!lesson) throw new Error('That lesson isn’t in this course.');
    const { content } = lesson.hasContent ? await api.getTopicFile(category, topic, lesson.filePath) : { content: '' };
    return {
      title: lesson.title,
      detail,
      lesson,
      html: lessonScreen(detail, lesson, content, api.getAssetBaseUrl(category, topic)),
      // The learner's own note and ratings are drawn in place, so they don't count as a change to the page.
      signature: JSON.stringify([content, detail.lessons.length, { ...lesson, review: null }]),
    };
  }

  async function loadFile({ category, topic, filePath }) {
    const detail = await api.getTopic(category, topic);
    const { content } = await api.getTopicFile(category, topic, filePath);
    if (!content) throw new Error('That page isn’t in this course.');
    return {
      title: detail.title,
      detail,
      filePath,
      html: fileScreen(detail, filePath, content, api.getAssetBaseUrl(category, topic)),
      // Every drawing numbers its parts anew, so the html is never the same twice. The text is.
      signature: JSON.stringify([detail.title, content]),
    };
  }

  const loaders = {
    today: () => ({ title: 'Today', html: todayScreen(state.workspace) }),
    courses: () => ({ title: 'Courses', html: coursesScreen(state.workspace) }),
    search: () => ({ title: 'Search', html: searchScreen(searchQuery), signature: 'search' }),
    ideas: () => ({ title: 'Course ideas', html: ideasScreen(state.workspace) }),
    review: () => ({ title: 'Review', html: reviewScreen(state.workspace, shownCard) }),
    cards: () => ({ title: 'All review cards', html: cardsScreen(state.workspace, deck.index, shownCard) }),
    quizzes: () => ({ title: 'Quick quiz', html: quizListScreen() }),
    quiz: ({ bank }) => {
      if (quiz.bank !== bank) Object.assign(quiz, { bank, index: 0, picked: null, score: 0 });
      return { title: bank.title, html: quizScreen(state.workspace, quiz) };
    },
    you: () => ({
      title: 'You',
      html: youScreen(state.workspace, { scheme: readStoredScheme() || 'system', sound: state.sfxEnabled, offline: state.offline }),
    }),
    notes: async () => {
      const topics = state.workspace.categories.flatMap((category) => category.topics);
      return { title: 'My notes', html: notesScreen(await Promise.all(topics.map((topic) => api.getTopic(topic.category, topic.slug)))) };
    },
    history: () => ({ title: 'Study history', html: historyScreen(state.workspace) }),
    course: async ({ category, topic }) => {
      const detail = await api.getTopic(category, topic);
      return { title: detail.title, detail, html: courseScreen(detail) };
    },
    lesson: loadLesson,
    file: loadFile,
  };

  const load = async (target) => {
    const screen = await loaders[target.screen](target);
    return { ...screen, signature: screen.signature ?? screen.html };
  };

  function draw(screen, motion = '') {
    leaveScreen.abort();
    leaveScreen = new AbortController();
    drawn = screen;
    document.title = `${screen.title} | Alchemist's Codex`;
    main.innerHTML = `<div class="ph-screen ${motion}">${screen.html}</div>`;
    drawTabs();
    if (route.screen === 'lesson') setUpLesson(screen);
    if (route.screen === 'file') setUpFile(screen);
    if (route.screen === 'search') showSearchResults();
    const review = main.querySelector('[data-review-quiz]');
    if (review) setUpReview(review);
  }

  /** The questions of a lesson that is back for review. */
  function setUpReview(el) {
    const card = findCard(state.workspace, el.closest('[data-card]').dataset.card);
    const { topic, lesson } = card;
    mountReview(el, {
      path: cardPath(card),
      lesson,
      playSfx: app.playSfx,
      rate: (rating, missed) => app.saveRating(topic.category, topic.slug, lesson, rating, missed),
      leave: async () => {
        // A reviewed card leaves today's reviews by itself. The full deck has to move on.
        if (route.screen === 'cards') deck.index += 1;
        await redraw('[data-act="show-answer"], .quiz h2, h1', 'is-fading-in');
        window.scrollTo(0, 0);
      },
    });
  }

  function drawTabs() {
    const isReading = route.screen === 'lesson' || route.screen === 'file';
    const current = TAB_OF_SCREEN[route.screen] || route.screen;
    const topics = state.workspace.categories.flatMap((category) => category.topics);
    const isDue = buildReviewQueue(topics, dayKey()).due.length > 0;
    document.documentElement.classList.toggle('is-reading', isReading);
    tabs.hidden = isReading;
    tabs.innerHTML = TABS.map(
      ({ id, href, label, icon }) => `
        <a href="${href}" ${id === current ? 'aria-current="page"' : ''}>
          <span class="ph-tab-icon">${icon}${id === 'review' && isDue ? '<i class="ph-dot"></i>' : ''}</span>
          <span>${label}${id === 'review' && isDue ? '<span class="visually-hidden">, lessons due</span>' : ''}</span>
        </a>`
    ).join('');
  }

  /** Show the page that the address names. */
  async function show() {
    const target = parseRoute(location.hash);
    const turn = ++latest;
    if (entry) scrollPositions.set(entry.phoneId, window.scrollY);
    const cameBack = noteStep();
    const isSamePage = drawn && 'lab' in target && ['screen', 'category', 'topic', 'number', 'filePath'].every((part) => route?.[part] === target[part]);
    dropSheets();
    if (isSamePage) {
      route = target;
      showLab(main, target.lab);
      return;
    }

    await app.flushPendingRecall();
    await app.refreshWorkspace();
    // Coming back to a finished quiz starts a new round.
    if (target.bank && !cameBack && quiz.index === target.bank.questions.length) quiz.bank = null;
    let screen;
    try {
      screen = await load(target);
    } catch (err) {
      if (turn !== latest) return;
      app.showToast(err.message || 'That page couldn’t be opened');
      swapTo('#/courses');
      return;
    }
    if (turn !== latest) return; // The learner has already gone somewhere else.

    const isTab = TABS.some((tab) => tab.id === target.screen);
    const isFirst = !route;
    route = target;
    if (target.screen !== 'review' && target.screen !== 'cards') shownCard = null;
    draw(screen, cameBack || isFirst ? '' : isTab ? 'is-fading-in' : 'is-pushed-in');
    placeScroll(cameBack);
    if (target.screen === 'search' && !cameBack) main.querySelector('#ph-search').focus();
    else if (!isFirst) main.querySelector('h1')?.focus({ preventScroll: true });
  }

  function placeScroll(cameBack) {
    const isPartRead = route.screen === 'lesson' && !drawn.lesson.completed;
    const place = () => {
      if (cameBack && scrollPositions.has(entry.phoneId)) window.scrollTo(0, scrollPositions.get(entry.phoneId));
      else if (!isPartRead || !restoreReadingPosition(route.category, route.topic, route.number)) window.scrollTo(0, 0);
    };
    place();
    const placedAt = window.scrollY;
    const { signal } = leaveScreen;
    // Text settles a moment later, once its fonts are ready. Someone who has started reading by then stays where they are.
    document.fonts.ready.then(() => {
      if (!signal.aborted && route.screen === 'lesson' && Math.abs(window.scrollY - placedAt) < 2) place();
      if (!signal.aborted) watchReading();
    });
  }

  /** Draw the page again after something saved elsewhere changed it. Leaves it alone if nothing did. */
  async function refresh() {
    if (!route) return;
    const turn = latest;
    await app.refreshWorkspace();
    const screen = await load(route).catch(() => null);
    if (!screen || turn !== latest) return;
    // Saving a review changes what is due. The learner is still reading how it went.
    if (screen.signature === drawn.signature || main.querySelector('.ph-recall .quiz.is-done')) {
      drawTabs();
      return;
    }
    await app.flushPendingRecall();
    if (turn !== latest) return;
    const top = window.scrollY;
    const putBack = holdTyping();
    draw(screen);
    putBack();
    window.scrollTo(0, top);
    watchReading();
  }

  /** Remember what is in the answer field. The returned function puts it in the field drawn next, with the cursor where it was. */
  function holdTyping() {
    const old = document.getElementById('ph-answer');
    if (!old) return () => {};
    const { value, selectionStart, selectionEnd } = old;
    const wasFocused = document.activeElement === old;
    return () => {
      const input = document.getElementById('ph-answer');
      if (!input) return;
      if (input.value !== value) {
        input.value = value;
        input.dispatchEvent(new Event('input')); // Fits the field to its text, and saves it.
      }
      if (!wasFocused) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(selectionStart, selectionEnd);
    };
  }

  /** Draw this page again after the learner did something on it, and move the focus to `selector`. */
  async function redraw(selector, motion = '') {
    draw(await load(route), motion);
    main.querySelector(selector)?.focus({ preventScroll: true });
  }

  /* ---------- Reading ---------- */

  function watchReading() {
    if (route.screen !== 'lesson' && route.screen !== 'file') return;
    const line = document.getElementById('ph-read-line');
    const update = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      line.style.inlineSize = `${Math.min(100, (window.scrollY / Math.max(1, room)) * 100)}%`;
      if (route.screen === 'lesson') saveReadingPosition(route.category, route.topic, route.number);
    };
    window.addEventListener('scroll', update, { passive: true, signal: leaveScreen.signal });
    update();
  }

  function keepAnswer({ value, save }) {
    const input = document.getElementById('ph-answer');
    if (!input) return;
    const fit = () => {
      input.style.blockSize = 'auto';
      input.style.blockSize = `${input.scrollHeight + 2}px`;
    };
    input.value = value;
    if (value) fit();
    input.addEventListener('input', fit);
    app.bindNoteAutosave({ input, status: document.getElementById('ph-answer-status'), save, retryHint: 'Not saved yet. It tries again as you type.' });
  }

  function setUpLesson({ detail, lesson }) {
    saveLastVisited(detail.category, detail.slug, lesson.number, 'lesson');
    const prose = document.getElementById('ph-prose');
    if (!prose) return;
    app.wireLessonExtras();
    tuckLabsAway(prose, {
      category: detail.category,
      labHref: (index) => `${lessonHref(detail, lesson)}/lab/${index + 1}`,
      leave: () => goUp(lessonHref(detail, lesson)),
    });
    tidyHeadings(prose);
    if (detail.form) numberStops(prose);
    mountHighlights(prose, detail.category, detail.slug, lesson.number, { event: 'selectionchange', signal: leaveScreen.signal });
    mountQuestions(prose, () => app.quizFor(detail, lesson, { onSaved: redrawLesson }));
    document.getElementById('ph-finish').innerHTML = finishPart(detail, lesson);
    showLab(main, route.lab);
    if (lesson.quiz) return;
    keepAnswer({
      value: detail.notes?.lessons?.[lesson.number]?.answer || '',
      save: (answer) => api.saveNote(detail.category, detail.slug, { lessonNumber: lesson.number, answer }),
    });
    document.getElementById('ph-compare').innerHTML = comparePart(lesson, false);
  }

  function setUpFile({ detail, filePath }) {
    const prose = document.getElementById('ph-prose');
    const href = fileHref(detail, filePath);
    liftTitle(prose);
    app.wireLessonExtras();
    tuckLabsAway(prose, { category: detail.category, labHref: (index) => `${href}/lab/${index + 1}`, leave: () => goUp(href) });
    mountQuestions(prose, () => app.quizFor(detail, { number: filePath }));
    keepAnswer({
      value: detail.notes?.selfTest || '',
      save: (selfTestNote) => api.saveNote(detail.category, detail.slug, { selfTestNote }),
    });
    showLab(main, route.lab);
  }

  function openContents() {
    const sections = listSections(main);
    const { detail, lesson } = drawn;
    const isReadingLesson = route.screen === 'lesson';
    const jumps = sections.map(({ id, title }) => row({ action: 'jump', value: id, title }));
    const more = [
      row({ href: '#/notes', title: 'My notes' }),
      row({ action: 'go-to-course', title: isReadingLesson ? `All ${detail.lessons.length} lessons` : 'Back to the course' }),
      isReadingLesson && lesson.completed ? row({ action: 'reopen', title: 'Mark as not done' }) : '',
    ];
    openSheet({
      title: isReadingLesson ? 'In this lesson' : 'On this page',
      html: `
        <div class="ph-sheet-rows is-plain">${jumps.join('')}</div>
        <div class="ph-sheet-rows">
          <div class="ph-row">
            <span class="ph-row-text">Text size</span>
            <div class="ph-segments is-text-size" role="group" aria-label="Text size">
              <button type="button" data-act="type-size" data-type-scale="-1" aria-label="Smaller text">A</button>
              <button type="button" data-act="type-size" data-type-scale="1" aria-label="Larger text">A</button>
            </div>
          </div>
          ${more.join('')}
        </div>`,
      onAct: act,
    });
    bindTypeScaleControls();
  }

  /* ---------- What each button does ---------- */

  function showSearchResults() {
    document.getElementById('ph-search-results').innerHTML = searchResults(state.workspace, searchQuery);
  }

  function openAddCourse({ title = 'Add a course', category = '', idea = null } = {}) {
    const isPublished = api.isStaticMode();
    const value = idea ? JSON.stringify({ category, idea }) : '';
    const rows = [
      idea ? '' : row({ action: 'add-paste', title: 'Paste from an AI chat', detail: isPublished ? 'Keep it as a page in one of your courses' : 'Turn lessons you already have into a course' }),
      row({
        action: 'add-generate',
        value,
        title: 'Generate with AI',
        detail: isPublished ? 'Only when you run the app on your computer' : 'Name a topic and get a course outline',
      }),
      row({ action: 'add-empty', value, title: 'Start empty', detail: 'Write it yourself, one lesson at a time' }),
    ];
    const about = idea ? `<p class="ph-muted">${escapeHtml(idea.scope)}</p>` : '';
    openSheet({ title, html: `${about}<div class="ph-sheet-rows">${rows.join('')}</div>`, onAct: act });
  }

  /** Writing with AI goes through the app's own server, which the published site doesn't have. */
  function explainAi() {
    openSheet({
      title: 'AI key and course tools',
      html: `
        <div class="ph-stack ph-sheet-text">
          <p>Writing a course with AI only works when you run this app on your computer, with your own Gemini key.</p>
          <p>On this site you can still add pages of your own. Paste a page from any AI chat, and it is saved in this browser.</p>
        </div>
        <button type="button" class="ph-button" data-act="add-paste">Paste from an AI chat</button>`,
      onAct: act,
    });
  }

  async function finishLesson(button) {
    button.disabled = true;
    const { detail, lesson } = drawn;
    try {
      const review = await app.saveLessonDone(detail, lesson.number, true);
      await redrawLesson();
      const sheet = finishedSheet(drawn.detail, drawn.lesson, review);
      openSheet({ ...sheet, showTitle: false, onAct: act });
    } catch (err) {
      button.disabled = false;
      app.showToast(err.message || 'Could not save that');
    }
  }

  /** Bring the parts of a lesson that follow its progress up to date, without touching the text or the answer box. */
  async function redrawLesson() {
    await app.refreshWorkspace();
    drawn = await load(route);
    document.getElementById('ph-finish').innerHTML = finishPart(drawn.detail, drawn.lesson);
    const card = document.getElementById('lesson-card');
    if (card) card.outerHTML = lessonCard(drawn.detail, drawn.lesson);
    drawTabs();
  }

  async function rate(button) {
    const rating = button.dataset.recallRating;
    if (route.screen === 'lesson') {
      const { detail, lesson } = drawn;
      if (!(await app.saveRating(detail.category, detail.slug, lesson, rating))) return;
      await redrawLesson();
      document.getElementById('ph-compare').innerHTML = comparePart(drawn.lesson, true);
      main.querySelector(`[data-recall-rating="${rating}"]`).focus({ preventScroll: true });
      return;
    }
    const { topic, lesson } = findCard(state.workspace, button.closest('[data-card]').dataset.card);
    if (!(await app.saveRating(topic.category, topic.slug, lesson, rating))) return;
    shownCard = null;
    // A rated card leaves today's reviews by itself. The full deck has to move on.
    if (route.screen === 'cards') deck.index += 1;
    await redraw('[data-act="show-answer"], h1', 'is-fading-in');
    window.scrollTo(0, 0);
  }

  const actions = {
    back: (el) => (entry.from ? history.back() : swapTo(el.getAttribute('href'))),
    up: (el) => goUp(el.getAttribute('href')),
    swap: (el) => swapTo(el.getAttribute('href')),
    'go-to-course': () => goUp(courseHref(drawn.detail)),
    'close-lab': () => goUp(lessonHref(drawn.detail, drawn.lesson)),

    contents: openContents,
    jump: (el, dialog) => {
      closeSheet(dialog);
      document.getElementById(el.dataset.value).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    },
    'type-size': (el) => stepTypeScale(Number(el.dataset.typeScale)),
    compare: () => {
      app.playSfx('scroll');
      const part = document.getElementById('ph-compare');
      part.innerHTML = comparePart(drawn.lesson, true);
      part.querySelector('h3').focus({ preventScroll: true });
    },
    finish: finishLesson,
    reopen: async (el, dialog) => {
      closeSheet(dialog);
      await app.saveLessonDone(drawn.detail, drawn.lesson.number, false);
      await redrawLesson();
      app.showToast('Marked as not done');
    },
    'write-lesson': async (button) => {
      if (api.isStaticMode()) {
        explainAi();
        return;
      }
      button.disabled = true;
      button.textContent = 'Writing the lesson…';
      const wasWritten = await app.writeLesson(drawn.detail, drawn.lesson);
      if (wasWritten) await refresh();
      else await redraw('[data-act="write-lesson"]');
    },

    'show-answer': async (el) => {
      app.playSfx('scroll');
      shownCard = el.closest('[data-card]').dataset.card;
      await redraw('.ph-answer');
    },
    'skip-card': async () => {
      deck.index += 1;
      shownCard = null;
      await redraw('[data-act="show-answer"], .quiz h2', 'is-fading-in');
      window.scrollTo(0, 0);
    },
    'pick-option': async (el) => {
      quiz.picked = Number(el.dataset.value);
      const answer = { workspace: state.workspace, bank: quiz.bank, index: quiz.index, picked: quiz.picked };
      if (scoreQuizAnswer({ ...answer, handlers: app })) quiz.score += 1;
      await redraw('[data-act="next-question"]');
      const calmly = { behavior: calm.matches ? 'auto' : 'smooth', block: 'end' };
      main.querySelector('[data-act="next-question"]').scrollIntoView(calmly);
    },
    'next-question': async () => {
      Object.assign(quiz, { index: quiz.index + 1, picked: null });
      await redraw('h1, .ph-notice-title', 'is-fading-in');
      window.scrollTo(0, 0);
    },
    'restart-quiz': async () => {
      Object.assign(quiz, { index: 0, picked: null, score: 0 });
      await redraw('h1', 'is-fading-in');
      window.scrollTo(0, 0);
    },

    'add-course': () => openAddCourse(),
    idea: (el) => {
      const idea = findIdea(state.workspace, el.dataset.value);
      openAddCourse({ title: idea.title, category: el.dataset.value.split('/')[0], idea });
    },
    'add-paste': () => {
      dropSheets();
      app.openIngest();
    },
    'add-generate': (el) => {
      dropSheets();
      if (api.isStaticMode()) {
        explainAi();
        return;
      }
      const { category, idea } = el.dataset.value ? JSON.parse(el.dataset.value) : {};
      app.openGenerate(plainSubject(category || 'databases'), idea ? { title: idea.title, scopeHint: idea.scope } : {});
    },
    'add-empty': (el) => {
      dropSheets();
      const { category, idea } = el.dataset.value ? JSON.parse(el.dataset.value) : {};
      app.openNewCourse(plainSubject(category || 'system-design'), idea ? { title: idea.title, scopeNote: idea.scope, familiarity: idea.familiarity } : {});
    },
    'paste-into-course': () => app.openIngest(drawn.detail.category, drawn.detail.slug),

    look: async (el) => {
      chooseScheme(el.dataset.value);
      paintBrowserBar();
      await redraw(`[data-act="look"][data-value="${el.dataset.value}"]`);
    },
    sound: async () => {
      app.setSound(!state.sfxEnabled);
      await redraw('[data-act="sound"]');
    },
    offline: () =>
      openSheet({
        title: 'Offline copy',
        html: `
          <div class="ph-stack ph-sheet-text">
            <p>${escapeHtml(state.offline.text)}</p>
            <p>Finished lessons, notes, and XP are saved in this browser, on this phone only.</p>
            ${state.offline.isHomeScreenApp ? '' : '<p>To open it like an app, choose Add to Home Screen in your browser’s share or menu button.</p>'}
          </div>`,
      }),
    tools: () => (api.isStaticMode() ? explainAi() : app.openSettings()),
  };

  /** Run what a pressed element asks for. `dialog` is the sheet it is in, if any. */
  function act(el, dialog) {
    const action = actions[el.dataset.act];
    if (!action) return;
    if (!el.disabled) action(el, dialog);
  }

  function onClick(event) {
    const rating = event.target.closest('[data-recall-rating]');
    const pressed = event.target.closest('[data-act]');
    if (rating) rate(rating);
    else if (pressed) {
      if (pressed.matches('a')) {
        if (event.metaKey || event.ctrlKey) return;
        event.preventDefault();
      }
      act(pressed);
    }
  }

  /** Pressing the tab you are on takes you back to the top of it. */
  function onTabClick(event) {
    const tab = event.target.closest('a');
    app.playSfx('select');
    if (tab?.getAttribute('href') !== (location.hash || '#/')) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  }

  function onInput(event) {
    if (event.target.id !== 'ph-search') return;
    searchQuery = event.target.value;
    showSearchResults();
  }

  /** The bar around the page is timber too, also when the learner overrides the device's setting. */
  function paintBrowserBar() {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = BROWSER_BAR[getRenderedScheme()];
  }

  /** The dialogs are shared with the desktop version. On a phone they say things more plainly. */
  function swapWording(isPhone) {
    for (const el of document.querySelectorAll('[data-phone-text]')) {
      if (isPhone) el.dataset.desktopText = el.textContent;
      el.textContent = isPhone ? el.dataset.phoneText : el.dataset.desktopText;
    }
    for (const el of document.querySelectorAll('[data-phone-placeholder]')) {
      if (isPhone) el.dataset.desktopPlaceholder = el.placeholder;
      el.placeholder = isPhone ? el.dataset.phonePlaceholder : el.dataset.desktopPlaceholder;
    }
    for (const el of document.querySelectorAll('#category-suggestions option, input[list="category-suggestions"][value]')) {
      if (isPhone) el.dataset.desktopValue = el.getAttribute('value');
      el.setAttribute('value', isPhone ? plainSubject(el.dataset.desktopValue) : el.dataset.desktopValue);
    }
  }

  let whileOpen = null;

  /** Take over the page. Everything set up here is undone by `stop`. */
  function start() {
    whileOpen = new AbortController();
    const { signal } = whileOpen;
    tabs = document.createElement('nav');
    tabs.className = 'ph-tabs';
    tabs.setAttribute('aria-label', 'Main');
    document.body.append(tabs);
    tabs.addEventListener('click', onTabClick);
    // A message is about the last tap, so the next one clears it.
    document.addEventListener('click', () => document.querySelectorAll('.toast').forEach((toast) => toast.remove()), { capture: true, signal });
    main.addEventListener('click', onClick, { signal });
    main.addEventListener('input', onInput, { signal });
    main.addEventListener(
      'cancel',
      (event) => {
        if (!event.target.matches('.ph-lab')) return;
        event.preventDefault();
        actions['close-lab']();
      },
      { capture: true, signal }
    );
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintBrowserBar, { signal });
    for (const dialog of document.querySelectorAll('dialog.atelier-dialog')) {
      makeDraggable(dialog, { handle: dialog.querySelector('.dialog-header'), signal });
    }
    history.scrollRestoration = 'manual';
    swapWording(true);
    paintBrowserBar();
    return show();
  }

  function stop() {
    whileOpen.abort();
    leaveScreen.abort();
    dropSheets();
    tabs.remove();
    route = null;
    drawn = null;
    entry = null;
    latest += 1;
    main.replaceChildren();
    document.documentElement.classList.remove('is-reading');
    history.scrollRestoration = 'auto';
    swapWording(false);
  }

  return { start, stop, show, refresh, isRunning: () => Boolean(tabs?.isConnected) };
}
