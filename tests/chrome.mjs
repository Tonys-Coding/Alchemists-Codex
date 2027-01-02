import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

export const chromePath = CHROME_PATHS.find((candidate) => candidate && fsSync.existsSync(candidate));

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Start headless Chrome with a throwaway profile, driven over the DevTools protocol. */
export async function launchChrome() {
  const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-chrome-'));
  const chrome = spawn(
    chromePath,
    [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, '--no-first-run', '--window-size=1280,720',
      // Several tests can have a page open at once, and none of those pages may be slowed down for being behind another.
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  const exited = new Promise((resolve) => chrome.once('exit', resolve));
  const cleanUp = async () => {
    chrome.kill();
    await Promise.race([exited, delay(3000).then(() => chrome.kill('SIGKILL'))]);
    await fs.rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };

  try {
    const portFile = path.join(profileDir, 'DevToolsActivePort');
    let endpoint = '';
    for (let i = 0; i < 150 && !endpoint; i += 1) {
      const [port, browserPath] = (await fs.readFile(portFile, 'utf8').catch(() => '')).split('\n');
      if (port && browserPath) endpoint = `ws://127.0.0.1:${port}${browserPath}`;
      else await delay(100);
    }
    if (!endpoint) throw new Error('Chrome did not start.');

    const socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = () => reject(new Error('Could not connect to Chrome.'));
    });
    let nextId = 0;
    const waiting = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      const reply = waiting.get(message.id);
      if (!reply) return;
      waiting.delete(message.id);
      clearTimeout(reply.limit);
      if (message.error) reply.reject(new Error(message.error.message));
      else reply.resolve(message.result);
    };
    const send = (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        nextId += 1;
        // A page that stopped answering should fail its test, not hold up all the others.
        const limit = setTimeout(() => reject(new Error(`Chrome did not answer ${method} within 30 seconds.`)), 30_000);
        waiting.set(nextId, { resolve, reject, limit });
        socket.send(JSON.stringify({ id: nextId, method, params, sessionId }));
      });

    /**
     * Open a page with its own empty storage, so tests don't share progress. `phone` opens it on a touch screen of that size.
     * The learner has seen the welcome already, unless `isNew`. Nothing on a phone moves, unless `isMoving`.
     */
    const openPage = async (url, { phone = null, isNew = false, isMoving = false } = {}) => {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width: 1280, height: 720 });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const setSize = ({ width, height, isPhone = true }) =>
        send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: isPhone }, sessionId);

      /** Run a function inside the page and return its (awaited) result. */
      const evaluate = async (fn, ...args) => {
        const { result, exceptionDetails } = await send(
          'Runtime.evaluate',
          { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true },
          sessionId
        );
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
      };
      const waitFor = async (fn, ...args) => {
        for (let i = 0; i < 100; i += 1) {
          // A page that is still loading can throw here, which just means "not yet".
          if (await evaluate(fn, ...args).catch(() => false)) return;
          await delay(50);
        }
        throw new Error(`Timed out waiting for: ${fn}`);
      };
      const navigate = (address) => send('Page.navigate', { url: address }, sessionId);

      /** Put a finger down at the first point, move it through the others, and lift it. `hold` keeps it down for a while first. */
      const drag = async (points, { hold = 0 } = {}) => {
        const touch = (type, touchPoints) => send('Input.dispatchTouchEvent', { type, touchPoints }, sessionId);
        await touch('touchStart', [points[0]]);
        if (hold) await delay(hold);
        for (const point of points.slice(1)) {
          await touch('touchMove', [point]);
          await delay(8);
        }
        await touch('touchEnd', []);
      };

      /** Touch the middle of an element. Fails when something else covers it, as a finger would. */
      const tap = async (selector, text = '') => {
        const point = await evaluate(
          async (target, words) => {
            // Fonts and pictures move things as they arrive, and nobody taps before the page holds still.
            await document.fonts.ready;
            await Promise.all([...document.images].filter((image) => image.loading !== 'lazy' && !image.complete).map((image) => image.decode().catch(() => {})));
            await new Promise((resolve) => setTimeout(resolve, 50));
            const el = [...document.querySelectorAll(target)].find((item) => item.getClientRects().length && item.textContent.includes(words));
            if (!el) return { problem: `Nothing to tap: ${target} ${words}` };
            el.scrollIntoView({ block: 'center', behavior: 'instant' });
            const { left, top, width, height } = el.getBoundingClientRect();
            const [x, y] = [left + width / 2, top + height / 2];
            const hit = document.elementFromPoint(x, y);
            return el.contains(hit) ? { x, y } : { problem: `${target} is covered by ${hit?.outerHTML.slice(0, 80)}` };
          },
          selector,
          text
        );
        if (point.problem) throw new Error(point.problem);
        await drag([point]);
      };

      await send('Page.enable', {}, sessionId);
      if (!isNew) {
        const source = `try { localStorage['codex-profile-v1'] ??= '{"welcomed":true}'; } catch {}`; // about:blank has no storage
        await send('Page.addScriptToEvaluateOnNewDocument', { source }, sessionId);
      }
      if (phone) {
        await setSize(phone);
        await send('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId);
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: isMoving ? 'no-preference' : 'reduce' }] }, sessionId);
      }
      await navigate(url);
      const close = () => send('Target.disposeBrowserContext', { browserContextId });
      return { evaluate, waitFor, navigate, close, tap, drag, setSize };
    };

    return {
      openPage,
      close: async () => {
        socket.close();
        await cleanUp();
      },
    };
  } catch (err) {
    await cleanUp();
    throw err;
  }
}
