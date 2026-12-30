/**
 * The pieces that every newer lab is built from: controls, tables, panels, and startLab().
 */
import { escapeHtml, finishExperiment } from './ai-sandboxes.mjs?v=10';
import { pxIcon } from './pixel-icons.mjs';

export const count = (n) => Math.round(n).toLocaleString('en-US');
export const plural = (n, word) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;

/** A row of buttons where one is always chosen. The framework keeps aria-pressed up to date. */
export function choice(name, label, options) {
  return `
    <div class="sb-choice" role="group" aria-label="${escapeHtml(label)}">
      <span class="sb-choice-label">${escapeHtml(label)}</span>
      <div class="sb-choice-options">
        ${options
          .map(([value, text]) => `<button type="button" class="sb-subtab" data-set="${name}" data-value="${value}">${escapeHtml(text)}</button>`)
          .join('')}
      </div>
    </div>`;
}

export const toggle = (name, label) =>
  `<label class="sb-toggle-label"><input type="checkbox" data-toggle="${name}"> ${escapeHtml(label)}</label>`;

export const button = (action, label, look = 'btn-parchment') =>
  `<button type="button" class="btn sb-mini-btn ${look}" data-do="${action}">${escapeHtml(label)}</button>`;

export const buttons = (...items) => `<div class="sb-btn-group">${items.join('')}</div>`;

export function table(columns, rows, { caption, isMarked = () => false } = {}) {
  return `
    <div class="sb-table-wrap" tabindex="0" role="region" aria-label="${escapeHtml(caption)}">
      <table class="atelier-table sb-table">
        <caption>${escapeHtml(caption)}</caption>
        <thead><tr>${columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows
            .map((row) => `<tr${isMarked(row) ? ' class="is-marked"' : ''}>${columns.map((c) => `<td>${escapeHtml(String(row[c] ?? 'NULL'))}</td>`).join('')}</tr>`)
            .join('') || `<tr><td colspan="${columns.length}">No rows</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

export const panel = (title, html, extra = '') =>
  `<div class="sb-panel ${extra}"><div class="sb-panel-head"><strong>${escapeHtml(title)}</strong></div>${html}</div>`;

export const stepList = (steps) =>
  `<ol class="sb-story">${steps.map(({ text, kind = 'ok' }) => `<li class="is-${kind}">${escapeHtml(text)}</li>`).join('')}</ol>`;

/**
 * Runs one lab. Controls are drawn once so keyboard focus is never lost,
 * and everything below them is redrawn after each action.
 *
 * goals:    sentences for the "Your task" list
 * state:    the lab's data
 * controls: HTML using choice(), toggle(), button(), or inputs with data-input
 * actions:  what each button does; onSet runs after a choice, toggle, or input changes
 * enabled:  optional rules for when a button can be used
 * message:  the current result as { kind, text }, read aloud by screen readers
 * view:     HTML for everything under the result
 */
export function startLab(card, hooks, { goals, state, controls, actions = {}, onSet, enabled = {}, message, view, after }) {
  const body = card.querySelector('.sandbox-body');
  const reached = new Set();
  body.innerHTML = `
    <div class="sb-goals">
      <strong>Your task</strong>
      <ul>${goals.map((text) => `<li><span class="sb-goal-mark" aria-hidden="true"></span><span class="visually-hidden sb-goal-state">Not done: </span><span>${escapeHtml(text)}</span></li>`).join('')}</ul>
    </div>
    <div class="sb-controls">${controls}</div>
    <div class="sb-result" role="status"></div>
    <div class="sb-view"></div>`;
  const result = body.querySelector('.sb-result');
  const viewEl = body.querySelector('.sb-view');

  const goal = (index) => {
    if (reached.has(index)) return;
    reached.add(index);
    const item = body.querySelectorAll('.sb-goals li')[index];
    item.classList.add('is-done');
    item.querySelector('.sb-goal-mark').innerHTML = pxIcon('seal-done');
    item.querySelector('.sb-goal-state').textContent = 'Done: ';
    if (reached.size === goals.length) finishExperiment(card, card.dataset.sandboxType, hooks);
  };

  const draw = () => {
    for (const el of body.querySelectorAll('[data-set]')) {
      el.setAttribute('aria-pressed', String(String(state[el.dataset.set]) === el.dataset.value));
    }
    for (const el of body.querySelectorAll('[data-toggle]')) el.checked = Boolean(state[el.dataset.toggle]);
    for (const [action, rule] of Object.entries(enabled)) {
      for (const el of body.querySelectorAll(`[data-do="${action}"]`)) el.disabled = !rule(state);
    }
    const { kind = 'info', text = '' } = message(state) || {};
    result.className = `sb-result sb-res-${kind}`;
    if (result.textContent !== text) result.textContent = text;
    viewEl.innerHTML = view(state);
    after?.(state, body);
  };

  body.addEventListener('click', (event) => {
    const el = event.target.closest('[data-set], [data-do]');
    if (!el || el.disabled) return;
    hooks?.playSfx?.('select');
    if (el.dataset.set) {
      state[el.dataset.set] = el.dataset.value;
      onSet?.(state, goal, el.dataset.set);
    } else {
      actions[el.dataset.do](state, goal, el);
    }
    draw();
  });
  body.addEventListener('input', (event) => {
    const { toggle: flag, input } = event.target.dataset;
    if (!flag && !input) return;
    state[flag || input] = flag ? event.target.checked : event.target.value;
    onSet?.(state, goal, flag || input);
    draw();
  });
  draw();
}
