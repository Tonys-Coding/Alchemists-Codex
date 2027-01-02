/**
 * What belongs to the learner: today's plan and the pages around it. The phone and the computer show the same pages,
 * and this is what both of them ask. A page's `load` gives its HTML, and `setUp` brings it to life once it is drawn.
 */
import { homeHead, homeMore, lessonHref, noCourses, planBar, planSheet, roomPanel, roomState } from './home.mjs?v=1';
import { makeCoursesPages } from './courses.mjs?v=1';
import { addMinutes, readJournal, recordPlan, recordTrophies } from './journal.mjs?v=1';
import { startClock } from './clock.mjs?v=1';
import { changesBetween } from './levels.mjs?v=1';
import { findUpNext } from './next-lesson.mjs?v=1';
import { DUE_MARK, extraWords, levelLine, number, rod, xpWords } from './panels.mjs?v=1';
import { doneOn, makePlan } from './plan.mjs?v=1';
import { readProfile, saveProfile } from './profile.mjs?v=1';
import { readProgress, topicsOf } from './progress.mjs?v=1';
import { makePlayer } from './player.mjs?v=1';
import { makePracticePages } from './practice-pages.mjs?v=1';
import { mixedQuestions, oldMistakes } from './questions.mjs?v=1';
import { showBadge } from './reminders.mjs?v=1';
import { buildReviewQueue, dayKey } from './review.mjs?v=1';
import { drawCloseUp, mountRoom } from './room.mjs?v=1';
import { cardPath, doneHtml, stepHtml } from './session.mjs?v=1';
import { isShort } from './slate.mjs?v=9';
import { readStore, writeStore } from './store.mjs?v=1';
import { reached } from './trophies.mjs?v=1';
import { makeWelcome } from './welcome.mjs?v=1';
import { makeYouPages } from './you-pages.mjs?v=1';

const SESSION_KEY = 'codex-session'; // the day on which today's plan is being played
const SEEN_KEY = 'codex-room-seen'; // the level whose room the learner has seen
const MIXED = 5;
const WITH_VALUE = /^(quiz|card|welcome)-(.+)$/; // pages whose address says which quiz, lesson, or step

/**
 * `app` is what the two versions share: { state, go(href), reading(), playSfx, showToast, answered, rateLesson, saveReview, getFile, getDetails,
 * mountLabs(root), device(), chooseLook, setSound, saveBackup, loadBackup, openTools, handOver,
 * openPanel({ title, html }), closePanel(), isPublished(), openIngest(), openGenerate(category, idea), openNewCourse(category, idea) }.
 * The functions here that take a `host` get { redraw(selector, { keepPlace }), up(href), leaveLab() } of the version that is showing.
 */
export function createGuild(app) {
  const { state } = app;
  const selfTests = {}; // the text of each self-test that has an old mistake in it
  let step = null; // the part of today's plan that is on the page
  let news = { day: '', things: [] };
  let home = null; // { root, parts, showRoom } while the home page is showing

  /* ---------- Where the learner stands ---------- */

  async function findSelfTests() {
    for (const id of Object.keys(readJournal().missed)) {
      const path = id.slice(0, id.lastIndexOf(':'));
      if (!path.endsWith('.md') || path in selfTests) continue;
      const [category, slug, ...file] = path.split('/');
      selfTests[path] = await app.getFile(category, slug, file.join('/')).catch(() => '');
    }
  }

  function look() {
    const progress = readProgress(state.workspace);
    const { journal, profile, today, topics } = progress;
    const { due } = buildReviewQueue(topics, today);
    const mistakes = oldMistakes(journal, state.workspace, today, selfTests);
    const upNext = findUpNext(state.workspace);
    return { progress, due, mistakes, upNext, plan: makePlan({ journal, minutes: profile.minutes, due, mistakes, upNext, isShort, today }) };
  }

  const isPlaying = () => readStore(SESSION_KEY) === dayKey();

  /** Put what has been reached on the trophy shelf. What was there before the shelf goes on it quietly. */
  function award({ isOld = false } = {}) {
    const items = reached(readProgress(state.workspace));
    if (!items.length) return;
    recordTrophies(items.map(({ id }) => id), { isOld });
    if (isOld || isPlaying()) return; // the page at the end of the plan shows them
    app.playSfx('seal');
    app.showToast(`New ${items.length > 1 ? 'trophies' : 'trophy'}: ${items.map(({ name }) => name).join(', ')}`);
  }

  /** See whether today's plan is complete now, and bring what shows it up to date. */
  async function settle() {
    await findSelfTests();
    const { plan, progress } = look();
    if (plan.isDone && !doneOn(progress.journal, progress.today, 'plan').length) {
      const result = recordPlan();
      app.playSfx('seal');
      if (!isPlaying()) app.showToast(`Today’s plan is done${xpWords(result)}. ${extraWords(result)}`.trim());
    }
    award();
    drawBar();
    drawTopBar();
    refreshHome();
  }

  /* ---------- The home page ---------- */

  function homeParts() {
    const { plan, progress, upNext } = look();
    const { standing, today } = progress;
    const seen = readStore(SEEN_KEY);
    if (seen === null || standing.level > seen) {
      if (seen !== null) news = { day: today, things: changesBetween(seen, standing.level).things };
      writeStore(SEEN_KEY, standing.level);
    }
    const things = news.day === today ? news.things : [];
    return {
      head: homeHead(progress),
      room: roomPanel(progress, things),
      plan: progress.topics.length ? planSheet(plan, progress, { next: upNext, practice: '#/practice' }) : noCourses(),
      more: homeMore(progress, upNext),
      level: levelLine(standing),
      look: JSON.stringify(roomState(progress)),
      news: things.length,
    };
  }

  function homeHtml() {
    const parts = homeParts();
    return ['head', 'room', 'plan', 'more'].map((name) => `<div class="gh-part ${name === 'more' ? 'gh-more' : ''}" data-part="${name}">${parts[name]}</div>`).join('');
  }

  function setUpHome(root) {
    const parts = homeParts();
    const canvas = root.querySelector('[data-room]');
    home = { root, parts, showRoom: canvas && mountRoom(canvas, JSON.parse(parts.look)) };
  }

  /** Bring the home page up to date without disturbing what hasn't changed. */
  function refreshHome() {
    if (!home?.root.querySelector('[data-part="plan"]')) {
      home = null;
      return;
    }
    const parts = homeParts();
    const put = (name) => {
      if (parts[name] !== home.parts[name]) home.root.querySelector(`[data-part="${name}"]`).innerHTML = parts[name];
    };
    for (const name of ['head', 'plan', 'level', 'more']) put(name);
    if (parts.news !== home.parts.news) {
      put('room');
      home.showRoom = mountRoom(home.root.querySelector('[data-room]'), JSON.parse(parts.look));
    } else if (parts.look !== home.parts.look) home.showRoom?.(JSON.parse(parts.look));
    home.parts = parts;
  }

  /* ---------- The bar under a lesson ---------- */

  const bar = Object.assign(document.createElement('aside'), { className: 'gh-bar', hidden: true });
  bar.setAttribute('aria-label', 'Today’s plan');
  bar.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    app.playSfx('select');
    app.go(link.getAttribute('href'));
  });
  document.body.append(bar);

  function drawBar() {
    const html = app.reading({ outsideLabs: true }) && isPlaying() ? planBar(look().plan) : '';
    bar.hidden = !html;
    document.documentElement.classList.toggle('has-plan-bar', Boolean(html));
    if (bar.dataset.html === html) return;
    bar.dataset.html = html;
    bar.innerHTML = html;
  }

  /** The learner's level in the top bar of the computer version. */
  /** The mark on the way to Practice while lessons are due. The number on the app's icon goes along with it. */
  function dueMark() {
    const { due } = buildReviewQueue(topicsOf(state.workspace), dayKey());
    showBadge(due.length);
    return due.length ? DUE_MARK : '';
  }

  /** The computer's top bar: the level, and whether lessons wait to be reviewed. */
  function drawTopBar() {
    const { level, rank, into, need, share } = readProgress(state.workspace).standing;
    const chip = document.getElementById('level-chip');
    chip.innerHTML = `<span>Level ${level}</span>${rod(share)}`;
    chip.title = `${rank}, ${number(into)} of ${number(need)} XP to the next level`;
    chip.setAttribute('aria-label', `Level ${level}, ${chip.title}`);
    document.getElementById('nav-due').innerHTML = dueMark();
  }

  /* ---------- Playing the plan ---------- */

  function nextStep() {
    const { plan, due, mistakes } = look();
    const item = plan.items.find(({ isDone }) => !isDone);
    if (!item) return null;
    const next = { item, plan };
    if (item.kind === 'reviews') return { ...next, card: due[0], name: cardPath(due[0]) };
    if (item.kind === 'lesson') return { ...next, name: 'lesson' };
    const questions = item.kind === 'mixed' ? mixedQuestions(state.workspace, MIXED) : mistakes.slice(0, item.count - item.done);
    return { ...next, questions, name: questions.map(({ id }) => id).join() };
  }

  /* ---------- Pages ---------- */

  const player = makePlayer(app);
  const you = makeYouPages(app, { award, drawDue: dueMark });
  const welcome = makeWelcome(app, { award });
  const courses = makeCoursesPages(app);
  const practice = makePracticePages(app, { player, settle, selfTests, findSelfTests });

  const pages = {
    session: {
      tab: 'today',
      open: () => {
        step = null;
        player.reset();
        writeStore(SESSION_KEY, dayKey());
      },
      load: async () => {
        await findSelfTests();
        // A step stays on the page until the learner moves on. Only the lesson is read elsewhere.
        if (!step || step.item.kind === 'lesson') step = nextStep();
        if (!step) return { redirect: '#/done' };
        const isShown = Boolean(step.card) && player.isTurned(step.card);
        const html = stepHtml(step, step.plan, readProgress(state.workspace), { isShown });
        return { title: 'Today’s plan', up: '#/', html, signature: `${step.name} ${isShown}`, hasOwnTitle: true };
      },
      setUp: (root, host) => {
        const leave = () => {
          step = null;
          return host.redraw('h1');
        };
        if (step.card) player.showCard(root, step.card, leave);
        const questions = root.querySelector('[data-questions]');
        if (!questions) return;
        const isMixed = step.item.kind === 'mixed';
        player.ask(questions, step.questions, { kicker: isMixed ? 'From all your courses' : 'Once more', leave, onDone: isMixed ? practice.finishMixed : undefined });
      },
    },

    done: {
      tab: 'today',
      load: async () => {
        await settle();
        const { plan, progress } = look();
        const { journal, today } = progress;
        if (!journal.log.some(({ on }) => on === today) && !journal.days[today]?.min) return { redirect: '#/' };
        writeStore(SESSION_KEY, '');
        return { title: 'Today', up: '#/', html: doneHtml(progress, plan), hasOwnTitle: true, isQuiet: true };
      },
      setUp: (root) => {
        const canvas = root.querySelector('[data-unlock]');
        if (canvas) drawCloseUp(canvas, roomState(readProgress(state.workspace)), Number(canvas.dataset.unlock));
      },
    },

    ...practice.pages,
    ...you.pages,
    ...welcome.pages,
    ...courses.pages,
  };

  /* ---------- What each button does ---------- */

  const actions = {
    ...player.actions,
    ...you.actions,
    ...welcome.actions,
    ...courses.actions,
    minutes: (el, host) => {
      saveProfile({ minutes: Number(el.dataset.value) });
      app.playSfx('select');
      const chosen = `[data-act="minutes"][data-value="${el.dataset.value}"]`;
      refreshHome();
      if (!home) return host.redraw(chosen, { keepPlace: true });
      home.root.querySelector(chosen)?.focus({ preventScroll: true });
    },
    'start-plan': () => {
      app.playSfx('confirm');
      writeStore(SESSION_KEY, dayKey());
      const item = look().plan.items.find(({ isDone }) => !isDone);
      app.go(item?.kind === 'lesson' ? lessonHref(item.topic, item.lesson) : '#/session');
    },
  };

  startClock({
    where: app.reading,
    count: (minutes, key) => {
      addMinutes(minutes, key);
      settle();
    },
  });

  award({ isOld: true });
  // Whoever has studied here before needs no welcome.
  const { lessons, journal } = readProgress(state.workspace);
  if (lessons.done || journal.log.length) saveProfile({ welcomed: true });

  /** A page by its address, and what the address says after the page's name. */
  const find = (address) => {
    const [, name = address, value = ''] = decodeURIComponent(address).match(WITH_VALUE) || [];
    return [Object.hasOwn(pages, name) ? pages[name] : null, value];
  };

  return {
    has: (address) => Boolean(find(address)[0]),
    /** Which of the four tabs a page belongs to. */
    tabOf: (address) => find(address)[0]?.tab,
    /** Whether labs open right on the page, each at an address of its own. */
    hasRooms: (address) => Boolean(find(address)[0]?.hasRooms),
    lessonOfLab: practice.lessonOfLab,
    /** The learner goes to a page, so it starts afresh. Drawing it again later doesn't do that. */
    open: (address) => find(address)[0].open?.(),
    load: (address) => {
      const [page, value] = find(address);
      return page.load(value);
    },
    setUp: (address, root, host) => find(address)[0].setUp?.(root, host),
    /** Being back at the home page is a break from playing the plan. */
    openHome: async () => {
      writeStore(SESSION_KEY, '');
      await findSelfTests();
    },
    homeHtml,
    setUpHome,
    isPlaying,
    settle,
    drawBar,
    drawTopBar,
    dueMark,
    /** Someone new is shown around before they see the home page. */
    needsWelcome: () => !readProfile().welcomed,
    explainAi: courses.explainAi,
    hasAction: (name) => Object.hasOwn(actions, name),
    act: (name, el, host) => actions[name](el, host),
  };
}
