import { renderMarkdown } from './markdown.mjs?v=10';
import { RATINGS, dayKey, describeDay, rateReview } from './review.mjs?v=1';

/** What the learner compares their own answer with. Shown only once they ask for it. */
export function renderModelAnswer(lesson) {
  if (!lesson.modelAnswer) {
    return '<p class="recall-answer-missing">This scroll has no model answer yet, so check yourself against the scroll.</p>';
  }
  return `<div class="prose recall-prose">${renderMarkdown(lesson.modelAnswer)}</div>`;
}

/** The three self-ratings, each showing when it would bring the scroll back. */
export function renderRatings(lesson) {
  const today = dayKey();
  const ratedToday = lesson.review?.ratedOn === today ? lesson.review.rating : null;
  const buttons = RATINGS.map(({ id, label }) => {
    const { due } = rateReview(lesson.review, id, today);
    return `
      <button type="button" class="btn btn-parchment recall-rating" data-recall-rating="${id}" aria-pressed="${ratedToday === id}">
        <span>${label}</span>
        <span class="recall-rating-due">${describeDay(due, today)}</span>
      </button>
    `;
  });
  return `<div class="recall-ratings" role="group" aria-label="How well did you remember it?">${buttons.join('')}</div>`;
}
