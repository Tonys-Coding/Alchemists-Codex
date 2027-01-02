/** Ways to be reminded that need no server: an event in the learner's own calendar, and a number on the app's icon. */
import { readStore, writeStore } from './store.mjs?v=1';

/* ---------- A calendar event ---------- */

export const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
/** Days for a goal, spread over the week. */
const SPREAD = { 2: 'TU SA', 3: 'MO WE FR', 4: 'MO TU TH SA', 5: 'MO TU WE TH FR', 6: 'MO TU WE TH FR SA', 7: WEEKDAYS.join(' ') };
export const daysFor = (goal) => SPREAD[goal].split(' ');

const two = (n) => String(n).padStart(2, '0');
const clock = (date) => `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}T${two(date.getHours())}${two(date.getMinutes())}00`;

/** The first of these days whose time is still ahead. `time` is "18:30". */
export function firstTime(days, time, now = new Date()) {
  const [hours, minutes] = time.split(':').map(Number);
  for (let ahead = 0; ahead <= 7; ahead += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hours, minutes);
    if (date > now && days.includes(WEEKDAYS[(date.getDay() + 6) % 7])) return date;
  }
  return null;
}

const describe = (days, time, minutes, now) => {
  const start = firstTime(days, time, now);
  return { start: clock(start), end: clock(new Date(start.getTime() + minutes * 60_000)), rule: `FREQ=WEEKLY;BYDAY=${WEEKDAYS.filter((day) => days.includes(day)).join()}` };
};

const TITLE = 'Alchemist’s Codex';
const textFor = (minutes) => `${minutes} minutes of today’s plan.`;

/** A line of a calendar file. Its text needs some marks escaped, and lines longer than 75 bytes go on in the next one. */
function calendarLine(name, text, isText = false) {
  const line = `${name}:${isText ? text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n') : text}`;
  const encoder = new TextEncoder();
  const lines = [''];
  for (const letter of line) {
    if (encoder.encode(lines.at(-1) + letter).length > 75) lines.push(' ');
    lines[lines.length - 1] += letter;
  }
  return lines.join('\r\n');
}

/** A file that puts a repeating event into any calendar. The time is the clock's, wherever the learner is. */
export function calendarFile({ days, time, minutes, address }, now = new Date()) {
  const { start, rule } = describe(days, time, minutes, now);
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  return `${[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Alchemists Codex//Reminder//EN',
    'BEGIN:VEVENT',
    `UID:codex-${stamp}@alchemists-codex`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DURATION:PT${minutes}M`,
    `RRULE:${rule}`,
    calendarLine('SUMMARY', TITLE, true),
    calendarLine('DESCRIPTION', `${textFor(minutes)}\n${address}`, true),
    calendarLine('URL', address),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    calendarLine('DESCRIPTION', TITLE, true),
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')}\r\n`;
}

/** The same event as a page of Google Calendar, filled in and ready to save. */
export function googleLink({ days, time, minutes, address }, now = new Date()) {
  const { start, end, rule } = describe(days, time, minutes, now);
  const details = new URLSearchParams({ action: 'TEMPLATE', text: TITLE, details: `${textFor(minutes)}\n${address}`, dates: `${start}/${end}`, recur: `RRULE:${rule}` });
  return `https://calendar.google.com/calendar/render?${details}`;
}

/* ---------- The number on the icon ---------- */

const BADGE_KEY = 'codex-badge';
let shown = null;

export const isBadgeOn = () => readStore(BADGE_KEY, false) === true;

/** Show how many lessons are due. The number changes only while the app is open. */
export function showBadge(count) {
  const wanted = isBadgeOn() ? count : 0;
  if (!('setAppBadge' in navigator) || shown === wanted || (shown === null && !wanted && !isBadgeOn())) return;
  shown = wanted;
  (wanted ? navigator.setAppBadge(wanted) : navigator.clearAppBadge()).catch(() => {});
}

/** Turn the number on or off. Returns whether it is on now: an iPhone asks first, and the learner can say no. */
export async function setBadge(isOn) {
  const mustAsk = isOn && 'standalone' in navigator && 'Notification' in window;
  const isAllowed = !mustAsk || (await Notification.requestPermission()) === 'granted';
  writeStore(BADGE_KEY, isOn && isAllowed);
  return isOn && isAllowed;
}
