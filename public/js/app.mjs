import { api } from './api.mjs?v=12';
import { handOver, lastBackup, makeBackup, parseBackup, pickFile, restoreBackup, saveBackupFile } from './backup.mjs?v=1';
import { saveLastVisited } from './next-lesson.mjs?v=1';
import { isDue, lessonKey, recordAnswer, recordLab, recordLesson, recordNote, recordReview, syncJournal, takeBackLesson } from './journal.mjs?v=1';
import { getCompletedLabs } from './lab-log.mjs?v=3';
import { cornerButton, extraWords, ownXp, plural, xpWords } from './panels.mjs?v=1';
import { courseFront, howItWorks, lessonCard, numberStops } from './course-form.mjs?v=12';
import { readingMinutes, renderMarkdown } from './markdown.mjs?v=25';
import { pxGemForLevel, pxIcon, pxStatusIcon, replaceNativeEmojis } from './pixel-icons.mjs';
import { canTouch, feel as playSfx, isSoundOn, isTouchOn, setSound as saveSound } from './feel.mjs?v=1';
import { createGuild } from './guild.mjs?v=1';
import { LAB_NAMES, mountSandboxes } from './sandboxes.mjs?v=25';
import { openForVisitors, visit } from './lab-room.mjs?v=6';
import { isHomeScreenApp, openUpdate, startOfflineCopy } from './offline.mjs?v=1';
import { plainSubject } from './phone-parts.mjs?v=7';
import { createPhoneUi } from './phone.mjs?v=18';
import { chooseScheme, initThemeControls, readStoredScheme } from './theme.mjs?v=3';
import {
  bindReaderKeys,
  bindTypeScaleControls,
  initTypeScale,
  mountPartsList,
  mountReader,
  restoreReadingPosition,
  unmountReader,
} from './reader.mjs?v=13';
import { partsSidebar } from './parts.mjs?v=5';
import { mountQuestions } from './quiz.mjs?v=14';
import { isShort, minutesOf, sizeOf, unitOf } from './slate.mjs?v=9';
import { renderModelAnswer, renderRatings } from './recall-card.mjs?v=16';
import { isBadgeOn } from './reminders.mjs?v=1';
import { dayKey, describeDay, firstReview, rateReview, reviewDay } from './review.mjs?v=1';

const TOME_COLORS = [
  'oklch(34% 0.1 26)',   // Crimson leather
  'oklch(33% 0.08 150)', // Forest moss
  'oklch(33% 0.085 250)',// Midnight cobalt
  'oklch(38% 0.095 72)', // Burnished ochre
];

const state = {
  workspace: { categories: [], stats: { categories: 0, topics: 0, lessons: 0, completedLessons: 0, totalNotes: 0, levelBreakdown: {} }, recentNotes: [] },
  openLab: null, // the number of the lab whose room is open
  selectedCategoryFilter: 'all',
  selectedCategory: null,
  selectedTopic: null,
  topicDetail: null,
  activeView: 'home', // 'home' | 'guild' | 'syllabus' | 'lesson' | 'file'
  guildPage: '', // which of the learner's own pages is open
  activeLessonNumber: 1,
  activeFilePath: null,
  answerRevealed: false,
  searchQuery: '',
  shelfCollapsed: true,
  sidebarCollapsed: false,
  focusMode: false,
  topbarLocked: true,
  offline: null, // on the published site: { short, text, isHomeScreenApp }
  settings: { hasGeminiKey: false, model: 'gemini-2.5-flash' },
};

const els = {
  tavernApp: document.getElementById('tavern-app'),
  bookshelfSection: document.getElementById('bookshelf-section'),
  nav: document.getElementById('main-nav'),
  levelChip: document.getElementById('level-chip'),
  toggleShelfBtn: document.getElementById('btn-toggle-shelf'),
  lockTopbarBtn: document.getElementById('btn-lock-topbar'),
  topbarLockIcon: document.getElementById('topbar-lock-icon'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxCaption: document.getElementById('lightbox-caption'),
  realmPills: document.getElementById('realm-pills'),
  bookshelfRow: document.getElementById('bookshelf-row'),
  folderSearch: document.getElementById('folder-search'),
  main: document.getElementById('main-content'),
  syncStatus: document.getElementById('sync-status'),
  sfxBtn: document.getElementById('btn-sfx-toggle'),
  sfxIconSlot: document.getElementById('sfx-icon-slot'),
  sfxLabel: document.getElementById('sfx-label'),
  toastRegion: document.getElementById('toast-region'),
  ingestRaw: document.getElementById('ingest-raw'),
  ingestDetect: document.getElementById('ingest-detect-banner'),
  ingestCat: document.getElementById('ingest-category'),
  ingestTopic: document.getElementById('ingest-topic'),
  genKeyStatus: document.getElementById('gen-key-status'),
  settingsKeyHint: document.getElementById('settings-key-hint'),
  settingsModel: document.getElementById('settings-model'),
};

const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Phones get their own screens (phone.mjs). The page's head decides this before anything is drawn. */
const isPhone = () => document.documentElement.dataset.ui === 'phone';
let phone = null;
let guild = null;

let historyFromPop = false;
const places = new Map(); // how far down each step in the browser's history was when it was left
let step = ''; // the one the learner is on. history.state holds it.
let placeToReturnTo = 0;
let flushRecall = null;
let renderedLesson = null;
let renderedFileSignature = null;

async function flushPendingRecall() {
  const fn = flushRecall;
  flushRecall = null;
  if (fn) await fn();
}

/** Get the library, and bring the journal up to date with it. */
async function fetchWorkspace() {
  const workspace = await api.getWorkspace();
  syncJournal(workspace, [...getCompletedLabs()].filter((id) => LAB_NAMES.includes(id)));
  return workspace;
}

/** Say that something was saved, what it earned, and what follows from it. */
function toastEarned(text, result, then = '') {
  showToast([`${text}${xpWords(result)}`, then, extraWords(result)].filter(Boolean).join('. '));
}

/** For steps that don't speak of their XP themselves. Only a kept week or a new level is worth a message. */
function cheer(result) {
  const extra = extraWords(result);
  if (!extra) return;
  playSfx('seal');
  if (!guild.isPlaying()) showToast(extra); // the page at the end of the plan says it
}

/**
 * Save a notes field as the learner types, and flush it before the view changes. `key` is the lesson the note is about.
 * Returns the save function for an explicit save button.
 */
function bindNoteAutosave({ input, status, key, save, retryHint, failedToast, savedToast, clearedToast }) {
  if (!input) return async () => {};
  let timer = null;
  let lastSaved = input.value;
  let awarded = Boolean(lastSaved.trim());
  let queue = Promise.resolve();

  const setStatus = (text) => {
    if (status) status.textContent = text;
  };
  const showSavedState = () => {
    setStatus(input.value === lastSaved && lastSaved.trim() ? 'Saved' : 'Unsaved');
  };

  const persist = async (announce) => {
    clearTimeout(timer);
    const text = input.value;
    if (!announce && text === lastSaved) {
      showSavedState();
      return;
    }
    setStatus('Saving…');
    try {
      await save(text);
      lastSaved = text;
      if (text.trim() && !awarded) {
        cheer(recordNote(key));
        guild.settle();
        awarded = true;
      }
      showSavedState();
      if (announce) {
        playSfx('confirm');
        showToast(text.trim() ? savedToast : clearedToast);
      }
    } catch (err) {
      setStatus(retryHint);
      if (announce) showToast(err.message || failedToast);
    }
  };

  // One save at a time, so an older save can never land on top of a newer one.
  const queueSave = ({ announce = false } = {}) => {
    queue = queue.then(() => persist(announce));
    return queue;
  };

  input.addEventListener('input', () => {
    setStatus('Unsaved');
    clearTimeout(timer);
    timer = setTimeout(queueSave, 700);
  });
  flushRecall = () => queueSave();
  return queueSave;
}

/** Start a newly opened view at its top, or where it was left when the learner comes back to it. */
function placeNewView(isNewView) {
  if (isNewView) window.scrollTo({ top: placeToReturnTo, behavior: 'auto' });
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  // An open dialog covers the rest of the page, so on a phone the message goes inside it.
  const dialog = isPhone() && [...document.querySelectorAll('dialog[open]')].at(-1);
  if (dialog) {
    toast.setAttribute('role', 'status');
    dialog.append(toast);
  } else {
    els.toastRegion.replaceChildren(toast);
  }
  setTimeout(() => toast.remove(), 3200);
}

function syncTopbarLockUi() {
  els.tavernApp?.classList.toggle('is-topbar-locked', state.topbarLocked);
  if (els.lockTopbarBtn) {
    els.lockTopbarBtn.setAttribute('aria-pressed', String(state.topbarLocked));
    els.lockTopbarBtn.title = state.topbarLocked
      ? 'Topbar locked while scrolling (click to unlock)'
      : 'Topbar unlocked (click to lock while scrolling)';
  }
  if (els.topbarLockIcon) {
    els.topbarLockIcon.innerHTML = pxIcon(state.topbarLocked ? 'lock' : 'unlock');
  }
}

function syncSfxUi() {
  els.sfxBtn.setAttribute('aria-pressed', String(isSoundOn()));
  els.sfxIconSlot.innerHTML = pxIcon(isSoundOn() ? 'sound-on' : 'sound-off');
  els.sfxLabel.textContent = isSoundOn() ? 'SFX' : 'MUTE';
}

function setSound(isOn) {
  saveSound(isOn);
  syncSfxUi();
  if (isOn) playSfx('confirm');
}

function syncShelfUi() {
  els.bookshelfSection.classList.toggle('is-collapsed', state.shelfCollapsed);
  els.toggleShelfBtn.setAttribute('aria-expanded', String(!state.shelfCollapsed));
  els.toggleShelfBtn.setAttribute('aria-pressed', String(!state.shelfCollapsed));
  const isHome = state.activeView === 'home';
  els.tavernApp?.classList.toggle('is-reader-view', !isHome && state.activeView !== 'guild');
  const tab = isHome ? 'today' : state.activeView === 'guild' ? guild.tabOf(state.guildPage) : 'courses';
  for (const link of els.nav.children) {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function openDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && !dialog.open) dialog.showModal();
}

function closeDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && dialog.open) dialog.close();
}

function setupDialogFallbacks() {
  for (const btn of document.querySelectorAll('[data-close-dialog]')) {
    btn.addEventListener('click', () => closeDialog(btn.dataset.closeDialog));
  }
  for (const dialog of document.querySelectorAll('dialog.atelier-dialog')) {
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) dialog.close();
      });
    }
  }
}

function currentHash() {
  return location.hash && location.hash !== '#' ? location.hash : '#/';
}

/** The address of a course, or of a lesson or file in it. `lab` is the number of the lab whose room is open. */
function addressOf(category, topic, view, target, lab = null) {
  const course = `#/${category}/${topic}`;
  const room = lab === null ? '' : `/lab/${lab + 1}`;
  if (view === 'lesson' && target) return `${course}/lesson/${target}${room}`;
  if (view === 'file' && target) return `${course}/file/${encodeURIComponent(target)}${room}`;
  return course;
}

/** Go on to an address, as a new step in the history or in place of this one. */
function setAddress(hash, { replace = false } = {}) {
  if (!replace) places.set(step, window.scrollY);
  if (!replace || !step) step = crypto.randomUUID();
  history[replace ? 'replaceState' : 'pushState']({ step }, '', hash);
}

/** Note the step that the browser went to by itself. Returns whether the learner has been on it before. */
function noteStep() {
  places.set(step, window.scrollY);
  const known = history.state?.step;
  step = known || crypto.randomUUID();
  if (!known) history.replaceState({ step }, '');
  return Boolean(known);
}

function updateHash({ replace = historyFromPop } = {}) {
  const { selectedCategory, selectedTopic, activeView, guildPage } = state;
  const target = activeView === 'lesson' ? state.activeLessonNumber : state.activeFilePath;
  const ownPage = activeView === 'guild' ? `#/${guildPage}${state.openLab === null ? '' : `/lab/${state.openLab + 1}`}` : '#/';
  const hash = selectedCategory && selectedTopic ? addressOf(selectedCategory, selectedTopic, activeView, target, state.openLab) : ownPage;
  if (currentHash() === hash) return;
  setAddress(hash, { replace });
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  if (!raw) return null;
  const [, page, room] = raw.match(/^([^/]+)(?:\/lab\/(\d+))?$/) || [];
  if (page) return guild.has(page) ? { view: 'guild', page, lab: room ? Number(room) - 1 : null } : null;
  const parts = raw.split('/');
  const category = decodeURIComponent(parts[0]);
  const topic = decodeURIComponent(parts[1]);
  const lab = parts[4] === 'lab' ? Number(parts[5]) - 1 : null;
  if (parts[2] === 'lesson' && parts[3]) {
    return { category, topic, view: 'lesson', lessonNumber: Number.parseInt(parts[3], 10), lab };
  }
  if (parts[2] === 'file' && parts[3] && lab !== null) {
    return { category, topic, view: 'file', filePath: decodeURIComponent(parts[3]), lab };
  }
  if (parts[2] === 'file' && parts[3]) {
    return { category, topic, view: 'file', filePath: decodeURIComponent(parts.slice(3).join('/')) };
  }
  return { category, topic, view: 'syllabus' };
}

/** Whether an address names the lesson or page that is already open, whatever lab it asks for. */
function isShowing(route) {
  if (route.view === 'guild') return state.activeView === 'guild' && state.guildPage === route.page && guild.hasRooms(route.page);
  const target = route.view === 'lesson' ? state.activeLessonNumber : state.activeFilePath;
  return (
    route.view !== 'syllabus' &&
    route.view === state.activeView &&
    route.category === state.selectedCategory &&
    route.topic === state.selectedTopic &&
    (route.lessonNumber || route.filePath) === target
  );
}

/** Whether the learner walked into the open lab from its lesson, so that Back leads out of it. */
let cameThroughDoor = false;

function goToLab(lab) {
  cameThroughDoor = lab !== null && state.openLab === null;
  state.openLab = lab;
  visit(els.main, lab);
  guild.drawBar();
}

/** Leave a lab for the page its door is on. */
function leaveLab() {
  if (cameThroughDoor) {
    history.back();
    return;
  }
  goToLab(null);
  updateHash({ replace: true });
}

/**
 * Seal or reopen a scroll. Sealing one books its first review for the next day.
 * Resolves to { review, result }: its review, if it has one, and what the journal made of it.
 */
async function saveLessonSealed(detail, lessonNumber, sealed) {
  const lesson = detail.lessons.find((l) => l.number === lessonNumber);
  let review = lesson?.review?.ratedOn ? lesson.review : null;
  if (sealed && lesson?.hasContent && !review) {
    // Booked before sealing, so the redraw that sealing triggers already shows it.
    // If booking fails, the sealed scroll still turns up in today's reviews.
    const first = firstReview(dayKey());
    review = await api.saveReview(detail.category, detail.slug, lessonNumber, first).then(() => first, () => null);
  }
  // Written down before sealing, because the redraw that sealing triggers reads the journal.
  const result = sealed ? recordLesson(detail.category, detail.slug, lessonNumber) : null;
  try {
    await api.setLessonStatus(detail.category, detail.slug, lessonNumber, sealed);
  } catch (err) {
    if (sealed) takeBackLesson(detail.category, detail.slug, lessonNumber);
    throw err;
  }
  if (!sealed) takeBackLesson(detail.category, detail.slug, lessonNumber);
  playSfx(sealed ? 'seal' : 'select');
  await guild.settle();
  return { review, result };
}

/** Write down an answer to a quiz question. Returns the XP it earned. */
function answered(question, isRight) {
  const result = recordAnswer(question, isRight);
  cheer(result);
  guild.settle();
  return ownXp(result);
}

/** What a quiz does with its answers, for a lesson or for a page of questions. `lesson.number` says which. */
function quizFor(detail, lesson, { onSaved = () => {}, next = null } = {}) {
  const key = lessonKey(detail.category, detail.slug, lesson.number);
  let earned = 0;
  return {
    key,
    playSfx,
    onAnswer: (isRight, index) => {
      earned += answered(`${key}:${index}`, isRight);
    },
    onDone: async ({ rating, missed }) => {
      const xp = earned ? `Right answers earned ${earned} XP.` : '';
      if (!lesson.quiz) return xp;
      const text = await trackReviewSave(rateLesson(detail.category, detail.slug, lesson, rating, missed));
      if (text) onSaved();
      return `${text} ${xp}`.trim();
    },
    next,
  };
}

async function setLessonSealed(detail, lessonNumber, sealed) {
  let saved;
  try {
    saved = await saveLessonSealed(detail, lessonNumber, sealed);
  } catch (err) {
    showToast(err.message || 'Could not save that');
    return;
  }
  const { review, result } = saved;
  const name = `${unitOf(detail)} ${lessonNumber}`;
  if (sealed) toastEarned(`${name} sealed`, result, review && !review.ratedOn ? 'First review tomorrow' : '');
  else showToast(`${name} reopened`);
  await reloadCurrentTopic();
}

/** Settles once every review given on the home page is saved. Replaced each time a new one starts. */
let reviewSaves = Promise.resolve();

function trackReviewSave(save) {
  reviewSaves = Promise.allSettled([reviewSaves, save]);
  return save;
}

/**
 * Record how well the learner remembered a scroll and book its next review. `missed` lists the quiz questions to bring back.
 * Resolves to a sentence about when that is, or to nothing if it didn't save. A quiz shows the sentence itself.
 */
async function rateLesson(category, topic, lesson, rating, missed = null) {
  const today = dayKey();
  const review = { ...rateReview(lesson.review, rating, today), ...(missed?.length && { missed }) };
  try {
    await api.saveReview(category, topic, lesson.number, review);
  } catch (err) {
    showToast(err.message || 'Could not save your review');
    return '';
  }
  const result = recordReview(lessonKey(category, topic, lesson.number), { rating, wasDue: isDue(lesson, today) });
  lesson.review = review;
  playSfx(rating === 'solid' ? 'seal' : 'confirm');
  const text = `It comes back ${describeDay(review.due, today)}`;
  if (!missed) toastEarned(text, result);
  else cheer(result);
  guild.settle();
  return `${text}${xpWords(result)}.`;
}

function renderBookshelf() {
  guild.drawTopBar();
  syncShelfUi();
  const categories = state.workspace.categories || [];
  const query = state.searchQuery.trim().toLowerCase();

  const pillsHtml = [
    `<button type="button" class="realm-pill" data-realm="all" aria-pressed="${state.selectedCategoryFilter === 'all'}">All Shelves (${state.workspace.stats.topics})</button>`,
    ...categories.map(
      (cat) =>
        `<button type="button" class="realm-pill" data-realm="${escapeHtml(cat.slug)}" aria-pressed="${state.selectedCategoryFilter === cat.slug}">${escapeHtml(cat.label)} (${cat.topics.length})</button>`
    ),
  ].join('');
  els.realmPills.innerHTML = pillsHtml;

  for (const pill of els.realmPills.querySelectorAll('[data-realm]')) {
    pill.addEventListener('click', () => {
      playSfx('select');
      state.selectedCategoryFilter = pill.dataset.realm;
      renderBookshelf();
    });
  }

  const visibleTopics = categories
    .filter((cat) => state.selectedCategoryFilter === 'all' || cat.slug === state.selectedCategoryFilter)
    .flatMap((cat) => cat.topics)
    .filter((t) => {
      if (!query) return true;
      if (t.title.toLowerCase().includes(query) || t.categoryLabel.toLowerCase().includes(query)) return true;
      return t.lessons.some((l) => l.title.toLowerCase().includes(query));
    });

  if (visibleTopics.length === 0) {
    els.bookshelfRow.innerHTML = `<p style="color:var(--ink-timber-muted);margin:0;">No course here matches.</p>`;
    return;
  }

  els.bookshelfRow.innerHTML = visibleTopics
    .map((t, idx) => {
      const isSelected = state.selectedCategory === t.category && state.selectedTopic === t.slug;
      return `
        <button
          type="button"
          class="tome-btn ${isShort(t) ? 'is-slate' : ''}"
          style="--tome-color: ${TOME_COLORS[idx % TOME_COLORS.length]}"
          data-open-tome="${escapeHtml(t.category)}/${escapeHtml(t.slug)}"
          ${isSelected ? 'aria-current="true"' : ''}
        >
          <span class="tome-cat">${escapeHtml(t.categoryLabel)}</span>
          <span class="tome-name">${escapeHtml(t.title)}</span>
          <span class="tome-meta">${pxGemForLevel(t.familiarity.key)} ${t.progress.completed}/${t.progress.total} ${isShort(t) ? 'Lessons' : 'Scrolls'}</span>
        </button>
      `;
    })
    .join('');

  for (const btn of els.bookshelfRow.querySelectorAll('[data-open-tome]')) {
    btn.addEventListener('click', () => {
      playSfx('select');
      const [cat, slug] = btn.dataset.openTome.split('/');
      selectTopicSmart(cat, slug);
    });
  }
}

function wireCommonStageControls(detail) {
  // Wire copy code buttons
  for (const copyBtn of els.main.querySelectorAll('[data-copy-target]')) {
    copyBtn.addEventListener('click', async () => {
      const codeEl = document.getElementById(copyBtn.dataset.copyTarget);
      if (!codeEl) return;
      try {
        await navigator.clipboard.writeText(codeEl.textContent || '');
        playSfx('confirm');
        const labelSpan = copyBtn.querySelector('span');
        if (labelSpan) labelSpan.textContent = 'COPIED';
        showToast('Code snippet copied to clipboard');
        setTimeout(() => {
          if (labelSpan) labelSpan.textContent = 'COPY';
        }, 1600);
      } catch {
        showToast('Clipboard copy failed');
      }
    });
  }

  // Wire desktop distraction-free Focus Mode toggle & Syllabus Sidebar collapse/expand
  const syncSpreadSidebarUi = () => {
    const spread = els.main.querySelector('.grimoire-spread');
    spread?.classList.toggle('is-sidebar-collapsed', state.sidebarCollapsed);
    spread?.classList.toggle('is-focus-mode', state.focusMode);
    els.tavernApp?.classList.toggle('is-focus-mode', state.focusMode);
    const expandBtn = document.getElementById('btn-expand-sidebar');
    if (expandBtn) expandBtn.hidden = !state.sidebarCollapsed && !state.focusMode;
    if (expandBtn) expandBtn.querySelector('span').textContent = state.focusMode ? 'Show Panels' : 'Show Chapters Sidebar';
    document.getElementById('btn-toggle-focus')?.setAttribute('aria-pressed', String(state.focusMode));
  };

  document.getElementById('btn-collapse-sidebar')?.addEventListener('click', () => {
    playSfx('select');
    state.sidebarCollapsed = true;
    syncSpreadSidebarUi();
  });

  document.getElementById('btn-expand-sidebar')?.addEventListener('click', () => {
    playSfx('select');
    state.sidebarCollapsed = false;
    state.focusMode = false;
    syncSpreadSidebarUi();
  });

  document.getElementById('btn-toggle-focus')?.addEventListener('click', () => {
    playSfx('select');
    state.focusMode = !state.focusMode;
    if (!state.focusMode) state.sidebarCollapsed = false;
    syncSpreadSidebarUi();
  });

  // Wire Visual Compare toggles if present in custom markdown
  for (const fig of els.main.querySelectorAll('[data-vtoggle]')) {
    const panesWrap = fig.querySelector('.visual-toggle-panes');
    const panes = Array.from(fig.querySelectorAll('[data-vtoggle-pane]'));
    const btns = Array.from(fig.querySelectorAll('[data-vtoggle-btn]'));
    for (const btn of btns) {
      btn.addEventListener('click', () => {
        playSfx('select');
        const mode = btn.dataset.vtoggleBtn;
        panesWrap.dataset.mode = mode;
        for (const b of btns) b.setAttribute('aria-pressed', String(b === btn));
        for (const pane of panes) {
          pane.hidden = mode !== 'both' && pane.dataset.vtogglePane !== mode;
        }
      });
    }
  }

  // Wire tap-to-inspect image lightbox for Wikimedia & custom lesson diagrams
  for (const img of els.main.querySelectorAll('.lesson-visual-img')) {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.title = 'Tap to expand diagram';
    const openLightbox = () => {
      if (!els.lightboxImg) return;
      playSfx('select');
      els.lightboxImg.hidden = false;
      els.lightboxImg.src = img.currentSrc || img.src;
      els.lightboxImg.alt = img.alt || 'Expanded lesson diagram';
      els.lightboxImg.classList.remove('is-zoomed');
      if (els.lightboxCaption) els.lightboxCaption.textContent = img.alt || 'Diagram Preview';
      openDialog('modal-image-lightbox');
    };
    img.addEventListener('click', openLightbox);
    img.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox();
      }
    });
  }

  mountLabs(els.main);

  // Wire direct Quest Log pixel checkboxes
  if (!isPhone()) {
    const target = state.activeView === 'lesson' ? state.activeLessonNumber : state.activeFilePath;
    openForVisitors(els.main, {
      hrefOf: (lab) => addressOf(state.selectedCategory, state.selectedTopic, state.activeView, target, lab),
      leave: leaveLab,
    });
    visit(els.main, state.openLab);
  }

  for (const chk of els.main.querySelectorAll('[data-quest-check]')) {
    chk.addEventListener('change', () => setLessonSealed(detail, Number(chk.dataset.questCheck), chk.checked));
  }
}

/** Hang the doors of the labs in `root`. Finishing one counts wherever it was entered. */
function mountLabs(root) {
  mountSandboxes(root, { playSfx, onLabCompleted: (id) => (cheer(recordLab(id)), guild.settle()) });
}

function renderGrimoireSpread(detail, { rightPageHtml, marginPageHtml = '', partsHtml = '' }) {
  document.title = `${detail.title} | Alchemist's Codex`;
  const nextUnread = detail.lessons.find((l) => !l.completed) || detail.lessons[0];

  const questItems = detail.lessons
    .map((l) => {
      const isCurrent = state.activeView === 'lesson' && state.activeLessonNumber === l.number;
      const chkId = `quest-chk-${l.number}`;
      return `
        <li class="quest-row">
          <label class="quest-check-wrap" for="${chkId}" title="Toggle Chapter ${l.number} completion">
            <input
              id="${chkId}"
              type="checkbox"
              class="px-checkbox"
              data-quest-check="${l.number}"
              ${l.completed ? 'checked' : ''}
              aria-label="Mark Chapter ${l.number} (${escapeHtml(l.title)}) complete"
            >
          </label>
          <button
            type="button"
            class="quest-item-btn ${l.completed ? 'is-done-title' : ''}"
            data-jump-lesson="${l.number}"
            ${isCurrent ? 'aria-current="step"' : ''}
          >
            <span>Ch.${l.number} — ${escapeHtml(l.title)}</span>
            ${pxGemForLevel(l.level?.key)}
          </button>
        </li>
      `;
    })
    .join('');

  const isMobileViewport = window.matchMedia('(max-width: 900px)').matches;
  const activeChapterBadge =
    state.activeView === 'lesson' && state.activeLessonNumber
      ? `Ch.${state.activeLessonNumber} of ${detail.progress.total}`
      : `${detail.progress.completed}/${detail.progress.total} sealed`;

  els.tavernApp?.classList.toggle('is-focus-mode', state.focusMode);
  const hasScroll = rightPageHtml.includes('parchment-scroll');

  els.main.innerHTML = `
    <div class="grimoire-spread ${isShort(detail) ? 'is-slate' : ''} ${marginPageHtml ? 'has-margin' : ''} ${state.sidebarCollapsed ? 'is-sidebar-collapsed' : ''} ${state.focusMode ? 'is-focus-mode' : ''}">
      <aside class="grimoire-left-page" aria-label="Course syllabus and chapters">
        <div class="left-header-block">
          <div class="sidebar-title-row">
            <h1 class="page-heading">${escapeHtml(detail.title)}</h1>
            <button type="button" class="sidebar-toggle-btn" id="btn-collapse-sidebar" aria-label="Collapse syllabus sidebar" title="Collapse sidebar">
              ${pxIcon('sidebar-hide')}
            </button>
          </div>
          <div class="left-meta-row">
            <span class="badge">${pxGemForLevel(detail.familiarity.key)} ${escapeHtml(detail.familiarity.label)}</span>
            <span>${detail.progress.completed}/${detail.progress.total} sealed (${detail.progress.percent}%)</span>
          </div>
        </div>

        <div class="view-tabs" role="tablist" aria-label="Tome sections">
          <button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'syllabus'}" data-tab="syllabus">
            Syllabus
          </button>
          ${
            nextUnread
              ? `<button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'lesson'}" data-tab="lesson">
                   ${pxIcon('scroll')} ${unitOf(detail)} ${state.activeView === 'lesson' && state.activeLessonNumber ? state.activeLessonNumber : nextUnread.number}
                 </button>`
              : ''
          }
          <button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'file' && state.activeFilePath?.startsWith('capstone/')}" data-tab="capstone">
            ${isShort(detail) && detail.form.ending ? escapeHtml(detail.form.ending.name) : `Capstone (${detail.capstone.length})`}
          </button>
          ${
            isShort(detail) && !detail.references.length
              ? ''
              : `<button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'file' && state.activeFilePath?.startsWith('references/')}" data-tab="references">
                   Refs (${detail.references.length})
                 </button>`
          }
        </div>

        <details class="quest-drawer" ${isMobileViewport ? '' : 'open'}>
          <summary class="quest-drawer-summary">
            <span>${pxIcon('books')} Chapters (${escapeHtml(activeChapterBadge)})</span>
            <span class="quest-drawer-caret" aria-hidden="true">▾</span>
          </summary>
          <div class="quest-drawer-body">
            <ul class="quest-list" aria-label="Lesson chapters">
              ${questItems || '<li class="field-hint">No chapters yet — paste or generate a syllabus.</li>'}
            </ul>
          </div>
        </details>
      </aside>

      ${partsHtml ? `<div class="grimoire-stage">${partsHtml}` : ''}
      <section class="grimoire-right-page ${hasScroll ? 'has-scroll' : ''}" aria-label="Active grimoire page">
        <div class="stage-restore-bar" id="btn-expand-sidebar-wrap">
          <button type="button" class="btn btn-parchment sidebar-restore-btn" id="btn-expand-sidebar" ${state.sidebarCollapsed || state.focusMode ? '' : 'hidden'}>
            ${pxIcon('sidebar-show')} <span>${state.focusMode ? 'Show Panels' : 'Show Chapters Sidebar'}</span>
          </button>
        </div>
        ${rightPageHtml}
      </section>
      ${partsHtml ? '</div>' : ''}

      ${
        marginPageHtml
          ? `<aside class="grimoire-margin-page" aria-label="What comes next">${marginPageHtml}</aside>`
          : ''
      }
    </div>
  `;

  for (const btn of els.main.querySelectorAll('[data-jump-lesson]')) {
    btn.addEventListener('click', () => {
      playSfx('select');
      selectLesson(detail.category, detail.slug, Number(btn.dataset.jumpLesson));
    });
  }

  for (const tab of els.main.querySelectorAll('[data-tab]')) {
    tab.addEventListener('click', () => {
      playSfx('select');
      const target = tab.dataset.tab;
      if (target === 'syllabus') selectTopic(detail.category, detail.slug, 'syllabus');
      else if (target === 'lesson') selectLesson(detail.category, detail.slug, state.activeLessonNumber || nextUnread?.number || 1);
      else if (target === 'capstone') {
        if (detail.capstone[0]) selectTopicFile(detail.category, detail.slug, detail.capstone[0].filePath);
        else renderCapstoneEmptyView(detail);
      } else if (target === 'references') {
        if (detail.references[0]) selectTopicFile(detail.category, detail.slug, detail.references[0].filePath);
        else renderReferencesEmptyView(detail);
      }
    });
  }

  wireCommonStageControls(detail);
}

function renderSyllabusView(detail) {
  const rows = detail.lessons
    .map(
      (l) => `
      <tr>
        <td data-label="#">${l.number}</td>
        <td data-label="Chapter">
          <button type="button" class="syllabus-row-btn" data-open-lesson="${l.number}">
            ${escapeHtml(l.title)}
          </button>
        </td>
        <td data-label="Covers">${escapeHtml(l.covers)}</td>
        <td data-label="Level"><span class="badge">${pxGemForLevel(l.level?.key)} ${escapeHtml(l.level.label)}</span></td>
        <td data-label="Seal">
          <button type="button" class="btn ${l.completed ? 'btn-moss' : 'btn-parchment'}" data-toggle-status="${l.number}" data-done="${l.completed}">
            ${pxStatusIcon(l.completed)} ${l.completed ? 'Sealed' : 'Mark'}
          </button>
        </td>
      </tr>
    `
    )
    .join('');

  const linkTo = ({ lesson, filePath }) => {
    const [view, target] = lesson ? ['lesson', lesson.number] : ['file', filePath];
    return `href="${escapeHtml(addressOf(detail.category, detail.slug, view, target))}"`;
  };
  const rightPageHtml = detail.form
    ? courseFront(
        detail,
        linkTo,
        `<h2 class="page-heading">${escapeHtml(detail.title)}</h2>${isShort(detail) && detail.lessons.length ? `<p class="slate-facts">${sizeOf(detail.lessons.length, minutesOf(detail.form))}</p>` : ''}`
      )
    : detail.lessons.length
    ? `
      <h2 class="page-heading">Living Syllabus</h2>
      ${detail.scopeNote ? `<p class="dialog-lead" style="margin-bottom:12px;">${replaceNativeEmojis(escapeHtml(detail.scopeNote))}</p>` : ''}
      <div class="table-scroll syllabus-table-wrap">
        <table class="atelier-table syllabus-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Chapter</th>
              <th scope="col">Covers</th>
              <th scope="col">Level</th>
              <th scope="col">Seal</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `
    : `
      <div class="prose">
        <h2>No lessons yet</h2>
        <p>Paste an outline or a lesson from an AI chat, or have an outline written for you.</p>
        <div class="riddle-actions" style="justify-content:flex-start;">
          <button type="button" class="btn btn-crimson" id="btn-empty-paste">Paste from an AI chat</button>
          <button type="button" class="btn btn-brass" id="btn-empty-generate">Generate with AI</button>
        </div>
      </div>
    `;

  const nextUnread = detail.lessons.find((l) => !l.completed) || detail.lessons[0];
  const marginPageHtml = `
    <section class="sage-riddle" aria-labelledby="syllabus-next-heading">
      <h2 id="syllabus-next-heading">${isShort(detail) ? 'Next Lesson' : 'Next Unsealed Scroll'}</h2>
      <p style="margin:0 0 12px;">${nextUnread ? `<strong>Ch.${nextUnread.number} — ${escapeHtml(nextUnread.title)}</strong>: ${escapeHtml(nextUnread.covers)}` : `No ${isShort(detail) ? 'lessons' : 'scrolls'} yet.`}</p>
      ${
        nextUnread
          ? `<button type="button" class="btn btn-crimson" data-open-lesson="${nextUnread.number}">${pxIcon('scroll')} Open ${unitOf(detail)} ${nextUnread.number}</button>`
          : ''
      }
    </section>
    <section class="margin-card">
      <h3>${detail.form ? 'How it works' : 'Concept Learner Arc'}</h3>
      <p style="margin:0;color:var(--ink-page-secondary);">${
        detail.form
          ? howItWorks(detail)
          : 'Study one scroll per sitting, inscribe your Active Recall answer, and stamp the wax seal to track your mastery live.'
      }</p>
    </section>
  `;

  renderGrimoireSpread(detail, { rightPageHtml, marginPageHtml });

  for (const btn of els.main.querySelectorAll('[data-open-lesson]')) {
    btn.addEventListener('click', () => {
      playSfx('select');
      selectLesson(detail.category, detail.slug, Number(btn.dataset.openLesson));
    });
  }

  for (const btn of els.main.querySelectorAll('[data-toggle-status]')) {
    btn.addEventListener('click', () =>
      setLessonSealed(detail, Number(btn.dataset.toggleStatus), btn.dataset.done !== 'true')
    );
  }

  document.getElementById('btn-empty-paste')?.addEventListener('click', () => openIngestForTopic(detail.category, detail.slug));
  document.getElementById('btn-empty-generate')?.addEventListener('click', () => openGenerateModal(plainSubject(detail.category), { title: detail.title }));
}

async function animateScrollClose() {
  if (reducedMotionMedia.matches) return;
  const currentScroll = document.getElementById('active-scroll');
  if (!currentScroll) return;
  playSfx('scroll');
  currentScroll.classList.add('is-animating', 'is-rolled');
  await new Promise((resolve) => setTimeout(resolve, 340));
}

function animateScrollOpen() {
  const newScroll = document.getElementById('active-scroll');
  if (!newScroll) return;
  if (reducedMotionMedia.matches) {
    newScroll.classList.remove('is-rolled', 'is-animating');
    return;
  }
  newScroll.classList.add('is-animating');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      newScroll.classList.remove('is-rolled');
      setTimeout(() => newScroll.classList.remove('is-animating'), 380);
    });
  });
}

function wrapInParchmentScroll(innerHtml, badgeHtml = '', startRolled = false) {
  return `
    <div class="parchment-scroll ${startRolled ? 'is-rolled' : ''}" id="active-scroll">
      <div class="scroll-roller scroll-roller-top" aria-hidden="true">
        <span class="scroll-finial"></span>
        <span class="scroll-collar"></span>
        <span class="scroll-rod"></span>
        <span class="scroll-collar"></span>
        <span class="scroll-finial"></span>
      </div>
      <div class="scroll-unfurl-shell">
        <div class="scroll-clip">
          <div class="scroll-body">
            <div class="scroll-content-inner">
              ${
                badgeHtml
                  ? `<div class="scroll-header-ribbon">
                       <span class="scroll-wax-seal">${badgeHtml}</span>
                       <div class="reader-magnifier" role="group" aria-label="Text size">
                         <button type="button" class="reader-magnifier-btn" data-type-scale="-1" aria-label="Shrink text" title="Shrink text">${pxIcon('type-minus')}</button>
                         <button type="button" class="reader-magnifier-mark" data-type-scale="reset" aria-label="Reset text size" title="Reset text size">${pxIcon('magnifier')}</button>
                         <button type="button" class="reader-magnifier-btn" data-type-scale="1" aria-label="Enlarge text" title="Enlarge text">${pxIcon('type-plus')}</button>
                         <span class="visually-hidden" id="reader-type-status" aria-live="polite"></span>
                       </div>
                     </div>`
                  : ''
              }
              ${innerHtml}
            </div>
          </div>
        </div>
      </div>
      <div class="scroll-roller scroll-roller-bottom" aria-hidden="true">
        <span class="scroll-finial"></span>
        <span class="scroll-collar"></span>
        <span class="scroll-rod"></span>
        <span class="scroll-collar"></span>
        <span class="scroll-finial"></span>
      </div>
    </div>
  `;
}

/** The part of the riddle panel where the learner checks their answer and rates how well they remembered. */
function renderRecallCheck(lesson) {
  const today = dayKey();
  const day = reviewDay(lesson, today);
  let status = 'Write your own answer first, then check it.';
  if (day) status = day <= today ? 'Due for review today.' : `Next review ${describeDay(day, today)}.`;
  const statusHtml = `<p class="recall-save-status">${status}</p>`;

  if (!state.answerRevealed) {
    return `
      <button type="button" class="btn btn-brass" id="btn-reveal-answer">${pxIcon('spark')} Reveal Model Answer</button>
      ${statusHtml}
    `;
  }
  return `
    <h3 tabindex="-1">Model Answer</h3>
    ${renderModelAnswer(lesson)}
    <p class="recall-question">How well did you remember it?</p>
    ${renderRatings(lesson)}
    ${statusHtml}
  `;
}

/** Have the AI write a lesson. Resolves to whether it was saved. */
async function writeLesson(detail, lesson) {
  const previous = detail.lessons.find((l) => l.number === lesson.number - 1);
  try {
    await api.generate({
      mode: 'lesson',
      category: detail.category,
      topic: detail.slug,
      topicTitle: detail.title,
      familiarity: `${detail.familiarity.badge} ${detail.familiarity.label}`,
      lessonNumber: lesson.number,
      totalLessons: detail.lessons.length || lesson.number,
      lessonTitle: lesson.title,
      previousSummary: previous ? `${previous.title}: ${previous.covers}` : '',
    });
  } catch (err) {
    showToast(err.message);
    return false;
  }
  playSfx('seal');
  showToast('Lesson written');
  return true;
}

function renderLessonView(detail, lesson, markdownContent, { startRolled = false } = {}) {
  const total = detail.lessons.length || lesson.number;
  const savedAnswer = detail.notes?.lessons?.[String(lesson.number)]?.answer || '';
  const prevLesson = detail.lessons.find((l) => l.number === lesson.number - 1);
  const nextLesson = detail.lessons.find((l) => l.number === lesson.number + 1);
  const sealButton = `
    <button type="button" class="btn ${lesson.completed ? 'btn-moss' : 'btn-brass'}" id="btn-toggle-lesson-done">
      ${pxStatusIcon(lesson.completed)} ${lesson.completed ? 'Seal Stamped' : 'Stamp Seal'}
    </button>`;

  const riddlePanel = () => `
    <section class="sage-riddle" aria-labelledby="riddle-heading">
      <h2 id="riddle-heading">${pxIcon('quill')} Sage's Active Recall Riddle</h2>
      <div class="prose" style="font-size:0.9375rem;margin-bottom:12px;">
        ${renderMarkdown(lesson.activeRecallPrompt || 'Explain this scroll’s core mental model and one gotcha in your own words.')}
      </div>
      <label for="recall-answer-input" class="visually-hidden">Your Active Recall Answer</label>
      <textarea id="recall-answer-input" rows="6" placeholder="Inscribe your answer onto the parchment...">${escapeHtml(savedAnswer)}</textarea>
      <div class="riddle-actions">
        <button type="button" class="btn btn-crimson" id="btn-save-recall">${pxIcon('quill')} Inscribe Note</button>
      </div>
      <p class="recall-save-status" id="recall-save-status" aria-live="polite">${savedAnswer ? 'Saved' : 'Unsaved'}</p>
      ${lesson.hasContent ? `<div class="recall-check" id="recall-check">${renderRecallCheck(lesson)}</div>` : ''}
    </section>`;

  const unit = unitOf(detail);
  const heading = isShort(detail) ? escapeHtml(lesson.title) : `Scroll ${lesson.number} of ${total}: ${escapeHtml(lesson.title)}`;
  const innerScrollHtml = !lesson.hasContent
    ? `
      <article class="prose">
        <h2 class="page-heading">${heading}</h2>
        <p>${escapeHtml(lesson.covers || 'This scroll has not been inscribed into the folder yet.')}</p>
        <div class="riddle-actions" style="justify-content:flex-start;">
          <button type="button" class="btn btn-crimson" id="btn-gen-this-lesson">Generate ${unit} ${lesson.number}</button>
          <button type="button" class="btn btn-parchment" id="btn-paste-this-lesson">Paste ${unit} ${lesson.number}</button>
        </div>
      </article>
      ${riddlePanel()}
    `
    : `
      ${lesson.quiz ? lessonCard(detail, lesson) : ''}
      <article class="prose">
        <h2 class="page-heading">${heading}</h2>
        ${renderMarkdown(markdownContent, {
          skipFirstHeading: true,
          stripActiveRecall: true,
          assetBaseUrl: api.getAssetBaseUrl(detail.category, detail.slug),
        })}
      </article>

      ${lesson.quiz ? '' : riddlePanel()}
      ${lesson.quiz && savedAnswer.trim() ? `<section class="margin-card"><h3>Your Earlier Answer</h3><p class="earlier-answer">${escapeHtml(savedAnswer)}</p></section>` : ''}

      <nav class="lesson-nav-footer" aria-label="${unit} pagination">
        ${prevLesson ? `<button type="button" class="btn btn-parchment" data-nav-lesson="${prevLesson.number}">&larr; ${unit} ${prevLesson.number}</button>` : '<span></span>'}
        ${sealButton}
        ${nextLesson ? `<button type="button" class="btn btn-crimson" data-nav-lesson="${nextLesson.number}">${unit} ${nextLesson.number} &rarr;</button>` : `<button type="button" class="btn btn-moss" id="btn-go-capstone">${pxIcon('capstone')} ${isShort(detail) && detail.form.ending ? escapeHtml(detail.form.ending.name) : 'Capstone'} &rarr;</button>`}
      </nav>
    `;

  const badgeHtml = `${pxIcon('scroll')} ${unit.toUpperCase()} ${String(lesson.number).padStart(2, '0')} OF ${String(total).padStart(2, '0')} &middot; ${pxGemForLevel(lesson.level?.key)} ${escapeHtml((lesson.level?.label || 'Foundational').toUpperCase())}`;

  const rightPageHtml = wrapInParchmentScroll(innerScrollHtml, badgeHtml, startRolled);

  renderGrimoireSpread(detail, {
    rightPageHtml,
    partsHtml: lesson.hasContent ? partsSidebar({ minutes: readingMinutes(markdownContent), isFocused: state.focusMode, unit }) : '',
  });
  bindTypeScaleControls();

  const prose = els.main.querySelector('.parchment-scroll .prose');
  if (detail.form) numberStops(prose);
  mountQuestions(prose, () =>
    quizFor(detail, lesson, {
      next: lesson.completed ? null : { text: 'Stamp the seal', press: () => setLessonSealed(detail, lesson.number, true) },
    })
  );

  const saveRecall = lesson.quiz ? null : bindNoteAutosave({
    input: document.getElementById('recall-answer-input'),
    status: document.getElementById('recall-save-status'),
    key: lessonKey(detail.category, detail.slug, lesson.number),
    save: (answer) => api.saveNote(detail.category, detail.slug, { lessonNumber: lesson.number, answer }),
    retryHint: 'Could not save — try Inscribe again',
    failedToast: 'Could not save recall note',
    savedToast: 'Recall note inscribed',
    clearedToast: 'Recall note cleared',
  });
  document.getElementById('btn-save-recall')?.addEventListener('click', () => saveRecall({ announce: true }));

  document.getElementById('btn-toggle-lesson-done')?.addEventListener('click', () =>
    setLessonSealed(detail, lesson.number, !lesson.completed)
  );

  const recallCheck = document.getElementById('recall-check');
  recallCheck?.addEventListener('click', async (event) => {
    const rating = event.target.closest('[data-recall-rating]')?.dataset.recallRating;
    if (event.target.closest('#btn-reveal-answer')) {
      playSfx('scroll');
      state.answerRevealed = true;
    } else if (!rating || !(await rateLesson(detail.category, detail.slug, lesson, rating))) {
      return;
    }
    recallCheck.innerHTML = renderRecallCheck(lesson);
    recallCheck.querySelector(rating ? `[data-recall-rating="${rating}"]` : 'h3').focus({ preventScroll: true });
  });

  document.getElementById('btn-paste-this-lesson')?.addEventListener('click', () => {
    openIngestForTopic(detail.category, detail.slug);
  });

  document.getElementById('btn-gen-this-lesson')?.addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    btn.disabled = true;
    btn.textContent = `Conjuring ${unit} ${lesson.number}...`;
    if (await writeLesson(detail, lesson)) {
      await refreshWorkspaceAndSelect(detail.category, detail.slug, 'lesson', lesson.number);
    } else {
      btn.disabled = false;
      btn.textContent = `Generate ${unit} ${lesson.number}`;
    }
  });

  for (const navBtn of els.main.querySelectorAll('[data-nav-lesson]')) {
    navBtn.addEventListener('click', () => {
      playSfx('select');
      selectLesson(detail.category, detail.slug, Number(navBtn.dataset.navLesson));
    });
  }

  document.getElementById('btn-go-capstone')?.addEventListener('click', () => {
    if (detail.form?.ending) selectTopicFile(detail.category, detail.slug, detail.form.ending.file);
    else if (detail.capstone[0]) selectTopicFile(detail.category, detail.slug, detail.capstone[0].filePath);
    else renderCapstoneEmptyView(detail);
  });
}

function renderCapstoneEmptyView(detail) {
  state.activeView = 'file';
  state.activeFilePath = 'capstone/cheatsheet.md';
  const rightPageHtml = `
    <article class="prose">
      <h2 class="page-heading">${pxIcon('capstone')} Capstone Close-Out</h2>
      <p>No capstone scrolls saved yet. Generate or paste your 5-minute Cheat-sheet &amp; Self-test here.</p>
      <div class="riddle-actions" style="justify-content:flex-start;">
        <button type="button" class="btn btn-crimson" id="btn-gen-capstone">Generate Capstone</button>
        <button type="button" class="btn btn-parchment" id="btn-paste-capstone">Paste Capstone</button>
      </div>
    </article>
  `;
  renderGrimoireSpread(detail, { rightPageHtml });
  document.getElementById('btn-paste-capstone')?.addEventListener('click', () => openIngestForTopic(detail.category, detail.slug));
  document.getElementById('btn-gen-capstone')?.addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Generating Capstone...';
    try {
      await api.generate({
        mode: 'capstone',
        category: detail.category,
        topic: detail.slug,
        topicTitle: detail.title,
        familiarity: `${detail.familiarity.badge} ${detail.familiarity.label}`,
      });
      playSfx('seal');
      showToast('Capstone archived to your tome');
      await refreshWorkspaceAndSelect(detail.category, detail.slug, 'file', 'capstone/cheatsheet.md');
    } catch (err) {
      showToast(err.message);
      btn.disabled = false;
      btn.textContent = 'Generate Capstone';
    }
  });
}

function renderReferencesEmptyView(detail) {
  state.activeView = 'file';
  state.activeFilePath = 'references/';
  const rightPageHtml = `
    <article class="prose">
      <h2 class="page-heading">${pxIcon('books')} Durable Reference Library</h2>
      <p>Keep recurring mental models, decision matrices, and architecture notes attached to this course.</p>
      <button type="button" class="btn btn-parchment" id="btn-paste-ref">Paste Reference Note</button>
    </article>
  `;
  renderGrimoireSpread(detail, { rightPageHtml });
  document.getElementById('btn-paste-ref')?.addEventListener('click', () => openIngestForTopic(detail.category, detail.slug));
}

function renderFileView(detail, filePath, content) {
  const isCapstone = filePath.startsWith('capstone/');
  const groupFiles = isCapstone ? detail.capstone : detail.references;
  const switcherHtml =
    groupFiles.length > 1
      ? `<div class="view-tabs" role="tablist" aria-label="Saved files" style="margin-bottom:14px;">${groupFiles
          .map(
            (f) =>
              `<button type="button" class="tab-btn" role="tab" aria-selected="${f.filePath === filePath}" data-switch-file="${escapeHtml(f.filePath)}">${escapeHtml(f.title)}</button>`
          )
          .join('')}</div>`
      : '';

  const page = `<article class="prose">${renderMarkdown(content, { assetBaseUrl: api.getAssetBaseUrl(detail.category, detail.slug) })}</article>`;
  const rightPageHtml = `
    ${switcherHtml}
    ${isShort(detail) ? `<div class="slate"><div class="slate-face">${page}</div></div>` : page}
    ${
      filePath === 'capstone/self-test.md' && !/^```quiz\b/m.test(content)
      ? `
      <section class="sage-riddle" aria-labelledby="selftest-heading">
        <h2 id="selftest-heading">${pxIcon('capstone')} Capstone Self-Test</h2>
        <label for="selftest-answer-input" class="visually-hidden">Self-test answers</label>
        <textarea id="selftest-answer-input" rows="8" placeholder="Answer each synthesis question without peeking...">${escapeHtml(detail.notes?.selfTest || '')}</textarea>
        <div class="riddle-actions">
          <button type="button" class="btn btn-crimson" id="btn-save-selftest">${pxIcon('quill')} Save Self-Test</button>
        </div>
        <p class="recall-save-status" id="selftest-save-status" aria-live="polite">${detail.notes?.selfTest?.trim() ? 'Saved' : 'Unsaved'}</p>
      </section>
    `
      : ''
    }
  `;

  renderGrimoireSpread(detail, {
    rightPageHtml,
    partsHtml: partsSidebar({ minutes: readingMinutes(content), isFocused: state.focusMode, unit: isShort(detail) ? 'Page' : 'Scroll' }),
  });

  for (const btn of els.main.querySelectorAll('[data-switch-file]')) {
    btn.addEventListener('click', () => selectTopicFile(detail.category, detail.slug, btn.dataset.switchFile));
  }

  mountQuestions(els.main, () => quizFor(detail, { number: filePath }));
  renderedFileSignature = fileViewSignature(detail, filePath, content);

  const selfTestInput = document.getElementById('selftest-answer-input');
  if (!selfTestInput) return;
  const saveSelfTest = bindNoteAutosave({
    input: selfTestInput,
    status: document.getElementById('selftest-save-status'),
    key: lessonKey(detail.category, detail.slug, 'self-test'),
    save: (selfTestNote) => api.saveNote(detail.category, detail.slug, { selfTestNote }),
    retryHint: 'Could not save — try Save Self-Test again',
    failedToast: 'Could not save self-test',
    savedToast: 'Self-test saved',
    clearedToast: 'Self-test cleared',
  });
  document.getElementById('btn-save-selftest')?.addEventListener('click', () => saveSelfTest({ announce: true }));
}

/** Everything a file view shows except the learner's own notes, which are already in its text field. */
function fileViewSignature(detail, filePath, content) {
  return JSON.stringify([filePath, content, { ...detail, notes: null }]);
}

function openNewTomeModal(category, { title = '', scopeNote = '', familiarity = 'new' } = {}) {
  const nameInput = document.getElementById('new-topic-name');
  const catInput = document.getElementById('new-topic-category');
  const scopeInput = document.getElementById('new-topic-scope');
  if (nameInput) nameInput.value = title;
  if (catInput) catInput.value = category;
  if (scopeInput) scopeInput.value = scopeNote;
  const radio = document.querySelector(`#form-new-topic input[name="familiarity"][value="${familiarity}"]`);
  if (radio) radio.checked = true;
  openDialog('modal-new-topic');
}

function openGenerateModal(category, { title = '', scopeHint = '' } = {}) {
  const titleInput = document.getElementById('gen-topic-title');
  const catInput = document.getElementById('gen-category');
  const scopeInput = document.getElementById('gen-scope');
  if (titleInput) titleInput.value = title;
  if (catInput) catInput.value = category;
  if (scopeInput) scopeInput.value = scopeHint;
  openDialog('modal-generate');
}

/** Open the home page. While it is showing, its parts are brought up to date in place. */
async function showHome({ collapseShelf = true } = {}) {
  if (guild.needsWelcome()) {
    await go('#/welcome', { replace: true });
    return;
  }
  await flushPendingRecall();
  unmountReader();
  const isNewView = state.activeView !== 'home';
  // Notes, ratings, and seals from the view being left may be newer than the loaded workspace.
  if (isNewView) state.workspace = await fetchWorkspace().catch(() => state.workspace);
  Object.assign(state, { activeView: 'home', selectedCategory: null, selectedTopic: null, topicDetail: null, activeLessonNumber: null, activeFilePath: null });
  if (collapseShelf) state.shelfCollapsed = true;

  document.title = "Today | Alchemist's Codex";
  updateHash();
  renderBookshelf();
  if (!isNewView && els.main.querySelector('[data-guild-home]')) await guild.settle();
  else {
    await guild.openHome();
    els.main.innerHTML = `<div class="gh-home gh-timber is-arriving" data-guild-home>${guild.homeHtml()}</div>`;
    guild.setUpHome(els.main.firstElementChild);
    guild.drawBar();
  }
  placeNewView(isNewView);
}

let drawnPage = ''; // the signature of the guild's page on the screen

/** One of the learner's own pages. The phone has the same ones. */
async function showGuildPage(page, { focus = '', keepPlace = false } = {}) {
  await flushPendingRecall();
  unmountReader();
  const isNewView = state.activeView !== 'guild' || state.guildPage !== page;
  if (isNewView) state.workspace = await fetchWorkspace().catch(() => state.workspace);
  Object.assign(state, {
    activeView: 'guild',
    guildPage: page,
    selectedCategory: null,
    selectedTopic: null,
    topicDetail: null,
    activeLessonNumber: null,
    activeFilePath: null,
    shelfCollapsed: true,
  });
  const screen = await guild.load(page);
  if (state.activeView !== 'guild' || state.guildPage !== page) return; // The learner has already gone somewhere else.
  if (screen.redirect) {
    await go(screen.redirect, { replace: true });
    return;
  }
  drawnPage = screen.signature ?? screen.html;
  document.title = `${screen.title} | Alchemist's Codex`;
  updateHash();
  renderBookshelf();
  const head = screen.hasOwnTitle ? '' : `<h1 tabindex="-1">${escapeHtml(screen.title)}</h1>${screen.below ? `<p>${escapeHtml(screen.below)}</p>` : ''}`;
  const up = screen.isQuiet || screen.isTab ? '' : `<a class="gh-up" href="${screen.up}"><i class="gh-chevron"></i>${screen.up === '#/' ? 'Today' : 'Back'}</a>`;
  const corner = screen.corner ? `<div class="gh-corners">${screen.corner.map((item) => cornerButton(item, 'gh-corner')).join('')}</div>` : '';
  els.main.innerHTML = `<div class="gh-page gh-timber ${screen.isWide ? 'is-wide' : ''} ${isNewView ? 'is-arriving' : ''}">${up || head ? `<header class="gh-page-head">${up}${corner}${head}</header>` : ''}${screen.html}</div>`;
  guild.setUp(page, els.main, guildHost);
  if (guild.hasRooms(page)) visit(els.main, state.openLab);
  guild.drawBar();
  if (focus || isNewView) els.main.querySelector(focus || screen.startAt || 'h1')?.focus({ preventScroll: true });
  placeNewView(isNewView || (focus && !keepPlace));
}

const guildHost = {
  redraw: (focus, { keepPlace = false } = {}) => showGuildPage(state.guildPage, { focus, keepPlace }),
  up: (href) => go(href, { replace: true }),
  leaveLab,
};

/** Draw the guild's page again if what it says has changed. */
async function refreshGuildPage() {
  const { redirect, signature, html } = await guild.load(state.guildPage);
  if (!redirect && (signature ?? html) !== drawnPage) await showGuildPage(state.guildPage);
}

/** Open an address as if the learner had followed a link to it. */
async function go(href, { replace = false } = {}) {
  if (isPhone()) {
    if (replace) location.replace(href);
    else location.hash = href;
    return;
  }
  if (href !== currentHash()) setAddress(href, { replace });
  const route = parseHash();
  if (route?.view === 'guild' && isShowing(route)) goToLab(route.lab);
  else await openRoute(route);
}

/** What is being read, or nothing. With `outsideLabs`, only while the text itself is showing. */
function reading(options = {}) {
  if (isPhone()) return phone?.reading(options) || '';
  const { activeView, selectedCategory, selectedTopic, activeLessonNumber, activeFilePath, openLab } = state;
  if (activeView === 'guild' && openLab !== null && !options.outsideLabs) return guild.lessonOfLab(openLab);
  if ((activeView !== 'lesson' && activeView !== 'file') || (options.outsideLabs && openLab !== null)) return '';
  return lessonKey(selectedCategory, selectedTopic, activeView === 'lesson' ? activeLessonNumber : activeFilePath);
}

/** Something that a page of the guild wants to say or ask: a sheet on the phone, a dialog here. */
function openPanel({ title, html }) {
  if (isPhone()) {
    phone.openPanel({ title, html });
    return;
  }
  document.getElementById('panel-title').textContent = title;
  document.getElementById('panel-body').innerHTML = html;
  openDialog('modal-panel');
}

/** The guild's own buttons and links on the computer. The phone hears its own. */
function onGuildClick(event) {
  if (isPhone() || event.metaKey || event.ctrlKey) return;
  const pressed = event.target.closest('[data-act], [data-recall-rating], .gh-timber a[href^="#/"]');
  if (!pressed || !pressed.closest('.gh-timber') || pressed.disabled) return;
  const { act, recallRating } = pressed.dataset;
  if (recallRating) guild.act('rate-card', pressed, guildHost);
  else if (guild.hasAction(act)) guild.act(act, pressed, guildHost);
  else if (pressed.matches('a')) {
    event.preventDefault();
    playSfx('select');
    go(pressed.getAttribute('href'), { replace: act === 'swap' || act === 'up' });
  }
}

async function selectTopicSmart(category, topic) {
  const detail = await api.getTopic(category, topic);
  const firstLessonWithContent = detail.lessons.find((l) => l.hasContent && !l.completed) || detail.lessons.find((l) => l.hasContent);
  if (firstLessonWithContent) {
    await selectLesson(category, topic, firstLessonWithContent.number);
  } else {
    await selectTopic(category, topic, 'syllabus');
  }
}

async function selectTopic(category, topic, view = 'syllabus') {
  await flushPendingRecall();
  unmountReader();
  const isNewView = state.activeView !== view || state.selectedCategory !== category || state.selectedTopic !== topic;
  state.selectedCategory = category;
  state.selectedTopic = topic;
  state.activeView = view;
  state.activeLessonNumber = null;
  state.activeFilePath = null;

  const detail = await api.getTopic(category, topic);
  state.topicDetail = detail;
  saveLastVisited(category, topic, null, 'syllabus');
  updateHash();
  renderBookshelf();
  renderSyllabusView(detail);
  guild.drawBar();
  placeNewView(isNewView);
}

async function selectLesson(category, topic, lessonNumber, { animate = true } = {}) {
  await flushPendingRecall();
  const isSameLesson =
    state.activeView === 'lesson' &&
    state.activeLessonNumber === lessonNumber &&
    state.selectedTopic === topic &&
    state.selectedCategory === category;
  const isSwitchingLesson = animate && state.activeView === 'lesson' && !isSameLesson;

  if (isSwitchingLesson) {
    await animateScrollClose();
  }
  if (!isSameLesson) state.answerRevealed = false;
  if (!isSameLesson && !historyFromPop) state.openLab = null;

  state.selectedCategory = category;
  state.selectedTopic = topic;
  state.activeView = 'lesson';
  state.activeLessonNumber = lessonNumber;
  state.activeFilePath = null;

  const detail = await api.getTopic(category, topic);
  state.topicDetail = detail;
  const lesson = detail.lessons.find((l) => l.number === lessonNumber) || {
    number: lessonNumber,
    title: `Lesson ${lessonNumber}`,
    hasContent: false,
  };

  let markdown = '';
  if (lesson.filePath && lesson.hasContent) {
    const fileRes = await api.getTopicFile(category, topic, lesson.filePath);
    markdown = fileRes.content;
  }

  saveLastVisited(category, topic, lessonNumber, 'lesson');
  updateHash();
  renderBookshelf();
  renderedLesson = {
    category,
    topic,
    number: lessonNumber,
    markdown,
    completed: Boolean(lesson.completed),
  };
  renderLessonView(detail, lesson, markdown, { startRolled: isSwitchingLesson && !reducedMotionMedia.matches });
  guild.drawBar();

  mountReader({
    category,
    topic,
    lessonNumber,
    reducedMotion: reducedMotionMedia.matches,
    onPrevLesson: () => {
      if (lessonNumber > 1) selectLesson(category, topic, lessonNumber - 1);
    },
    onNextLesson: () => {
      if (detail.lessons.some((item) => item.number === lessonNumber + 1)) {
        selectLesson(category, topic, lessonNumber + 1);
      }
    },
    onToggleFocus: () => document.getElementById('btn-toggle-focus')?.click(),
  });

  if (isSwitchingLesson) {
    animateScrollOpen();
    window.scrollTo({ top: 0, behavior: 'auto' });
  } else {
    const restored = restoreReadingPosition(category, topic, lessonNumber);
    if (!restored && !isSameLesson) window.scrollTo({ top: 0, behavior: 'auto' });
    requestAnimationFrame(() => restoreReadingPosition(category, topic, lessonNumber));
  }
}

async function selectTopicFile(category, topic, filePath) {
  await flushPendingRecall();
  unmountReader();
  const isNewView =
    state.activeView !== 'file' ||
    state.activeFilePath !== filePath ||
    state.selectedCategory !== category ||
    state.selectedTopic !== topic;
  if (isNewView && !historyFromPop) state.openLab = null;
  state.selectedCategory = category;
  state.selectedTopic = topic;
  state.activeView = 'file';
  state.activeLessonNumber = null;
  state.activeFilePath = filePath;

  const detail = await api.getTopic(category, topic);
  state.topicDetail = detail;
  const fileRes = await api.getTopicFile(category, topic, filePath);

  updateHash();
  renderBookshelf();
  renderFileView(detail, filePath, fileRes.content);
  guild.drawBar();
  mountPartsList();
  placeNewView(isNewView);
}

/** Load the library again. Resolves to whether anything in it changed. */
async function refreshWorkspace() {
  while (true) {
    const saves = reviewSaves;
    await saves;
    const latest = await fetchWorkspace();
    // A review given during the load may be missing from it, so load again.
    if (saves !== reviewSaves) continue;
    // The home page writes reviews into the copy it was drawn from, so keep that copy unless it is out of date.
    if (JSON.stringify(latest) === JSON.stringify(state.workspace)) return false;
    state.workspace = latest;
    return true;
  }
}

async function reloadCurrentTopic() {
  if (isPhone()) {
    await phone.refresh();
    return;
  }
  const changed = await refreshWorkspace();
  // Saving a review from the home page echoes back as a file change. Redrawing for it would drop focus.
  if (state.activeView === 'home' && !changed) return;
  if (state.activeView === 'guild') {
    await refreshGuildPage();
    return;
  }
  if (state.activeView === 'home' || !state.selectedCategory || !state.selectedTopic) {
    await showHome({ collapseShelf: false });
    return;
  }
  if (state.activeView === 'lesson' && state.activeLessonNumber) {
    const detail = await api.getTopic(state.selectedCategory, state.selectedTopic);
    const lesson = detail.lessons.find((item) => item.number === state.activeLessonNumber);
    let markdown = '';
    if (lesson?.filePath && lesson.hasContent) {
      const fileRes = await api.getTopicFile(state.selectedCategory, state.selectedTopic, lesson.filePath);
      markdown = fileRes.content;
    }
    const unchanged =
      renderedLesson &&
      renderedLesson.category === state.selectedCategory &&
      renderedLesson.topic === state.selectedTopic &&
      renderedLesson.number === state.activeLessonNumber &&
      renderedLesson.markdown === markdown &&
      renderedLesson.completed === Boolean(lesson?.completed);
    if (unchanged) {
      state.topicDetail = detail;
      renderBookshelf();
      return;
    }
    await selectLesson(state.selectedCategory, state.selectedTopic, state.activeLessonNumber, { animate: false });
  } else if (state.activeView === 'file' && state.activeFilePath) {
    const detail = await api.getTopic(state.selectedCategory, state.selectedTopic);
    const { content } = await api.getTopicFile(state.selectedCategory, state.selectedTopic, state.activeFilePath);
    if (fileViewSignature(detail, state.activeFilePath, content) === renderedFileSignature) {
      state.topicDetail = detail;
      renderBookshelf();
      return;
    }
    await selectTopicFile(state.selectedCategory, state.selectedTopic, state.activeFilePath);
  } else {
    await selectTopic(state.selectedCategory, state.selectedTopic, 'syllabus');
  }
}

async function refreshWorkspaceAndSelect(category, topic, view = 'syllabus', subTarget = null) {
  if (isPhone()) {
    const address = addressOf(category, topic, view, subTarget);
    if (location.hash === address) await phone.refresh();
    else location.hash = address;
    return;
  }
  state.workspace = await fetchWorkspace();
  if (view === 'lesson' && subTarget) {
    await selectLesson(category, topic, subTarget);
  } else if (view === 'file' && subTarget) {
    await selectTopicFile(category, topic, subTarget);
  } else {
    await selectTopic(category, topic, 'syllabus');
  }
}

function openIngestForTopic(category = '', topic = '') {
  els.ingestCat.value = plainSubject(category);
  els.ingestTopic.value = topic;
  els.ingestRaw.value = '';
  els.ingestDetect.textContent = '';
  openDialog('modal-ingest');
}

/** What pasted text turned out to be, in words. */
const PASTED_KINDS = {
  syllabus: 'This is a course outline.',
  lesson: 'This is a lesson.',
  capstone: 'This is a cheat sheet and self-test.',
  reference: 'This will be kept as a guide.',
};

const OFFLINE_STATUS = {
  checking: { label: 'Checking', short: 'Checking…', text: 'Checking the copy on this device.' },
  saving: { label: 'Saving copy', short: 'Saving…', text: 'Saving a copy to this device. Keep the Codex open for a moment.' },
  ready: { label: 'Offline ready', short: 'Ready', text: 'The whole Codex is saved on this device, so it opens with no connection.' },
  failed: { label: 'Online only', short: 'Not saved yet', text: 'Not fully saved yet. It tries again the next time you open the Codex with a good connection.' },
  unsupported: { label: 'Online only', short: 'Not available', text: 'This browser can’t save the Codex. A private window is a common reason.' },
};

/** The published site has no server to sync with. It keeps a copy of itself on the device instead. */
function keepOfflineCopy() {
  document.getElementById('library-sync-title').textContent = 'Your Progress:';
  document.getElementById('library-sync-text').textContent =
    'Seals, recall notes, and XP are saved in this browser, on this device only. A backup brings them to another one.';

  let wasSaving = false;
  startOfflineCopy({
    onStatus: (status) => {
      const { label, short, text } = OFFLINE_STATUS[status];
      state.offline = { short, text, isHomeScreenApp: isHomeScreenApp() };
      if (isPhone()) phone.refresh();
      else if (state.activeView === 'guild') refreshGuildPage();
      els.syncStatus.dataset.offline = status;
      els.syncStatus.title = text;
      els.syncStatus.querySelector('.sync-label').textContent = label;
      if (status === 'ready' && wasSaving) showToast('Saved to this device. The Codex now opens with no connection.');
      wasSaving = status === 'saving';
    },
    onUpdate: () => {
      document.getElementById('update-notice').hidden = false;
    },
  });
}

function connectSSE() {
  if (api.isStaticMode()) {
    keepOfflineCopy();
    return;
  }
  const source = new EventSource('/api/events');
  source.addEventListener('open', () => els.syncStatus.classList.remove('is-offline'));
  source.addEventListener('error', () => els.syncStatus.classList.add('is-offline'));
  source.addEventListener('workspace', async () => {
    await reloadCurrentTopic();
  });
}

async function loadSettings() {
  state.settings = await api.getSettings();
  els.settingsModel.value = state.settings.model || 'gemini-2.5-flash';
  if (state.settings.hasGeminiKey) {
    els.genKeyStatus.textContent = 'Your Gemini key is set.';
    els.settingsKeyHint.textContent = 'A key is saved. Leave this blank to keep it.';
  } else {
    els.genKeyStatus.textContent = 'You need a Gemini key first. Add it in Settings.';
    els.settingsKeyHint.textContent = 'Only “Generate with AI” needs a key.';
  }
}

const loadDetails = () =>
  Promise.all(state.workspace.categories.flatMap((category) => category.topics).map((topic) => api.getTopic(topic.category, topic.slug)));

/** Save everything the learner has done to a file of their own. */
async function saveBackup() {
  try {
    await flushPendingRecall();
    state.workspace = await fetchWorkspace();
    const how = await saveBackupFile(makeBackup(await loadDetails(), api.getCustom()), { share: isPhone() });
    if (how === 'cancelled') return false;
    playSfx('confirm');
    showToast('Backup saved. Keep the file somewhere safe');
    return true;
  } catch (err) {
    showToast(err.message || 'The backup couldn’t be saved');
    return false;
  }
}

/** Add a backup file to what is here. */
async function loadBackup() {
  const text = await pickFile();
  if (text === null) return false;
  try {
    const backup = parseBackup(text);
    await flushPendingRecall();
    const added = await restoreBackup(backup, await loadDetails(), {
      custom: api.addCustom,
      status: api.setLessonStatus,
      review: api.saveReview,
      note: api.saveNote,
    });
    state.workspace = await fetchWorkspace();
    const parts = [
      added.lessons && plural(added.lessons, 'lesson'),
      added.notes && plural(added.notes, 'note'),
      added.labs && plural(added.labs, 'lab'),
      added.xp && `${added.xp.toLocaleString('en-US')} XP`,
    ].filter(Boolean);
    playSfx('seal');
    showToast(parts.length ? `Backup loaded: ${parts.join(', ')}` : 'Everything in that backup was already here');
    return true;
  } catch (err) {
    showToast(err.message || 'The backup couldn’t be loaded');
    return false;
  }
}

async function openSettings() {
  await loadSettings();
  openDialog('modal-settings');
}

/** What this browser has set, for the settings page. */
function deviceSettings() {
  const saved = lastBackup();
  return {
    scheme: readStoredScheme() || 'system',
    sound: isSoundOn(),
    touch: canTouch() ? isTouchOn() : null,
    badge: 'setAppBadge' in navigator && isHomeScreenApp() ? isBadgeOn() : null,
    offline: state.offline,
    backup: saved ? `Last saved ${saved.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.` : 'Not saved yet.',
  };
}

/** Draw the page that the address names. */
async function openAddress() {
  if (isPhone()) {
    await phone.start();
    return;
  }
  state.activeView = '';
  await openRoute(parseHash(), { fromPop: true, isReturning: noteStep() });
}

/**
 * Show what `parseHash` found in the address. `fromPop` is whether the address came from the browser, by a link or its own buttons,
 * and `isReturning` whether the learner has been on this step before.
 */
async function openRoute(route, { fromPop = false, isReturning = false } = {}) {
  historyFromPop = fromPop;
  placeToReturnTo = (isReturning && places.get(step)) || 0;
  state.openLab = route?.lab ?? null;
  try {
    if (!route) {
      if (state.activeView !== 'home') await showHome();
    } else if (route.view === 'guild') {
      guild.open(route.page);
      await showGuildPage(route.page);
    } else await refreshWorkspaceAndSelect(route.category, route.topic, route.view, route.lessonNumber || route.filePath);
  } catch {
    await showHome();
  } finally {
    historyFromPop = false;
    placeToReturnTo = 0;
  }
}

/** Swap between the phone and desktop versions when a window is resized or a phone is turned. */
async function followScreenSize() {
  const isShowingPhone = phone.isRunning();
  if (isPhone() === isShowingPhone) return;
  await flushPendingRecall();
  unmountReader();
  if (isShowingPhone) phone.stop();
  await openAddress();
}

function bindEvents() {
  try {
    const savedLock = localStorage.getItem('codex-topbar-locked');
    if (savedLock === 'false') state.topbarLocked = false;
  } catch {
    // Ignore storage access errors
  }

  initThemeControls({
    quickButton: document.getElementById('btn-theme-quick'),
  });

  setupDialogFallbacks();
  syncSfxUi();
  syncTopbarLockUi();

  els.lockTopbarBtn?.addEventListener('click', () => {
    state.topbarLocked = !state.topbarLocked;
    try {
      localStorage.setItem('codex-topbar-locked', String(state.topbarLocked));
    } catch {
      // Ignore storage access errors
    }
    syncTopbarLockUi();
    playSfx('select');
    showToast(state.topbarLocked ? 'Topbar locked while scrolling' : 'Topbar unlocked');
  });

  document.getElementById('brand-home').addEventListener('click', (e) => {
    e.preventDefault();
    playSfx('select');
    showHome();
  });

  for (const slot of document.querySelectorAll('.tavern-banner [data-icon]')) slot.innerHTML = pxIcon(slot.dataset.icon);
  for (const part of [els.nav, els.levelChip]) {
    part.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      playSfx('select');
      go(link.getAttribute('href'));
    });
  }

  // A page that is loaded again opens where it was.
  history.scrollRestoration = 'manual';
  try {
    places.set(...JSON.parse(sessionStorage.getItem('codex-place') || '["", 0]'));
  } catch {
    // It opens at its top then.
  }
  window.addEventListener('hashchange', async () => {
    if (isPhone()) {
      await phone.show();
      return;
    }
    const isReturning = noteStep();
    const route = parseHash();
    if (route && isShowing(route)) {
      goToLab(route.lab ?? null);
      return;
    }
    await openRoute(route, { fromPop: true, isReturning });
  });
  window.addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem('codex-place', JSON.stringify([step, window.scrollY]));
    } catch {
      // The page just opens at its top then.
    }
  });

  els.main.addEventListener('click', onGuildClick);

  els.toggleShelfBtn.addEventListener('click', () => {
    playSfx('select');
    state.shelfCollapsed = !state.shelfCollapsed;
    syncShelfUi();
  });

  els.sfxBtn.addEventListener('click', () => setSound(!isSoundOn()));

  document.getElementById('modal-panel').addEventListener('click', (event) => {
    const pressed = event.target.closest('[data-act]');
    if (pressed) guild.act(pressed.dataset.act, pressed, guildHost);
  });

  document.getElementById('lightbox-img')?.addEventListener('click', (event) => {
    event.currentTarget.classList.toggle('is-zoomed');
  });

  bindReaderKeys();

  els.folderSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderBookshelf();
  });

  document.getElementById('btn-open-settings').addEventListener('click', () => {
    playSfx('select');
    go('#/settings');
  });

  document.getElementById('btn-update-now').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await flushPendingRecall();
    openUpdate();
  });
  document.getElementById('btn-update-later').addEventListener('click', () => {
    document.getElementById('update-notice').hidden = true;
  });

  let inspectTimer = null;
  els.ingestRaw.addEventListener('input', () => {
    clearTimeout(inspectTimer);
    inspectTimer = setTimeout(async () => {
      const info = await api.inspectOutput(els.ingestRaw.value);
      els.ingestDetect.textContent = PASTED_KINDS[info.kind] || '';
      if (!els.ingestCat.value && info.suggestedCategory) els.ingestCat.placeholder = info.suggestedCategory;
      if (!els.ingestTopic.value && info.topicTitle) els.ingestTopic.placeholder = info.topicTitle;
    }, 180);
  });

  document.getElementById('form-new-topic').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget; // The event forgets it once this function waits for something.
    const form = new FormData(formEl);
    const created = await api.createTopic({
      title: form.get('title'),
      category: form.get('category'),
      familiarity: form.get('familiarity'),
      scopeNote: form.get('scopeNote'),
    });
    closeDialog('modal-new-topic');
    formEl.reset();
    playSfx('confirm');
    showToast('Course added');
    await refreshWorkspaceAndSelect(created.category, created.topic, 'syllabus');
  });

  document.getElementById('form-ingest').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const result = await api.ingestOutput({
        rawText: form.get('rawText'),
        category: form.get('category'),
        topic: form.get('topic'),
      });
      closeDialog('modal-ingest');
      playSfx('seal');
      showToast('Content saved to your library');
      const firstFile = result.savedFiles[0];
      if (result.kind === 'lesson' && firstFile) {
        const num = Number.parseInt(firstFile.replace(/^lessons\/(\d+).*/, '$1'), 10);
        await refreshWorkspaceAndSelect(result.category, result.topic, 'lesson', num);
      } else if ((result.kind === 'capstone' || result.kind === 'reference') && firstFile) {
        await refreshWorkspaceAndSelect(result.category, result.topic, 'file', firstFile);
      } else {
        await refreshWorkspaceAndSelect(result.category, result.topic, 'syllabus');
      }
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('form-generate').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-generate');
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const buttonText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Writing the outline…';
    try {
      const result = await api.generate({
        mode: 'syllabus',
        topicTitle: form.get('topicTitle'),
        category: form.get('category'),
        familiarity: form.get('familiarity'),
        scopeHint: form.get('scopeHint'),
      });
      closeDialog('modal-generate');
      formEl.reset();
      playSfx('seal');
      showToast('Course added');
      await refreshWorkspaceAndSelect(result.category, result.topic, 'syllabus');
    } catch (err) {
      showToast(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = buttonText;
    }
  });

  document.getElementById('form-settings').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await api.saveSettings({
      apiKey: form.get('apiKey') || undefined,
      model: form.get('model'),
    });
    await loadSettings();
    closeDialog('modal-settings');
    playSfx('confirm');
    showToast('Settings saved.');
  });
}

async function init() {
  initTypeScale();
  bindEvents();
  await loadSettings();
  state.workspace = await fetchWorkspace();
  guild = createGuild({
    state,
    go,
    reading,
    playSfx,
    showToast,
    answered,
    rateLesson: (...args) => trackReviewSave(rateLesson(...args)),
    saveReview: (...args) => trackReviewSave(api.saveReview(...args)),
    mountLabs,
    getFile: async (...args) => (await api.getTopicFile(...args)).content,
    getDetails: loadDetails,
    device: deviceSettings,
    chooseLook: (value) => {
      chooseScheme(value);
      if (isPhone()) phone.paintBrowserBar();
    },
    setSound,
    saveBackup,
    loadBackup,
    handOver,
    openPanel,
    closePanel: () => (isPhone() ? phone.closePanel() : closeDialog('modal-panel')),
    isPublished: () => api.isStaticMode(),
    openIngest: () => openIngestForTopic(),
    openGenerate: (category, idea) => openGenerateModal(plainSubject(category), idea),
    openNewCourse: (category, idea) => openNewTomeModal(plainSubject(category), idea),
    canShare: () => isPhone() && Boolean(navigator.canShare?.({ files: [new File([''], 'card.png', { type: 'image/png' })] })),
    openTools: () => (isPhone() && api.isStaticMode() ? guild.explainAi() : openSettings()),
  });
  phone = createPhoneUi({
    guild,
    main: els.main,
    state,
    playSfx,
    showToast,
    bindNoteAutosave,
    flushPendingRecall,
    refreshWorkspace,
    saveLessonDone: saveLessonSealed,
    saveRating: (...args) => trackReviewSave(rateLesson(...args)),
    quizFor,
    writeLesson,
    wireLessonExtras: () => wireCommonStageControls(),
    openIngest: openIngestForTopic,
  });
  await openAddress();
  window.addEventListener('ui-change', followScreenSize);

  connectSSE();
}

init();
