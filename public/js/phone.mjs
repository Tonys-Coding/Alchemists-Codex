/**
 * The phone version of the site: which screen is showing, and what every button on it does.
 * Its screens are its own. What is saved, and how, is shared with the desktop version.
 */
import { api } from './api.mjs?v=12';
import { saveLastVisited } from './next-lesson.mjs?v=1';
import { lessonKey } from './journal.mjs?v=1';
import { openForVisitors, visit } from './lab-room.mjs?v=6';
import { comparePart, fileScreen, finishPart, finishedSheet, lessonScreen, liftTitle, listSections, tidyHeadings } from './phone-lesson.mjs?v=17';
import { lessonCard, numberStops } from './course-form.mjs?v=12';
import { ICONS, row } from './phone-parts.mjs?v=7';
import {
  courseHref,
  courseScreen,
  fileHref,
  guildScreen,
  lessonHref,
} from './phone-screens.mjs?v=17';
import { mountQuestions } from './quiz.mjs?v=14';
import { closeSheet, dropSheets, makeDraggable, openSheet } from './phone-sheet.mjs?v=5';
import {
  bindTypeScaleControls,
  mountHighlights,
  restoreReadingPosition,
  saveReadingPosition,
  stepTypeScale,
} from './reader.mjs?v=13';
import { isShort } from './slate.mjs?v=9';
import { getRenderedScheme } from './theme.mjs?v=3';

const TABS = [
  { id: 'today', href: '#/', label: 'Today', icon: ICONS.today },
  { id: 'courses', href: '#/courses', label: 'Courses', icon: ICONS.courses },
  { id: 'practice', href: '#/practice', label: 'Practice', icon: ICONS.practice },
  { id: 'you', href: '#/you', label: 'You', icon: ICONS.you },
];
/** Which tab the phone's own pages belong to. The guild says it of the others. */
const TAB_OF_SCREEN = { course: 'courses' };
/** Nothing but the task at hand on these. */
const WITHOUT_TABS = ['lesson', 'file', 'session'];
const isTab = (screen) => TABS.some((tab) => tab.id === screen);
const BROWSER_BAR = { light: '#412a1c', dark: '#20120a' };

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Read an address. One part names a page, and more parts name something inside a course. */
export function parseRoute(hash, isGuildPage) {
  const [, page, labNumber] = hash.replace(/^#\/?/, '').match(/^(.*?)(?:\/lab\/(\d+))?$/);
  const parts = page.split('/');
  const lab = labNumber ? Number(labNumber) - 1 : null;
  try {
    const [first, topic, view, value] = parts.map(decodeURIComponent);
    if (!topic) {
      return isGuildPage(first) ? { screen: first, lab } : { screen: 'today' };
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
 * refreshWorkspace, saveLessonDone, saveRating, quizFor, wireLessonExtras, openIngest, guild }. The guild has the pages that both versions show in the same way.
 */
export function createPhoneUi(app) {
  const { main, state, guild } = app;

  let tabs = null;
  let route = null;
  let drawn = null; // { signature, detail, lesson } of the screen on the page
  let latest = 0;
  let leaveScreen = new AbortController();

  /* ---------- Where the learner is, and how they got there ---------- */

  const scrollPositions = new Map();
  let entry = null; // { phoneId, from, hash, at } of this step in the browser's history. `at` counts the steps.
  let isSwapping = false;
  let isGoingUp = false;
  let wasSwiped = false; // the browser has already slid the old page away, under the learner's finger

  /** Note this step in the history. Returns whether the learner came back to it. */
  function noteStep() {
    const known = history.state?.phoneId ? history.state : null;
    const from = isSwapping ? entry?.from : entry?.hash;
    const at = (entry?.at ?? 0) + (isSwapping ? 0 : 1);
    entry = known || { phoneId: Date.now() + Math.random(), from: from ?? null, hash: location.hash || '#/', at };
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
    if (entry.from === href) {
      history.back();
      return;
    }
    isGoingUp = true;
    swapTo(href);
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
    today: () => ({ title: 'Today', html: `<div class="ph-page is-home">${guild.homeHtml()}</div>` }),
    course: async ({ category, topic }) => {
      const detail = await api.getTopic(category, topic);
      return { title: detail.title, detail, html: courseScreen(detail) };
    },
    lesson: loadLesson,
    file: loadFile,
  };

  const load = async (target) => {
    const page = target.screen;
    const screen = guild.has(page) ? await guild.load(page) : await loaders[page](target);
    const html = guild.has(page) && !screen.redirect ? guildScreen(screen) : screen.html;
    return { ...screen, html, signature: screen.signature ?? html };
  };

  const host = {
    redraw: async (selector, { keepPlace = false } = {}) => {
      await redraw(selector, keepPlace ? '' : 'is-fading-in');
      if (!keepPlace) window.scrollTo(0, 0);
    },
    up: goUp,
    leaveLab: () => goUp(`#/${route.screen}`),
  };

  function draw(screen, motion = '') {
    leaveScreen.abort();
    leaveScreen = new AbortController();
    drawn = screen;
    document.title = `${screen.title} | Alchemist's Codex`;
    const isSlate = isShort(screen.detail) && (route.screen === 'lesson' || route.screen === 'file');
    main.innerHTML = `<div class="ph-screen ${motion} ${isSlate ? 'is-slate' : ''}">${screen.html}</div>`;
    drawTabs();
    if (route.screen === 'lesson') setUpLesson(screen);
    if (route.screen === 'file') setUpFile(screen);
    if (route.screen === 'today') guild.setUpHome(main);
    if (guild.has(route.screen)) {
      guild.setUp(route.screen, main, host);
      if (guild.hasRooms(route.screen)) visit(main, route.lab);
    }
    guild.drawBar();
  }

  function drawTabs() {
    const isReading = route.screen === 'lesson' || route.screen === 'file';
    const current = guild.tabOf(route.screen) || TAB_OF_SCREEN[route.screen] || route.screen;
    const dueMark = guild.dueMark();
    document.documentElement.classList.toggle('is-reading', isReading);
    tabs.hidden = WITHOUT_TABS.includes(route.screen) || Boolean(drawn.isQuiet);
    tabs.innerHTML = TABS.map(
      ({ id, href, label, icon }) => `
        <a href="${href}" ${id === current ? 'aria-current="page"' : ''}>
          <span class="ph-tab-icon">${icon}</span>
          <span>${label}${id === 'practice' ? dueMark : ''}</span>
        </a>`
    ).join('');
  }

  /**
   * Which way the next screen comes in: 'on' from the right, 'back' from the left, or 'across' from one tab to another.
   * It just appears when it is the first one, or when the browser has already moved it.
   */
  function wayTo(screen, { isUp, lastAt }) {
    if (!route || wasSwiped || calm.matches) return '';
    if (isUp || entry.at < lastAt) return isTab(screen) && isTab(route.screen) ? 'across' : 'back';
    return isTab(screen) ? 'across' : 'on';
  }

  /** Change the screen while the old one slides away. Older browsers only slide the new one in. */
  async function slide(way, change) {
    if (!way || !document.startViewTransition) {
      change({ on: 'is-pushed-in', across: 'is-fading-in' }[way] || '');
      return;
    }
    const root = document.documentElement;
    root.dataset.way = way;
    const turn = latest;
    const sliding = document.startViewTransition(() => turn === latest && change('')); // or the learner has gone on by now
    sliding.ready.catch(() => {}); // it was cut short by the next one
    sliding.finished.finally(() => turn === latest && delete root.dataset.way);
    await sliding.updateCallbackDone;
  }

  /** Show the page that the address names. */
  async function show() {
    const target = parseRoute(location.hash, guild.has);
    const turn = ++latest;
    if (entry) scrollPositions.set(entry.phoneId, window.scrollY);
    const steps = { isUp: isGoingUp, lastAt: entry?.at ?? 0 };
    isGoingUp = false;
    const cameBack = noteStep();
    if (target.screen === 'today' && guild.needsWelcome()) {
      swapTo('#/welcome');
      return;
    }
    const hasRooms = 'number' in target || 'filePath' in target || guild.hasRooms(target.screen);
    const isSamePage = drawn && hasRooms && ['screen', 'category', 'topic', 'number', 'filePath'].every((part) => route?.[part] === target[part]);
    dropSheets();
    if (isSamePage) {
      route = target;
      visit(main, target.lab);
      guild.drawBar();
      return;
    }

    await app.flushPendingRecall();
    await app.refreshWorkspace();
    if (target.screen === 'today') await guild.openHome();
    if (guild.has(target.screen)) guild.open(target.screen);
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
    if (screen.redirect) {
      swapTo(screen.redirect);
      return;
    }

    const isFirst = !route;
    const way = wayTo(target.screen, steps);
    wasSwiped = false;
    await slide(way, (motion) => {
      route = target;
      draw(screen, motion);
      placeScroll(cameBack);
      const start = !cameBack && screen.startAt;
      if (start || !isFirst) main.querySelector(start || 'h1')?.focus({ preventScroll: true });
    });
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
    if (!screen || screen.redirect || turn !== latest) return;
    if (screen.signature === drawn.signature) {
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
    const screen = await load(route);
    if (screen.redirect) {
      swapTo(screen.redirect);
      return;
    }
    draw(screen, motion);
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

  function keepAnswer({ key, value, save }) {
    const input = document.getElementById('ph-answer');
    if (!input) return;
    const fit = () => {
      input.style.blockSize = 'auto';
      input.style.blockSize = `${input.scrollHeight + 2}px`;
    };
    input.value = value;
    if (value) fit();
    input.addEventListener('input', fit);
    app.bindNoteAutosave({ input, status: document.getElementById('ph-answer-status'), key, save, retryHint: 'Not saved yet. It tries again as you type.' });
  }

  function setUpLesson({ detail, lesson }) {
    saveLastVisited(detail.category, detail.slug, lesson.number, 'lesson');
    const prose = document.getElementById('ph-prose');
    if (!prose) return;
    app.wireLessonExtras();
    openForVisitors(main, {
      hrefOf: (index) => `${lessonHref(detail, lesson)}/lab/${index + 1}`,
      leave: () => goUp(lessonHref(detail, lesson)),
    });
    tidyHeadings(prose);
    if (detail.form) numberStops(prose);
    mountHighlights(prose, detail.category, detail.slug, lesson.number, { event: 'selectionchange', signal: leaveScreen.signal });
    mountQuestions(prose, () => app.quizFor(detail, lesson, { onSaved: redrawLesson }));
    document.getElementById('ph-finish').innerHTML = finishPart(detail, lesson);
    visit(main, route.lab);
    if (lesson.quiz) return;
    keepAnswer({
      key: lessonKey(detail.category, detail.slug, lesson.number),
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
    openForVisitors(main, { hrefOf: (index) => `${href}/lab/${index + 1}`, leave: () => goUp(href) });
    mountQuestions(prose, () => app.quizFor(detail, { number: filePath }));
    keepAnswer({
      key: lessonKey(detail.category, detail.slug, 'self-test'),
      value: detail.notes?.selfTest || '',
      save: (selfTestNote) => api.saveNote(detail.category, detail.slug, { selfTestNote }),
    });
    visit(main, route.lab);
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

  /** A sheet with something that a shared page wants to say or ask. */
  const openPanel = ({ title, html }) => openSheet({ title, html: `<div class="ph-stack ph-sheet-text">${html}</div>`, onAct: act });

  async function finishLesson(button) {
    button.disabled = true;
    const { detail, lesson } = drawn;
    try {
      const { review, result } = await app.saveLessonDone(detail, lesson.number, true);
      await redrawLesson();
      const sheet = finishedSheet(drawn.detail, drawn.lesson, review, result, { isPlanned: guild.isPlaying() });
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
    const { detail, lesson } = drawn;
    if (!(await app.saveRating(detail.category, detail.slug, lesson, rating))) return;
    await redrawLesson();
    document.getElementById('ph-compare').innerHTML = comparePart(drawn.lesson, true);
    main.querySelector(`[data-recall-rating="${rating}"]`).focus({ preventScroll: true });
  }

  const actions = {
    back: (el) => (entry.from ? history.back() : swapTo(el.getAttribute('href'))),
    up: (el) => goUp(el.getAttribute('href')),
    swap: (el) => swapTo(el.getAttribute('href')),
    'go-to-course': () => goUp(courseHref(drawn.detail)),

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
        guild.explainAi();
        return;
      }
      button.disabled = true;
      button.textContent = 'Writing the lesson…';
      const wasWritten = await app.writeLesson(drawn.detail, drawn.lesson);
      if (wasWritten) await refresh();
      else await redraw('[data-act="write-lesson"]');
    },

    'paste-into-course': () => app.openIngest(drawn.detail.category, drawn.detail.slug),
  };

  /** Run what a pressed element asks for. `dialog` is the sheet it is in, if any. */
  function act(el, dialog) {
    const name = el.dataset.act;
    if (el.disabled) return;
    if (guild.hasAction(name)) guild.act(name, el, host);
    else actions[name]?.(el, dialog);
  }

  function onClick(event) {
    const rating = event.target.closest('[data-recall-rating]');
    const pressed = event.target.closest('[data-act]');
    if (rating && guild.has(route.screen)) guild.act('rate-card', rating, host);
    else if (rating) rate(rating);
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

  /** The bar around the page is timber too, also when the learner overrides the device's setting. */
  function paintBrowserBar() {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = BROWSER_BAR[getRenderedScheme()];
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
    window.addEventListener('popstate', (event) => (wasSwiped = event.hasUAVisualTransition === true), { signal });
    main.addEventListener('click', onClick, { signal });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintBrowserBar, { signal });
    for (const dialog of document.querySelectorAll('dialog.atelier-dialog')) {
      makeDraggable(dialog, { handle: dialog.querySelector('.dialog-header'), signal });
    }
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
  }

  /** The name of the lesson or page that is open, or nothing. With `outsideLabs`, only while its text is showing. */
  function reading({ outsideLabs = false } = {}) {
    if (!route || (outsideLabs && route.lab !== null)) return '';
    if (guild.hasRooms(route.screen)) return route.lab === null ? '' : guild.lessonOfLab(route.lab);
    if (route.screen !== 'lesson' && route.screen !== 'file') return '';
    return lessonKey(route.category, route.topic, route.screen === 'lesson' ? route.number : route.filePath);
  }

  return { start, stop, show, refresh, reading, openPanel, closePanel: dropSheets, paintBrowserBar, isRunning: () => Boolean(tabs?.isConnected) };
}
