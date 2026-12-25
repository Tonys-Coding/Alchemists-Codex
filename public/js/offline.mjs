/**
 * Keeps a full copy of the site on this device through a service worker.
 *
 * Status is one of:
 *   checking     looking at what is saved
 *   saving       the first copy is downloading
 *   ready        every file is saved
 *   failed       some files are missing, and it will try again
 *   unsupported  this browser can't keep a copy
 */
const UPDATE_CHECK_MS = 60 * 60 * 1000;

let registration = null;

/** Resolves once a worker reaches one of these states. */
function reaches(worker, ...states) {
  return new Promise((resolve) => {
    const check = () => {
      if (!states.includes(worker.state)) return;
      worker.removeEventListener('statechange', check);
      resolve(worker.state);
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

/** Ask the worker whether every file is saved. It downloads any that are missing first. */
function isFullySaved(worker) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (event) => {
      port1.close();
      resolve(event.data);
    };
    worker.postMessage('check', [port2]);
  });
}

async function saveCopy(onStatus) {
  try {
    registration = await navigator.serviceWorker.register('./sw.js');
    if (!registration.active) {
      onStatus('saving');
      const worker = registration.installing || registration.waiting;
      if ((await reaches(worker, 'activated', 'redundant')) === 'redundant') return onStatus('failed');
    }
    onStatus((await isFullySaved(registration.active)) ? 'ready' : 'failed');
  } catch {
    onStatus('failed');
  }
}

/** Call back when a newer version is saved and waiting, now or later in this visit. */
function watchForUpdates(onUpdate) {
  const follow = async (worker) => {
    if (!registration.active || !worker) return; // The first copy isn't an update.
    if ((await reaches(worker, 'installed', 'redundant')) === 'installed') onUpdate();
  };
  if (registration.waiting) onUpdate();
  follow(registration.installing); // The browser may have found one already.
  registration.addEventListener('updatefound', () => follow(registration.installing));
}

export async function startOfflineCopy({ onStatus, onUpdate }) {
  if (!('serviceWorker' in navigator)) return onStatus('unsupported');
  let status = 'checking';
  let isWatching = false;
  let lastCheck = Date.now();

  const report = (next) => {
    status = next;
    onStatus(next);
  };
  const save = async () => {
    await saveCopy(report);
    if (!registration || isWatching) return;
    isWatching = true;
    watchForUpdates(onUpdate);
  };

  // An app opened from the home screen can stay open for days, so look again when the learner comes back to it.
  const lookAgain = () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    if (status === 'failed') return save();
    if (status !== 'ready' || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
    lastCheck = Date.now();
    registration.update().catch(() => {});
  };
  document.addEventListener('visibilitychange', lookAgain);
  window.addEventListener('online', lookAgain);

  report('checking');
  await save();
  // Ask the browser not to clear the copy. Only from the home screen, because some browsers show a prompt for it.
  if (status === 'ready' && isHomeScreenApp()) navigator.storage?.persist?.().catch(() => {});
}

export function isHomeScreenApp() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

/** Switch to the version that is waiting, and open it. */
export function openUpdate() {
  const reload = () => location.reload();
  if (!registration?.waiting) return reload();
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  registration.waiting.postMessage('activate');
}
