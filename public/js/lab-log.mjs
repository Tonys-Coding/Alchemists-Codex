/** Which labs are finished, kept in this browser, and how one gets marked as finished. */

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

/** Mark a lab as finished. `hooks.onLabCompleted` hears about it every time, and the sound says whether it is the first. */
export function finishExperiment(labId, hooks) {
  const set = getCompletedLabs();
  if (set.has(labId)) {
    hooks.onLabCompleted(labId);
    hooks.playSfx('confirm');
    return;
  }
  set.add(labId);
  try {
    localStorage.setItem(LABS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
  hooks.onLabCompleted(labId);
  hooks.playSfx('seal');
}
