const SCROLL_PREFIX = 'codex-scroll:';
const HIGHLIGHT_PREFIX = 'codex-highlights:';
const TYPE_SCALE_KEY = 'codex-type-scale';
const TYPE_STEPS = [0.9, 1, 1.12, 1.24, 1.38, 1.5];

let spyObserver = null;
let progressHandler = null;
let highlightLayer = null;
let spyLockedUntil = 0;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scrollBehavior() {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

function lessonStorageKey(category, topic, lessonNumber) {
  return `${category}/${topic}/${lessonNumber}`;
}

function nearestTypeStep(value) {
  return TYPE_STEPS.reduce((best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best), 1);
}

function readTypeScale() {
  try {
    const stored = localStorage.getItem(TYPE_SCALE_KEY);
    if (stored == null || stored === '') return 1;
    const raw = Number(stored);
    if (Number.isFinite(raw)) return nearestTypeStep(raw);
  } catch {
    // Ignore storage errors
  }
  return 1;
}

function writeTypeScale(scale) {
  try {
    localStorage.setItem(TYPE_SCALE_KEY, String(scale));
  } catch {
    // Ignore storage errors
  }
}

function applyTypeScale(scale) {
  const next = nearestTypeStep(scale);
  document.documentElement.style.setProperty('--reader-scale', String(next));
  writeTypeScale(next);
  syncTypeScaleControls(next);
  return next;
}

export function initTypeScale() {
  applyTypeScale(readTypeScale());
}

export function bindTypeScaleControls() {
  const root = document.querySelector('.reader-magnifier');
  if (!root || root.dataset.bound === 'true') {
    syncTypeScaleControls(readTypeScale());
    return;
  }
  root.dataset.bound = 'true';
  root.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-type-scale]') : null;
    if (!(button instanceof HTMLButtonElement) || button.disabled) return;
    const current = readTypeScale();
    const index = TYPE_STEPS.indexOf(current);
    if (button.dataset.typeScale === 'reset') {
      applyTypeScale(1);
      return;
    }
    const delta = Number(button.dataset.typeScale);
    const nextIndex = Math.min(TYPE_STEPS.length - 1, Math.max(0, index + delta));
    applyTypeScale(TYPE_STEPS[nextIndex]);
  });
  syncTypeScaleControls(readTypeScale());
}

function syncTypeScaleControls(scale) {
  const index = TYPE_STEPS.indexOf(nearestTypeStep(scale));
  const shrink = document.querySelector('[data-type-scale="-1"]');
  const enlarge = document.querySelector('[data-type-scale="1"]');
  if (shrink instanceof HTMLButtonElement) shrink.disabled = index <= 0;
  if (enlarge instanceof HTMLButtonElement) enlarge.disabled = index >= TYPE_STEPS.length - 1;
  const status = document.getElementById('reader-type-status');
  if (status) status.textContent = `Text size ${Math.round(nearestTypeStep(scale) * 100)} percent`;
}

export function stepTypeScale(delta) {
  const current = readTypeScale();
  const index = TYPE_STEPS.indexOf(current);
  const nextIndex = Math.min(TYPE_STEPS.length - 1, Math.max(0, index + delta));
  applyTypeScale(TYPE_STEPS[nextIndex]);
}

export function saveReadingPosition(category, topic, lessonNumber) {
  if (!category || !topic || !lessonNumber) return;
  try {
    localStorage.setItem(
      `${SCROLL_PREFIX}${lessonStorageKey(category, topic, lessonNumber)}`,
      String(Math.round(window.scrollY))
    );
  } catch {
    // Ignore storage errors
  }
}

export function restoreReadingPosition(category, topic, lessonNumber) {
  try {
    const raw = localStorage.getItem(`${SCROLL_PREFIX}${lessonStorageKey(category, topic, lessonNumber)}`);
    const top = Number.parseInt(raw || '', 10);
    if (Number.isFinite(top) && top > 0) {
      window.scrollTo({ top, behavior: 'auto' });
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

function readHighlights(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(`${HIGHLIGHT_PREFIX}${key}`) || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string' && item.trim()) : [];
  } catch {
    return [];
  }
}

function writeHighlights(key, items) {
  try {
    localStorage.setItem(`${HIGHLIGHT_PREFIX}${key}`, JSON.stringify(items.slice(-24)));
  } catch {
    // Ignore storage errors
  }
}

function clearHighlightMarks(root) {
  for (const mark of root.querySelectorAll('mark.codex-highlight')) {
    const parent = mark.parentNode;
    if (!parent) continue;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  }
}

function applyStoredHighlights(root, texts) {
  for (const text of texts) {
    const needle = text.trim();
    if (needle.length < 3) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.parentElement?.closest('mark.codex-highlight, code, pre, textarea')) {
        node = walker.nextNode();
        continue;
      }
      const idx = node.nodeValue.indexOf(needle);
      if (idx >= 0) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + needle.length);
        const mark = document.createElement('mark');
        mark.className = 'codex-highlight';
        try {
          range.surroundContents(mark);
        } catch {
          // Skip ranges that cross element boundaries
        }
        break;
      }
      node = walker.nextNode();
    }
  }
}

function hideHighlightLayer() {
  highlightLayer?.remove();
  highlightLayer = null;
}

function showHighlightLayer(range, key, prose) {
  hideHighlightLayer();
  const rect = range.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'highlight-layer';
  layer.innerHTML = `
    <button type="button" class="btn btn-brass" data-highlight-save>Highlight</button>
    <button type="button" class="btn btn-parchment" data-highlight-clear>Clear marks</button>
  `;
  layer.style.top = `${Math.max(8, rect.top + window.scrollY - 44)}px`;
  layer.style.left = `${Math.max(8, rect.left + window.scrollX)}px`;
  document.body.append(layer);
  highlightLayer = layer;

  layer.querySelector('[data-highlight-save]')?.addEventListener('click', () => {
    const text = range.toString().trim();
    if (text.length < 3) return;
    const next = [...readHighlights(key), text];
    writeHighlights(key, next);
    applyStoredHighlights(prose, [text]);
    window.getSelection()?.removeAllRanges();
    hideHighlightLayer();
  });

  layer.querySelector('[data-highlight-clear]')?.addEventListener('click', () => {
    writeHighlights(key, []);
    clearHighlightMarks(prose);
    hideHighlightLayer();
  });
}

function updateProgress() {
  const bar = document.getElementById('reading-progress');
  const fill = document.getElementById('reading-progress-fill');
  const scroll = document.getElementById('active-scroll');
  if (!bar || !fill || !scroll) return;
  const rect = scroll.getBoundingClientRect();
  const start = window.scrollY + rect.top;
  const end = start + scroll.offsetHeight - window.innerHeight;
  const span = Math.max(1, end - start);
  const pct = Math.min(100, Math.max(0, ((window.scrollY - start) / span) * 100));
  fill.style.width = `${pct}%`;
  bar.hidden = false;
  bar.setAttribute('aria-valuenow', String(Math.round(pct)));
}

function setActiveToc(id) {
  for (const pill of document.querySelectorAll('.scroll-toc-pill[data-jump-sec]')) {
    const current = pill.dataset.jumpSec === id;
    pill.classList.toggle('is-active', current);
    if (current) pill.setAttribute('aria-current', 'true');
    else pill.removeAttribute('aria-current');
  }
}

function jumpToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  spyLockedUntil = Date.now() + 700;
  setActiveToc(id);
  target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
}

/**
 * Show the learner's highlights in a lesson, and offer to add one when they select text.
 * `event` is how a finished selection announces itself. Touch screens have no "mouseup" for it.
 */
export function mountHighlights(prose, category, topic, lessonNumber, { event = 'mouseup', signal } = {}) {
  const key = lessonStorageKey(category, topic, lessonNumber);
  applyStoredHighlights(prose, readHighlights(key));
  const target = event === 'selectionchange' ? document : prose;
  let waiting = null;
  const check = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      hideHighlightLayer();
      return;
    }
    const range = selection.getRangeAt(0);
    if (!prose.contains(range.commonAncestorContainer)) return;
    showHighlightLayer(range, key, prose);
  };
  const listener = () => {
    if (event === 'mouseup') {
      check();
      return;
    }
    // The selection changes many times while a finger is moving, so wait until it rests.
    clearTimeout(waiting);
    waiting = setTimeout(check, 300);
  };
  target.addEventListener(event, listener, { signal });
  signal?.addEventListener('abort', () => {
    clearTimeout(waiting);
    hideHighlightLayer();
  });
}

export function unmountReader() {
  spyObserver?.disconnect();
  spyObserver = null;
  if (progressHandler) {
    window.removeEventListener('scroll', progressHandler);
    progressHandler = null;
  }
  hideHighlightLayer();
  const bar = document.getElementById('reading-progress');
  if (bar) bar.hidden = true;
  document.getElementById('reader-recall-pill')?.remove();
  document.body.classList.remove('is-reader-lesson');
}

export function mountReader({
  category,
  topic,
  lessonNumber,
  reducedMotion = false,
  onPrevLesson,
  onNextLesson,
  onToggleFocus,
} = {}) {
  unmountReader();
  const prose = document.querySelector('.grimoire-right-page .prose');
  const toc = document.querySelector('.scroll-toc-bar');
  if (!prose || !lessonNumber) return;

  document.body.classList.add('is-reader-lesson');

  const headings = [...prose.querySelectorAll('h2[id], h3[id]')];
  if (toc && headings.length) {
    spyObserver = new IntersectionObserver(
      (entries) => {
        if (Date.now() < spyLockedUntil) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible?.target?.id) setActiveToc(visible.target.id);
      },
      { rootMargin: '-28% 0px -58% 0px', threshold: [0, 0.2, 0.6] }
    );
    for (const heading of headings) spyObserver.observe(heading);
    setActiveToc(headings[0].id);
  }

  for (const pill of document.querySelectorAll('[data-jump-sec]')) {
    pill.addEventListener('click', () => jumpToSection(pill.dataset.jumpSec));
  }

  progressHandler = () => {
    updateProgress();
    saveReadingPosition(category, topic, lessonNumber);
  };
  window.addEventListener('scroll', progressHandler, { passive: true });
  updateProgress();

  mountHighlights(prose, category, topic, lessonNumber);

  if (!document.getElementById('reader-recall-pill') && document.getElementById('recall-answer-input')) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'reader-recall-pill';
    pill.className = 'reader-recall-pill';
    pill.textContent = 'Recall';
    pill.addEventListener('click', () => {
      const input = document.getElementById('recall-answer-input');
      input?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      input?.focus();
    });
    document.body.append(pill);
  }

  bindTypeScaleControls();
  mountReader._keys = { onPrevLesson, onNextLesson, onToggleFocus, jumpToSection, headings };
}

export function bindReaderKeys() {
  window.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
    if (event.key === 'Escape') {
      hideHighlightLayer();
      document.getElementById('modal-reader-keys')?.close();
      return;
    }
    if (typing || document.querySelector('dialog.room[open]')) return;

    if (!event.metaKey && !event.ctrlKey && !event.altKey && document.body.classList.contains('is-reader-lesson')) {
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        stepTypeScale(1);
        return;
      }
      if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        stepTypeScale(-1);
        return;
      }
      if (event.key === '0') {
        event.preventDefault();
        applyTypeScale(1);
        return;
      }
    }

    if (event.key === '?' || (event.shiftKey && event.key === '/')) {
      event.preventDefault();
      document.getElementById('modal-reader-keys')?.showModal();
      return;
    }

    const keys = mountReader._keys;
    if (!document.body.classList.contains('is-reader-lesson') || !keys) return;

    if (event.key === 'ArrowLeft' || event.key === '[') {
      event.preventDefault();
      keys.onPrevLesson?.();
    } else if (event.key === 'ArrowRight' || event.key === ']') {
      event.preventDefault();
      keys.onNextLesson?.();
    } else if (event.key === 'j' || event.key === 'k') {
      event.preventDefault();
      const ids = (keys.headings || []).map((heading) => heading.id);
      const active = document.querySelector('.scroll-toc-pill.is-active')?.dataset.jumpSec;
      const index = Math.max(0, ids.indexOf(active));
      const next = event.key === 'j' ? Math.min(ids.length - 1, index + 1) : Math.max(0, index - 1);
      if (ids[next]) keys.jumpToSection(ids[next]);
    } else if (event.key === 'f') {
      event.preventDefault();
      keys.onToggleFocus?.();
    } else if (event.key === 't') {
      event.preventDefault();
      document.querySelector('.scroll-toc-bar')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    }
  });
}

export function animateCount(el, nextText) {
  if (!el) return;
  el.textContent = nextText;
  if (prefersReducedMotion()) return;
  el.classList.remove('is-counting');
  void el.offsetWidth;
  el.classList.add('is-counting');
}
