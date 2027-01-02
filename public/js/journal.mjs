/**
 * The journal: everything the learner has done, each thing written down once.
 * XP, levels, kept weeks, and trophies are all worked out from it, so nothing can be counted twice.
 *
 * An entry is { id, on, at, xp }. Its id says what it was:
 *   lesson:security/encryption/3          lab:crypto-tls-handshake
 *   answer:security/encryption/3:0        answer:quick/databases:4
 *   review:security/encryption/3:2026-12-25
 *   fix:<a question's id>                 note:security/encryption/3
 *   plan:2026-12-25                       week:2026-12-21 (its Monday)
 *   mixed:2026-12-25 (a mixed quiz)
 *   trophy:<name>                         rank:Arcanist (from before levels existed)
 * `on` is empty for things that happened before the journal did.
 *
 * Beside the entries, it keeps each day as { n, min, read, again }: how many things were done, the minutes of reading, those
 * minutes by lesson, and the old mistakes that were tried once more. It also has the questions waiting to be fixed, each with
 * the day it was missed, and how many questions were answered.
 */
import { XP, levelAt, standingAt, RANKS } from './levels.mjs?v=1';
import { readProfile } from './profile.mjs?v=1';
import { addDays, dayKey, reviewDay } from './review.mjs?v=1';
import { readStore, writeStore } from './store.mjs?v=1';

export const JOURNAL_KEY = 'codex-journal-v1';
const OLD_ACTIVITY_KEY = 'codex-activity';
const OLD_QUIZ_KEY = 'codex-quiz-stats';
const OLD_ANSWERS_PREFIX = 'codex-scroll-quiz:';
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const SHORT = 'short-courses';

/* ---------- Reading and writing ---------- */

const empty = (today) => ({ v: 1, since: today, log: [], days: {}, missed: {}, quiz: { asked: 0, right: 0 } });

/** A journal with every part in place, whatever was saved. */
export function tidyJournal(saved, today = dayKey()) {
  const whole = { ...empty(today), ...(saved && typeof saved === 'object' ? saved : {}) };
  const seen = new Set();
  const count = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
  const asked = count(whole.quiz?.asked);
  return {
    v: 1,
    since: DAY_PATTERN.test(whole.since) ? whole.since : today,
    log: (Array.isArray(whole.log) ? whole.log : []).filter((entry) => {
      if (typeof entry?.id !== 'string' || !Number.isFinite(entry.xp) || entry.xp < 0 || seen.has(entry.id)) return false;
      seen.add(entry.id);
      return !entry.on || DAY_PATTERN.test(entry.on);
    }),
    days: Object.fromEntries(
      Object.entries(whole.days || {})
        .filter(([day, value]) => DAY_PATTERN.test(day) && value)
        .map(([day, { n, min, read, again }]) => [day, { n: count(n), min: count(min), ...(read && { read }), ...(Array.isArray(again) && { again }) }])
    ),
    missed: Object.fromEntries(Object.entries(whole.missed || {}).filter(([, day]) => DAY_PATTERN.test(day))),
    quiz: { asked, right: Math.min(asked, count(whole.quiz?.right)) },
  };
}

export const hasJournal = () => readStore(JOURNAL_KEY) !== null;
export const readJournal = () => tidyJournal(readStore(JOURNAL_KEY));
export const saveJournal = (journal) => writeStore(JOURNAL_KEY, journal);

const timeOf = (now) => `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

/* ---------- Weeks ---------- */

/** The Monday of the week a day is in. */
export function mondayOf(day) {
  const [year, month, date] = day.split('-').map(Number);
  return addDays(day, -((new Date(year, month - 1, date).getDay() + 6) % 7));
}

/** A day counts once the learner has finished or answered something on it. */
export const isStudyDay = (journal, day) => (journal.days[day]?.n || 0) > 0;

export const weekDays = (monday) => [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));

const daysStudiedIn = (journal, monday) => weekDays(monday).filter((day) => isStudyDay(journal, day)).length;

/* ---------- Writing things down ---------- */

/** Work on the journal as it is saved right now, because another tab may have written to it. */
function change(work, now = new Date()) {
  const journal = readJournal();
  const today = dayKey(now);
  const known = new Set(journal.log.map((entry) => entry.id));
  const gains = [];
  const add = (id, xp, on = today) => {
    if (known.has(id)) return false;
    known.add(id);
    const entry = { id, on, at: on === today ? timeOf(now) : '', xp };
    journal.log.push(entry);
    gains.push(entry);
    return true;
  };
  const before = xpOf(journal);
  work({ journal, today, add, has: (id) => known.has(id) });
  const monday = mondayOf(today);
  if (isStudyDay(journal, today) && daysStudiedIn(journal, monday) >= readProfile().goal) add(`week:${monday}`, XP.week);
  saveJournal(journal);
  return { gains, xp: xpOf(journal) - before, before, after: xpOf(journal) };
}

export const xpOf = (journal) => journal.log.reduce((sum, entry) => sum + entry.xp, 0);

function countToday(journal, today) {
  const day = (journal.days[today] ||= { n: 0, min: 0 });
  day.n += 1;
}

/**
 * Write down one thing the learner did. It earns XP the first time and lights today's candle every time.
 * Returns { gains, xp, before, after }: what is new, and the XP it came to. A week that is now kept counts too.
 */
export function record(id, xp, now) {
  return change(({ journal, today, add }) => {
    countToday(journal, today);
    add(id, xp);
  }, now);
}

export const lessonKey = (category, slug, number) => `${category}/${slug}/${number}`;
export const lessonXp = (category) => (category === SHORT ? XP.shortLesson : XP.lesson);

export const recordLesson = (category, slug, number, now) => record(`lesson:${lessonKey(category, slug, number)}`, lessonXp(category), now);
export const recordLab = (id, now) => record(`lab:${id}`, XP.lab, now);
export const recordNote = (key, now) => record(`note:${key}`, XP.note, now);
export const recordPlan = (now) => record(`plan:${dayKey(now)}`, XP.plan, now);
export const recordMixed = (now) => record(`mixed:${dayKey(now)}`, 0, now);

/** Put trophies on the shelf. They are for what was learned, so they earn no XP. One for work from before has no day. */
export const recordTrophies = (ids, { isOld = false } = {}, now) => change(({ today, add }) => ids.forEach((id) => add(`trophy:${id}`, 0, isOld ? '' : today)), now);

/** A lesson marked as finished by mistake and reopened the same day gives its XP back. Later on, it was still finished once. */
export function takeBackLesson(category, slug, number, now) {
  const id = `lesson:${lessonKey(category, slug, number)}`;
  change(({ journal, today }) => {
    journal.log = journal.log.filter((entry) => entry.id !== id || entry.on !== today);
  }, now);
}

/** An answer to a quiz question. A right one counts the first time, or fixes the question if it was missed before. */
export function recordAnswer(question, isRight, now) {
  return change(({ journal, today, add, has }) => {
    countToday(journal, today);
    journal.quiz.asked += 1;
    if (journal.missed[question] < today) {
      const day = journal.days[today];
      day.again = [...new Set([...(day.again || []), question])];
    }
    if (!isRight) {
      journal.missed[question] ||= today;
      return;
    }
    journal.quiz.right += 1;
    const missedOn = journal.missed[question];
    delete journal.missed[question];
    if (missedOn) {
      if (missedOn < today) add(`fix:${question}`, XP.fix);
    } else if (!has(`fix:${question}`)) add(`answer:${question}`, XP.answer);
  }, now);
}

/** A review. Only one that was due counts, once a day for each lesson. */
export function recordReview(key, { rating, wasDue }, now) {
  return change(({ journal, today, add }) => {
    countToday(journal, today);
    if (wasDue) add(`review:${key}:${today}`, rating === 'missed' ? XP.tried : XP.remembered);
  }, now);
}

/** Time spent reading. It doesn't light a candle by itself. `key` is the lesson that was open, if there was one. */
export function addMinutes(minutes, key = '', now) {
  change(({ journal, today }) => {
    const day = (journal.days[today] ||= { n: 0, min: 0 });
    day.min = Math.round((day.min + minutes) * 100) / 100;
    if (key) (day.read ||= {})[key] = Math.round(((day.read[key] || 0) + minutes) * 100) / 100;
  }, now);
}

/* ---------- Keeping up with the library ---------- */

const allLessons = (workspace) =>
  workspace.categories.flatMap((category) => category.topics).flatMap((topic) => topic.lessons.map((lesson) => ({ topic, lesson, key: lessonKey(topic.category, topic.slug, lesson.number) })));

/** The day a lesson was finished, as far as its first review tells. That one is always booked for the day after. */
function finishedOn(lesson, today) {
  const { review } = lesson;
  if (!review || review.ratedOn || review.step !== 0) return '';
  const day = addDays(review.due, -1);
  return day <= today ? day : '';
}

/** XP as it was counted before levels, doubled lessons and all. Only good for finding the old rank. */
function oldXp(workspace, activity) {
  const { completedLessons = 0, totalNotes = 0 } = workspace.stats || {};
  return completedLessons * 50 + totalNotes * 25 + (activity.xpBonus || 0);
}
const OLD_RANKS = [['Grand Alchemist', 1400], ['Arcanist', 800], ['Artificer', 400], ['Scribe', 150]];

/** Start the journal from what the app already knew, so that earlier work isn't lost. */
function firstJournal(workspace, labs, today) {
  const journal = empty(today);
  const activity = readStore(OLD_ACTIVITY_KEY, {});
  const quiz = readStore(OLD_QUIZ_KEY, {});
  const add = (id, xp, on = '') => journal.log.push({ id, on, at: '', xp });
  const studied = (day, n = 1) => {
    if (DAY_PATTERN.test(day) && day <= today) journal.days[day] = { min: 0, n: Math.max(journal.days[day]?.n || 0, n) };
  };

  for (const [day, n] of Object.entries(activity.days || {})) studied(day, n);
  journal.quiz = { asked: quiz.answered || 0, right: quiz.correct || 0 };

  for (const { topic, lesson, key } of allLessons(workspace)) {
    const day = finishedOn(lesson, today);
    if (lesson.completed) {
      add(`lesson:${key}`, lessonXp(topic.category), day);
      studied(day);
    }
    if (lesson.savedAnswer?.trim()) add(`note:${key}`, XP.note);
    const { rating, ratedOn, previous } = lesson.review || {};
    if (rating && ratedOn) {
      studied(ratedOn);
      // Without a review before it, this was the quiz at the end of the lesson.
      if (previous) add(`review:${key}:${ratedOn}`, rating === 'missed' ? XP.tried : XP.remembered, ratedOn);
    }
    const answers = readStore(OLD_ANSWERS_PREFIX + key, []);
    (Array.isArray(answers) ? answers : []).forEach((isRight, i) => {
      if (isRight) add(`answer:${key}:${i}`, XP.answer);
      else journal.missed[`${key}:${i}`] = addDays(today, -1);
    });
  }
  for (const note of workspace.recentNotes || []) if (note.updatedAt) studied(dayKey(new Date(note.updatedAt)));
  for (const id of labs) add(`lab:${id}`, XP.lab);

  const { goal } = readProfile();
  for (const monday of new Set(Object.keys(journal.days).map(mondayOf))) {
    const days = weekDays(monday).filter((day) => isStudyDay(journal, day));
    if (days.length >= goal) add(`week:${monday}`, XP.week, days[goal - 1]);
  }

  const [oldRank] = OLD_RANKS.find(([, least]) => oldXp(workspace, activity) >= least) || [];
  const startsAt = RANKS.find((rank) => rank.name === oldRank)?.level || 1;
  if (startsAt > levelAt(xpOf(journal))) add(`rank:${oldRank}`, 0);
  return journal;
}

/**
 * Bring the journal up to date with the library: lessons finished in the files themselves, on another screen, or before
 * the journal existed. `labs` is every finished lab. Returns whether anything was added.
 */
export function syncJournal(workspace, labs = [], today = dayKey()) {
  if (!hasJournal()) {
    saveJournal(firstJournal(workspace, labs, today));
    return true;
  }
  const journal = readJournal();
  const known = new Set(journal.log.map((entry) => entry.id));
  const size = journal.log.length;
  const add = (id, xp, on = '') => {
    if (!known.has(id)) journal.log.push({ id, on, at: '', xp });
    known.add(id);
  };
  for (const { topic, lesson, key } of allLessons(workspace)) {
    if (lesson.completed) add(`lesson:${key}`, lessonXp(topic.category), finishedOn(lesson, today));
    if (lesson.savedAnswer?.trim()) add(`note:${key}`, XP.note);
  }
  for (const id of labs) add(`lab:${id}`, XP.lab);
  if (journal.log.length === size) return false;
  saveJournal(journal);
  return true;
}

/* ---------- Two journals into one ---------- */

/** Everything in either journal, each thing once, at its earliest date. */
export function mergeJournals(here, other) {
  const byId = new Map();
  for (const entry of [...here.log, ...other.log]) {
    const known = byId.get(entry.id);
    const isEarlier = known && entry.on && (!known.on || entry.on < known.on);
    if (!known || isEarlier) byId.set(entry.id, entry);
  }
  const log = [...byId.values()].sort((a, b) => `${a.on}${a.at}`.localeCompare(`${b.on}${b.at}`));
  const days = { ...here.days };
  for (const [day, value] of Object.entries(other.days)) {
    const mine = days[day];
    days[day] = mine ? { ...value, ...mine, n: Math.max(mine.n, value.n), min: Math.max(mine.min, value.min) } : value;
  }
  const isSettled = (question) => byId.has(`answer:${question}`) || byId.has(`fix:${question}`);
  const missed = Object.fromEntries(Object.entries({ ...other.missed, ...here.missed }).filter(([question]) => !isSettled(question)));
  const quiz = here.quiz.asked >= other.quiz.asked ? here.quiz : other.quiz;
  return { v: 1, since: here.since < other.since ? here.since : other.since, log, days, missed, quiz };
}

/** Whether a lesson's next review has come. */
export const isDue = (lesson, today = dayKey()) => {
  const day = reviewDay(lesson, today);
  return Boolean(day) && day <= today;
};

export const standingOf = (journal) => standingAt(xpOf(journal));
