/** Every lab in the library, and what puts them into a lesson. */
import { AI_LABS } from './ai-labs.mjs?v=3';
import { DATABASE_LABS } from './database-labs.mjs?v=4';
import { ENCRYPTION_LABS } from './encryption-labs.mjs?v=5';
import { getCompletedLabs } from './lab-log.mjs?v=2';
import { hangDoor } from './lab-room.mjs?v=5';
import { SHIPPING_LABS } from './shipping-labs.mjs?v=3';
import { SHORT_LABS } from './short-labs.mjs?v=8';

const LABS = { ...AI_LABS, ...DATABASE_LABS, ...ENCRYPTION_LABS, ...SHIPPING_LABS, ...SHORT_LABS };

export const LAB_NAMES = Object.keys(LABS);
export const LAB_COUNT = LAB_NAMES.length;

/** How many of them are finished. Labs that no longer exist don't count, even if they were finished once. */
export function countFinishedLabs() {
  const finished = getCompletedLabs();
  return LAB_NAMES.filter((name) => finished.has(name)).length;
}

/** Turn every ```sandbox block in a lesson into the door to its lab. A name that no lab has gets a note instead. */
export function mountSandboxes(rootEl, hooks = {}) {
  if (!rootEl) return;
  for (const card of rootEl.querySelectorAll('[data-sandbox-type]')) {
    const lab = LABS[card.dataset.sandboxType];
    if (lab) hangDoor(card, lab, hooks);
    else card.textContent = `There’s no lab called “${card.dataset.sandboxType}”.`;
  }
}
