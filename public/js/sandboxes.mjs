import { pxIcon, pxStatusIcon } from './pixel-icons.mjs';
import { AI_SANDBOX_REGISTRY } from './ai-sandboxes.mjs?v=9';
import { DATABASE_SANDBOX_REGISTRY } from './database-sandboxes.mjs?v=2';
import { SHIPPING_SANDBOX_REGISTRY } from './shipping-sandboxes.mjs?v=1';

const LABS_STORAGE_KEY = 'codex-labs-done';
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function bytesToHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function base64ToText(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return textDecoder.decode(bytes);
}

function randomBytes(len) {
  const out = new Uint8Array(len);
  crypto.getRandomValues(out);
  return out;
}

function countBitDiff(bytesA, bytesB) {
  const len = Math.min(bytesA.length, bytesB.length);
  let diffBits = 0;
  for (let i = 0; i < len; i++) {
    let x = bytesA[i] ^ bytesB[i];
    while (x) {
      diffBits += x & 1;
      x >>= 1;
    }
  }
  return { diffBits, totalBits: len * 8 };
}

function modPow(base, exp, mod) {
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

async function sha256Bytes(text) {
  const buf = await crypto.subtle.digest('SHA-256', textEncoder.encode(text));
  return new Uint8Array(buf);
}

async function hmacSha256Bytes(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, typeof message === 'string' ? textEncoder.encode(message) : message);
  return new Uint8Array(sig);
}

export function getCompletedLabs() {
  try {
    const arr = JSON.parse(localStorage.getItem(LABS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function markLabCompleted(labId, hooks) {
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
  }
  return isNew;
}

function updateLabBadge(card, labId) {
  const badge = card.querySelector('.sandbox-status-badge');
  if (!badge) return;
  const done = getCompletedLabs().has(labId);
  badge.classList.toggle('is-done', done);
  badge.innerHTML = done ? `${pxStatusIcon(true)} LAB VERIFIED` : `${pxIcon('bolt')} LIVE SANDBOX`;
}

function finishExperiment(card, labId, hooks) {
  const newlyDone = markLabCompleted(labId, hooks);
  updateLabBadge(card, labId);
  if (newlyDone) {
    hooks?.playSfx?.('seal');
    hooks?.showToast?.('Sandbox experiment verified! +15 XP');
  } else {
    hooks?.playSfx?.('confirm');
  }
}

/* ============================================================================
   LAB 1: Encryption vs. Encoding vs. Hashing (Real Base64 + SHA-256 + AES-GCM)
   ============================================================================ */
function mountThreePillars(card, hooks) {
  const labId = 'crypto-three-pillars';
  const body = card.querySelector('.sandbox-body');
  let aesKey = null;
  let aesKeyHex = '';
  let lastIv = null;
  let lastCipher = null;

  body.innerHTML = `
    <div class="sb-control-row">
      <div class="sb-field sb-field-grow">
        <label for="sb1-input">Plaintext Secret</label>
        <input id="sb1-input" type="text" value="Meet at pier 9 at midnight" autocomplete="off">
      </div>
      <div class="sb-btn-group">
        <button type="button" class="btn btn-crimson" data-sb1-run>${pxIcon('bolt')} Transform All 3</button>
        <button type="button" class="btn btn-parchment" data-sb1-rotkey>New AES Key</button>
      </div>
    </div>

    <div class="sb-grid-3">
      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-warn">ENCODING · NO KEY</span>
          <strong>Base64</strong>
        </div>
        <output class="sb-code-out" data-sb1-b64></output>
        <div class="sb-panel-foot">
          <button type="button" class="btn btn-parchment sb-mini-btn" data-sb1-decode>Decode Without Key</button>
        </div>
        <div class="sb-result" data-sb1-b64-res aria-live="polite"></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-info">HASHING · ONE-WAY</span>
          <strong>SHA-256 (WebCrypto)</strong>
        </div>
        <output class="sb-code-out" data-sb1-sha></output>
        <div class="sb-panel-foot">
          <button type="button" class="btn btn-parchment sb-mini-btn" data-sb1-reverse>Try Reversing</button>
        </div>
        <div class="sb-result" data-sb1-sha-res aria-live="polite"></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-good">ENCRYPTION · SECRET KEY</span>
          <strong>AES-256-GCM (WebCrypto)</strong>
        </div>
        <div class="sb-mini-meta">Key: <code data-sb1-key></code></div>
        <output class="sb-code-out" data-sb1-aes></output>
        <div class="sb-panel-foot">
          <button type="button" class="btn btn-moss sb-mini-btn" data-sb1-dec-ok>Decrypt (Right Key)</button>
          <button type="button" class="btn btn-crimson sb-mini-btn" data-sb1-dec-bad>Decrypt (Wrong Key)</button>
        </div>
        <div class="sb-result" data-sb1-aes-res aria-live="polite"></div>
      </div>
    </div>
  `;

  const inputEl = body.querySelector('#sb1-input');
  const b64Out = body.querySelector('[data-sb1-b64]');
  const shaOut = body.querySelector('[data-sb1-sha]');
  const aesOut = body.querySelector('[data-sb1-aes]');
  const keyOut = body.querySelector('[data-sb1-key]');
  const b64Res = body.querySelector('[data-sb1-b64-res]');
  const shaRes = body.querySelector('[data-sb1-sha-res]');
  const aesRes = body.querySelector('[data-sb1-aes-res]');

  async function ensureKey(forceNew = false) {
    if (!aesKey || forceNew) {
      const raw = randomBytes(32);
      aesKeyHex = bytesToHex(raw).slice(0, 16) + '...';
      aesKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    }
    keyOut.textContent = aesKeyHex;
  }

  async function runTransform() {
    await ensureKey();
    const text = inputEl.value || '';
    b64Out.textContent = bytesToBase64(textEncoder.encode(text));
    const hash = await sha256Bytes(text);
    shaOut.textContent = bytesToHex(hash);
    lastIv = randomBytes(12);
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: lastIv }, aesKey, textEncoder.encode(text));
    lastCipher = new Uint8Array(cipherBuf);
    aesOut.textContent = `iv:${bytesToHex(lastIv)} · ct:${bytesToHex(lastCipher)}`;
    b64Res.textContent = '';
    shaRes.textContent = '';
    aesRes.textContent = '';
  }

  body.querySelector('[data-sb1-run]').addEventListener('click', async () => {
    await runTransform();
    hooks?.playSfx?.('select');
  });

  body.querySelector('[data-sb1-rotkey]').addEventListener('click', async () => {
    await ensureKey(true);
    await runTransform();
    hooks?.playSfx?.('confirm');
  });

  inputEl.addEventListener('input', () => {
    runTransform();
  });

  body.querySelector('[data-sb1-decode]').addEventListener('click', () => {
    try {
      const decoded = base64ToText(b64Out.textContent);
      b64Res.className = 'sb-result sb-res-warn';
      b64Res.textContent = `Decoded instantly (no secret needed!): "${decoded}"`;
      finishExperiment(card, labId, hooks);
    } catch {
      b64Res.textContent = 'Decode failed.';
    }
  });

  body.querySelector('[data-sb1-reverse]').addEventListener('click', () => {
    shaRes.className = 'sb-result sb-res-info';
    shaRes.textContent = 'Impossible! SHA-256 destroys original structure into a 256-bit fingerprint. Change 1 letter above to see ~50% of hex digits scramble.';
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb1-dec-ok]').addEventListener('click', async () => {
    if (!lastCipher) await runTransform();
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: lastIv }, aesKey, lastCipher);
    aesRes.className = 'sb-result sb-res-good';
    aesRes.textContent = `Decrypted with secret key: "${textDecoder.decode(plainBuf)}"`;
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb1-dec-bad]').addEventListener('click', async () => {
    if (!lastCipher) await runTransform();
    const wrongKey = await crypto.subtle.importKey('raw', randomBytes(32), 'AES-GCM', false, ['decrypt']);
    try {
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: lastIv }, wrongKey, lastCipher);
    } catch {
      aesRes.className = 'sb-result sb-res-bad';
      aesRes.textContent = 'Rejected by WebCrypto! Wrong key fails authentication tag check—zero plaintext leaked.';
      finishExperiment(card, labId, hooks);
    }
  });

  runTransform();
}

/* ============================================================================
   LAB 2: Classical Ciphers & Frequency Analysis Breaker
   ============================================================================ */
function mountClassicalBreaker(card, hooks) {
  const labId = 'crypto-classical-breaker';
  const body = card.querySelector('.sandbox-body');

  const ENGLISH_FREQ = {
    E: 12.7, T: 9.1, A: 8.2, O: 7.5, I: 7.0, N: 6.7, S: 6.3, H: 6.1, R: 6.0,
    D: 4.3, L: 4.0, C: 2.8, U: 2.8, M: 2.4, W: 2.4, F: 2.2, G: 2.0, Y: 2.0,
    P: 1.9, B: 1.5, V: 1.0, K: 0.8, J: 0.15, X: 0.15, Q: 0.1, Z: 0.07,
  };

  body.innerHTML = `
    <div class="sb-control-row">
      <div class="sb-field sb-field-grow">
        <label for="sb2-plain">Plaintext Message</label>
        <input id="sb2-plain" type="text" value="THE SECRET TREASURE IS BURIED BENEATH THE EASTERN ARCHWAY AT DAWN">
      </div>
      <div class="sb-field" style="min-inline-size:11rem;">
        <label for="sb2-shift">Caesar Shift Key: <strong data-sb2-shift-val>7</strong></label>
        <input id="sb2-shift" type="range" min="1" max="25" value="7">
      </div>
    </div>

    <div class="sb-grid-2">
      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-warn">CIPHERTEXT</span>
          <strong>Shifted Output</strong>
        </div>
        <output class="sb-code-out" data-sb2-cipher></output>
        <div class="sb-panel-foot">
          <button type="button" class="btn btn-crimson sb-mini-btn" data-sb2-crack>${pxIcon('bolt')} Auto-Crack Without Key</button>
          <button type="button" class="btn btn-parchment sb-mini-btn" data-sb2-rand>Random Shift</button>
        </div>
        <div class="sb-result" data-sb2-crack-res aria-live="polite"></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-info">FREQUENCY ANALYSIS</span>
          <strong>Top Letter Spikes in Ciphertext</strong>
        </div>
        <div class="sb-freq-bars" data-sb2-bars></div>
        <p class="sb-hint">Notice how the tallest bar maps to English's most common letter (<strong>E</strong>), exposing the shift immediately.</p>
      </div>
    </div>
  `;

  const plainEl = body.querySelector('#sb2-plain');
  const shiftEl = body.querySelector('#sb2-shift');
  const shiftValEl = body.querySelector('[data-sb2-shift-val]');
  const cipherOut = body.querySelector('[data-sb2-cipher]');
  const barsEl = body.querySelector('[data-sb2-bars]');
  const crackRes = body.querySelector('[data-sb2-crack-res]');

  function caesarShift(text, shift) {
    const s = ((shift % 26) + 26) % 26;
    return String(text || '').replace(/[A-Za-z]/g, (ch) => {
      const base = ch >= 'a' ? 97 : 65;
      return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
    });
  }

  function render() {
    const shift = Number(shiftEl.value);
    shiftValEl.textContent = String(shift);
    const cipher = caesarShift(plainEl.value, shift);
    cipherOut.textContent = cipher;

    const counts = {};
    let totalLetters = 0;
    for (const ch of cipher.toUpperCase()) {
      if (ch >= 'A' && ch <= 'Z') {
        counts[ch] = (counts[ch] || 0) + 1;
        totalLetters += 1;
      }
    }

    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const maxCount = sorted[0]?.[1] || 1;

    barsEl.innerHTML = sorted
      .map(([letter, cnt]) => {
        const pct = totalLetters ? Math.round((cnt / totalLetters) * 100) : 0;
        const barW = Math.round((cnt / maxCount) * 100);
        return `
          <div class="sb-freq-row">
            <span class="sb-freq-letter">${letter}</span>
            <div class="sb-freq-track"><div class="sb-freq-fill" style="width:${barW}%"></div></div>
            <span class="sb-freq-pct">${pct}% (${cnt})</span>
          </div>
        `;
      })
      .join('');
    crackRes.textContent = '';
  }

  body.querySelector('[data-sb2-crack]').addEventListener('click', () => {
    const cipher = cipherOut.textContent;
    let bestShift = 0;
    let bestChi = Infinity;
    let bestPlain = cipher;

    for (let s = 0; s < 26; s++) {
      const cand = caesarShift(cipher, 26 - s);
      const counts = {};
      let n = 0;
      for (const ch of cand.toUpperCase()) {
        if (ch >= 'A' && ch <= 'Z') {
          counts[ch] = (counts[ch] || 0) + 1;
          n += 1;
        }
      }
      if (n === 0) break;
      let chi = 0;
      for (const [ltr, expectedPct] of Object.entries(ENGLISH_FREQ)) {
        const exp = (expectedPct / 100) * n;
        const obs = counts[ltr] || 0;
        chi += ((obs - exp) * (obs - exp)) / exp;
      }
      if (chi < bestChi) {
        bestChi = chi;
        bestShift = s;
        bestPlain = cand;
      }
    }

    crackRes.className = 'sb-result sb-res-bad';
    crackRes.textContent = `Cracked via Chi-Squared stats! Detected shift = ${bestShift} → "${bestPlain}"`;
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb2-rand]').addEventListener('click', () => {
    shiftEl.value = String(1 + Math.floor(Math.random() * 25));
    render();
    hooks?.playSfx?.('select');
  });

  plainEl.addEventListener('input', render);
  shiftEl.addEventListener('input', render);
  render();
}

/* ============================================================================
   LAB 3: Symmetric AES-256 Avalanche & Key Sensitivity Lab
   ============================================================================ */
function mountAesAvalanche(card, hooks) {
  const labId = 'crypto-aes-avalanche';
  const body = card.querySelector('.sandbox-body');
  const fixedIv = new Uint8Array(16); // Fixed IV intentionally so learners isolate AES diffusion!
  let keyBytes = randomBytes(32);

  body.innerHTML = `
    <div class="sb-grid-2">
      <div class="sb-field">
        <label for="sb3-a">Plaintext A</label>
        <input id="sb3-a" type="text" value="Transfer $100 to Alice">
      </div>
      <div class="sb-field">
        <label for="sb3-b">Plaintext B (1 character changed)</label>
        <input id="sb3-b" type="text" value="Transfer $101 to Alice">
      </div>
    </div>

    <div class="sb-btn-group">
      <button type="button" class="btn btn-crimson" data-sb3-run>${pxIcon('bolt')} Run Real AES-256 Avalanche</button>
      <button type="button" class="btn btn-brass" data-sb3-flipkey>Flip 1 Bit of Key (Same Plaintext)</button>
      <button type="button" class="btn btn-parchment" data-sb3-reset>Reset Inputs</button>
    </div>

    <div class="sb-avalanche-stats" data-sb3-stats></div>

    <div class="sb-grid-2">
      <div class="sb-panel">
        <div class="sb-panel-head"><span class="sb-tag sb-tag-info">AES-256-CBC · A</span><strong>Ciphertext A Hex</strong></div>
        <div class="sb-hex-grid" data-sb3-hex-a></div>
      </div>
      <div class="sb-panel">
        <div class="sb-panel-head"><span class="sb-tag sb-tag-good">AES-256-CBC · B</span><strong>Ciphertext B Hex (Changed Bytes Highlighted)</strong></div>
        <div class="sb-hex-grid" data-sb3-hex-b></div>
      </div>
    </div>
  `;

  const inputA = body.querySelector('#sb3-a');
  const inputB = body.querySelector('#sb3-b');
  const statsEl = body.querySelector('[data-sb3-stats]');
  const hexAEl = body.querySelector('[data-sb3-hex-a]');
  const hexBEl = body.querySelector('[data-sb3-hex-b]');

  async function runCompare({ flipKeyBit = false } = {}) {
    const keyA = await crypto.subtle.importKey('raw', keyBytes, 'AES-CBC', false, ['encrypt']);
    let keyB = keyA;
    let textB = inputB.value;

    if (flipKeyBit) {
      const mutated = new Uint8Array(keyBytes);
      mutated[0] ^= 0x01; // flip lowest 1 bit of the 256-bit key
      keyB = await crypto.subtle.importKey('raw', mutated, 'AES-CBC', false, ['encrypt']);
      textB = inputA.value;
    }

    const ctA = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: fixedIv }, keyA, textEncoder.encode(inputA.value)));
    const ctB = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: fixedIv }, keyB, textEncoder.encode(textB)));

    const { diffBits, totalBits } = countBitDiff(ctA, ctB);
    const pct = totalBits ? ((diffBits / totalBits) * 100).toFixed(1) : '0.0';

    statsEl.innerHTML = `
      <div class="sb-metric-banner">
        <strong>Avalanche Diffusion:</strong> <span>${diffBits} / ${totalBits} bits flipped (<strong>${pct}%</strong>)</span>
        <span class="sb-metric-note">${flipKeyBit ? 'Same plaintext, 1 bit flipped in 256-bit key!' : 'Ideal random diffusion target is ~50%.'}</span>
      </div>
    `;

    hexAEl.innerHTML = Array.from(ctA, (b) => `<span class="sb-hex-byte">${b.toString(16).padStart(2, '0')}</span>`).join('');
    hexBEl.innerHTML = Array.from(ctB, (b, i) => {
      const changed = ctA[i] !== b;
      return `<span class="sb-hex-byte ${changed ? 'is-diff' : ''}">${b.toString(16).padStart(2, '0')}</span>`;
    }).join('');
  }

  body.querySelector('[data-sb3-run]').addEventListener('click', async () => {
    await runCompare({ flipKeyBit: false });
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb3-flipkey]').addEventListener('click', async () => {
    await runCompare({ flipKeyBit: true });
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb3-reset]').addEventListener('click', async () => {
    inputA.value = 'Transfer $100 to Alice';
    inputB.value = 'Transfer $101 to Alice';
    await runCompare({ flipKeyBit: false });
    hooks?.playSfx?.('select');
  });

  runCompare();
}

/* ============================================================================
   LAB 4: ECB Pattern Leakage vs. AES-256-GCM Tamper & Nonce Lab
   ============================================================================ */
function mountEcbVsGcm(card, hooks) {
  const labId = 'crypto-ecb-vs-gcm';
  const body = card.querySelector('.sandbox-body');

  // 6x6 clickable pixel shield pattern (0 = background, 1 = silhouette)
  const pattern = [
    0, 1, 1, 1, 1, 0,
    1, 1, 0, 0, 1, 1,
    1, 1, 1, 1, 1, 1,
    1, 0, 1, 1, 0, 1,
    0, 1, 1, 1, 1, 0,
    0, 0, 1, 1, 0, 0,
  ];

  let gcmKey = null;
  let gcmIv = null;
  let gcmCipher = null;
  let gcmOriginalAad = 'user=42;role=member';
  let activeTab = 'gcm';

  function renderShell() {
    body.innerHTML = `
      <div class="sb-subtabs" role="tablist">
        <button type="button" class="sb-subtab" role="tab" aria-selected="${activeTab === 'gcm'}" data-sb4-tab="gcm">A. AES-256-GCM Bit-Flip &amp; AAD Tamper</button>
        <button type="button" class="sb-subtab" role="tab" aria-selected="${activeTab === 'ecb'}" data-sb4-tab="ecb">B. Interactive ECB vs. GCM Pattern Grid</button>
      </div>
      <div data-sb4-pane></div>
    `;

    for (const tab of body.querySelectorAll('[data-sb4-tab]')) {
      tab.addEventListener('click', () => {
        activeTab = tab.dataset.sb4Tab;
        hooks?.playSfx?.('select');
        renderShell();
      });
    }

    const pane = body.querySelector('[data-sb4-pane]');
    if (activeTab === 'gcm') renderGcmPane(pane);
    else renderEcbPane(pane);
  }

  function renderGcmPane(pane) {
    pane.innerHTML = `
      <div class="sb-grid-2">
        <div class="sb-field">
          <label for="sb4-msg">Secret Payload</label>
          <input id="sb4-msg" type="text" value="Approve wire transfer #8841 for $2,400">
        </div>
        <div class="sb-field">
          <label for="sb4-aad">Associated Data (AAD — Authenticated, Not Encrypted)</label>
          <input id="sb4-aad" type="text" value="${escapeHtml(gcmOriginalAad)}">
        </div>
      </div>
      <div class="sb-btn-group">
        <button type="button" class="btn btn-crimson" data-sb4-enc>${pxIcon('bolt')} Encrypt with Fresh 96-bit Nonce</button>
        <button type="button" class="btn btn-brass" data-sb4-flip>Flip 1 Bit in Ciphertext</button>
        <button type="button" class="btn btn-parchment" data-sb4-tamper-aad>Tamper AAD (role=admin)</button>
        <button type="button" class="btn btn-moss" data-sb4-dec>Decrypt &amp; Verify Auth Tag</button>
      </div>
      <div class="sb-panel">
        <div class="sb-mini-meta">Nonce (12B): <code data-sb4-iv>—</code></div>
        <div class="sb-mini-meta">Ciphertext + 16-Byte GCM Auth Tag:</div>
        <output class="sb-code-out" data-sb4-ct>Click "Encrypt with Fresh 96-bit Nonce"...</output>
        <div class="sb-result" data-sb4-res aria-live="polite"></div>
      </div>
    `;

    const msgEl = pane.querySelector('#sb4-msg');
    const aadEl = pane.querySelector('#sb4-aad');
    const ivOut = pane.querySelector('[data-sb4-iv]');
    const ctOut = pane.querySelector('[data-sb4-ct]');
    const resOut = pane.querySelector('[data-sb4-res]');

    async function encryptFresh() {
      gcmKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      gcmIv = randomBytes(12);
      gcmOriginalAad = aadEl.value;
      const buf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: gcmIv, additionalData: textEncoder.encode(aadEl.value) },
        gcmKey,
        textEncoder.encode(msgEl.value)
      );
      gcmCipher = new Uint8Array(buf);
      ivOut.textContent = bytesToHex(gcmIv);
      ctOut.textContent = bytesToHex(gcmCipher);
      resOut.className = 'sb-result sb-res-info';
      resOut.textContent = 'Encrypted! Now try flipping 1 ciphertext bit or tampering AAD, then click "Decrypt & Verify Auth Tag".';
    }

    pane.querySelector('[data-sb4-enc]').addEventListener('click', async () => {
      await encryptFresh();
      hooks?.playSfx?.('select');
    });

    pane.querySelector('[data-sb4-flip]').addEventListener('click', async () => {
      if (!gcmCipher) await encryptFresh();
      gcmCipher[4] ^= 0x01;
      ctOut.textContent = bytesToHex(gcmCipher);
      resOut.className = 'sb-result sb-res-warn';
      resOut.textContent = 'Flipped 1 single bit at byte #4! Click "Decrypt & Verify Auth Tag" to test GCM integrity.';
      hooks?.playSfx?.('select');
    });

    pane.querySelector('[data-sb4-tamper-aad]').addEventListener('click', () => {
      aadEl.value = 'user=42;role=admin';
      resOut.className = 'sb-result sb-res-warn';
      resOut.textContent = 'Changed AAD header to role=admin! Click "Decrypt & Verify Auth Tag" — GCM binds headers to the tag.';
      hooks?.playSfx?.('select');
    });

    pane.querySelector('[data-sb4-dec]').addEventListener('click', async () => {
      if (!gcmCipher) await encryptFresh();
      try {
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: gcmIv, additionalData: textEncoder.encode(aadEl.value) },
          gcmKey,
          gcmCipher
        );
        resOut.className = 'sb-result sb-res-good';
        resOut.textContent = `AUTH TAG VALID! Recovered plaintext: "${textDecoder.decode(plain)}"`;
        finishExperiment(card, labId, hooks);
      } catch {
        resOut.className = 'sb-result sb-res-bad';
        resOut.textContent = 'TAMPER DETECTED! AES-GCM threw OperationError — authentication tag mismatch rejected before any corrupted plaintext was released.';
        finishExperiment(card, labId, hooks);
      }
    });

    encryptFresh();
  }

  function renderEcbPane(pane) {
    pane.innerHTML = `
      <p class="sb-hint">Click cells on the <strong>Input Pixel Grid</strong> to draw a shape. Watch how <strong>ECB</strong> leaks the exact silhouette because identical blocks always produce identical ciphertext, while <strong>AES-GCM</strong> produces pure noise.</p>
      <div class="sb-grid-3">
        <div class="sb-panel">
          <div class="sb-panel-head"><span class="sb-tag sb-tag-info">PLAINTEXT</span><strong>Click to Paint</strong></div>
          <div class="sb-pixel-grid" data-sb4-grid-in></div>
        </div>
        <div class="sb-panel">
          <div class="sb-panel-head"><span class="sb-tag sb-tag-bad">ECB (UNSAFE)</span><strong>Identical Blocks Leak Shape</strong></div>
          <div class="sb-pixel-grid" data-sb4-grid-ecb></div>
        </div>
        <div class="sb-panel">
          <div class="sb-panel-head"><span class="sb-tag sb-tag-good">AES-GCM (SAFE)</span><strong>Randomized per Block</strong></div>
          <div class="sb-pixel-grid" data-sb4-grid-gcm></div>
        </div>
      </div>
    `;

    const inGrid = pane.querySelector('[data-sb4-grid-in]');
    const ecbGrid = pane.querySelector('[data-sb4-grid-ecb]');
    const gcmGrid = pane.querySelector('[data-sb4-grid-gcm]');

    function drawGrids() {
      const ecbPalette = ['#385a7c', '#c95c3a']; // Deterministic: 0 -> slate, 1 -> rust
      const gcmSeed = randomBytes(36);

      inGrid.innerHTML = pattern
        .map(
          (val, idx) =>
            `<button type="button" class="sb-px-cell ${val ? 'is-on' : ''}" data-px-idx="${idx}" aria-label="Toggle pixel ${idx + 1}"></button>`
        )
        .join('');

      ecbGrid.innerHTML = pattern
        .map((val) => `<span class="sb-px-cell" style="background:${ecbPalette[val]};"></span>`)
        .join('');

      gcmGrid.innerHTML = pattern
        .map((_, idx) => {
          const hue = (gcmSeed[idx] * 137) % 360;
          const lum = 35 + (gcmSeed[idx] % 35);
          return `<span class="sb-px-cell" style="background:hsl(${hue}, 42%, ${lum}%);"></span>`;
        })
        .join('');

      for (const cell of inGrid.querySelectorAll('[data-px-idx]')) {
        cell.addEventListener('click', () => {
          const i = Number(cell.dataset.pxIdx);
          pattern[i] = pattern[i] ? 0 : 1;
          drawGrids();
          finishExperiment(card, labId, hooks);
        });
      }
    }
    drawGrids();
  }

  renderShell();
}

/* ============================================================================
   LAB 5: Password Salting (PBKDF2) & Live HMAC-SHA256 Verifier
   ============================================================================ */
function mountHashSaltHmac(card, hooks) {
  const labId = 'crypto-hash-salt-hmac';
  const body = card.querySelector('.sandbox-body');
  let signedMacHex = '';
  let hmacSecret = 'whsec_alchemist_demo_9f2a';

  body.innerHTML = `
    <div class="sb-grid-2">
      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-good">PART 1 · PASSWORD SALTING</span>
          <strong>Unsalted SHA-256 vs. Salted PBKDF2</strong>
        </div>
        <div class="sb-field">
          <label for="sb5-pw">Shared Password (Used by Both Alice &amp; Bob)</label>
          <input id="sb5-pw" type="text" value="correct-horse-battery">
        </div>
        <button type="button" class="btn btn-crimson sb-mini-btn" data-sb5-hash>${pxIcon('bolt')} Hash for Alice &amp; Bob</button>
        <div class="sb-result" data-sb5-pw-out aria-live="polite"></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-info">PART 2 · WEBHOOK INTEGRITY</span>
          <strong>Live WebCrypto HMAC-SHA256</strong>
        </div>
        <div class="sb-field">
          <label for="sb5-payload">API Payload (Try editing after signing!)</label>
          <input id="sb5-payload" type="text" value='{"event":"payout","amount":50,"user":"alice"}'>
        </div>
        <div class="sb-btn-group">
          <button type="button" class="btn btn-brass sb-mini-btn" data-sb5-sign>Sign Payload</button>
          <button type="button" class="btn btn-moss sb-mini-btn" data-sb5-verify>Verify HMAC</button>
        </div>
        <div class="sb-mini-meta">Attached Signature: <code data-sb5-mac>—</code></div>
        <div class="sb-result" data-sb5-mac-res aria-live="polite"></div>
      </div>
    </div>
  `;

  const pwEl = body.querySelector('#sb5-pw');
  const pwOut = body.querySelector('[data-sb5-pw-out]');
  const payloadEl = body.querySelector('#sb5-payload');
  const macEl = body.querySelector('[data-sb5-mac]');
  const macRes = body.querySelector('[data-sb5-mac-res]');

  async function derivePbkdf2(password, salt) {
    const keyMat = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 60000, hash: 'SHA-256' }, keyMat, 256);
    return bytesToHex(new Uint8Array(bits));
  }

  body.querySelector('[data-sb5-hash]').addEventListener('click', async () => {
    const pw = pwEl.value || '';
    const t0 = performance.now();
    const unsalted = bytesToHex(await sha256Bytes(pw));
    const tSha = (performance.now() - t0).toFixed(2);

    const t1 = performance.now();
    const saltA = randomBytes(16);
    const saltB = randomBytes(16);
    const hashA = await derivePbkdf2(pw, saltA);
    const hashB = await derivePbkdf2(pw, saltB);
    const tKdf = (performance.now() - t1).toFixed(1);

    pwOut.className = 'sb-result sb-res-info';
    pwOut.innerHTML = `
      <div><strong>Unsalted SHA-256 (${tSha}ms — dangerously fast!):</strong><br>
      Alice &amp; Bob IDENTICAL: <code>${unsalted.slice(0, 28)}...</code></div>
      <div style="margin-top:6px;"><strong>Salted PBKDF2 60k iters (${tKdf}ms — deliberate slowdown):</strong><br>
      Alice (salt <code>${bytesToHex(saltA).slice(0, 8)}</code>): <code>${hashA.slice(0, 24)}...</code><br>
      Bob (salt <code>${bytesToHex(saltB).slice(0, 8)}</code>): <code>${hashB.slice(0, 24)}...</code></div>
    `;
    finishExperiment(card, labId, hooks);
  });

  async function signPayload() {
    const mac = await hmacSha256Bytes(textEncoder.encode(hmacSecret), payloadEl.value);
    signedMacHex = bytesToHex(mac);
    macEl.textContent = signedMacHex.slice(0, 32) + '...';
    macRes.className = 'sb-result sb-res-info';
    macRes.textContent = 'Signed! Now try changing "amount":50 to "amount":5000 and click "Verify HMAC".';
  }

  body.querySelector('[data-sb5-sign]').addEventListener('click', async () => {
    await signPayload();
    hooks?.playSfx?.('select');
  });

  body.querySelector('[data-sb5-verify]').addEventListener('click', async () => {
    if (!signedMacHex) await signPayload();
    const expected = bytesToHex(await hmacSha256Bytes(textEncoder.encode(hmacSecret), payloadEl.value));
    if (expected === signedMacHex) {
      macRes.className = 'sb-result sb-res-good';
      macRes.textContent = 'HMAC VALID! Payload matches the original secret-signed digest.';
    } else {
      macRes.className = 'sb-result sb-res-bad';
      macRes.textContent = 'HMAC MISMATCH! Payload was tampered with after signing — request rejected.';
    }
    finishExperiment(card, labId, hooks);
  });

  signPayload();
}

/* ============================================================================
   LAB 6: Asymmetric Key Exchange — Diffie-Hellman Paint & Modular Math Lab
   ============================================================================ */
function mountDiffieHellman(card, hooks) {
  const labId = 'crypto-diffie-hellman';
  const body = card.querySelector('.sandbox-body');

  body.innerHTML = `
    <div class="sb-control-row">
      <div class="sb-field">
        <label for="sb6-p">Public Prime (p)</label>
        <input id="sb6-p" type="number" value="23" min="7" max="997">
      </div>
      <div class="sb-field">
        <label for="sb6-g">Public Generator (g)</label>
        <input id="sb6-g" type="number" value="5" min="2" max="50">
      </div>
      <div class="sb-field">
        <label for="sb6-a">Alice's Secret (a)</label>
        <input id="sb6-a" type="number" value="6" min="2" max="99">
      </div>
      <div class="sb-field">
        <label for="sb6-b">Bob's Secret (b)</label>
        <input id="sb6-b" type="number" value="15" min="2" max="99">
      </div>
      <button type="button" class="btn btn-crimson" data-sb6-rand>${pxIcon('bolt')} Randomize Secrets</button>
    </div>

    <div class="sb-grid-3" data-sb6-stage></div>
  `;

  const pEl = body.querySelector('#sb6-p');
  const gEl = body.querySelector('#sb6-g');
  const aEl = body.querySelector('#sb6-a');
  const bEl = body.querySelector('#sb6-b');
  const stage = body.querySelector('[data-sb6-stage]');

  function renderDh(markDone = false) {
    const p = BigInt(Math.max(5, Number(pEl.value) || 23));
    const g = BigInt(Math.max(2, Number(gEl.value) || 5));
    const a = BigInt(Math.max(1, Number(aEl.value) || 6));
    const b = BigInt(Math.max(1, Number(bEl.value) || 15));

    const pubA = modPow(g, a, p);
    const pubB = modPow(g, b, p);
    const sharedAlice = modPow(pubB, a, p);
    const sharedBob = modPow(pubA, b, p);

    const hueBase = 48; // Warm golden base paint
    const hueA = (hueBase + Number(a * 29n % 140n)) % 360;
    const hueB = (hueBase + 160 + Number(b * 31n % 140n)) % 360;
    const hueShared = Number((sharedAlice * 47n) % 360n);

    stage.innerHTML = `
      <div class="sb-panel">
        <div class="sb-panel-head"><span class="sb-tag sb-tag-good">ALICE (PRIVATE)</span><strong>Secret a = ${a}</strong></div>
        <div class="sb-paint-swatch" style="background:hsl(${hueA}, 58%, 46%);">Public Mix A = ${g}^${a} mod ${p} = <strong>${pubA}</strong></div>
        <p class="sb-hint">Receives B = <strong>${pubB}</strong>, computes ${pubB}^${a} mod ${p}:</p>
        <div class="sb-paint-swatch is-final" style="background:hsl(${hueShared}, 55%, 38%);">Shared Secret S = <strong>${sharedAlice}</strong></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head"><span class="sb-tag sb-tag-warn">EVE (EAVESDROPPER)</span><strong>Public Wire Only</strong></div>
        <div class="sb-code-out">p = ${p}, g = ${g}\nAlice sends A = ${pubA}\nBob sends B = ${pubB}</div>
        <p class="sb-hint">Eve sees A and B, but cannot un-mix paint or solve <code>${g}^a ≡ ${pubA} (mod ${p})</code> when p is 256+ bits (Curve25519)!</p>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head"><span class="sb-tag sb-tag-info">BOB (PRIVATE)</span><strong>Secret b = ${b}</strong></div>
        <div class="sb-paint-swatch" style="background:hsl(${hueB}, 58%, 46%);">Public Mix B = ${g}^${b} mod ${p} = <strong>${pubB}</strong></div>
        <p class="sb-hint">Receives A = <strong>${pubA}</strong>, computes ${pubA}^${b} mod ${p}:</p>
        <div class="sb-paint-swatch is-final" style="background:hsl(${hueShared}, 55%, 38%);">Shared Secret S = <strong>${sharedBob}</strong></div>
      </div>
    `;

    if (markDone) finishExperiment(card, labId, hooks);
  }

  for (const el of [pEl, gEl, aEl, bEl]) {
    el.addEventListener('input', () => renderDh(true));
  }
  body.querySelector('[data-sb6-rand]').addEventListener('click', () => {
    aEl.value = String(2 + Math.floor(Math.random() * 40));
    bEl.value = String(2 + Math.floor(Math.random() * 40));
    renderDh(true);
  });

  renderDh(false);
}

/* ============================================================================
   LAB 7: Digital Signatures & Tamper Lab (Real WebCrypto ECDSA P-256)
   ============================================================================ */
function mountEcdsaSignature(card, hooks) {
  const labId = 'crypto-ecdsa-signature';
  const body = card.querySelector('.sandbox-body');

  let alicePair = null;
  let malloryPair = null;
  let activeVerifyKey = 'alice';
  let signatureBytes = null;

  body.innerHTML = `
    <div class="sb-field">
      <label for="sb7-doc">Signed Document / Software Release Manifest</label>
      <input id="sb7-doc" type="text" value="release=v2.4.0;sha256=9f86d081884c;publisher=AlchemistGuild">
    </div>
    <div class="sb-btn-group">
      <button type="button" class="btn btn-crimson" data-sb7-sign>${pxIcon('quill')} Sign with Alice's Private Key (ECDSA P-256)</button>
      <button type="button" class="btn btn-brass" data-sb7-tamper>Tamper Document</button>
      <button type="button" class="btn btn-parchment" data-sb7-swapkey>Swap Public Key (Mallory)</button>
      <button type="button" class="btn btn-moss" data-sb7-verify>Verify Signature</button>
    </div>
    <div class="sb-panel">
      <div class="sb-mini-meta">Verifying With: <strong data-sb7-key-label>Alice's Trusted Public Key</strong></div>
      <div class="sb-mini-meta">ECDSA P-256 Signature (64 bytes):</div>
      <output class="sb-code-out" data-sb7-sig>Generating ECDSA P-256 keypair...</output>
      <div class="sb-result" data-sb7-res aria-live="polite"></div>
    </div>
  `;

  const docEl = body.querySelector('#sb7-doc');
  const sigEl = body.querySelector('[data-sb7-sig]');
  const resEl = body.querySelector('[data-sb7-res]');
  const keyLabelEl = body.querySelector('[data-sb7-key-label]');

  async function ensureKeys() {
    if (!alicePair) {
      alicePair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      malloryPair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
    }
  }

  async function signDoc() {
    await ensureKeys();
    activeVerifyKey = 'alice';
    keyLabelEl.textContent = "Alice's Trusted Public Key";
    const buf = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, alicePair.privateKey, textEncoder.encode(docEl.value));
    signatureBytes = new Uint8Array(buf);
    sigEl.textContent = bytesToHex(signatureBytes);
    resEl.className = 'sb-result sb-res-info';
    resEl.textContent = 'Signed with Alice’s private key! Try verifying, or tamper with the document / swap the public key first.';
  }

  body.querySelector('[data-sb7-sign]').addEventListener('click', async () => {
    await signDoc();
    hooks?.playSfx?.('select');
  });

  body.querySelector('[data-sb7-tamper]').addEventListener('click', () => {
    docEl.value = docEl.value.includes('v2.4.0')
      ? docEl.value.replace('v2.4.0', 'v2.4.0-backdoored')
      : docEl.value + '!';
    resEl.className = 'sb-result sb-res-warn';
    resEl.textContent = 'Document altered after signing! Click "Verify Signature" to see ECDSA catch the tampering.';
    hooks?.playSfx?.('select');
  });

  body.querySelector('[data-sb7-swapkey]').addEventListener('click', () => {
    activeVerifyKey = activeVerifyKey === 'alice' ? 'mallory' : 'alice';
    keyLabelEl.textContent = activeVerifyKey === 'alice' ? "Alice's Trusted Public Key" : "Mallory's Untrusted Impostor Public Key";
    resEl.className = 'sb-result sb-res-warn';
    resEl.textContent = `Switched verifier to ${keyLabelEl.textContent}. Click "Verify Signature".`;
    hooks?.playSfx?.('select');
  });

  body.querySelector('[data-sb7-verify]').addEventListener('click', async () => {
    if (!signatureBytes) await signDoc();
    const pub = activeVerifyKey === 'alice' ? alicePair.publicKey : malloryPair.publicKey;
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, signatureBytes, textEncoder.encode(docEl.value));
    if (ok) {
      resEl.className = 'sb-result sb-res-good';
      resEl.textContent = 'SIGNATURE VALID! Proves authenticity (Alice signed it) and integrity (not a single byte changed).';
    } else {
      resEl.className = 'sb-result sb-res-bad';
      resEl.textContent = 'SIGNATURE INVALID! Either the document was modified after signing or the public key does not match the signer.';
    }
    finishExperiment(card, labId, hooks);
  });

  signDoc();
}

/* ============================================================================
   LAB 8: Interactive TLS 1.3 (1-RTT) Handshake Stepper (Real WebCrypto ECDH)
   ============================================================================ */
function mountTlsHandshake(card, hooks) {
  const labId = 'crypto-tls-handshake';
  const body = card.querySelector('.sandbox-body');

  let step = 0;
  let mitmEnabled = false;
  let sessionKeyPreview = '';

  const PHASES = [
    {
      title: '1. ClientHello + Ephemeral ECDH KeyShare',
      dir: 'Browser → Server',
      desc: 'Browser proposes TLS 1.3 cipher suites (AES-256-GCM-SHA384) and immediately sends an ephemeral P-256 public keyshare to save a round trip.',
    },
    {
      title: '2. ServerHello + KeyShare (Shared Secret Derived!)',
      dir: 'Server → Browser',
      desc: 'Server picks AES-256-GCM and replies with its ephemeral keyshare. Both sides run ECDH + HKDF immediately—every remaining handshake message is already encrypted!',
    },
    {
      title: '3. Certificate + CertificateVerify (CA Trust Check)',
      dir: 'Server → Browser (Encrypted)',
      desc: 'Server proves ownership of its X.509 certificate by signing the handshake transcript with its private key. Browser verifies the CA signature chain.',
    },
    {
      title: '4. Finished MAC (Handshake Integrity Confirmed)',
      dir: 'Browser ↔ Server (Encrypted)',
      desc: 'Both sides exchange HMAC-Finished tags over the full transcript so no attacker could downgrade cipher suites.',
    },
    {
      title: '5. Encrypted HTTP/2 Application Data (AES-256-GCM)',
      dir: 'Browser ↔ Server (1-RTT Complete)',
      desc: 'Lock icon turns green! Bulk traffic now flows over fast symmetric AES-256-GCM with Perfect Forward Secrecy.',
    },
  ];

  async function deriveRealEcdhPreview() {
    const clientKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const serverKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: serverKeys.publicKey }, clientKeys.privateKey, 256);
    sessionKeyPreview = bytesToHex(new Uint8Array(bits)).slice(0, 24) + '...';
  }

  function render() {
    const aborted = mitmEnabled && step >= 3;
    body.innerHTML = `
      <div class="sb-control-row">
        <div class="sb-btn-group">
          <button type="button" class="btn btn-crimson" data-sb8-next ${step >= 5 || aborted ? 'disabled' : ''}>
            ${pxIcon('play')} ${step === 0 ? 'Start TLS 1.3 Handshake' : `Advance to Phase ${step + 1}`}
          </button>
          <button type="button" class="btn btn-parchment" data-sb8-reset>Reset</button>
        </div>
        <label class="sb-toggle-label">
          <input type="checkbox" class="px-checkbox" data-sb8-mitm ${mitmEnabled ? 'checked' : ''}>
          <span>Simulate MITM Forged Certificate</span>
        </label>
      </div>

      <ol class="sb-step-list">
        ${PHASES.map((p, idx) => {
          const num = idx + 1;
          const isFailed = mitmEnabled && num === 3 && step >= 3;
          const isDone = !isFailed && step >= num && !(mitmEnabled && num > 3);
          return `
            <li class="sb-step-item ${isFailed ? 'is-fail' : isDone ? 'is-done' : ''}">
              <div class="sb-step-head">
                <strong>${p.title}</strong>
                <span class="sb-tag ${isFailed ? 'sb-tag-bad' : isDone ? 'sb-tag-good' : 'sb-tag-info'}">${isFailed ? 'ABORTED: BAD CERT' : p.dir}</span>
              </div>
              <p>${isFailed ? 'MITM ATTACK BLOCKED! Browser detected that the forged certificate is not signed by a trusted Root CA and tore down the TCP connection before any data leaked.' : p.desc}</p>
              ${num === 2 && isDone && sessionKeyPreview ? `<div class="sb-mini-meta">Real WebCrypto ECDH Session Secret: <code>${sessionKeyPreview}</code></div>` : ''}
            </li>
          `;
        }).join('')}
      </ol>
    `;

    body.querySelector('[data-sb8-next]')?.addEventListener('click', async () => {
      step += 1;
      if (step === 2) await deriveRealEcdhPreview();
      render();
      if (step === 5 || (mitmEnabled && step === 3)) {
        finishExperiment(card, labId, hooks);
      } else {
        hooks?.playSfx?.('select');
      }
    });

    body.querySelector('[data-sb8-reset]')?.addEventListener('click', () => {
      step = 0;
      sessionKeyPreview = '';
      render();
      hooks?.playSfx?.('select');
    });

    body.querySelector('[data-sb8-mitm]')?.addEventListener('change', (e) => {
      mitmEnabled = e.target.checked;
      step = 0;
      render();
      hooks?.playSfx?.('select');
    });
  }

  render();
}

/* ============================================================================
   LAB 9: End-to-End Encryption & Forward Secrecy Symmetric Ratchet Lab
   ============================================================================ */
function mountRatchetPfs(card, hooks) {
  const labId = 'crypto-ratchet-pfs';
  const body = card.querySelector('.sandbox-body');

  let chainKey = randomBytes(32);
  let epoch = 1;
  let messages = [];
  let compromisedAt = null;

  async function sendMessage(text) {
    // KDF Ratchet step: MessageKey = HMAC(chainKey, "msg"), NextChainKey = HMAC(chainKey, "chain")
    const msgKeyBytes = await hmacSha256Bytes(chainKey, 'msg-key');
    const nextChainKey = await hmacSha256Bytes(chainKey, 'next-chain');
    const aesKey = await crypto.subtle.importKey('raw', msgKeyBytes, 'AES-GCM', false, ['encrypt']);
    const iv = randomBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, textEncoder.encode(text)));

    messages.push({
      id: messages.length + 1,
      epoch,
      plaintext: text,
      msgKeyPreview: bytesToHex(msgKeyBytes).slice(0, 14) + '...',
      ciphertextPreview: bytesToHex(ct).slice(0, 26) + '...',
      status: compromisedAt !== null && epoch === compromisedAt.epoch ? 'exposed' : 'protected',
    });

    // Forward Secrecy: immediately overwrite old chainKey and drop msgKeyBytes!
    chainKey = nextChainKey;
  }

  function render() {
    body.innerHTML = `
      <div class="sb-control-row">
        <div class="sb-field sb-field-grow">
          <label for="sb9-msg">Send E2EE Message (Alice → Bob via Untrusted Relay)</label>
          <input id="sb9-msg" type="text" placeholder="Type a secret message..." value="Key drop moved to North Tower">
        </div>
        <div class="sb-btn-group">
          <button type="button" class="btn btn-crimson" data-sb9-send>${pxIcon('bolt')} Ratchet &amp; Send</button>
          <button type="button" class="btn btn-brass" data-sb9-steal>Steal Current Chain Key</button>
          <button type="button" class="btn btn-moss" data-sb9-heal>DH Ratchet (Heal)</button>
        </div>
      </div>

      <div class="sb-mini-meta" style="margin-bottom:8px;">
        Active Ratchet Epoch: <strong>#${epoch}</strong> &middot; Current Chain Key: <code>${bytesToHex(chainKey).slice(0, 20)}...</code>
        ${compromisedAt ? `<span class="sb-tag sb-tag-bad" style="margin-left:8px;">ATTACKER STOLE KEY AT MSG #${compromisedAt.afterMsg}</span>` : ''}
      </div>

      <div class="sb-ratchet-log">
        ${
          messages.length
            ? messages
                .map(
                  (m) => `
                  <div class="sb-ratchet-row ${m.status === 'exposed' ? 'is-exposed' : 'is-safe'}">
                    <div>
                      <strong>#${m.id} (Epoch ${m.epoch})</strong> &middot; Key <code>${m.msgKeyPreview}</code> (deleted after use)<br>
                      <span class="sb-mini-meta">Relay Server sees: <code>${m.ciphertextPreview}</code></span>
                    </div>
                    <span class="sb-tag ${m.status === 'exposed' ? 'sb-tag-bad' : 'sb-tag-good'}">
                      ${m.status === 'exposed' ? 'EXPOSED UNTIL DH HEAL' : compromisedAt ? 'SAFE (FORWARD SECRET!)' : 'E2EE LOCKED'}
                    </span>
                  </div>
                `
                )
                .join('')
            : '<p class="sb-hint">Send 2–3 messages, then click <strong>Steal Current Chain Key</strong> to prove past messages stay locked (Forward Secrecy), then click <strong>DH Ratchet (Heal)</strong> for Post-Compromise Security!</p>'
        }
      </div>
    `;

    const inputEl = body.querySelector('#sb9-msg');
    body.querySelector('[data-sb9-send]').addEventListener('click', async () => {
      const txt = inputEl.value.trim() || `Secret dispatch #${messages.length + 1}`;
      await sendMessage(txt);
      inputEl.value = `Follow-up dispatch #${messages.length + 1}`;
      render();
      hooks?.playSfx?.('select');
    });

    body.querySelector('[data-sb9-steal]').addEventListener('click', async () => {
      if (messages.length === 0) await sendMessage('First confidential message');
      compromisedAt = { epoch, afterMsg: messages.length };
      render();
      finishExperiment(card, labId, hooks);
    });

    body.querySelector('[data-sb9-heal]').addEventListener('click', () => {
      epoch += 1;
      chainKey = randomBytes(32); // Fresh DH exchange injects new unguessable entropy
      compromisedAt = null;
      render();
      finishExperiment(card, labId, hooks);
    });
  }

  sendMessage('Initial handshake note: meet at dawn').then(render);
}

/* ============================================================================
   LAB 10: Envelope Encryption (KMS KEK + DEK) & Constant-Time Comparison Lab
   ============================================================================ */
function mountEnvelopeKms(card, hooks) {
  const labId = 'crypto-envelope-kms';
  const body = card.querySelector('.sandbox-body');

  let kekVersion = 1;
  let kekRaw = randomBytes(32);
  let dekRaw = null;
  let wrappedDekHex = '';
  let ciphertextHex = '';
  let ivBytes = null;

  async function wrapDek(dek, kekBytes) {
    const kek = await crypto.subtle.importKey('raw', kekBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const wrapIv = randomBytes(12);
    const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: wrapIv }, kek, dek));
    return `${bytesToHex(wrapIv)}:${bytesToHex(wrapped).slice(0, 28)}...`;
  }

  async function encryptRecord(recordText) {
    dekRaw = randomBytes(32);
    const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt']);
    ivBytes = randomBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, dekKey, textEncoder.encode(recordText)));
    ciphertextHex = bytesToHex(ct);
    wrappedDekHex = await wrapDek(dekRaw, kekRaw);
  }

  body.innerHTML = `
    <div class="sb-grid-2">
      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-good">ENVELOPE ENCRYPTION · KMS</span>
          <strong>KEK v<span data-sb10-ver>1</span> Wraps Per-Record DEK</strong>
        </div>
        <div class="sb-field">
          <label for="sb10-rec">Database Customer Record (Encrypted Locally with DEK)</label>
          <input id="sb10-rec" type="text" value='{"customer":"Ada","ssn_last4":"4921","plan":"pro"}'>
        </div>
        <div class="sb-btn-group">
          <button type="button" class="btn btn-crimson sb-mini-btn" data-sb10-enc>${pxIcon('bolt')} Encrypt Record</button>
          <button type="button" class="btn btn-brass sb-mini-btn" data-sb10-rot>Rotate Master KEK (v1 → v2)</button>
        </div>
        <div class="sb-result sb-res-info" data-sb10-env-out aria-live="polite"></div>
      </div>

      <div class="sb-panel">
        <div class="sb-panel-head">
          <span class="sb-tag sb-tag-warn">TIMING ATTACK DEMO</span>
          <strong>Early-Exit <code>===</code> vs. Constant-Time</strong>
        </div>
        <div class="sb-field">
          <label for="sb10-guess">Attacker Guess vs. Secret Token <code>a7f9c2e1</code></label>
          <input id="sb10-guess" type="text" value="a7f90000" maxlength="8">
        </div>
        <button type="button" class="btn btn-parchment sb-mini-btn" data-sb10-timing>Compare Both Algorithms</button>
        <div class="sb-result" data-sb10-time-out aria-live="polite"></div>
      </div>
    </div>
  `;

  const recEl = body.querySelector('#sb10-rec');
  const verEl = body.querySelector('[data-sb10-ver]');
  const envOut = body.querySelector('[data-sb10-env-out]');
  const guessEl = body.querySelector('#sb10-guess');
  const timeOut = body.querySelector('[data-sb10-time-out]');

  function renderEnvStatus(rotated = false) {
    verEl.textContent = String(kekVersion);
    envOut.innerHTML = `
      <div><strong>Stored Ciphertext (unchanged on KEK rotation!):</strong> <code>${ciphertextHex.slice(0, 34)}...</code></div>
      <div style="margin-top:4px;"><strong>Wrapped DEK (under KMS KEK v${kekVersion}):</strong> <code>${wrappedDekHex}</code></div>
      ${rotated ? '<div style="margin-top:6px;"><strong>Rotated KEK instantly!</strong> Only the tiny 32-byte DEK was re-wrapped inside KMS—gigabytes of encrypted DB rows never moved.</div>' : ''}
    `;
  }

  body.querySelector('[data-sb10-enc]').addEventListener('click', async () => {
    await encryptRecord(recEl.value);
    renderEnvStatus(false);
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb10-rot]').addEventListener('click', async () => {
    if (!dekRaw) await encryptRecord(recEl.value);
    kekVersion += 1;
    kekRaw = randomBytes(32);
    wrappedDekHex = await wrapDek(dekRaw, kekRaw);
    renderEnvStatus(true);
    finishExperiment(card, labId, hooks);
  });

  body.querySelector('[data-sb10-timing]').addEventListener('click', () => {
    const secret = 'a7f9c2e1';
    const guess = (guessEl.value || '').padEnd(8, '0').slice(0, 8);
    let naiveSteps = 0;
    let naiveMatch = true;
    for (let i = 0; i < secret.length; i++) {
      naiveSteps += 1;
      if (secret[i] !== guess[i]) {
        naiveMatch = false;
        break;
      }
    }
    let diff = 0;
    for (let i = 0; i < secret.length; i++) {
      diff |= secret.charCodeAt(i) ^ guess.charCodeAt(i);
    }
    const ctMatch = diff === 0;
    timeOut.className = `sb-result ${ctMatch ? 'sb-res-good' : 'sb-res-warn'}`;
    timeOut.innerHTML = `
      <div><strong>Naive <code>===</code>:</strong> Checked <strong>${naiveSteps} of 8</strong> chars (${naiveMatch ? 'MATCH' : 'stopped early!'}) → leaks ${naiveSteps - (naiveMatch ? 0 : 1)} matching prefix bytes via response time!</div>
      <div style="margin-top:4px;"><strong>Constant-Time XOR:</strong> Always checks <strong>8 of 8</strong> chars (${ctMatch ? 'MATCH' : 'REJECTED'}) → zero timing leak!</div>
    `;
    finishExperiment(card, labId, hooks);
  });

  encryptRecord(recEl.value).then(() => renderEnvStatus(false));
}

const SANDBOX_REGISTRY = {
  'crypto-three-pillars': mountThreePillars,
  'crypto-classical-breaker': mountClassicalBreaker,
  'crypto-aes-avalanche': mountAesAvalanche,
  'crypto-ecb-vs-gcm': mountEcbVsGcm,
  'crypto-hash-salt-hmac': mountHashSaltHmac,
  'crypto-diffie-hellman': mountDiffieHellman,
  'crypto-ecdsa-signature': mountEcdsaSignature,
  'crypto-tls-handshake': mountTlsHandshake,
  'crypto-ratchet-pfs': mountRatchetPfs,
  'crypto-envelope-kms': mountEnvelopeKms,
  ...AI_SANDBOX_REGISTRY,
  ...DATABASE_SANDBOX_REGISTRY,
  ...SHIPPING_SANDBOX_REGISTRY,
};

export const LAB_COUNT = Object.keys(SANDBOX_REGISTRY).length;

/**
 * Hydrate all declarative ```sandbox blocks inside a rendered scroll or page.
 */
export function mountSandboxes(rootEl, hooks = {}) {
  if (!rootEl) return;
  for (const card of rootEl.querySelectorAll('[data-sandbox-type]')) {
    const type = card.dataset.sandboxType;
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
