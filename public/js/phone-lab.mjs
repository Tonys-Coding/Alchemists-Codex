/**
 * Labs on a phone. In the lesson a lab is a small card. Opening it fills the screen
 * and shows one goal at a time, with the controls within reach of a thumb.
 */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { OLDER_LAB_GOALS } from './phone-lab-goals.mjs?v=2';
import { openForVisitors, visit } from './lab-room.mjs?v=1';
import { ICONS, beads, tile } from './phone-parts.mjs?v=3';
import { getCompletedLabs } from './sandboxes.mjs?v=11';

/** Controls taller than this share of the screen stay above the result, so they can't cover it. */
const TALLEST_FOOTER = 0.42;

/** Swap each lab in the lesson for a card, and keep the lab itself in a full-screen dialog. Labs with a door have both already. */
export function tuckLabsAway(prose, { category, labHref, leave }) {
  openForVisitors(prose.closest('.ph-screen'), { hrefOf: labHref, leave });
  prose.querySelectorAll('.sandbox-card, .door-wall').forEach((lab, index) => {
    if (lab.matches('.door-wall')) return;
    const title = lab.querySelector('.sandbox-title').textContent.replace(/^Live Lab — /, '');
    const card = document.createElement('section');
    card.className = 'ph-lab-card';
    card.dataset.labCard = lab.dataset.sandboxType;
    card.innerHTML = `
      ${tile(category)}
      <h3>${escapeHtml(title)}</h3>
      <p>${lab.querySelector('.sandbox-prompt').innerHTML}</p>
      <a class="ph-button" href="${escapeHtml(labHref(index))}"></a>`;

    const screen = document.createElement('dialog');
    screen.className = 'ph-lab';
    screen.dataset.lab = index;
    screen.setAttribute('aria-label', title);
    screen.innerHTML = `
      <header class="ph-top">
        <button type="button" class="ph-top-button" data-act="close-lab" aria-label="Close the lab">${ICONS.close}</button>
        <span class="ph-top-title">${escapeHtml(title)}</span>
        <span class="ph-top-button" aria-hidden="true"></span>
      </header>
      <div class="ph-lab-goal"></div>
      <div class="ph-lab-foot">
        <p class="ph-lab-news" role="status"></p>
        <button type="button" class="ph-button is-primary" hidden></button>
      </div>`;
    lab.replaceWith(card);
    lab.removeAttribute('aria-labelledby');
    lab.querySelector('.sandbox-head').remove();
    lab.querySelector('.sandbox-prompt').remove();
    screen.querySelector('.ph-lab-goal').after(lab);
    // Outside the lesson text, so the lab doesn't take on its typography.
    prose.closest('.ph-screen').append(screen);
  });
}

/** Bring the wording of each lab's card up to date with what the learner has finished. */
function refreshLabCards(root) {
  const finished = getCompletedLabs();
  for (const card of root.querySelectorAll('[data-lab-card]')) {
    card.querySelector('.ph-button').textContent = finished.has(card.dataset.labCard) ? 'Lab finished. Open it again' : 'Open the lab';
  }
}

/** The lab's goals, and a way to hear when one is reached. */
function trackGoals(lab, onReached) {
  const body = lab.querySelector('.sandbox-body');
  const items = [...body.querySelectorAll('.sb-goals li')];
  if (items.length) {
    const goals = items.map((item) => ({ text: item.lastElementChild.textContent, done: false }));
    new MutationObserver(() => {
      items.forEach((item, i) => {
        if (goals[i].done || !item.classList.contains('is-done')) return;
        goals[i].done = true;
        onReached();
      });
    }).observe(body.querySelector('.sb-goals'), { subtree: true, attributeFilter: ['class'] });
    return goals;
  }

  const goals = (OLDER_LAB_GOALS[lab.dataset.sandboxType] || []).map((goal) => ({ ...goal, done: false }));
  const reach = (isReached) => {
    for (const goal of goals) {
      if (goal.done || !isReached(goal)) continue;
      goal.done = true;
      onReached();
    }
  };
  for (const type of ['click', 'input']) {
    // Heard on the way down, because some labs redraw themselves and remove the pressed button.
    body.addEventListener(type, (event) => reach((goal) => goal.on && event.target.closest(goal.on)), true);
  }
  new MutationObserver(() => reach((goal) => goal.when?.(body))).observe(body, { subtree: true, childList: true, characterData: true });
  return goals;
}

/** Move a lab's controls to a bar at the bottom of the screen, when they are short enough to fit there. */
function pinControls(screen, lab) {
  const body = lab.querySelector('.sandbox-body');
  const controls = body.querySelector(':scope > .sb-controls');
  if (!controls || !controls.offsetHeight || controls.offsetHeight > window.innerHeight * TALLEST_FOOTER) return;
  // A keyboard would cover a text field at the bottom of the screen.
  if (controls.querySelector('textarea, input:not([type="checkbox"], [type="range"], [type="radio"])')) return;
  body.append(controls);
  controls.append(screen.querySelector('.ph-lab-foot'));
  controls.classList.add('is-pinned');
}

function setUpLab(screen) {
  const lab = screen.querySelector('.sandbox-card');
  const header = screen.querySelector('.ph-lab-goal');
  const news = screen.querySelector('.ph-lab-news');
  const next = screen.querySelector('.ph-lab-foot .ph-button');
  let shown = 0;
  let goals = [];

  const update = () => {
    if (!goals.length) return;
    header.innerHTML = `
      ${beads(goals.map((goal) => goal.done), shown)}
      <p class="ph-small">Goal ${shown + 1} of ${goals.length}</p>
      <h2 tabindex="-1">${escapeHtml(goals[shown].text)}</h2>`;
    const isReached = goals[shown].done;
    const isAllDone = goals.every((goal) => goal.done);
    next.hidden = !isReached;
    screen.classList.toggle('is-goal-met', isReached);
    next.textContent = isAllDone ? 'Back to the lesson' : 'Next goal';
    next.dataset.act = isAllDone ? 'close-lab' : 'next-goal';
    const said = isAllDone ? 'Every goal reached.' : `Goal ${shown + 1} reached.`;
    news.textContent = isReached ? said : '';
  };
  // One press can reach two goals, so wait for both before saying so.
  let waiting = null;
  goals = trackGoals(lab, () => {
    clearTimeout(waiting);
    waiting = setTimeout(update, 0);
  });

  next.addEventListener('click', () => {
    if (next.dataset.act !== 'next-goal') return;
    shown = goals.findIndex((goal) => !goal.done);
    update();
    screen.scrollTo({ top: 0 });
    header.querySelector('h2').focus({ preventScroll: true });
  });

  update();
  pinControls(screen, lab);
}

/** Show one lab over the lesson, or none of them when `index` is null. */
export function showLab(root, index) {
  for (const screen of root.querySelectorAll('dialog.ph-lab')) {
    if (Number(screen.dataset.lab) !== index) {
      screen.close();
      continue;
    }
    if (screen.open) continue;
    screen.showModal();
    screen.scrollTo({ top: 0 });
    if (!screen.dataset.ready) {
      screen.dataset.ready = 'true';
      setUpLab(screen);
    }
    screen.querySelector('.ph-lab-goal h2')?.focus({ preventScroll: true });
  }
  visit(root, index);
  refreshLabCards(root);
}
