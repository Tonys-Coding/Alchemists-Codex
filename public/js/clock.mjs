/** The reading clock. It counts a quarter of a minute at a time, and only while someone is really there. */

const STEP = 15; // seconds
const PATIENCE = 90; // seconds without a touch, a key, or a scroll before it stops counting

const SIGNS_OF_LIFE = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove', 'scroll'];

/** `where()` names what is being read, or nothing. `count(minutes, name)` hears about each step. */
export function startClock({ where, count }) {
  let lastSign = Date.now();
  const note = () => (lastSign = Date.now());
  for (const sign of SIGNS_OF_LIFE) window.addEventListener(sign, note, { passive: true, capture: true });
  setInterval(() => {
    const isHere = !document.hidden && Date.now() - lastSign < PATIENCE * 1000;
    const name = isHere && where();
    if (name) count(STEP / 60, name);
  }, STEP * 1000);
}
