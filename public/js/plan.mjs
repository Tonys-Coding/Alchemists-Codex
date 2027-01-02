/**
 * The day's plan: a few things that fit in the minutes the learner has. What is due comes first, then old mistakes,
 * then the next lesson. It is worked out anew each time from the journal, so what was done counts wherever it was done,
 * and nothing about the plan has to be saved.
 */

const REVIEW_MINUTES = 1.5;
const FIX_MINUTES = 1;
/** With less than this left over, it isn't worth opening a lesson. */
const LEAST_READING = 3;
const MOST_FIXES = 2;
const mostReviews = (minutes) => (minutes >= 20 ? 3 : 2);

/** About how long a whole lesson takes, with its lab and its quiz. */
export const LESSON_MINUTES = { regular: 15, short: 8 };

/** What was finished on a day, from the journal: the entries whose name starts with this kind. */
export const doneOn = (journal, day, kind) => journal.log.filter(({ id, on }) => on === day && id.startsWith(`${kind}:`));

/**
 * `due` and `mistakes` are what is waiting now: cards, and questions missed before today. `upNext` is { topic, lesson } or null.
 * Returns { minutes, items, isDone, isStarted }. An item has a `kind`, whether it `isDone`, and about how many `minutes` it takes.
 */
export function makePlan({ journal, minutes, due, mistakes, upNext, isShort = () => false, today }) {
  const day = journal.days[today] || {};
  const count = (kind) => doneOn(journal, today, kind).length;
  const items = [];

  const reviewed = count('review');
  const reviews = Math.min(reviewed + due.length, mostReviews(minutes));
  if (reviews) items.push({ kind: 'reviews', count: reviews, done: Math.min(reviewed, reviews), minutes: Math.ceil(reviews * REVIEW_MINUTES), isDone: reviewed >= reviews });

  const tried = (day.again || []).length;
  const fixes = Math.min(tried + mistakes.length, MOST_FIXES);
  if (fixes) items.push({ kind: 'mistakes', count: fixes, done: Math.min(tried, fixes), minutes: fixes * FIX_MINUTES, isDone: tried >= fixes });

  const left = minutes - reviews * REVIEW_MINUTES - fixes * FIX_MINUTES;
  const finished = count('lesson');
  if (left >= LEAST_READING && (upNext || finished)) {
    const length = upNext && isShort(upNext.topic) ? LESSON_MINUTES.short : LESSON_MINUTES.regular;
    // A little over is fine. Stopping a lesson just before its end is not.
    const isWhole = left >= length * 0.8;
    const goal = isWhole ? length : Math.floor(left);
    const read = Object.values(day.read || {}).reduce((sum, value) => sum + value, 0);
    items.push({ kind: 'lesson', ...upNext, isWhole, minutes: goal, read: Math.min(goal, Math.floor(read)), isDone: finished > 0 || (!isWhole && read >= goal) });
  } else if (left >= LEAST_READING) {
    items.push({ kind: 'mixed', minutes: 3, isDone: count('mixed') > 0 });
  }

  const wasPaid = count('plan') > 0;
  return {
    minutes,
    // A finished plan stays finished, even if the learner picks a longer one afterwards.
    items: wasPaid ? items.filter((item) => item.isDone) : items,
    isDone: wasPaid || (items.length > 0 && items.every((item) => item.isDone)),
    isStarted: items.some((item) => item.isDone || item.done > 0 || item.read > 0),
  };
}
