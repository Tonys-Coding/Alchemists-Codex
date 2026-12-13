import { api } from '../js/api.mjs';
import { renderMarkdown } from '../js/markdown.mjs';

const state = {
  proto: 'arcade', // 'arcade' | 'grimoire' | 'pocket' | 'cassette' | 'observatory' | 'microfiche'
  lcdPalette: 'dmg', // 'dmg' | 'amber' | 'pico8'
  grimoireFont: 'chronicle', // 'chronicle' | 'alchemist' | 'scroll'
  sfxEnabled: true,
  workspace: null,
  selectedTopicKey: null,
  topicDetail: null,
  lessonNumber: 1,
  lessonMarkdown: '',
};

const stage = document.getElementById('proto-stage');
const toastEl = document.getElementById('proto-toast');

/* Web Audio 8-bit Chiptune SFX Synthesizer (user-triggered only) */
let audioCtx = null;
function playBeep(type = 'select') {
  if (!state.sfxEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'levelup') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      osc.frequency.setValueAtTime(783.99, now + 0.14);
      osc.frequency.setValueAtTime(1046.5, now + 0.21);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'confirm') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.05);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.setValueAtTime(480, now + 0.03);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  } catch {
    // Ignore audio errors if blocked
  }
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const item = document.createElement('div');
  item.className = 'proto-toast-item';
  item.textContent = msg;
  toastEl.replaceChildren(item);
  setTimeout(() => {
    if (toastEl.contains(item)) item.remove();
  }, 2600);
}

function allTopics() {
  return (state.workspace?.categories || []).flatMap((c) => c.topics);
}

function extractRecall(md) {
  const m = String(md || '').match(
    /(?:^|\n)(?:#{1,4}\s*|\*\*)?Active Recall Check(?:\*\*|:)?\s*([\s\S]*?)(?=\n#{1,3}\s|\n---\s*$|$)/i
  );
  return m ? m[1].trim() : 'Explain this lesson in your own words to clear the stage.';
}

async function selectTopic(category, slug, lessonNum = 1) {
  state.selectedTopicKey = `${category}/${slug}`;
  state.topicDetail = await api.getTopic(category, slug);
  const targetLesson =
    state.topicDetail.lessons.find((l) => l.number === lessonNum) || state.topicDetail.lessons[0];
  state.lessonNumber = targetLesson ? targetLesson.number : 1;

  if (targetLesson?.filePath && targetLesson.hasContent) {
    const fileRes = await api.getTopicFile(category, slug, targetLesson.filePath);
    state.lessonMarkdown = fileRes.content;
  } else {
    state.lessonMarkdown = `## ${targetLesson?.title || 'Upcoming Stage'}\n\n${targetLesson?.covers || 'This lesson has not been generated yet. Paste or generate it in the main app!'}`;
  }

  render();
}

async function saveRecallAndMaybeComplete(markComplete = false) {
  if (!state.topicDetail) return;
  const input = document.getElementById('proto-recall-input');
  const answer = input ? input.value : '';
  await api.saveNote(state.topicDetail.category, state.topicDetail.slug, {
    lessonNumber: state.lessonNumber,
    answer,
  });

  if (markComplete) {
    await api.setLessonStatus(state.topicDetail.category, state.topicDetail.slug, state.lessonNumber, true);
    playBeep('levelup');
    showToast('+100 XP! STAGE CLEARED ✅');
  } else {
    playBeep('confirm');
    showToast('RECALL SAVED TO NOTES.JSON');
  }

  state.workspace = await api.getWorkspace();
  await selectTopic(state.topicDetail.category, state.topicDetail.slug, state.lessonNumber);
}

function renderArcade() {
  const topics = allTopics();
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const xp = (state.workspace?.stats?.completedLessons || 0) * 100;
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';
  const accents = ['#e84545', '#38d973', '#3b9eff', '#ffcc33'];

  const cartridgesHtml = topics
    .map((t, i) => {
      const key = `${t.category}/${t.slug}`;
      const hearts =
        '♥'.repeat(Math.min(t.progress.completed, 5)) +
        '♡'.repeat(Math.max(0, Math.min(t.progress.total, 5) - t.progress.completed));
      return `
        <button
          type="button"
          class="cartridge"
          style="--cart-accent: ${accents[i % accents.length]}"
          data-pick-topic="${escapeHtml(key)}"
          aria-current="${state.selectedTopicKey === key}"
        >
          <div class="cart-grooves">
            <span>CART-0${i + 1}</span>
            <span>${escapeHtml(t.categoryLabel.toUpperCase())}</span>
          </div>
          <div class="cart-sticker">
            <h2 class="cart-title">${escapeHtml(t.title)}</h2>
            <div class="cart-folder">topics/${escapeHtml(t.category)}/${escapeHtml(t.slug)}/</div>
          </div>
          <div class="cart-hearts">
            <span>${hearts}</span>
            <span>${t.progress.completed}/${t.progress.total} STAGES</span>
          </div>
        </button>
      `;
    })
    .join('');

  const stagesHtml = (detail?.lessons || [])
    .map(
      (l) => `
      <button
        type="button"
        class="stage-node"
        data-pick-lesson="${l.number}"
        aria-current="${l.number === state.lessonNumber ? 'step' : 'false'}"
      >
        <span>${l.status}</span>
        <span>0${l.number}. ${escapeHtml(l.title)}</span>
      </button>
    `
    )
    .join('');

  stage.innerHTML = `
    <div class="arcade-shell">
      <section class="arcade-hud">
        <div>
          <h1 class="arcade-hud-title">PROTOTYPE 01: ARCADE CARTRIDGE LIBRARY</h1>
          <p class="arcade-hud-sub">Insert a topic cartridge below to load its Stage Select &amp; Active Recall Boss Check.</p>
        </div>
        <div class="hud-stats">
          <div class="hud-stat-box">
            <span class="hud-stat-label">TOTAL XP</span>
            <span class="hud-stat-val">${xp} PTS</span>
          </div>
          <div class="hud-stat-box">
            <span class="hud-stat-label">CARTRIDGES</span>
            <span class="hud-stat-val">${topics.length} READY</span>
          </div>
          <div class="hud-stat-box">
            <span class="hud-stat-label">CLEARED</span>
            <span class="hud-stat-val">${state.workspace?.stats?.completedLessons || 0}/${state.workspace?.stats?.lessons || 0}</span>
          </div>
        </div>
      </section>

      <section class="cartridge-shelf" aria-label="Topic cartridges">
        ${cartridgesHtml}
      </section>

      ${
        detail
          ? `
        <section class="arcade-console">
          <aside class="stage-map">
            <h2 class="stage-map-heading">STAGE SELECT · ${escapeHtml(detail.title)}</h2>
            ${stagesHtml}
          </aside>

          <article class="arcade-screen">
            <div class="arcade-prose">
              <h2>STAGE 0${state.lessonNumber} — ${escapeHtml(lesson?.title || detail.title)}</h2>
              ${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}
            </div>

            <div class="arcade-boss-box">
              <h3>⚔ BOSS CHECK (ACTIVE RECALL)</h3>
              <p>${escapeHtml(extractRecall(state.lessonMarkdown))}</p>
              <label for="proto-recall-input" class="visually-hidden">Your Active Recall Answer</label>
              <textarea id="proto-recall-input" rows="3" placeholder="Enter your answer to defeat this stage...">${escapeHtml(savedAnswer)}</textarea>
              <div class="arcade-actions">
                <button type="button" class="px-btn px-btn-gold" id="proto-save-btn">SAVE NOTE</button>
                <button type="button" class="px-btn px-btn-green" id="proto-clear-btn">CLEAR STAGE (+100 XP)</button>
              </div>
            </div>
          </article>
        </section>
      `
          : ''
      }
    </div>
  `;
}

function renderGrimoire() {
  const topics = allTopics();
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';
  const pct = detail?.progress?.percent || 0;
  const tomeColors = ['#6e2b2b', '#274d3b', '#2c3d66', '#694a1f'];

  const shelfHtml = topics
    .map((t, i) => {
      const key = `${t.category}/${t.slug}`;
      return `
        <button
          type="button"
          class="tome-btn"
          style="--tome-color: ${tomeColors[i % tomeColors.length]}"
          data-pick-topic="${escapeHtml(key)}"
          aria-current="${state.selectedTopicKey === key}"
        >
          <span class="tome-cat">${escapeHtml(t.categoryLabel)}</span>
          <span class="tome-name">${escapeHtml(t.title)}</span>
          <span class="tome-meta">${t.familiarity.badge} ${t.progress.completed}/${t.progress.total} Scrolls</span>
        </button>
      `;
    })
    .join('');

  const questItems = (detail?.lessons || [])
    .map(
      (l) => `
      <li>
        <button
          type="button"
          class="quest-item-btn"
          data-pick-lesson="${l.number}"
          aria-current="${l.number === state.lessonNumber ? 'step' : 'false'}"
        >
          <span>${l.status}</span>
          <span>Ch.${l.number} — ${escapeHtml(l.title)}</span>
        </button>
      </li>
    `
    )
    .join('');

  stage.innerHTML = `
    <div class="grimoire-shell" data-font="${state.grimoireFont}">
      <section class="tavern-banner">
        <div>
          <h1 class="tavern-title">Prototype 02: Grimoire Quest Archive</h1>
          <p style="margin:4px 0 0;color:#e6cfa4;font-size:0.95rem;">Pick a spellbook tome from the oak shelf — compare 3 readable fantasy font pairings on the right.</p>
        </div>
        <div class="tavern-controls">
          <div class="font-pill-group" role="group" aria-label="Grimoire font pairing">
            <button type="button" class="font-pill" data-grim-font="chronicle" aria-pressed="${state.grimoireFont === 'chronicle'}" title="Fraunces + Literata + Silkscreen">Chronicle</button>
            <button type="button" class="font-pill" data-grim-font="alchemist" aria-pressed="${state.grimoireFont === 'alchemist'}" title="Pixelify Sans + Atkinson Hyperlegible + Silkscreen">Alchemist</button>
            <button type="button" class="font-pill" data-grim-font="scroll" aria-pressed="${state.grimoireFont === 'scroll'}" title="Newsreader + JetBrains Mono">Scroll &amp; Ink</button>
          </div>
          <div class="mana-bar-wrap">
            <span>MASTERY ${pct}%</span>
            <div class="mana-track"><div class="mana-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      </section>

      <section class="bookshelf-row" aria-label="Topic spellbooks">
        ${shelfHtml}
      </section>

      ${
        detail
          ? `
        <section class="grimoire-spread">
          <aside class="grimoire-left-page">
            <h2 class="page-heading">Quest Log · ${escapeHtml(detail.title)}</h2>
            <ul class="quest-list">${questItems}</ul>
          </aside>

          <article class="grimoire-right-page">
            <h2 class="page-heading">Scroll ${state.lessonNumber}: ${escapeHtml(lesson?.title || detail.title)}</h2>
            <div class="grimoire-prose">
              ${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}
            </div>

            <div class="sage-riddle">
              <h3 style="margin:0 0 8px;font-family:var(--font-pixel);font-size:1.15rem;color:#6b231b;">Sage's Active Recall Riddle</h3>
              <p style="margin:0 0 10px;">${escapeHtml(extractRecall(state.lessonMarkdown))}</p>
              <label for="proto-recall-input" class="visually-hidden">Your Answer</label>
              <textarea id="proto-recall-input" rows="3" placeholder="Inscribe your answer onto the parchment...">${escapeHtml(savedAnswer)}</textarea>
              <div class="arcade-actions">
                <button type="button" class="px-btn px-btn-crimson" id="proto-save-btn">INSCRIBE NOTE</button>
                <button type="button" class="px-btn px-btn-moss" id="proto-clear-btn">STAMP SEAL ✅</button>
              </div>
            </div>
          </article>
        </section>
      `
          : ''
      }
    </div>
  `;
}

function renderPocket() {
  const topics = allTopics();
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';

  const navItems = topics
    .map((t) => {
      const key = `${t.category}/${t.slug}`;
      const isSelected = state.selectedTopicKey === key;
      const subLessons = isSelected
        ? (detail?.lessons || [])
            .map(
              (l) => `
            <button type="button" class="lcd-item" style="padding-left:20px;" data-pick-lesson="${l.number}" aria-current="${l.number === state.lessonNumber}">
              <span>${l.number === state.lessonNumber ? '▶' : ' '} 0${l.number} ${escapeHtml(l.title)}</span>
              <span>${l.status}</span>
            </button>
          `
            )
            .join('')
        : '';
      return `
        <button type="button" class="lcd-item" data-pick-topic="${escapeHtml(key)}" aria-current="${isSelected}">
          <span>${isSelected ? '▼' : '►'} ${escapeHtml(t.title)}</span>
          <span>${t.progress.completed}/${t.progress.total}</span>
        </button>
        ${subLessons}
      `;
    })
    .join('');

  stage.innerHTML = `
    <div class="pocket-shell">
      <section class="handheld-bezel">
        <div class="bezel-top">
          <span class="bezel-brand">PROTOTYPE 03 · POCKET BOY STUDIO</span>
          <div class="palette-pills" role="group" aria-label="LCD hardware palette">
            <button type="button" class="palette-btn" data-lcd-pick="dmg" aria-pressed="${state.lcdPalette === 'dmg'}">DMG OLIVE</button>
            <button type="button" class="palette-btn" data-lcd-pick="amber" aria-pressed="${state.lcdPalette === 'amber'}">AMBER CRT</button>
            <button type="button" class="palette-btn" data-lcd-pick="pico8" aria-pressed="${state.lcdPalette === 'pico8'}">PICO-8</button>
          </div>
        </div>

        <div class="lcd-housing">
          <div class="lcd-screen" data-lcd="${state.lcdPalette}">
            <aside class="lcd-sidebar" aria-label="Pocket directory">
              <div style="border-bottom:2px solid currentColor;padding-bottom:6px;margin-bottom:4px;">
                DIR: /TOPICS (${topics.length})
              </div>
              ${navItems}
            </aside>

            <article class="lcd-main">
              <h2>${escapeHtml(detail?.title || 'SELECT CARTRIDGE')} · L0${state.lessonNumber}</h2>
              <div>${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}</div>
              <div class="lcd-recall">
                <div><strong>RECALL CHECK:</strong> ${escapeHtml(extractRecall(state.lessonMarkdown))}</div>
                <label for="proto-recall-input" class="visually-hidden">Pocket recall answer</label>
                <textarea id="proto-recall-input" rows="3" style="margin-top:8px;" placeholder="Type response...">${escapeHtml(savedAnswer)}</textarea>
              </div>
            </article>
          </div>
        </div>

        <div class="bezel-controls">
          <div class="dpad-group" role="group" aria-label="D-pad lesson navigation">
            <button type="button" class="dpad-btn" id="dpad-prev" aria-label="Previous lesson" title="Previous Lesson">◀</button>
            <button type="button" class="dpad-btn" id="dpad-next" aria-label="Next lesson" title="Next Lesson">▶</button>
            <span class="bezel-hint">D-Pad: Prev / Next Lesson</span>
          </div>

          <div class="ab-buttons">
            <button type="button" class="round-ab" id="proto-save-btn" title="Save Recall Note">B</button>
            <button type="button" class="round-ab" id="proto-clear-btn" title="Save & Mark Lesson Complete">A</button>
            <span class="bezel-hint">B: Save Note · A: Clear ✅</span>
          </div>
        </div>
      </section>
    </div>
  `;
}

function bindStageEvents() {
  for (const btn of stage.querySelectorAll('[data-pick-topic]')) {
    btn.addEventListener('click', () => {
      playBeep('select');
      const [cat, slug] = btn.dataset.pickTopic.split('/');
      selectTopic(cat, slug, 1);
    });
  }

  for (const btn of stage.querySelectorAll('[data-pick-lesson]')) {
    btn.addEventListener('click', () => {
      playBeep('select');
      if (state.topicDetail) {
        selectTopic(state.topicDetail.category, state.topicDetail.slug, Number(btn.dataset.pickLesson));
      }
    });
  }

  for (const btn of stage.querySelectorAll('[data-grim-font]')) {
    btn.addEventListener('click', () => {
      playBeep('confirm');
      state.grimoireFont = btn.dataset.grimFont;
      render();
    });
  }

  for (const btn of stage.querySelectorAll('[data-lcd-pick]')) {
    btn.addEventListener('click', () => {
      playBeep('confirm');
      state.lcdPalette = btn.dataset.lcdPick;
      render();
    });
  }

  document.getElementById('proto-save-btn')?.addEventListener('click', () => saveRecallAndMaybeComplete(false));
  document.getElementById('proto-clear-btn')?.addEventListener('click', () => saveRecallAndMaybeComplete(true));

  document.getElementById('dpad-prev')?.addEventListener('click', () => {
    if (!state.topicDetail) return;
    playBeep('select');
    const prev = Math.max(1, state.lessonNumber - 1);
    selectTopic(state.topicDetail.category, state.topicDetail.slug, prev);
  });

  document.getElementById('dpad-next')?.addEventListener('click', () => {
    if (!state.topicDetail) return;
    playBeep('select');
    const maxL = state.topicDetail.lessons.length || 1;
    const next = Math.min(maxL, state.lessonNumber + 1);
    selectTopic(state.topicDetail.category, state.topicDetail.slug, next);
  });
}

function renderCassette() {
  const topics = allTopics();
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';
  const accents = ['#c85a32', '#589982', '#d69c3e', '#7d6e9c'];
  const pct = detail?.progress?.percent || 0;
  const litSegs = Math.round((pct / 100) * 12);

  const tapesHtml = topics
    .map((t, idx) => {
      const key = `${t.category}/${t.slug}`;
      return `
        <button
          type="button"
          class="tape-card"
          style="--tape-accent: ${accents[idx % accents.length]}"
          data-pick-topic="${escapeHtml(key)}"
          aria-current="${state.selectedTopicKey === key}"
        >
          <div class="tape-strip">
            <span>SIDE A · ${escapeHtml(t.categoryLabel.toUpperCase())}</span>
            <span>TAPE 0${idx + 1}</span>
          </div>
          <h2 class="tape-title">${escapeHtml(t.title)}</h2>
          <div class="tape-window">
            <span class="tape-reels" aria-hidden="true">
              <span class="reel-hub"></span>
              <span>━━━</span>
              <span class="reel-hub"></span>
            </span>
            <span>${t.progress.completed}/${t.progress.total} TRACKS</span>
          </div>
        </button>
      `;
    })
    .join('');

  const tracksHtml = (detail?.lessons || [])
    .map(
      (l) => `
      <button
        type="button"
        class="track-btn"
        data-pick-lesson="${l.number}"
        aria-current="${l.number === state.lessonNumber ? 'step' : 'false'}"
      >
        <span class="led-dot ${l.completed ? 'is-lit' : ''}" aria-hidden="true"></span>
        <span>${String(l.number).padStart(2, '0')} · ${escapeHtml(l.title)}</span>
      </button>
    `
    )
    .join('');

  const vuBars = Array.from({ length: 12 }, (_, i) => {
    const cls = i < litSegs ? (i >= 9 ? 'vu-seg is-peak' : 'vu-seg is-on') : 'vu-seg';
    return `<span class="${cls}"></span>`;
  }).join('');

  stage.innerHTML = `
    <div class="cassette-shell">
      <header class="cassette-rack-header">
        <div>
          <h1 class="cassette-brand">04 · CASSETTE DECK ARCHIVE</h1>
          <p style="margin:4px 0 0;color:#9d998e;font-size:0.9rem;">Dark analog hi-fi tape library — select a cassette above to load its tracklist, liner notes, and recall recorder.</p>
        </div>
        <div class="cassette-counter">DECK 01 · TRK ${String(state.lessonNumber).padStart(2, '0')} / ${String(detail?.lessons?.length || 0).padStart(2, '0')}</div>
      </header>

      <section class="tape-rack" aria-label="Topic cassettes">
        ${tapesHtml}
      </section>

      ${
        detail
          ? `
        <section class="cassette-deck">
          <aside class="deck-panel" aria-label="Lesson tracklist">
            <p class="deck-label">Tracklist · ${escapeHtml(detail.title)}</p>
            <div class="track-list">${tracksHtml}</div>
          </aside>

          <article class="deck-panel">
            <p class="deck-label">Liner Notes · Track ${String(state.lessonNumber).padStart(2, '0')}</p>
            <div class="deck-prose">
              <h2>${escapeHtml(lesson?.title || detail.title)}</h2>
              ${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}
            </div>
          </article>

          <aside class="deck-panel" aria-label="Active recall field recorder">
            <p class="deck-label">Mastery VU · ${pct}%</p>
            <div class="vu-meter" aria-hidden="true">${vuBars}</div>

            <p class="deck-label">Active Recall Prompt</p>
            <p style="font-size:0.88rem;color:#cbc5b8;margin:0 0 12px;">${escapeHtml(extractRecall(state.lessonMarkdown))}</p>

            <label for="proto-recall-input" class="visually-hidden">Active recall note</label>
            <textarea id="proto-recall-input" class="deck-textarea" rows="5" placeholder="Record your explanation before advancing...">${escapeHtml(savedAnswer)}</textarea>

            <div class="arcade-actions">
              <button type="button" class="hifi-btn hifi-btn-amber" id="proto-save-btn">Rec Note</button>
              <button type="button" class="hifi-btn hifi-btn-rust" id="proto-clear-btn">Mark Track ✅</button>
            </div>
          </aside>
        </section>
      `
          : ''
      }
    </div>
  `;
}

function renderObservatory() {
  const categories = state.workspace?.categories || [];
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';

  const pillarsHtml = categories
    .map((cat, cIdx) => {
      const baseCode = (cIdx + 1) * 100;
      const items = cat.topics
        .map((t, tIdx) => {
          const key = `${t.category}/${t.slug}`;
          return `
            <button
              type="button"
              class="obs-index-btn"
              data-pick-topic="${escapeHtml(key)}"
              aria-current="${state.selectedTopicKey === key}"
            >
              <span><span class="obs-page-code">P.${baseCode + tIdx + 1}</span> ${escapeHtml(t.title)}</span>
              <span class="obs-page-code">${t.progress.completed}/${t.progress.total}</span>
            </button>
          `;
        })
        .join('');
      return `
        <div class="obs-pillar">
          <div class="obs-pillar-head">
            <span>${escapeHtml(cat.label.toUpperCase())}</span>
            <span>SEC-${cIdx + 1}</span>
          </div>
          ${items}
        </div>
      `;
    })
    .join('');

  const pageStrip = (detail?.lessons || [])
    .map(
      (l) => `
      <button
        type="button"
        class="obs-page-pill"
        data-pick-lesson="${l.number}"
        aria-current="${l.number === state.lessonNumber ? 'step' : 'false'}"
      >
        ${l.status} PG.${String(l.number).padStart(2, '0')} · ${escapeHtml(l.title)}
      </button>
    `
    )
    .join('');

  stage.innerHTML = `
    <div class="obs-shell">
      <header class="obs-topbar">
        <span class="obs-callsign">05 · OBSERVATORY MATRIX // DARK TELETEXT INDEX</span>
        <span style="color:#8da39d;">TOPICS: ${state.workspace?.stats?.topics || 0} · COMPLETED: ${state.workspace?.stats?.completedLessons || 0}/${state.workspace?.stats?.lessons || 0}</span>
      </header>

      <section class="obs-pillars" aria-label="Category matrix">
        ${pillarsHtml}
      </section>

      ${
        detail
          ? `
        <section class="obs-workspace">
          <article class="obs-viewport">
            <div class="obs-page-strip">${pageStrip}</div>
            <div class="deck-prose">
              <h2>${escapeHtml(lesson?.title || detail.title)}</h2>
              ${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}
            </div>
          </article>

          <aside class="obs-telemetry">
            <div class="obs-card">
              <p class="deck-label" style="color:#5ec2a6;">Telemetry · ${escapeHtml(detail.categoryLabel)}</p>
              <p style="margin:0 0 8px;font-family:var(--font-mono);font-size:0.78rem;color:#9cb0aa;">
                PATH: topics/${escapeHtml(detail.category)}/${escapeHtml(detail.slug)}/<br>
                LEVEL: ${detail.familiarity.badge} ${escapeHtml(detail.familiarity.label)}<br>
                PROGRESS: ${detail.progress.percent}% (${detail.progress.completed}/${detail.progress.total})
              </p>
              <div class="arcade-actions">
                <button type="button" class="hifi-btn" id="dpad-prev">&larr; Prev Pg</button>
                <button type="button" class="hifi-btn" id="dpad-next">Next Pg &rarr;</button>
              </div>
            </div>

            <div class="obs-card obs-card-copper">
              <p class="deck-label" style="color:#d9a05b;">Active Recall Verification</p>
              <p style="font-size:0.88rem;color:#d6cdc7;margin:0 0 12px;">${escapeHtml(extractRecall(state.lessonMarkdown))}</p>
              <label for="proto-recall-input" class="visually-hidden">Recall answer</label>
              <textarea id="proto-recall-input" class="deck-textarea" rows="5" placeholder="Log verification response...">${escapeHtml(savedAnswer)}</textarea>
              <div class="arcade-actions">
                <button type="button" class="hifi-btn" id="proto-save-btn">Commit Note</button>
                <button type="button" class="hifi-btn" style="background:#5ec2a6;border-color:#7ee3c6;color:#081411;" id="proto-clear-btn">Verify ✅</button>
              </div>
            </div>
          </aside>
        </section>
      `
          : ''
      }
    </div>
  `;
}

function renderMicrofiche() {
  const topics = allTopics();
  const detail = state.topicDetail;
  const lesson = detail?.lessons.find((l) => l.number === state.lessonNumber);
  const savedAnswer = detail?.notes?.lessons?.[String(state.lessonNumber)]?.answer || '';

  const cardsHtml = topics
    .map((t, idx) => {
      const key = `${t.category}/${t.slug}`;
      const code = t.category.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase();
      return `
        <button
          type="button"
          class="catalog-card"
          data-pick-topic="${escapeHtml(key)}"
          aria-current="${state.selectedTopicKey === key}"
        >
          <span class="call-number">${code}-0${idx + 1} // ${escapeHtml(t.categoryLabel.toUpperCase())}</span>
          <span class="catalog-card-name">${escapeHtml(t.title)}</span>
          <span class="catalog-card-meta">${t.familiarity.badge} ${t.progress.completed} of ${t.progress.total} slides archived</span>
        </button>
      `;
    })
    .join('');

  const slidesHtml = (detail?.lessons || [])
    .map(
      (l) => `
      <button
        type="button"
        class="film-frame"
        data-pick-lesson="${l.number}"
        aria-current="${l.number === state.lessonNumber ? 'step' : 'false'}"
      >
        <span>${l.status}</span>
        <span>SLIDE ${String(l.number).padStart(2, '0')}</span>
      </button>
    `
    )
    .join('');

  stage.innerHTML = `
    <div class="vault-shell">
      <aside class="catalog-drawer" aria-label="Library card catalog">
        <h1 class="catalog-title">06 · Noir Microfiche Vault</h1>
        <p style="margin:0;font-family:'IBM Plex Sans',sans-serif;font-size:0.84rem;color:#a89e8c;">
          Dark 1970s editorial card catalog &amp; illuminated microfiche filmstrip viewer.
        </p>
        ${cardsHtml}
      </aside>

      ${
        detail
          ? `
        <section class="microfiche-viewer" aria-label="Microfiche viewer">
          <div class="filmstrip-bar" aria-label="Lesson filmstrip">
            ${slidesHtml}
          </div>

          <article class="vault-reading-pane">
            <p class="call-number" style="margin:0 0 8px;">REEL: ${escapeHtml(detail.title.toUpperCase())} · SLIDE ${String(state.lessonNumber).padStart(2, '0')}</p>
            <div class="vault-prose">
              <h2>${escapeHtml(lesson?.title || detail.title)}</h2>
              ${renderMarkdown(state.lessonMarkdown, { skipFirstHeading: true })}
            </div>
          </article>

          <section class="vault-recall-drawer" aria-label="Margin recall note">
            <p class="call-number" style="margin:0 0 8px;">ACTIVE RECALL MARGIN NOTE</p>
            <p style="margin:0 0 12px;font-family:'IBM Plex Sans',sans-serif;font-size:0.92rem;color:#cfc6b6;">${escapeHtml(extractRecall(state.lessonMarkdown))}</p>
            <label for="proto-recall-input" class="visually-hidden">Margin recall note</label>
            <textarea id="proto-recall-input" rows="3" placeholder="Archive your synthesis note...">${escapeHtml(savedAnswer)}</textarea>
            <div class="arcade-actions">
              <button type="button" class="hifi-btn hifi-btn-amber" id="proto-save-btn">Archive Note</button>
              <button type="button" class="hifi-btn" style="border-color:#769473;color:#a5c7a1;" id="proto-clear-btn">Stamp Mastered ✅</button>
            </div>
          </section>
        </section>
      `
          : ''
      }
    </div>
  `;
}

function render() {
  document.body.dataset.proto = state.proto;
  for (const tab of document.querySelectorAll('[data-select-proto]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.selectProto === state.proto));
  }

  if (state.proto === 'grimoire') renderGrimoire();
  else if (state.proto === 'pocket') renderPocket();
  else if (state.proto === 'cassette') renderCassette();
  else if (state.proto === 'observatory') renderObservatory();
  else if (state.proto === 'microfiche') renderMicrofiche();
  else renderArcade();

  bindStageEvents();
}

function bindTopBar() {
  for (const tab of document.querySelectorAll('[data-select-proto]')) {
    tab.addEventListener('click', () => {
      playBeep('confirm');
      state.proto = tab.dataset.selectProto;
      render();
    });
  }

  const sfxBtn = document.getElementById('btn-sfx');
  sfxBtn.addEventListener('click', () => {
    state.sfxEnabled = !state.sfxEnabled;
    sfxBtn.setAttribute('aria-pressed', String(state.sfxEnabled));
    sfxBtn.textContent = `SFX: ${state.sfxEnabled ? 'ON' : 'OFF'}`;
    if (state.sfxEnabled) playBeep('confirm');
  });

  const crtBtn = document.getElementById('btn-crt');
  crtBtn.addEventListener('click', () => {
    const next = document.body.dataset.crt !== 'on';
    document.body.dataset.crt = next ? 'on' : 'off';
    crtBtn.setAttribute('aria-pressed', String(next));
    crtBtn.textContent = `CRT: ${next ? 'ON' : 'OFF'}`;
    playBeep('select');
  });
}

async function init() {
  const paramProto = new URLSearchParams(location.search).get('proto');
  if (['arcade', 'grimoire', 'pocket', 'cassette', 'observatory', 'microfiche'].includes(paramProto)) {
    state.proto = paramProto;
  }
  bindTopBar();
  state.workspace = await api.getWorkspace();
  const first = allTopics()[0];
  if (first) {
    await selectTopic(first.category, first.slug, 1);
  } else {
    render();
  }
}

init();
