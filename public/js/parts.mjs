/** The parts of a page, in a sidebar beside it: a list to jump around with, which folds up into a strip of numbers. */
import { escapeHtml } from './lab-log.mjs?v=2';
import { pxIcon } from './pixel-icons.mjs';

const FOLDED_KEY = 'codex-parts-folded';
/** Below this width there is no room for a sidebar, so the list opens from a bar above the page. */
const wide = globalThis.matchMedia?.('(min-width: 1100px)') ?? { matches: true, addEventListener() {} };

function readFolded() {
  try {
    return localStorage.getItem(FOLDED_KEY) === 'yes';
  } catch {
    return false;
  }
}

/** The sidebar, still without its list. `mountParts` fills that in once the page is drawn. */
export function partsSidebar({ minutes, isFocused, unit = 'Scroll' }) {
  return `
    <nav class="parts" id="parts" aria-label="Parts of this ${unit.toLowerCase()}">
      <div class="parts-head">
        <p class="parts-title">${unit === 'Page' ? 'On' : 'In'} this ${unit.toLowerCase()}</p>
        <p class="parts-now" aria-hidden="true"></p>
        <button type="button" class="sidebar-toggle-btn" id="btn-toggle-parts" aria-controls="parts-body">${pxIcon('sidebar-hide')}</button>
      </div>
      <div class="parts-body" id="parts-body">
        <ol class="parts-list"></ol>
        <div class="parts-foot">
          <span class="parts-time">~${minutes} min read</span>
          <button type="button" class="btn btn-parchment parts-focus" id="btn-toggle-focus" aria-pressed="${isFocused}">Focus Mode</button>
        </div>
      </div>
    </nav>`;
}

/** What there is to jump to: every section, every lab with a room of its own, and the questions at the end. */
function findParts(page) {
  const found = page.querySelectorAll('.prose > h2[id]:not(:first-child), .prose > .door-wall, .prose > .quiz, .sage-riddle');
  return [...found].map((el, i) => {
    el.id ||= `part-${i + 1}`;
    if (el.matches('.door-wall')) return { el, kind: 'lab', title: `Lab: ${el.querySelector('.door-title').textContent}` };
    if (el.matches('.quiz')) return { el, kind: 'quiz', title: 'Quiz' };
    if (el.matches('.sage-riddle')) return { el, kind: 'quiz', title: el.querySelector('h2').textContent.trim() };
    return { el, kind: 'section', title: el.textContent.trim() };
  });
}

const MARKS = { lab: '<span class="parts-door"></span>', quiz: pxIcon('quill') };

/**
 * Fill the list, and keep it on the part being read. Returns { step, focus, stop }, or null on a page with nothing to list.
 * `behavior()` says how to scroll.
 */
export function mountParts(page, { behavior }) {
  const sidebar = page.querySelector('#parts');
  const parts = sidebar ? findParts(page) : [];
  if (!parts.length) {
    if (sidebar) sidebar.hidden = true;
    return null;
  }
  const stage = sidebar.parentElement;
  const list = sidebar.querySelector('.parts-list');
  const toggle = sidebar.querySelector('#btn-toggle-parts');
  const now = sidebar.querySelector('.parts-now');
  let number = 0;
  list.innerHTML = parts
    .map(({ el, kind, title }) => {
      if (kind === 'section') number += 1;
      return `
        <li>
          <button type="button" class="part-link is-${kind}" data-jump-sec="${escapeHtml(el.id)}" title="${escapeHtml(title)}">
            <span class="part-mark" aria-hidden="true">${MARKS[kind] || number}</span>
            <span class="part-name">${escapeHtml(title)}</span>
          </button>
        </li>`;
    })
    .join('');
  const links = [...list.querySelectorAll('.part-link')];

  let isFolded = readFolded(); // the sidebar, on a wide window
  let isOpen = false; // the list under the bar, on a narrow one
  const showFolding = () => {
    const isShown = wide.matches ? !isFolded : isOpen;
    stage.classList.toggle('is-parts-folded', wide.matches && isFolded);
    sidebar.classList.toggle('is-open', !wide.matches && isOpen);
    const name = isShown ? 'Fold up the parts list' : 'Show the parts list';
    toggle.setAttribute('aria-expanded', String(isShown));
    toggle.setAttribute('aria-label', name);
    toggle.title = name;
    toggle.innerHTML = pxIcon(isShown ? 'sidebar-hide' : 'sidebar-show');
  };

  let current = -1;
  const mark = (index) => {
    if (index === current) return;
    current = index;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    now.textContent = parts[index].title;
    // Only the list itself may move, never the page.
    const link = links[index];
    const top = link.offsetTop - list.offsetTop;
    const body = list.parentElement;
    if (top < body.scrollTop || top + link.offsetHeight > body.scrollTop + body.clientHeight) body.scrollTop = top - body.clientHeight / 3;
  };

  let heldUntil = 0;
  const follow = () => {
    if (Date.now() < heldUntil) return;
    const line = window.innerHeight * 0.36;
    const isAtEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    const passed = parts.findLastIndex(({ el }) => el.getBoundingClientRect().top <= line);
    mark(isAtEnd && window.scrollY > 0 ? parts.length - 1 : Math.max(0, passed));
  };
  const jump = (index) => {
    heldUntil = Date.now() + 700;
    mark(index);
    isOpen = false;
    showFolding();
    parts[index].el.scrollIntoView({ behavior: behavior(), block: 'start' });
  };

  toggle.addEventListener('click', () => {
    if (wide.matches) {
      isFolded = !isFolded;
      try {
        localStorage.setItem(FOLDED_KEY, isFolded ? 'yes' : 'no');
      } catch {
        // Storage is full or turned off, so it opens again next time.
      }
    } else isOpen = !isOpen;
    showFolding();
  });
  list.addEventListener('click', (event) => {
    const link = event.target.closest('.part-link');
    if (link) jump(links.indexOf(link));
  });
  const listening = new AbortController();
  const { signal } = listening;
  window.addEventListener('scroll', follow, { passive: true, signal });
  wide.addEventListener('change', showFolding, { signal });
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!isOpen || sidebar.contains(event.target)) return;
      isOpen = false;
      showFolding();
    },
    { signal }
  );
  showFolding();
  follow();
  return {
    step: (by) => jump(Math.min(parts.length - 1, Math.max(0, current + by))),
    focus: () => {
      if (toggle.getAttribute('aria-expanded') === 'false') toggle.click();
      links[current].focus();
    },
    stop: () => listening.abort(),
  };
}
