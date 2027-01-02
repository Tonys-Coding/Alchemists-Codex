/** The guild's own pieces, drawn the same on the phone and the computer: levels, weeks, and what was earned. Each returns HTML. */
import { escapeHtml } from './lab-log.mjs?v=3';
import { changesBetween, levelAt } from './levels.mjs?v=1';
import { pxIcon } from './pixel-icons.mjs';
import { MASTERY } from './progress.mjs?v=1';

export const number = (value) => value.toLocaleString('en-US');
export const plural = (count, one, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`;

const parse = (day) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};
/** A calendar day as people write it: "Fri, Jan 1". */
export const dayName = (day, options = { weekday: 'short', month: 'short', day: 'numeric' }) => parse(day).toLocaleDateString(undefined, options);

/** A rod that fills up. `label` is for screen readers, and without one it is only decoration. */
export const rod = (share, label = '', look = '') =>
  `<span class="gh-rod ${look}" ${label ? `role="img" aria-label="${escapeHtml(label)}"` : 'aria-hidden="true"'}><i style="inline-size: ${Math.round(Math.min(1, Math.max(0, share)) * 100)}%"></i></span>`;

/** How well a set of lessons is known, as one bar: solid, steady, learning, hazy, and what is still to do. */
export function stack(counts, look = '') {
  const parts = Object.keys(MASTERY).filter((state) => counts[state]);
  const words = parts.length ? parts.map((state) => `${counts[state]} ${MASTERY[state].toLowerCase()}`).join(', ') : 'none done';
  const pieces = [...parts.map((state) => [`is-${state}`, counts[state]]), ['', counts.all - counts.done]].filter(([, n]) => n > 0);
  return `<span class="gh-stack ${look}" role="img" aria-label="Of ${plural(counts.all, 'lesson')}: ${words}">${pieces.map(([name, n]) => `<i class="${name}" style="flex-grow: ${n}"></i>`).join('')}</span>`;
}

/** The level, the rank, and how far it is to the next level. */
export function levelLine({ level, rank, into, need, share }) {
  return `
    <div class="gh-level">
      <p class="gh-level-words"><strong>Level ${level}</strong> <span>${escapeHtml(rank)}</span></p>
      <p class="gh-level-xp">${number(into)} of ${number(need)} XP</p>
      ${rod(share)}
    </div>`;
}

/** This week as seven candles. The ones you lit are burning. */
export function weekCandles({ days, count, goal, isKept }) {
  const words = days.map(({ day, isDone, isToday, isAhead }) => {
    const state = isDone ? 'studied' : isAhead ? 'still to come' : isToday ? 'today, not yet' : 'no study';
    return `${dayName(day, { weekday: 'long' })}: ${state}`;
  });
  const candle = ({ day, isDone, isToday, isAhead }) => `
    <span class="gh-candle ${isDone ? 'is-lit' : ''} ${isToday ? 'is-today' : ''} ${isAhead ? 'is-ahead' : ''}"><i></i>${dayName(day, { weekday: 'narrow' })}</span>`;
  return `
    <div class="gh-week">
      <div class="gh-candles" role="img" aria-label="${escapeHtml(words.join('. '))}">${days.map(candle).join('')}</div>
      <p class="gh-week-words">${isKept ? `Week kept. ${plural(count, 'day')} so far.` : `${count} of ${goal} days this week`}</p>
    </div>`;
}

/* ---------- Sheets, rows, and buttons ---------- */

/** A picture in a small frame. */
export const frame = (picture, look = '') => `<span class="gh-tile ${look}" aria-hidden="true">${picture}</span>`;

/** On the link to Practice while lessons wait to be reviewed. */
export const DUE_MARK = '<i class="gh-dot"></i><span class="visually-hidden">, lessons due</span>';

/** A button, or a link when it has an address. `text` is plain text. */
export function button({ text, href = '', act = '', value = '', isPrimary = false, look = '' }) {
  const action = act ? `data-act="${act}" data-value="${escapeHtml(String(value))}"` : '';
  const classes = `gh-button ${isPrimary ? 'is-primary' : ''} ${look}`;
  return href ? `<a class="${classes}" href="${escapeHtml(href)}" ${action}>${escapeHtml(text)}</a>` : `<button type="button" class="${classes}" ${action}>${escapeHtml(text)}</button>`;
}

/**
 * One line of a list: a link with an address, a button with an action, and otherwise only text.
 * `title`, `detail`, and `aside` are plain text. `lead` and `extra` are HTML.
 */
export function line({ href = '', act = '', value = '', lead = '', title, detail = '', extra = '', aside = '', look = '', attributes = '' }) {
  const inside = `
    ${lead}
    <span class="gh-line-text">
      <b>${escapeHtml(title)}</b>
      ${extra}
      ${detail ? `<small>${escapeHtml(detail)}</small>` : ''}
    </span>
    ${aside ? `<span class="gh-aside">${escapeHtml(aside)}</span>` : ''}`;
  const action = act ? `data-act="${act}" data-value="${escapeHtml(String(value))}"` : '';
  if (href) return `<a class="gh-line ${look}" href="${escapeHtml(href)}" ${action} ${attributes}>${inside}<i class="gh-chevron"></i></a>`;
  if (act) return `<button type="button" class="gh-line ${look}" ${action} ${attributes}>${inside}<i class="gh-chevron"></i></button>`;
  return `<div class="gh-line ${look}" ${attributes}>${inside}</div>`;
}

/** A small button beside the title of a page, with only a picture on it. */
export const cornerButton = ({ href = '', act = '', label, icon }, look) =>
  href
    ? `<a class="${look}" href="${href}" aria-label="${label}" title="${label}">${icon}</a>`
    : `<button type="button" class="${look}" data-act="${act}" aria-label="${label}" title="${label}">${icon}</button>`;

/** A few choices side by side, one of them pressed. */
export const choices = ({ label, act, options, chosen }) => `
  <div class="gh-choices" role="group" aria-label="${escapeHtml(label)}">
    ${options.map(([value, text]) => `<button type="button" data-act="${act}" data-value="${escapeHtml(String(value))}" aria-pressed="${value === chosen}">${escapeHtml(String(text))}</button>`).join('')}
  </div>`;

/* ---------- What was earned ---------- */

/** What a step brought beyond its own XP, in a sentence or two: a kept week, a new level. Empty most of the time. */
export function extraWords({ gains, before, after }) {
  const words = [];
  const week = gains.find(({ id }) => id.startsWith('week:'));
  if (week) words.push(`You kept the week (+${week.xp} XP).`);
  const { level, rank, things } = changesBetween(levelAt(before), levelAt(after));
  if (level) words.push([`Level ${level}${rank ? `, ${rank}` : ''}.`, ...things.map(({ text }) => text)].join(' '));
  return words.join(' ');
}

/** The XP a step earned by itself. A week it happened to complete is announced apart from that. */
export const ownXp = ({ gains }) => gains.filter(({ id }) => !id.startsWith('week:')).reduce((sum, entry) => sum + entry.xp, 0);

/** That XP, for the end of a message: " (+50 XP)", or nothing when it earned none. */
export const xpWords = (result) => (ownXp(result) ? ` (+${ownXp(result)} XP)` : '');

export { escapeHtml, pxIcon };
