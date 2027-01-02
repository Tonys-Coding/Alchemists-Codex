/** The reminder in the learner's calendar. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { calendarFile, daysFor, firstTime, googleLink, WEEKDAYS } from '../public/js/reminders.mjs';
import { GOALS } from '../public/js/profile.mjs';

const WEDNESDAY = new Date(2026, 11, 30, 12, 0); // at noon
const reminder = { days: ['FR', 'MO'], time: '18:30', minutes: 10, address: 'https://example.com/codex/' };

describe('A reminder', () => {
  test('starts on the first of its days that is still ahead', () => {
    assert.deepEqual(firstTime(['MO', 'FR'], '18:30', WEDNESDAY), new Date(2027, 0, 1, 18, 30));
    assert.deepEqual(firstTime(['WE'], '18:30', WEDNESDAY), new Date(2026, 11, 30, 18, 30), 'later today');
    assert.deepEqual(firstTime(['WE'], '08:00', WEDNESDAY), new Date(2027, 0, 6, 8, 0), 'that time has passed today');
  });

  test('has as many days as the goal', () => {
    for (const goal of GOALS) {
      assert.equal(daysFor(goal).length, goal);
      assert.ok(daysFor(goal).every((day) => WEEKDAYS.includes(day)));
    }
  });

  test('is a calendar file that repeats every week and rings', () => {
    const file = calendarFile(reminder, WEDNESDAY);
    const lines = file.split('\r\n');
    assert.ok(file.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(file), 'every line ends the way calendars need');
    for (const line of ['BEGIN:VCALENDAR', 'DTSTART:20270101T183000', 'DURATION:PT10M', 'RRULE:FREQ=WEEKLY;BYDAY=MO,FR', 'TRIGGER:PT0M']) assert.ok(lines.includes(line), line);
    assert.ok(lines.every((line) => new TextEncoder().encode(line).length <= 75));
    assert.match(file, /^DTSTAMP:\d{8}T\d{6}Z\r$/m);
  });

  test('a long address is folded and stays whole', () => {
    const address = `https://example.com/${'codex/'.repeat(30)}`;
    const file = calendarFile({ ...reminder, address }, WEDNESDAY);
    assert.ok(file.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75));
    assert.ok(file.replaceAll('\r\n ', '').includes(`URL:${address}`));
  });

  test('is the same event in Google Calendar', () => {
    const link = new URL(googleLink(reminder, WEDNESDAY));
    assert.equal(link.origin, 'https://calendar.google.com');
    assert.equal(link.searchParams.get('dates'), '20270101T183000/20270101T184000');
    assert.equal(link.searchParams.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=MO,FR');
  });
});
