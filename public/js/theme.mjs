const STORAGE_KEY = 'color-scheme';
const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

/** The learner's own choice, "light" or "dark", or null when they follow the device. */
export function readStoredScheme() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function writeStoredScheme(value) {
  try {
    if (value === 'light' || value === 'dark') {
      localStorage.setItem(STORAGE_KEY, value);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function applyMetaScheme(stored) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = stored || 'light dark';
  }
}

let syncControls = () => applyMetaScheme(readStoredScheme());

/** Switch to "light", "dark", or "system". */
export function chooseScheme(value) {
  writeStoredScheme(value === 'system' ? null : value);
  syncControls();
}

/**
 * Return the currently rendered color scheme ("light" or "dark").
 */
export function getRenderedScheme() {
  const stored = readStoredScheme();
  if (stored) return stored;
  return darkMedia.matches ? 'dark' : 'light';
}

/**
 * Initialize theme controls (quick comfort toggle + 3-state settings radio group).
 */
export function initThemeControls({ quickButton, radioGroupName, systemLabelEl }) {
  function syncUI() {
    const stored = readStoredScheme();
    applyMetaScheme(stored);

    const rendered = getRenderedScheme();
    if (quickButton) {
      const nextLabel = rendered === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      quickButton.setAttribute('aria-label', nextLabel);
    }

    if (systemLabelEl) {
      systemLabelEl.textContent = `System (Currently ${darkMedia.matches ? 'dark' : 'light'})`;
    }

    const activeValue = stored || 'system';
    for (const radio of document.querySelectorAll(`input[name="${radioGroupName}"]`)) {
      radio.checked = radio.value === activeValue;
    }
  }

  if (quickButton) {
    quickButton.addEventListener('click', () => {
      const target = getRenderedScheme() === 'dark' ? 'light' : 'dark';
      const systemScheme = darkMedia.matches ? 'dark' : 'light';
      const apply = () => {
        writeStoredScheme(target === systemScheme ? null : target);
        syncUI();
      };
      if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.startViewTransition(apply);
      } else {
        apply();
      }
    });
  }

  for (const radio of document.querySelectorAll(`input[name="${radioGroupName}"]`)) {
    radio.addEventListener('change', () => {
      if (radio.checked) chooseScheme(radio.value);
    });
  }

  syncControls = syncUI;
  darkMedia.addEventListener('change', syncUI);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) syncUI();
  });

  syncUI();
}
