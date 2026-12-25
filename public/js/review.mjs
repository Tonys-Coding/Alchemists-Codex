/**
 * The review schedule. Pure functions over calendar days ("2026-12-25"), so "today" always means
 * the learner's own day and nothing here depends on the clock, the page, or where data is stored.
 *
 * A review is { step, due, rating, ratedOn, previous }. `step` indexes REVIEW_GAPS.
 */

/** Days until the next review. "Got it" moves up a step, "Shaky" repeats one, "Missed it" restarts. */
const REVIEW_GAPS = [1, 3, 7, 21, 60];

export const RATINGS = [
  { id: 'missed', label: 'Missed it' },
  { id: 'shaky', label: 'Shaky' },
  { id: 'solid', label: 'Got it' },
];

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Whether a stored value is a usable review. Learners can edit the file these are saved in. */
export function isReview(value) {
  return (
    DAY_PATTERN.test(value?.due) &&
    Number.isInteger(value.step) &&
    REVIEW_GAPS[value.step] !== undefined &&
    (!value.ratedOn || DAY_PATTERN.test(value.ratedOn)) &&
    (!value.previous || isReview(value.previous))
  );
}

export function dayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(day, count) {
  const date = parseDay(day);
  date.setDate(date.getDate() + count);
  return dayKey(date);
}

/** "today", "tomorrow", "in 3 days", or "on Jan 15" once it is far enough away that a date is clearer. */
export function describeDay(day, today) {
  // Rounded because a daylight-saving change makes one day 23 or 25 hours long.
  const days = Math.round((parseDay(day) - parseDay(today)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  return `on ${parseDay(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

/** The review a lesson gets when it is sealed: the next day, not yet rated. */
export function firstReview(today) {
  return { step: 0, due: addDays(today, REVIEW_GAPS[0]) };
}

/** Work out a lesson's next review from how well the learner says they remembered it. */
export function rateReview(review, rating, today) {
  // A second rating on the same day replaces the first, so a misclick can be corrected.
  const base = review?.ratedOn === today ? review.previous : review;
  const step = base?.step ?? 0;
  const previous = base ? { step, due: base.due, ratedOn: base.ratedOn } : null;
  const book = (nextStep, due) => ({ step: nextStep, due, rating, ratedOn: today, previous });

  if (rating === 'missed') return book(0, addDays(today, REVIEW_GAPS[0]));

  // Remembering something before it is due doesn't show it would have lasted the whole gap.
  if (base?.ratedOn && base.due > today) return book(step, base.due);

  const nextStep = rating === 'solid' ? Math.min(step + 1, REVIEW_GAPS.length - 1) : step;
  return book(nextStep, addDays(today, REVIEW_GAPS[nextStep]));
}

/** Bring a lesson back tomorrow because the learner missed a quiz question about it. */
export function reviewAfterQuizMiss(review, today) {
  return { ...firstReview(today), rating: review.rating, ratedOn: review.ratedOn };
}

/** The day a lesson should next be reviewed, or null if the learner hasn't studied it yet. */
export function reviewDay(lesson, today) {
  if (!lesson.hasContent) return null;
  if (lesson.review && (lesson.completed || lesson.review.ratedOn)) return lesson.review.due;
  // Sealed before the schedule existed, or by editing the syllabus.
  return lesson.completed ? today : null;
}

/** Split every studied lesson into what is due now (longest overdue first) and what comes next. */
export function buildReviewQueue(topics, today) {
  const scheduled = topics
    .flatMap((topic) => topic.lessons.map((lesson) => ({ topic, lesson, day: reviewDay(lesson, today) })))
    .filter((item) => item.day)
    .sort((a, b) => a.day.localeCompare(b.day));
  const due = scheduled.filter((item) => item.day <= today);
  const nextDay = scheduled[due.length]?.day || null;
  return { due, nextDay, nextCount: scheduled.filter((item) => item.day === nextDay).length };
}
