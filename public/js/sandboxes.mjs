/** Every lab in the library, and what puts them into a lesson. */
import { AI_SANDBOX_REGISTRY, escapeHtml, getCompletedLabs } from './ai-sandboxes.mjs?v=10';
import { DATABASE_LABS } from './database-labs.mjs?v=1';
import { ENCRYPTION_LABS } from './encryption-labs.mjs?v=3';
import { hangDoor } from './lab-room.mjs?v=3';
import { pxIcon, pxStatusIcon } from './pixel-icons.mjs';
import { SHIPPING_SANDBOX_REGISTRY } from './shipping-sandboxes.mjs?v=2';

export { getCompletedLabs };

/** Labs that are worked right inside the lesson. */
const SANDBOX_REGISTRY = {
  ...AI_SANDBOX_REGISTRY,
  ...SHIPPING_SANDBOX_REGISTRY,
};

/** Labs behind a door, each in a room that fills the screen. */
const ROOM_REGISTRY = { ...DATABASE_LABS, ...ENCRYPTION_LABS };

export const LAB_NAMES = Object.keys({ ...SANDBOX_REGISTRY, ...ROOM_REGISTRY });
export const LAB_COUNT = LAB_NAMES.length;

/** How many of them are finished. Labs that no longer exist don't count, even if they were finished once. */
export function countFinishedLabs() {
  const finished = getCompletedLabs();
  return LAB_NAMES.filter((name) => finished.has(name)).length;
}

function updateLabBadge(card, labId) {
  const badge = card.querySelector('.sandbox-status-badge');
  if (!badge) return;
  const done = getCompletedLabs().has(labId);
  badge.classList.toggle('is-done', done);
  badge.innerHTML = done ? `${pxStatusIcon(true)} LAB VERIFIED` : `${pxIcon('bolt')} LIVE SANDBOX`;
}

/**
 * Set up every ```sandbox block in a lesson. A lab with a room becomes its door. The rest are built in place.
 */
export function mountSandboxes(rootEl, hooks = {}) {
  if (!rootEl) return;
  for (const card of rootEl.querySelectorAll('[data-sandbox-type]')) {
    const type = card.dataset.sandboxType;
    if (ROOM_REGISTRY[type]) {
      hangDoor(card, ROOM_REGISTRY[type], hooks);
      continue;
    }
    const mountFn = SANDBOX_REGISTRY[type];
    updateLabBadge(card, type);
    if (!mountFn) {
      const body = card.querySelector('.sandbox-body');
      if (body) body.innerHTML = `<p class="sb-hint">Unknown sandbox type: <code>${escapeHtml(type)}</code>.</p>`;
      continue;
    }
    try {
      mountFn(card, hooks);
    } catch (err) {
      const body = card.querySelector('.sandbox-body');
      if (body) body.innerHTML = `<p class="sb-result sb-res-bad">Sandbox initialization error: ${escapeHtml(err.message)}</p>`;
    }
  }
}
