/** The learner's own pages: their card, the trophy shelf, settings, and what they have written. Each function returns HTML. */
import { button, choices, dayName, escapeHtml, frame, levelLine, line, number, pxIcon, rod, stack, weekCandles } from './panels.mjs?v=1';
import { GOALS, LONGEST_NAME, MINUTES } from './profile.mjs?v=1';
import { libraryMastery } from './progress.mjs?v=1';
import { FLASK, GUILD_MARK, PORTRAITS, SUBJECTS, paint, portrait, subjectIcon } from './sprites.mjs?v=1';
import { TROPHIES, shelfOf } from './trophies.mjs?v=1';

/* ---------- The guild card ---------- */

function card({ profile, standing, lessons, daysStudied, weeksKept }) {
  const facts = [
    [lessons.done, lessons.done === 1 ? 'lesson' : 'lessons'],
    [daysStudied, daysStudied === 1 ? 'day studied' : 'days studied'],
    [weeksKept, weeksKept === 1 ? 'week kept' : 'weeks kept'],
  ];
  return `
    <section class="gh-sheet gh-me" aria-labelledby="gh-me-name">
      <a class="gh-me-who" href="#/profile">
        <span class="gh-face is-big" aria-hidden="true">${portrait(profile.portrait)}</span>
        <span>
          <b id="gh-me-name">${profile.name ? escapeHtml(profile.name) : 'Add your name'}</b>
          <small>Change your card</small>
        </span>
        <i class="gh-chevron"></i>
      </a>
      ${levelLine(standing)}
      <dl class="gh-facts">${facts.map(([value, name]) => `<div><dd>${number(value)}</dd><dt>${name}</dt></div>`).join('')}</dl>
    </section>`;
}

/* ---------- Trophies ---------- */

const PICTURES = { flask: () => paint(FLASK), guild: () => paint(GUILD_MARK) };
function pictureOf({ picture }) {
  if (PICTURES[picture]) return PICTURES[picture]();
  return SUBJECTS[picture] ? subjectIcon(picture) : pxIcon(picture);
}

const SHOWN = 4;

/** The last few trophies, standing on a board. It leads to all of them. */
function shelf(items) {
  const earned = items.filter((item) => item.isEarned);
  const next = items.find((item) => !item.isEarned && !item.isSecret);
  const places = Array.from({ length: SHOWN }, (_, i) => earned[i]);
  const words = earned.length ? `The newest: ${earned.slice(0, SHOWN).map(({ name }) => name).join(', ')}` : '';
  return `
    <a class="gh-shelf" href="#/trophies">
      <span class="gh-split"><b>Trophies</b><span class="gh-aside">${earned.length} of ${TROPHIES.length}</span></span>
      <span class="gh-cups" aria-hidden="true">${places.map((item) => `<i class="${item ? '' : 'is-empty'}">${item ? pictureOf(item) : ''}</i>`).join('')}</span>
      ${words ? `<span class="visually-hidden">${escapeHtml(words)}</span>` : ''}
      ${next ? `<small>Next: ${escapeHtml(next.name)}, ${number(next.have)} of ${number(next.need)}</small>` : ''}
    </a>`;
}

function trophy(item) {
  const { name, isEarned, isSecret, on, have, need, share } = item;
  if (isSecret && !isEarned) {
    return `<li class="gh-trophy is-secret"><span class="gh-tile" aria-hidden="true">?</span><b>Secret</b><small>It shows once you earn it</small></li>`;
  }
  const below = isEarned ? `<small>${on ? escapeHtml(dayName(on, { month: 'long', day: 'numeric' })) : 'Earned'}</small>` : `<small>${number(have)} of ${number(need)}</small>${rod(share)}`;
  return `<li class="gh-trophy ${isEarned ? 'is-earned' : 'is-locked'}">${frame(pictureOf(item))}<b>${escapeHtml(name)}</b>${below}</li>`;
}

export function trophiesPage(progress) {
  const items = shelfOf(progress);
  return `<ul class="gh-trophies">${items.map(trophy).join('')}</ul>`;
}

/** Trophies earned on a day, for the page at the end of the plan. */
export function newTrophies(progress, day) {
  const items = shelfOf(progress).filter((item) => item.isEarned && item.on === day);
  if (!items.length) return '';
  return `
    <section class="gh-sheet">
      <h2>New on your shelf</h2>
      <ul class="gh-lines">${items.map((item) => `<li>${line({ lead: frame(pictureOf(item)), title: item.name })}</li>`).join('')}</ul>
    </section>`;
}

/* ---------- You ---------- */

export const youPage = (progress) => `
  ${card(progress)}
  <section class="gh-sheet">${weekCandles(progress.week)}</section>
  ${shelf(shelfOf(progress))}
  <section class="gh-sheet is-list">
    ${line({ href: '#/progress', lead: frame(pxIcon('chart')), title: 'Progress', extra: stack(libraryMastery(progress.topics, progress.today)), detail: 'What you know, and when you studied' })}
    ${line({ href: '#/notes', lead: frame(pxIcon('quill')), title: 'My notes', aside: progress.notes ? number(progress.notes) : '' })}
    ${line({ href: '#/share', lead: frame(pxIcon('scroll')), title: 'Share your card', detail: 'As a picture' })}
  </section>`;

/* ---------- Changing the card ---------- */

export const nameField = (profile) => `
  <label for="gh-name">Your name</label>
  <input id="gh-name" type="text" data-field="name" value="${escapeHtml(profile.name)}" maxlength="${LONGEST_NAME}" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" spellcheck="false">
  <p class="gh-soft">It stays in this browser. A nickname is fine.</p>`;

export const facePicker = (profile) => `
  <h2 id="gh-faces">Your portrait</h2>
  <div class="gh-faces" role="group" aria-labelledby="gh-faces">
    ${Object.entries(PORTRAITS).map(([id, { name }]) => `<button type="button" data-act="portrait" data-value="${id}" aria-pressed="${id === profile.portrait}"><span class="gh-face" aria-hidden="true">${portrait(id)}</span>${escapeHtml(name)}</button>`).join('')}
  </div>`;

export const profilePage = ({ profile }) => `
  <section class="gh-sheet gh-form">${nameField(profile)}</section>
  <section class="gh-sheet">${facePicker(profile)}</section>
  ${button({ text: 'Done', href: '#/you', act: 'up', isPrimary: true })}`;

/* ---------- Settings ---------- */

const setting = (title, control, detail = '') => `
  <div class="gh-setting">
    <div><b>${escapeHtml(title)}</b>${detail ? `<small>${escapeHtml(detail)}</small>` : ''}</div>
    ${control}
  </div>`;
const onOff = (label, act, isOn) => choices({ label, act, options: [[true, 'On'], [false, 'Off']], chosen: isOn });

export const studyGoals = (profile) => `
  ${setting('Days a week', choices({ label: 'Days a week', act: 'goal', options: GOALS.map((n) => [n, n]), chosen: profile.goal }), 'Any days count. Each one lights a candle.')}
  ${setting('Minutes a day', choices({ label: 'Minutes a day', act: 'minutes', options: MINUTES.map((n) => [n, n]), chosen: profile.minutes }), 'How long today’s plan is')}`;

/** `device` is what this browser has set: { scheme, sound, touch, badge, offline, backup }. What it can't do is null. */
export const settingsPage = ({ profile }, { scheme, sound, touch, badge, offline, backup }) => `
  <section class="gh-sheet is-list">
    ${studyGoals(profile)}
    ${line({ href: '#/reminder', title: 'Remind me', detail: 'With an event in your own calendar' })}
  </section>
  <section class="gh-sheet is-list">
    ${setting('Appearance', choices({ label: 'Appearance', act: 'look', options: [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], chosen: scheme }))}
    ${setting('Sound', onOff('Sound', 'sound', sound))}
    ${touch === null ? '' : setting('Vibration', onOff('Vibration', 'touch', touch), 'A small one when you press something')}
    ${badge === null ? '' : setting('Number on the icon', onOff('Number on the icon', 'badge', badge), 'How many lessons wait to be reviewed')}
  </section>
  <section class="gh-sheet">
    <h2>Backup</h2>
    <p>One file with your finished lessons, notes, and XP. Loading one adds what it holds to what is here, so nothing gets lost. That’s also how to bring your progress to another device.</p>
    <p class="gh-soft">${escapeHtml(backup)}</p>
    <div class="gh-pair">
      ${button({ text: 'Save a backup', act: 'backup-save' })}
      ${button({ text: 'Load a backup', act: 'backup-load' })}
    </div>
  </section>
  ${
    offline
      ? `<section class="gh-sheet">
          <h2>Offline copy</h2>
          <p role="status">${escapeHtml(offline.text)}</p>
          <p class="gh-soft">Finished lessons, notes, and XP are saved in this browser, on this device only.</p>
          ${offline.isHomeScreenApp ? '' : '<p class="gh-soft">To open it like an app, choose Add to Home Screen in your browser’s share or menu button.</p>'}
        </section>`
      : ''
  }
  <section class="gh-sheet is-list">
    ${line({ href: '#/welcome', title: 'See the welcome again' })}
    ${line({ act: 'tools', title: 'AI key and course tools' })}
  </section>`;

/* ---------- A reminder ---------- */

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** `weekdays` are all seven, as the calendar calls them, and `days` the chosen ones. */
export const reminderPage = ({ weekdays, days, time, google, isAppleApp }) => `
  <section class="gh-sheet is-list">
    ${setting(
      'Days',
      `<div class="gh-choices" role="group" aria-label="Days">${weekdays.map((day, i) => `<button type="button" data-act="reminder-day" data-value="${day}" aria-pressed="${days.includes(day)}" aria-label="${DAY_NAMES[i]}">${DAY_NAMES[i][0]}</button>`).join('')}</div>`
    )}
    <div class="gh-setting"><label for="gh-time"><b>Time</b></label><input id="gh-time" type="time" data-field="time" value="${time}" required></div>
  </section>
  ${button({ text: 'Add to my calendar', act: 'reminder-save', isPrimary: true })}
  <a class="gh-button" href="${escapeHtml(google)}" data-google target="_blank" rel="noopener">Use Google Calendar</a>
  ${isAppleApp ? '<p class="gh-soft">If nothing happens, open the Codex in Safari and add it from there.</p>' : ''}`;

/* ---------- What they have written and done ---------- */

/** Every answer the learner wrote, by course. `details` are the full courses. */
export function notesPage(details) {
  const sheets = details.map((detail) => {
    const home = `#/${detail.category}/${detail.slug}`;
    const note = (href, title, text) => `<li>${line({ href, title, extra: `<span class="gh-note">${escapeHtml(text)}</span>` })}</li>`;
    const notes = Object.entries(detail.notes?.lessons || {})
      .filter(([, { answer } = {}]) => answer?.trim())
      .map(([place, { answer }]) => note(`${home}/lesson/${place}`, detail.lessons.find((lesson) => lesson.number === Number(place))?.title || `Lesson ${place}`, answer.trim()));
    const selfTest = detail.notes?.selfTest?.trim();
    if (selfTest) notes.push(note(`${home}/file/${encodeURIComponent('capstone/self-test.md')}`, 'Self-test', selfTest));
    return notes.length ? `<section class="gh-sheet"><h2>${escapeHtml(detail.title)}</h2><ul class="gh-lines">${notes.join('')}</ul></section>` : '';
  });
  return sheets.join('') || '<p class="gh-soft">Your answers to “Check yourself” questions show up here.</p>';
}
