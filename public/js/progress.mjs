/**
 * What the learner knows, and when they studied. Worked out from the library and the journal, and never stored.
 * XP says how much they worked. Mastery says what they know.
 */
import { isStudyDay, lessonKey, mondayOf, readJournal, standingOf, weekDays } from './journal.mjs?v=1';
import { readProfile } from './profile.mjs?v=1';
import { addDays, dayKey, reviewDay } from './review.mjs?v=1';
import { countFinishedLabs } from './sandboxes.mjs?v=25';

/** The review step from which a lesson is steady (remembered after three days) and solid (and again after a week). */
const STEADY = 2;
const SOLID = 3;

export const MASTERY = {
  solid: 'Solid',
  steady: 'Steady',
  learning: 'Learning',
  hazy: 'Hazy',
};

/** How many calendar days lie between two days. */
export const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

export const topicsOf = (workspace) => workspace.categories.flatMap((category) => category.topics);

/**
 * How well a finished lesson is known, or null if it isn't finished. `level` is how far it has come.
 * A missed or late lesson is hazy until one good review brings it back.
 */
export function masteryOf(lesson, today = dayKey()) {
  if (!lesson.completed) return null;
  const { review } = lesson;
  const step = review?.step ?? 0;
  const level = step >= SOLID ? 'solid' : step >= STEADY ? 'steady' : 'learning';
  const wasMissed = review?.rating === 'missed' || (step === 0 && review?.rating === 'solid'); // a quiz question brought it back
  const isLate = Boolean(review) && review.due < today;
  return { level, state: wasMissed || isLate ? 'hazy' : level, wasMissed, isLate };
}

/** How many of a course's lessons are in each state, and how many there are. */
export function courseMastery(topic, today = dayKey()) {
  const counts = { solid: 0, steady: 0, learning: 0, hazy: 0 };
  for (const lesson of topic.lessons) {
    const mastery = masteryOf(lesson, today);
    if (mastery) counts[mastery.state] += 1;
  }
  const done = Object.values(counts).reduce((a, b) => a + b, 0);
  return { ...counts, done, all: topic.lessons.length };
}

/** The same for several courses together. */
export function libraryMastery(topics, today = dayKey()) {
  const sum = { solid: 0, steady: 0, learning: 0, hazy: 0, done: 0, all: 0 };
  for (const topic of topics) for (const [key, n] of Object.entries(courseMastery(topic, today))) sum[key] += n;
  return sum;
}

/** This week, or the one that starts on `monday`, against the learner's goal. */
export function weekOf(journal, goal, today = dayKey(), monday = mondayOf(today)) {
  const days = weekDays(monday).map((day) => ({ day, isDone: isStudyDay(journal, day), isToday: day === today, isAhead: day > today }));
  const count = days.filter((day) => day.isDone).length;
  return { monday, days, count, goal, isKept: count >= goal || journal.log.some((entry) => entry.id === `week:${monday}`) };
}

/** How busy a day was, from 0 to 4. */
const heatOf = (n) => (n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 16 ? 3 : 4);

/** The last `weeks` weeks, oldest first, each from Monday to Sunday. Days still to come have no heat. */
export function calendarOf(journal, weeks, today = dayKey()) {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(first, 7 * i);
    return {
      monday,
      isKept: journal.log.some((entry) => entry.id === `week:${monday}`),
      days: weekDays(monday).map((day) => {
        const { n = 0, min = 0 } = journal.days[day] || {};
        return { day, n, min: Math.round(min), heat: heatOf(n), isToday: day === today, isAhead: day > today };
      }),
    };
  });
}

/** How many lessons come back on each of the next `count` days. Today's also has the late ones. */
export function comingBack(topics, count = 7, today = dayKey()) {
  const days = Array.from({ length: count }, (_, i) => ({ day: addDays(today, i), lessons: [] }));
  for (const topic of topics) {
    for (const lesson of topic.lessons) {
      const due = reviewDay(lesson, today);
      if (!due) continue;
      const place = days.find(({ day }) => day === (due < today ? today : due));
      place?.lessons.push({ topic, lesson });
    }
  }
  return days;
}

/** Lessons that are slipping, the longest overdue first. */
export function hazyLessons(topics, today = dayKey()) {
  return topics
    .flatMap((topic) => topic.lessons.map((lesson) => ({ topic, lesson, mastery: masteryOf(lesson, today) })))
    .filter(({ mastery }) => mastery?.state === 'hazy')
    .sort((a, b) => (a.lesson.review?.due || '').localeCompare(b.lesson.review?.due || ''));
}

/** The longest run of weeks kept one after the other. A kept week has an entry of its own. */
function longestRun(mondays) {
  let best = 0;
  let run = 0;
  let last = '';
  for (const monday of [...mondays].sort()) {
    run = last && addDays(last, 7) === monday ? run + 1 : 1;
    best = Math.max(best, run);
    last = monday;
  }
  return best;
}

const mostOf = (sums) => Object.entries(sums).reduce((best, [key, sum]) => (sum > best.sum ? { key, sum } : best), { key: '', sum: 0 });

/** The learner's own bests. Each is { key, sum }, with the day or the Monday as the key. */
export function recordsOf(journal) {
  const byDay = {};
  const byWeek = {};
  for (const { on, xp } of journal.log) {
    if (!on) continue;
    byDay[on] = (byDay[on] || 0) + xp;
    byWeek[mondayOf(on)] = (byWeek[mondayOf(on)] || 0) + xp;
  }
  const kept = journal.log.filter(({ id }) => id.startsWith('week:')).map(({ id }) => id.slice(5));
  return { day: mostOf(byDay), week: mostOf(byWeek), run: longestRun(kept) };
}

/** Everything the screens show about the learner, in one place, so that the phone and the computer can't disagree. */
export function readProgress(workspace, today = dayKey()) {
  const journal = readJournal();
  const profile = readProfile();
  const topics = topicsOf(workspace);
  const lessons = topics.flatMap((topic) => topic.lessons);
  const levels = lessons.map((lesson) => masteryOf(lesson, today)).filter(Boolean);
  const count = (kind) => journal.log.filter(({ id }) => id.startsWith(`${kind}:`)).length;
  const { asked, right } = journal.quiz;
  return {
    journal,
    profile,
    today,
    topics,
    standing: standingOf(journal),
    week: weekOf(journal, profile.goal, today),
    weeksKept: count('week'),
    daysStudied: Object.keys(journal.days).filter((day) => isStudyDay(journal, day)).length,
    lessons: { done: levels.length, all: lessons.length },
    solid: levels.filter(({ level }) => level === 'solid').length,
    notes: lessons.filter((lesson) => lesson.savedAnswer?.trim()).length,
    labs: countFinishedLabs(),
    quiz: { asked, right, share: asked ? right / asked : null },
  };
}

/** What an entry in the journal was for, in a few words. */
export function describeEntry({ id, xp }, topics) {
  const [, kind, rest] = id.match(/^(\w+):(.*)$/) || [];
  const find = (text) => {
    const [category, slug, number] = text.split(/[/:]/);
    const topic = topics.find((item) => item.category === category && item.slug === slug);
    const lesson = topic?.lessons.find((item) => String(item.number) === number);
    return { topic, lesson, name: lesson?.title || topic?.title || 'A lesson' };
  };
  switch (kind) {
    case 'lesson':
      return `Finished ${find(rest).name}`;
    case 'lab':
      return 'Finished a lab';
    case 'answer':
      return rest.startsWith('quick/') ? 'Right answer in a quick quiz' : `Right answer, ${find(rest).name}`;
    case 'review':
      return `${xp >= 15 ? 'Remembered' : 'Tried'} ${find(rest).name}`;
    case 'fix':
      return 'Fixed an old mistake';
    case 'note':
      return `Wrote a note, ${find(rest).name}`;
    case 'plan':
      return 'Finished the day’s plan';
    case 'mixed':
      return 'Took a mixed quiz';
    case 'week':
      return 'Kept the week';
    case 'trophy':
      return 'Earned a trophy';
    case 'rank':
      return `Reached ${rest} before levels changed`;
    default:
      return 'Studied';
  }
}

export { lessonKey };
