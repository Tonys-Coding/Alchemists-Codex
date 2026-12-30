/** Bottom sheets: native dialogs that slide up from the bottom edge and can be dragged away. */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';

const DRAG_STARTS_AFTER = 6; // px, so that taps on rows still count as taps
const CLOSES_PAST = 90; // px
const CLOSES_FASTER_THAN = 0.5; // px per ms

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Slide a sheet out of view, then close it. */
export function closeSheet(dialog) {
  if (!dialog?.open || dialog.dataset.leaving) return;
  if (calm.matches) {
    dialog.close();
    return;
  }
  dialog.dataset.leaving = 'true';
  dialog.style.transition = 'translate 0.22s cubic-bezier(0.4, 0, 0.8, 0.4)';
  dialog.style.translate = '0 105%';
  setTimeout(() => {
    delete dialog.dataset.leaving;
    dialog.style.transition = '';
    dialog.style.translate = '';
    dialog.close();
  }, 220);
}

/** Let a sheet be pulled down by `handle`. A sheet that is scrolled down keeps scrolling instead. */
export function makeDraggable(dialog, { handle = dialog, signal } = {}) {
  let drag = null;
  let justDragged = false;

  handle.addEventListener('pointerdown', (event) => {
    if (dialog.scrollTop > 0 || event.target.closest('input, textarea, select')) return;
    drag = { y: event.clientY, at: event.timeStamp, moved: 0, active: false };
  }, { signal });
  handle.addEventListener('pointermove', (event) => {
    if (!drag) return;
    drag.moved = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(drag.moved) < DRAG_STARTS_AFTER) return;
      drag.active = true;
      handle.setPointerCapture(event.pointerId);
      dialog.style.transition = 'none';
    }
    dialog.style.translate = `0 ${Math.max(0, drag.moved)}px`;
  }, { signal });
  const release = (event) => {
    const ended = drag;
    drag = null;
    if (!ended?.active) return;
    justDragged = true;
    setTimeout(() => {
      justDragged = false;
    }, 50);
    const speed = ended.moved / Math.max(1, event.timeStamp - ended.at);
    if (event.type === 'pointerup' && (ended.moved > CLOSES_PAST || speed > CLOSES_FASTER_THAN)) {
      closeSheet(dialog);
      return;
    }
    dialog.style.transition = 'translate 0.36s cubic-bezier(0.32, 0.72, 0, 1)';
    dialog.style.translate = '0 0';
  };
  handle.addEventListener('pointerup', release, { signal });
  handle.addEventListener('pointercancel', release, { signal });
  // The browser sends a click after a drag. It must not press the row that was under the finger.
  handle.addEventListener(
    'click',
    (event) => {
      if (!justDragged) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal }
  );
}

/**
 * Open a sheet. `onAct` hears about each pressed [data-act] element, except "close".
 * The sheet is removed from the page once it closes.
 */
export function openSheet({ title, html, showTitle = true, onAct = () => {} }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ph-sheet';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `
    <div class="ph-sheet-top">
      <button type="button" class="ph-grab" data-act="close" aria-label="Close"><i></i></button>
      ${showTitle ? `<h2 class="ph-sheet-title">${escapeHtml(title)}</h2>` : ''}
    </div>
    ${html}`;
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeSheet(dialog);
  });
  dialog.addEventListener('click', (event) => {
    const pressed = event.target.closest('[data-act]');
    const isBackdrop = event.target === dialog && event.clientY < dialog.getBoundingClientRect().top;
    if (pressed) event.preventDefault();
    if (isBackdrop || pressed?.dataset.act === 'close') closeSheet(dialog);
    else if (pressed) onAct(pressed, dialog);
  });
  makeDraggable(dialog);
  document.body.append(dialog);
  dialog.showModal();
  dialog.classList.toggle('is-short', dialog.scrollHeight <= dialog.clientHeight);
  return dialog;
}

/** Remove every open sheet at once, because the page under it is changing. */
export function dropSheets() {
  for (const dialog of document.querySelectorAll('dialog.ph-sheet')) dialog.close();
}
