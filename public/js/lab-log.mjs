/** Which labs are finished, kept in this browser, and how one gets marked as finished. */
import { pxIcon } from './pixel-icons.mjs';

const LABS_STORAGE_KEY = 'codex-labs-done';

export function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getCompletedLabs() {
  try {
    const arr = JSON.parse(localStorage.getItem(LABS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function finishExperiment(card, labId, hooks) {
  const set = getCompletedLabs();
  const isNew = !set.has(labId);
  if (isNew) {
    set.add(labId);
    try {
      localStorage.setItem(LABS_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch {
      // ignore storage errors
    }
    hooks?.onLabCompleted?.(labId);
    hooks?.playSfx?.('seal');
    hooks?.showToast?.('Sandbox experiment verified! +15 XP');
  } else {
    hooks?.playSfx?.('confirm');
  }
  const badge = card.querySelector('.sandbox-status-badge');
  if (badge) {
    badge.classList.add('is-done');
    badge.innerHTML = `${pxIcon('seal-done')} LAB VERIFIED`;
  }
}
