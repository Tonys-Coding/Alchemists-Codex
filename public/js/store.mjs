/** Reading and writing small JSON values in this browser. Without storage, they last for the visit. */

const memory = new Map(); // what couldn't be written, and the last value parsed for each key
let isBlocked = false;

const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

function rawValue(key) {
  if (isBlocked) return memory.get(key)?.raw ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return memory.get(key)?.raw ?? null;
  }
}

/** The saved value, or `fallback` if there is none or it can't be read. Treat it as read-only. */
export function readStore(key, fallback = null) {
  const raw = rawValue(key);
  if (raw === null) return clone(fallback);
  const last = memory.get(key);
  if (last?.raw === raw && last.value !== undefined) return last.value;
  try {
    const value = JSON.parse(raw);
    memory.set(key, { raw, value });
    return value ?? clone(fallback);
  } catch {
    return clone(fallback);
  }
}

/** Save a value. Returns whether it will still be there after the page closes. */
export function writeStore(key, value) {
  const raw = JSON.stringify(value);
  memory.set(key, { raw, value: JSON.parse(raw) });
  try {
    localStorage.setItem(key, raw);
    isBlocked = false;
    return true;
  } catch {
    isBlocked = true;
    return false;
  }
}
