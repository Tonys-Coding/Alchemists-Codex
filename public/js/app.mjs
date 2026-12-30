import { api } from './api.mjs?v=3';
import { getLastVisited, recordStudyActivity, renderDashboard, saveLastVisited } from './dashboard.mjs?v=14';
import { lockCard, lockWall, numberStops } from './locks.mjs?v=1';
import { extractLessonOutline, renderMarkdown } from './markdown.mjs?v=12';
import { pxGemForLevel, pxIcon, pxStatusIcon, replaceNativeEmojis } from './pixel-icons.mjs';
import { mountSandboxes } from './sandboxes.mjs?v=11';
import { openForVisitors, visit } from './lab-room.mjs?v=1';
import { isHomeScreenApp, openUpdate, startOfflineCopy } from './offline.mjs?v=1';
import { createPhoneUi } from './phone.mjs?v=3';
import { initThemeControls } from './theme.mjs?v=2';
import {
  animateCount,
  bindReaderKeys,
  bindTypeScaleControls,
  initTypeScale,
  mountReader,
  restoreReadingPosition,
  unmountReader,
} from './reader.mjs?v=8';
import { mountQuestions } from './quiz.mjs?v=1';
import { renderModelAnswer, renderRatings } from './recall-card.mjs?v=3';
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
  activeView: 'dashboard', // 'dashboard' | 'syllabus' | 'lesson' | 'file'
  activeLessonNumber: 1,
  activeFilePath: null,
  answerRevealed: false,
  searchQuery: '',
  shelfCollapsed: true,
  sidebarCollapsed: false,
  focusMode: false,
  topbarLocked: true,
  sfxEnabled: false,
  offline: null, // on the published site: { short, text, isHomeScreenApp }
  settings: { hasGeminiKey: false, model: 'gemini-2.5-flash' },
};

const els = {
  tavernApp: document.getElementById('tavern-app'),
  bookshelfSection: document.getElementById('bookshelf-section'),
  dashboardBtn: document.getElementById('btn-open-dashboard'),
  toggleShelfBtn: document.getElementById('btn-toggle-shelf'),
  lockTopbarBtn: document.getElementById('btn-lock-topbar'),
  topbarLockIcon: document.getElementById('topbar-lock-icon'),
  dockGuild: document.getElementById('dock-guild'),
  dockShelf: document.getElementById('dock-shelf'),
  dockContinue: document.getElementById('dock-continue'),
  dockCreate: document.getElementById('dock-create'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxCaption: document.getElementById('lightbox-caption'),
  shelfToggleLabel: document.getElementById('shelf-toggle-label'),
  realmPills: document.getElementById('realm-pills'),
  bookshelfRow: document.getElementById('bookshelf-row'),
  folderSearch: document.getElementById('folder-search'),
  main: document.getElementById('main-content'),
  syncStatus: document.getElementById('sync-status'),
  masteryLabel: document.getElementById('global-mastery-label'),
  masteryFill: document.getElementById('global-mastery-fill'),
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
/** Phones use plainer words. */
const say = (desktopText, phoneText) => (isPhone() ? phoneText : desktopText);
let phone = null;

let historyFromPop = false;
let flushRecall = null;
let renderedLesson = null;
let renderedFileSignature = null;

async function flushPendingRecall() {
  const fn = flushRecall;
  flushRecall = null;
  if (fn) await fn();
}

/**
 * Save a notes field as the learner types, and flush it before the view changes.
 * Returns the save function for an explicit save button.
 */
function bindNoteAutosave({ input, status, save, retryHint, failedToast, savedToast, clearedToast }) {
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
        recordStudyActivity('note');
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

/** Start a newly opened view at its top. Back and forward keep the browser's own scroll position. */
function scrollToTopOfNewView(isNewView) {
  if (isNewView && !historyFromPop) window.scrollTo({ top: 0, behavior: 'auto' });
}

let audioCtx = null;
function playSfx(type = 'select') {
  if (!state.sfxEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'seal') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.06);
      osc.frequency.setValueAtTime(783.99, now + 0.12);
      osc.frequency.setValueAtTime(1046.5, now + 0.18);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.33);
    } else if (type === 'scroll') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'confirm') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.05);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'tick' || type === 'crack') {
      const isTick = type === 'tick';
      osc.type = 'square';
      osc.frequency.setValueAtTime(isTick ? 190 : 150, now);
      osc.frequency.exponentialRampToValueAtTime(isTick ? 120 : 45, now + (isTick ? 0.02 : 0.14));
      gain.gain.setValueAtTime(isTick ? 0.02 : 0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isTick ? 0.025 : 0.17));
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(460, now + 0.03);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  } catch {
    // Ignore audio errors
  }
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
  els.sfxBtn.setAttribute('aria-pressed', String(state.sfxEnabled));
  els.sfxIconSlot.innerHTML = pxIcon(state.sfxEnabled ? 'sound-on' : 'sound-off');
  els.sfxLabel.textContent = state.sfxEnabled ? 'SFX' : 'MUTE';
}

function setSound(isOn) {
  state.sfxEnabled = isOn;
  try {
    localStorage.setItem('codex-sfx', String(isOn));
  } catch {
    // Ignore storage access errors
  }
  syncSfxUi();
  if (isOn) playSfx('confirm');
}

function syncShelfUi() {
  els.bookshelfSection.classList.toggle('is-collapsed', state.shelfCollapsed);
  els.toggleShelfBtn.setAttribute('aria-expanded', String(!state.shelfCollapsed));
  els.toggleShelfBtn.setAttribute('aria-pressed', String(!state.shelfCollapsed));
  els.shelfToggleLabel.textContent = 'Shelf';
  const isDash = state.activeView === 'dashboard';
  els.tavernApp?.classList.toggle('is-reader-view', !isDash);
  els.dashboardBtn?.setAttribute('aria-pressed', String(isDash));
  if (isDash) els.dockGuild?.setAttribute('aria-current', 'page');
  else els.dockGuild?.removeAttribute('aria-current');
  els.dockShelf?.setAttribute('aria-pressed', String(!state.shelfCollapsed));
  if (!isDash) els.dockContinue?.setAttribute('aria-current', 'page');
  else els.dockContinue?.removeAttribute('aria-current');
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

function updateHash({ replace = historyFromPop } = {}) {
  const { selectedCategory, selectedTopic, activeView } = state;
  const target = activeView === 'lesson' ? state.activeLessonNumber : state.activeFilePath;
  const hash = selectedCategory && selectedTopic ? addressOf(selectedCategory, selectedTopic, activeView, target, state.openLab) : '#/';
  if (currentHash() === hash) return;
  if (replace) history.replaceState(null, '', hash);
  else history.pushState(null, '', hash);
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  if (!raw) return null;
  const parts = raw.split('/');
  if (parts.length < 2) return null;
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
}

/** Leave a lab for the lesson it belongs to. */
function leaveLab() {
  if (cameThroughDoor) {
    history.back();
    return;
  }
  goToLab(null);
  updateHash({ replace: true });
}

/** Seal or reopen a scroll. Sealing one books its first review for the next day. Resolves to its review, if it has one. */
async function saveLessonSealed(detail, lessonNumber, sealed) {
  const lesson = detail.lessons.find((l) => l.number === lessonNumber);
  let review = lesson?.review?.ratedOn ? lesson.review : null;
  if (sealed && lesson?.hasContent && !review) {
    // Booked before sealing, so the redraw that sealing triggers already shows it.
    // If booking fails, the sealed scroll still turns up in today's reviews.
    const first = firstReview(dayKey());
    review = await api.saveReview(detail.category, detail.slug, lessonNumber, first).then(() => first, () => null);
  }
  await api.setLessonStatus(detail.category, detail.slug, lessonNumber, sealed);
  if (sealed) recordStudyActivity('seal');
  playSfx(sealed ? 'seal' : 'select');
  return review;
}

/** What a quiz does with its answers, for a lesson or for a page of questions. `lesson.number` says which. */
function quizFor(detail, lesson, { onSaved = () => {}, next = null } = {}) {
  return {
    key: `${detail.category}/${detail.slug}/${lesson.number}`,
    playSfx,
    onAnswer: (isRight) => recordStudyActivity(isRight ? 'quiz-hit' : 'quiz-miss'),
    onDone: async ({ rating, missed }) => {
      if (!lesson.quiz) return '';
      const text = await trackReviewSave(rateLesson(detail.category, detail.slug, lesson, rating, missed));
      if (text) onSaved();
      return text;
    },
    next,
  };
}

async function setLessonSealed(detail, lessonNumber, sealed) {
  const review = await saveLessonSealed(detail, lessonNumber, sealed);
  const reviewNote = review && !review.ratedOn ? '. First review tomorrow' : '';
  showToast(sealed ? `Scroll ${lessonNumber} sealed (+50 XP)${reviewNote}` : `Scroll ${lessonNumber} reopened`);
  await reloadCurrentTopic();
}

/** Settles once every review given on the dashboard is saved. Replaced each time a new one starts. */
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
  const isFirstToday = lesson.review?.ratedOn !== today;
  lesson.review = review;
  if (isFirstToday) recordStudyActivity('review');
  playSfx(rating === 'solid' ? 'seal' : 'confirm');
  const text = `${say(`Scroll ${lesson.number}`, 'It')} comes back ${describeDay(review.due, today)}`;
  if (!missed) showToast(`${text}${isFirstToday ? ' (+10 XP)' : ''}`);
  return `${text}.`;
}

function renderGlobalMastery() {
  const { lessons, completedLessons } = state.workspace.stats;
  const pct = lessons ? Math.round((completedLessons / lessons) * 100) : 0;
  animateCount(els.masteryLabel, `${pct}% (${completedLessons}/${lessons})`);
  els.masteryFill.style.width = `${pct}%`;
  syncShelfUi();
}

function renderBookshelf() {
  renderGlobalMastery();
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
    els.bookshelfRow.innerHTML = `<p style="color:var(--ink-timber-muted);margin:0;">No matching tomes on this shelf. Click <strong>+ Tome</strong> or <strong>Paste AI</strong> to add one.</p>`;
    return;
  }

  els.bookshelfRow.innerHTML = visibleTopics
    .map((t, idx) => {
      const isSelected = state.selectedCategory === t.category && state.selectedTopic === t.slug;
      return `
        <button
          type="button"
          class="tome-btn"
          style="--tome-color: ${TOME_COLORS[idx % TOME_COLORS.length]}"
          data-open-tome="${escapeHtml(t.category)}/${escapeHtml(t.slug)}"
          ${isSelected ? 'aria-current="true"' : ''}
        >
          <span class="tome-cat">${escapeHtml(t.categoryLabel)}</span>
          <span class="tome-name">${escapeHtml(t.title)}</span>
          <span class="tome-meta">${pxGemForLevel(t.familiarity.key)} ${t.progress.completed}/${t.progress.total} Scrolls</span>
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
    const focusBtn = document.getElementById('btn-toggle-focus');
    if (focusBtn) {
      focusBtn.setAttribute('aria-pressed', String(state.focusMode));
      focusBtn.textContent = state.focusMode ? 'Show Panels' : 'Focus Mode';
    }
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

  // The buttons that lead to the quiz, or to the riddle in a scroll without one
  const jumpToQuestions = () => {
    playSfx('select');
    const quiz = document.getElementById('sages-scroll');
    quiz?.scrollIntoView({ behavior: reducedMotionMedia.matches ? 'auto' : 'smooth', block: 'start' });
    quiz?.querySelector('h2').focus({ preventScroll: true });
    const input = document.getElementById('recall-answer-input');
    if (input) {
      input.scrollIntoView({ behavior: reducedMotionMedia.matches ? 'auto' : 'smooth', block: 'center' });
      input.focus();
    }
  };
  for (const button of els.main.querySelectorAll('#btn-jump-riddle, [data-jump-quiz]')) button.addEventListener('click', jumpToQuestions);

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

  // Hydrate any declarative ```sandbox interactive labs in the active scroll
  mountSandboxes(els.main, {
    playSfx,
    showToast: (message) => showToast(say(message, 'Lab finished (+15 XP)')),
    onLabCompleted: () => {
      recordStudyActivity('sandbox');
    },
  });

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

function renderGrimoireSpread(detail, { rightPageHtml, marginPageHtml = '', subLabel }) {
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
    <div class="grimoire-spread ${marginPageHtml ? 'has-margin' : ''} ${state.sidebarCollapsed ? 'is-sidebar-collapsed' : ''} ${state.focusMode ? 'is-focus-mode' : ''}">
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
                   ${pxIcon('scroll')} Scroll ${state.activeView === 'lesson' && state.activeLessonNumber ? state.activeLessonNumber : nextUnread.number}
                 </button>`
              : ''
          }
          <button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'file' && state.activeFilePath?.startsWith('capstone/')}" data-tab="capstone">
            Capstone (${detail.capstone.length})
          </button>
          <button type="button" class="tab-btn" role="tab" aria-selected="${state.activeView === 'file' && state.activeFilePath?.startsWith('references/')}" data-tab="references">
            Refs (${detail.references.length})
          </button>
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

      <section class="grimoire-right-page ${hasScroll ? 'has-scroll' : ''}" aria-label="Active grimoire page">
        <div class="stage-restore-bar" id="btn-expand-sidebar-wrap">
          <button type="button" class="btn btn-parchment sidebar-restore-btn" id="btn-expand-sidebar" ${state.sidebarCollapsed || state.focusMode ? '' : 'hidden'}>
            ${pxIcon('sidebar-show')} Show Chapters Sidebar
          </button>
        </div>
        ${rightPageHtml}
      </section>

      ${
        marginPageHtml
          ? `<aside class="grimoire-margin-page" aria-label="Active recall and tome notes">${marginPageHtml}</aside>`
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
    ? `<h2 class="page-heading">${escapeHtml(detail.title)}</h2>${lockWall(detail, linkTo)}`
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
        <h2>Unwritten Tome</h2>
        <p>This course tome is ready for your curriculum. Paste a Concept Learner syllabus or conjure one with Gemini.</p>
        <div class="riddle-actions" style="justify-content:flex-start;">
          <button type="button" class="btn btn-crimson" id="btn-empty-paste">Paste Syllabus</button>
          <button type="button" class="btn btn-brass" id="btn-empty-generate">Generate Syllabus</button>
        </div>
      </div>
    `;

  const nextUnread = detail.lessons.find((l) => !l.completed) || detail.lessons[0];
  const marginPageHtml = `
    <section class="sage-riddle" aria-labelledby="syllabus-next-heading">
      <h2 id="syllabus-next-heading">Next Unsealed Scroll</h2>
      <p style="margin:0 0 12px;">${nextUnread ? `<strong>Ch.${nextUnread.number} — ${escapeHtml(nextUnread.title)}</strong>: ${escapeHtml(nextUnread.covers)}` : 'All scrolls in this tome are sealed!'}</p>
      ${
        nextUnread
          ? `<button type="button" class="btn btn-crimson" data-open-lesson="${nextUnread.number}">${pxIcon('scroll')} Open Scroll ${nextUnread.number}</button>`
          : ''
      }
    </section>
    <section class="margin-card">
      <h3>${detail.form ? 'How it works' : 'Concept Learner Arc'}</h3>
      <p style="margin:0;color:var(--ink-page-secondary);">${
        detail.form
          ? 'Read a scroll, step through its door, then take the quiz at the end. Stamp the seal and its lock swings open.'
          : 'Study one scroll per sitting, inscribe your Active Recall answer, and stamp the wax seal to track your mastery live.'
      }</p>
    </section>
  `;

  renderGrimoireSpread(detail, { rightPageHtml, marginPageHtml, subLabel: 'Syllabus' });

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
  document.getElementById('btn-empty-generate')?.addEventListener('click', () => {
    document.getElementById('gen-topic-title').value = detail.title;
    document.getElementById('gen-category').value = detail.category;
    openDialog('modal-generate');
  });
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

/** How a lesson's quiz stands: not taken yet, or when it comes back. */
function describeQuiz(lesson) {
  const { length } = lesson.quiz.questions;
  const questions = `${length} questions wait at the end of this scroll.`;
  if (!lesson.review?.ratedOn) return questions;
  const missed = lesson.review.missed?.length;
  const score = missed ? `You got ${length - missed} of ${length} right.` : `You got all ${length} right.`;
  const day = reviewDay(lesson, dayKey());
  return `${score} ${day <= dayKey() ? 'Due for review today.' : `Next review ${describeDay(day, dayKey())}.`}`;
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
  showToast(say(`Saved Scroll ${lesson.number} to folder`, 'Lesson written'));
  return true;
}

function renderLessonView(detail, lesson, markdownContent, { startRolled = false } = {}) {
  const total = detail.lessons.length || lesson.number;
  const savedAnswer = detail.notes?.lessons?.[String(lesson.number)]?.answer || '';
  const prevLesson = detail.lessons.find((l) => l.number === lesson.number - 1);
  const nextLesson = detail.lessons.find((l) => l.number === lesson.number + 1);
  const outline = extractLessonOutline(markdownContent, { excludeActiveRecall: true });

  const tocHtml = outline.sections.length
    ? `
      <nav class="scroll-toc-bar" aria-label="Scroll sections">
        <div class="scroll-toc-links">
          ${outline.sections
            .map((s) => `<button type="button" class="scroll-toc-pill" data-jump-sec="${escapeHtml(s.id)}">${escapeHtml(s.label)}</button>`)
            .join('')}
          <span class="scroll-read-progress" id="scroll-read-progress" aria-hidden="true"></span>
        </div>
        <div class="scroll-toc-meta">
          <span class="scroll-read-time">~${outline.minutes} min read</span>
          <button type="button" class="scroll-toc-pill scroll-focus-btn" id="btn-toggle-focus" aria-pressed="${state.focusMode}" title="Toggle distraction-free focus reading">
            ${state.focusMode ? 'Show Panels' : 'Focus Mode'}
          </button>
        </div>
      </nav>
    `
    : '';

  const innerScrollHtml = !lesson.hasContent
    ? `
      <article class="prose">
        <h2 class="page-heading">Scroll ${lesson.number} of ${total}: ${escapeHtml(lesson.title)}</h2>
        <p>${escapeHtml(lesson.covers || 'This scroll has not been inscribed into the folder yet.')}</p>
        <div class="riddle-actions" style="justify-content:flex-start;">
          <button type="button" class="btn btn-crimson" id="btn-gen-this-lesson">Generate Scroll ${lesson.number}</button>
          <button type="button" class="btn btn-parchment" id="btn-paste-this-lesson">Paste Scroll ${lesson.number}</button>
        </div>
      </article>
    `
    : `
      ${tocHtml}
      ${lesson.quiz ? lockCard(detail, lesson) : ''}
      <article class="prose">
        <h2 class="page-heading">Scroll ${lesson.number} of ${total}: ${escapeHtml(lesson.title)}</h2>
        ${renderMarkdown(markdownContent, {
          skipFirstHeading: true,
          stripActiveRecall: true,
          assetBaseUrl: api.getAssetBaseUrl(detail.category, detail.slug),
        })}
      </article>

      <nav class="lesson-nav-footer" aria-label="Scroll pagination">
        ${prevLesson ? `<button type="button" class="btn btn-parchment" data-nav-lesson="${prevLesson.number}">&larr; Scroll ${prevLesson.number}</button>` : '<span></span>'}
        ${lesson.quiz ? '' : `<button type="button" class="btn btn-brass" id="btn-jump-riddle">${pxIcon('quill')} Answer Sage's Riddle</button>`}
        ${nextLesson ? `<button type="button" class="btn btn-crimson" data-nav-lesson="${nextLesson.number}">Scroll ${nextLesson.number} &rarr;</button>` : `<button type="button" class="btn btn-moss" id="btn-go-capstone">${pxIcon('capstone')} Capstone &rarr;</button>`}
      </nav>
    `;

  const badgeHtml = `${pxIcon('scroll')} SCROLL ${String(lesson.number).padStart(2, '0')} OF ${String(total).padStart(2, '0')} &middot; ${pxGemForLevel(lesson.level?.key)} ${escapeHtml((lesson.level?.label || 'Foundational').toUpperCase())}`;

  const rightPageHtml = wrapInParchmentScroll(innerScrollHtml, badgeHtml, startRolled);

  const sealButton = `
    <button type="button" class="btn ${lesson.completed ? 'btn-moss' : 'btn-brass'}" id="btn-toggle-lesson-done">
      ${pxStatusIcon(lesson.completed)} ${lesson.completed ? 'Seal Stamped' : 'Stamp Seal'}
    </button>`;

  // The quiz is in the scroll itself, so the margin only says how it stands.
  const quizPanel = () => `
    <section class="sage-riddle" aria-labelledby="riddle-heading">
      <h2 id="riddle-heading">${pxIcon('quill')} Sage's Scroll</h2>
      <p class="quiz-standing" id="quiz-standing">${describeQuiz(lesson)}</p>
      <div class="riddle-actions">
        <button type="button" class="btn btn-crimson" data-jump-quiz>${pxIcon('quill')} Take the Quiz</button>
        ${sealButton}
      </div>
    </section>
    ${savedAnswer.trim() ? `<section class="margin-card"><h3>Your Earlier Answer</h3><p class="earlier-answer">${escapeHtml(savedAnswer)}</p></section>` : ''}`;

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
        ${sealButton}
      </div>
      <p class="recall-save-status" id="recall-save-status" aria-live="polite">${savedAnswer ? 'Saved' : 'Unsaved'}</p>
      ${lesson.hasContent ? `<div class="recall-check" id="recall-check">${renderRecallCheck(lesson)}</div>` : ''}
    </section>`;

  const marginPageHtml = `
    ${lesson.quiz ? quizPanel() : riddlePanel()}

    <section class="margin-card">
      <h3>Scroll Status</h3>
      <p style="margin:0;color:var(--ink-page-secondary);">
        <strong>Scroll ${lesson.number} of ${total}</strong> &middot; ${pxGemForLevel(lesson.level?.key)} ${escapeHtml(lesson.level?.label || 'Foundational')}<br>
        ${lesson.quiz ? 'Each right answer earns 20 XP. Stamping the seal earns 50.' : 'Notes save as you write. Inscribe still stamps the entry for XP.'}
      </p>
    </section>
  `;

  renderGrimoireSpread(detail, { rightPageHtml, marginPageHtml, subLabel: `Scroll ${lesson.number}` });
  bindTypeScaleControls();

  const prose = els.main.querySelector('.parchment-scroll .prose');
  if (detail.form) numberStops(prose);
  mountQuestions(prose, () =>
    quizFor(detail, lesson, {
      onSaved: () => {
        document.getElementById('quiz-standing').textContent = describeQuiz(lesson);
      },
      next: lesson.completed ? null : { text: 'Stamp the seal', press: () => setLessonSealed(detail, lesson.number, true) },
    })
  );

  const saveRecall = lesson.quiz ? null : bindNoteAutosave({
    input: document.getElementById('recall-answer-input'),
    status: document.getElementById('recall-save-status'),
    save: (answer) => api.saveNote(detail.category, detail.slug, { lessonNumber: lesson.number, answer }),
    retryHint: 'Could not save — try Inscribe again',
    failedToast: 'Could not save recall note',
    savedToast: 'Recall note inscribed (+25 XP)',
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
    btn.textContent = `Conjuring Scroll ${lesson.number}...`;
    if (await writeLesson(detail, lesson)) {
      await refreshWorkspaceAndSelect(detail.category, detail.slug, 'lesson', lesson.number);
    } else {
      btn.disabled = false;
      btn.textContent = `Generate Scroll ${lesson.number}`;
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
  renderGrimoireSpread(detail, { rightPageHtml, subLabel: 'Capstone' });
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
  renderGrimoireSpread(detail, { rightPageHtml, subLabel: 'References' });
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

  const rightPageHtml = `
    ${switcherHtml}
    <article class="prose">
      ${renderMarkdown(content, {
        assetBaseUrl: api.getAssetBaseUrl(detail.category, detail.slug),
      })}
    </article>
  `;

  const marginPageHtml =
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
      : `
      <section class="margin-card">
        <h3>${isCapstone ? `${pxIcon('capstone')} Capstone Synthesis` : `${pxIcon('books')} Durable Reference`}</h3>
        <p style="margin:0;color:var(--ink-page-secondary);">${isCapstone ? 'High-signal 5-minute review artifact distilled from all scrolls in this course.' : 'Permanent architectural reference and decision guide for this topic.'}</p>
      </section>
    `;

  renderGrimoireSpread(detail, {
    rightPageHtml,
    marginPageHtml,
    subLabel: isCapstone ? 'Capstone' : 'References',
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
    save: (selfTestNote) => api.saveNote(detail.category, detail.slug, { selfTestNote }),
    retryHint: 'Could not save — try Save Self-Test again',
    failedToast: 'Could not save self-test',
    savedToast: 'Self-test saved (+25 XP)',
    clearedToast: 'Self-test cleared',
  });
  document.getElementById('btn-save-selftest')?.addEventListener('click', () => saveSelfTest({ announce: true }));
}

/** Everything a file view shows except the learner's own notes, which are already in its text field. */
function fileViewSignature(detail, filePath, content) {
  return JSON.stringify([filePath, content, { ...detail, notes: null }]);
}

function openNewTomeModal(category = 'system-design', { title = '', scopeNote = '', familiarity = 'new' } = {}) {
  const nameInput = document.getElementById('new-topic-name');
  const catInput = document.getElementById('new-topic-category');
  const scopeInput = document.getElementById('new-topic-scope');
  if (nameInput) nameInput.value = title;
  if (catInput) catInput.value = category || 'system-design';
  if (scopeInput) scopeInput.value = scopeNote;
  const radio = document.querySelector(`#form-new-topic input[name="familiarity"][value="${familiarity}"]`);
  if (radio) radio.checked = true;
  openDialog('modal-new-topic');
}

function openGenerateModal(category = 'databases', { title = '', scopeHint = '' } = {}) {
  const titleInput = document.getElementById('gen-topic-title');
  const catInput = document.getElementById('gen-category');
  const scopeInput = document.getElementById('gen-scope');
  if (titleInput) titleInput.value = title;
  if (catInput) catInput.value = category || 'databases';
  if (scopeInput) scopeInput.value = scopeHint;
  openDialog('modal-generate');
}

async function showDashboard({ collapseShelf = true } = {}) {
  await flushPendingRecall();
  unmountReader();
  const isNewView = state.activeView !== 'dashboard';
  // Notes, ratings, and seals from the view being left may be newer than the loaded workspace.
  if (isNewView) state.workspace = await api.getWorkspace().catch(() => state.workspace);
  state.activeView = 'dashboard';
  state.selectedCategory = null;
  state.selectedTopic = null;
  state.topicDetail = null;
  state.activeLessonNumber = null;
  state.activeFilePath = null;
  if (collapseShelf) state.shelfCollapsed = true;

  document.title = "Guild Hall | Alchemist's Codex";
  updateHash();
  renderBookshelf();
  renderDashboard({
    container: els.main,
    workspace: state.workspace,
    handlers: {
      playSfx,
      showToast,
      openLesson: (cat, slug, num) => selectLesson(cat, slug, num, { animate: false }),
      openSyllabus: (cat, slug) => selectTopic(cat, slug, 'syllabus'),
      openNewTome: (cat, opts) => openNewTomeModal(cat, opts),
      openGenerate: (cat, opts) => openGenerateModal(cat, opts),
      openIngest: () => openIngestForTopic(),
      rateLesson: (...args) => trackReviewSave(rateLesson(...args)),
      saveReview: (...args) => trackReviewSave(api.saveReview(...args)),
    },
  });
  scrollToTopOfNewView(isNewView);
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
  scrollToTopOfNewView(isNewView);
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
  scrollToTopOfNewView(isNewView);
}

/** Load the library again. Resolves to whether anything in it changed. */
async function refreshWorkspace() {
  while (true) {
    const saves = reviewSaves;
    await saves;
    const latest = await api.getWorkspace();
    // A review given during the load may be missing from it, so load again.
    if (saves !== reviewSaves) continue;
    // The dashboard writes reviews into the copy it was drawn from, so keep that copy unless it is out of date.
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
  // Saving a review from the dashboard echoes back as a file change. Redrawing for it would drop focus.
  if (state.activeView === 'dashboard' && !changed) return;
  if (state.activeView === 'dashboard' || !state.selectedCategory || !state.selectedTopic) {
    await showDashboard({ collapseShelf: false });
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
  state.workspace = await api.getWorkspace();
  if (view === 'lesson' && subTarget) {
    await selectLesson(category, topic, subTarget);
  } else if (view === 'file' && subTarget) {
    await selectTopicFile(category, topic, subTarget);
  } else {
    await selectTopic(category, topic, 'syllabus');
  }
}

function openIngestForTopic(category = '', topic = '') {
  els.ingestCat.value = category;
  els.ingestTopic.value = topic;
  els.ingestRaw.value = '';
  els.ingestDetect.textContent = say('Waiting for markdown content...', '');
  openDialog('modal-ingest');
}

/** What a phone says about pasted text, by what it turned out to be. */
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
  document.getElementById('settings-offline').hidden = false;
  document.getElementById('offline-install-hint').hidden = isHomeScreenApp();
  document.getElementById('library-sync-title').textContent = 'Your Progress:';
  document.getElementById('library-sync-text').textContent =
    'Seals, recall notes, and quiz XP are saved in this browser, on this device only.';

  let wasSaving = false;
  startOfflineCopy({
    onStatus: (status) => {
      const { label, short, text } = OFFLINE_STATUS[status];
      state.offline = { short, text, isHomeScreenApp: isHomeScreenApp() };
      if (isPhone()) phone.refresh();
      els.syncStatus.dataset.offline = status;
      els.syncStatus.title = text;
      els.syncStatus.querySelector('.sync-label').textContent = label;
      document.getElementById('offline-status-text').textContent = text;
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
    els.genKeyStatus.textContent = say(`Gemini API ready (${state.settings.model}).`, 'Your Gemini key is set.');
    els.settingsKeyHint.textContent = say(
      'A Gemini API key is configured. Leave blank to keep existing key.',
      'A key is saved. Leave this blank to keep it.'
    );
  } else {
    els.genKeyStatus.textContent = say(
      'No API key configured yet — add one in Settings or use Paste AI.',
      'You need a Gemini key first. Add it on the You tab.'
    );
    els.settingsKeyHint.textContent = say('Not required if you paste AI outputs directly.', 'Only “Generate with AI” needs a key.');
  }
}

async function openSettings() {
  await loadSettings();
  openDialog('modal-settings');
}

/** Draw the page that the address names. */
async function openAddress() {
  if (isPhone()) {
    await phone.start();
    return;
  }
  const route = parseHash();
  historyFromPop = true;
  state.openLab = route?.lab ?? null;
  try {
    if (!route) await showDashboard();
    else await refreshWorkspaceAndSelect(route.category, route.topic, route.view, route.lessonNumber || route.filePath);
  } catch {
    await showDashboard();
  } finally {
    historyFromPop = false;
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
    const savedSfx = localStorage.getItem('codex-sfx');
    if (savedSfx === 'true') state.sfxEnabled = true;
    if (savedSfx === 'false') state.sfxEnabled = false;
  } catch {
    // Ignore storage access errors
  }

  initThemeControls({
    quickButton: document.getElementById('btn-theme-quick'),
    radioGroupName: 'colorScheme',
    systemLabelEl: document.getElementById('label-theme-system'),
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
    showDashboard();
  });

  els.dashboardBtn?.addEventListener('click', () => {
    playSfx('select');
    showDashboard();
  });

  // Mobile Bottom App Dock Controls
  els.dockGuild?.addEventListener('click', () => {
    playSfx('select');
    showDashboard();
    window.scrollTo({ top: 0, behavior: reducedMotionMedia.matches ? 'auto' : 'smooth' });
  });

  els.dockShelf?.addEventListener('click', () => {
    playSfx('select');
    state.shelfCollapsed = !state.shelfCollapsed;
    syncShelfUi();
    if (!state.shelfCollapsed) {
      els.bookshelfSection.scrollIntoView({ behavior: reducedMotionMedia.matches ? 'auto' : 'smooth', block: 'start' });
    }
  });

  els.dockContinue?.addEventListener('click', () => {
    playSfx('select');
    const saved = getLastVisited();
    const allTopics = (state.workspace.categories || []).flatMap((c) => c.topics || []);
    const targetTopic =
      (saved && allTopics.find((t) => t.category === saved.category && t.slug === saved.topic)) ||
      allTopics[0];
    if (!targetTopic) {
      showToast('Create or paste a course first!');
      return;
    }
    if (saved && saved.category === targetTopic.category && saved.topic === targetTopic.slug && saved.lessonNumber) {
      selectLesson(targetTopic.category, targetTopic.slug, saved.lessonNumber, { animate: false });
    } else {
      selectTopicSmart(targetTopic.category, targetTopic.slug);
    }
    window.scrollTo({ top: 0, behavior: reducedMotionMedia.matches ? 'auto' : 'smooth' });
  });

  els.dockCreate?.addEventListener('click', () => {
    playSfx('select');
    openDialog('modal-mobile-create');
  });

  document.getElementById('btn-sheet-ingest')?.addEventListener('click', () => {
    closeDialog('modal-mobile-create');
    openIngestForTopic(state.selectedCategory || '', state.selectedTopic || '');
  });
  document.getElementById('btn-sheet-generate')?.addEventListener('click', () => {
    closeDialog('modal-mobile-create');
    openGenerateModal(state.selectedCategory || 'databases');
  });
  document.getElementById('btn-sheet-new-tome')?.addEventListener('click', () => {
    closeDialog('modal-mobile-create');
    openNewTomeModal(state.selectedCategory || 'system-design');
  });

  window.addEventListener('hashchange', async () => {
    if (isPhone()) {
      await phone.show();
      return;
    }
    const route = parseHash();
    if (route && isShowing(route)) {
      goToLab(route.lab ?? null);
      return;
    }
    historyFromPop = true;
    state.openLab = route?.lab ?? null;
    try {
      if (!route) {
        if (state.activeView !== 'dashboard') await showDashboard();
        return;
      }
      await refreshWorkspaceAndSelect(route.category, route.topic, route.view, route.lessonNumber || route.filePath);
    } catch {
      await showDashboard();
    } finally {
      historyFromPop = false;
    }
  });

  els.toggleShelfBtn.addEventListener('click', () => {
    playSfx('select');
    state.shelfCollapsed = !state.shelfCollapsed;
    syncShelfUi();
  });

  els.sfxBtn.addEventListener('click', () => setSound(!state.sfxEnabled));

  document.getElementById('btn-open-add')?.addEventListener('click', () => {
    playSfx('select');
    openDialog('modal-mobile-create');
  });

  document.getElementById('lightbox-img')?.addEventListener('click', (event) => {
    event.currentTarget.classList.toggle('is-zoomed');
  });

  bindReaderKeys();

  els.folderSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderBookshelf();
  });

  document.getElementById('btn-open-new-topic').addEventListener('click', () => openDialog('modal-new-topic'));
  document.getElementById('btn-open-ingest').addEventListener('click', () => openIngestForTopic());
  document.getElementById('btn-open-generate').addEventListener('click', () => openDialog('modal-generate'));
  document.getElementById('btn-open-settings').addEventListener('click', openSettings);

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
      els.ingestDetect.textContent = say(
        `Detected: ${info.summary}${info.suggestedCategory ? ` → realm: ${info.suggestedCategory}` : ''}`,
        PASTED_KINDS[info.kind] || ''
      );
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
    showToast(say('Bound new course tome', 'Course added'));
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
    submitBtn.textContent = say('Conjuring Syllabus...', 'Writing the outline…');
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
      showToast(say('New syllabus tome created', 'Course added'));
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
  state.workspace = await api.getWorkspace();
  phone = createPhoneUi({
    main: els.main,
    state,
    playSfx,
    showToast,
    bindNoteAutosave,
    flushPendingRecall,
    refreshWorkspace,
    saveLessonDone: saveLessonSealed,
    saveRating: (...args) => trackReviewSave(rateLesson(...args)),
    saveReview: (...args) => trackReviewSave(api.saveReview(...args)),
    quizFor,
    writeLesson,
    wireLessonExtras: () => wireCommonStageControls(),
    setSound,
    openIngest: openIngestForTopic,
    openGenerate: openGenerateModal,
    openNewCourse: openNewTomeModal,
    openSettings,
  });
  await openAddress();
  window.addEventListener('ui-change', followScreenSize);

  connectSSE();
}

init();
