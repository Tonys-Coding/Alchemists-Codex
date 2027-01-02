/** Today's plan, played in one go, and the page at the end that says what it brought. Each function returns HTML. */
import { describeItem, lessonHref } from './home.mjs?v=1';
import { changesBetween, levelAt } from './levels.mjs?v=1';
import { renderMarkdown } from './markdown.mjs?v=25';
import { button, escapeHtml, frame, levelLine, number, plural, pxIcon } from './panels.mjs?v=1';
import { MASTERY, masteryOf } from './progress.mjs?v=1';
import { renderModelAnswer, renderRatings } from './recall-card.mjs?v=16';
import { dayKey, describeDay } from './review.mjs?v=1';
import { newTrophies } from './you.mjs?v=1';

export const cardPath = ({ topic, lesson }) => `${topic.category}/${topic.slug}/${lesson.number}`;

/* ---------- On the way ---------- */

/** Where the learner is in the plan: one mark for each thing on it. */
const steps = (plan, current) =>
  `<ol class="gh-steps" aria-hidden="true">${plan.items.map((item) => `<li class="${item.isDone ? 'is-done' : item.kind === current ? 'is-now' : ''}"></li>`).join('')}</ol>`;

/** One lesson to answer from memory: its questions, or for a lesson without a quiz, a card that is turned over. */
export function recallCard(card, isShown) {
  const { topic, lesson } = card;
  const path = escapeHtml(cardPath(card));
  const again = `<a class="gh-link" href="${escapeHtml(lessonHref(topic, lesson))}">Read the lesson again</a>`;
  if (lesson.quiz) return `<section class="gh-sheet gh-card" data-card="${path}"><div data-review></div>${again}</section>`;
  const question = lesson.activeRecallPrompt || lesson.covers || 'Explain the main idea of this lesson in your own words.';
  return `
    <section class="gh-sheet gh-card" data-card="${path}">
      <p class="gh-soft">${escapeHtml(`${topic.title}, lesson ${lesson.number}: ${lesson.title}`)}</p>
      <div class="prose">${renderMarkdown(question)}</div>
      ${
        isShown
          ? `<div class="gh-answer" tabindex="-1">${renderModelAnswer(lesson)}</div>
             ${lesson.savedAnswer?.trim() ? `<div><h3>What you wrote</h3><p>${escapeHtml(lesson.savedAnswer)}</p></div>` : ''}
             <p class="gh-soft">How well did you remember it?</p>
             ${renderRatings(lesson)}
             ${again}`
          : button({ text: 'Show the answer', act: 'turn-card', isPrimary: true })
      }
    </section>`;
}

const STEP_TITLES = {
  reviews: (item) => (item.count > 1 ? `Review ${item.done + 1} of ${item.count}` : 'One lesson to review'),
  mistakes: (item) => (item.count - item.done > 1 ? 'A few you once missed' : 'One you once missed'),
  mixed: () => 'A mixed quiz',
  lesson: (item) => (item.isWhole ? 'Now the lesson' : `Now ${item.minutes} minutes of reading`),
};

/** The screen for one step. Quizzes are only given their place here. The controller puts them in. */
export function stepHtml(step, plan, progress, { isShown }) {
  const { item } = step;
  const head = `${steps(plan, item.kind)}<h1 class="gh-step-title" tabindex="-1">${escapeHtml(STEP_TITLES[item.kind](item))}</h1>`;
  if (item.kind === 'reviews') return head + recallCard(step.card, isShown);
  if (item.kind !== 'lesson') return `${head}<section class="gh-sheet gh-card"><div data-questions></div></section>`;
  const { icon, title, detail, above, href } = describeItem(item, progress);
  return `
    ${head}
    <section class="gh-sheet gh-card gh-open-lesson">
      ${frame(icon, 'is-big')}
      <div>
        <p class="gh-soft">${escapeHtml(above)}</p>
        <h2>${escapeHtml(title)}</h2>
        <p class="gh-soft">${escapeHtml(detail)}</p>
      </div>
      ${button({ text: 'Open the lesson', href, act: 'swap', isPrimary: true })}
    </section>`;
}

/* ---------- At the end ---------- */

const isOf = (kind) => ({ id }) => id.startsWith(`${kind}:`);

/** Everything that earned something on a day, each reason once: [["2 lessons remembered", 30], …]. */
export function gainsOf({ journal, topics, week }, day) {
  const entries = journal.log.filter(({ on }) => on === day);
  const sum = (list) => list.reduce((total, { xp }) => total + xp, 0);
  const reviews = entries.filter(isOf('review'));
  const lessons = entries.filter(isOf('lesson'));
  const nameOf = ({ id }) => {
    const [category, slug, place] = id.slice('lesson:'.length).split('/');
    return topics.find((topic) => topic.category === category && topic.slug === slug)?.lessons.find((lesson) => String(lesson.number) === place)?.title;
  };
  const groups = [
    [reviews.filter(({ xp }) => xp >= 15), (n) => `${plural(n, 'lesson')} remembered`],
    [reviews.filter(({ xp }) => xp < 15), (n) => `${plural(n, 'lesson')} tried again`],
    [entries.filter(isOf('fix')), (n) => `${plural(n, 'mistake')} fixed`],
    [lessons, (n) => (n === 1 ? `Finished ${nameOf(lessons[0]) || 'a lesson'}` : `${n} lessons finished`)],
    [entries.filter(isOf('lab')), (n) => `${plural(n, 'lab')} finished`],
    [entries.filter(isOf('answer')), (n) => `${plural(n, 'question')} right`],
    [entries.filter(isOf('plan')), () => 'Today’s plan done'],
    [entries.filter(isOf('week')), () => `Week kept, ${week.goal} of ${week.goal} days`],
  ];
  return groups.filter(([list]) => sum(list) > 0).map(([list, name]) => [name(list.length), sum(list)]);
}

const ORDER = ['hazy', 'learning', 'steady', 'solid'];

/** What the learner knows better than the day before, and what they will have to look at again. */
export function learnedOn(topics, day) {
  const better = [];
  const again = [];
  for (const topic of topics) {
    for (const lesson of topic.lessons) {
      const { review } = lesson;
      if (review?.ratedOn !== day || !review.previous || !lesson.completed) continue;
      const after = masteryOf(lesson, day).state;
      const before = masteryOf({ ...lesson, review: review.previous }, day).state;
      const back = `comes back ${describeDay(review.due, day)}`;
      if (review.rating === 'missed') again.push({ title: lesson.title, detail: `It ${back}` });
      else {
        const isUp = ORDER.indexOf(after) > ORDER.indexOf(before);
        const words = isUp ? `${MASTERY[before]}, now ${MASTERY[after].toLowerCase()}` : MASTERY[after];
        better.push({ title: lesson.title, detail: `You remembered it. It ${back}`, words });
      }
    }
  }
  return { better, again };
}

/** What a climb brought into the room, or a rank without one. */
function prize(before, after) {
  const { level, rank, things } = changesBetween(before, after);
  if (!level) return '';
  const thing = things.at(-1);
  const title = thing ? `Level ${level}: ${thing.text}` : `Level ${level}${rank ? `, ${rank}` : ''}`;
  const rest = [...things.slice(0, -1).map(({ text }) => text), thing && rank ? `You are now ${/^[AEIOU]/.test(rank) ? 'an' : 'a'} ${rank}.` : ''].filter(Boolean).join(' ');
  return `
    <section class="gh-prize">
      ${thing ? `<canvas data-unlock="${thing.level}" aria-hidden="true"></canvas>` : `<span class="gh-seal" aria-hidden="true">${pxIcon('capstone')}</span>`}
      <div><h2>${escapeHtml(title)}</h2>${rest ? `<p>${escapeHtml(rest)}</p>` : ''}</div>
    </section>`;
}

export function doneHtml(progress, plan, day = dayKey()) {
  const { journal, standing, topics } = progress;
  const gains = gainsOf(progress, day);
  const sum = gains.reduce((total, [, xp]) => total + xp, 0);
  const { better, again } = learnedOn(topics, day);
  const row = ({ title, detail, words = '' }) => `<li><span><b>${escapeHtml(title)}</b><small>${escapeHtml(detail)}</small></span>${words ? `<em>${escapeHtml(words)}</em>` : ''}</li>`;
  const read = Math.round(journal.days[day]?.min || 0);
  return `
    <div class="gh-finish">
      <header>
        <span class="gh-seal" aria-hidden="true">${pxIcon('seal-done')}</span>
        <h1 tabindex="-1">${plan.isDone ? 'That’s today done' : 'Today so far'}</h1>
        ${read ? `<p>${plural(read, 'minute')} of reading</p>` : ''}
      </header>
      ${
        gains.length
          ? `<section class="gh-sheet" aria-label="What you earned">
              <ul class="gh-gains">${gains.map(([name, xp], i) => `<li style="--i: ${i}"><span>${escapeHtml(name)}</span><b>+${number(xp)}</b></li>`).join('')}</ul>
              <p class="gh-sum"><span>Together</span><b>+${number(sum)} XP</b></p>
            </section>`
          : ''
      }
      <section class="gh-room is-flat"><div class="gh-room-foot">${levelLine(standing)}</div></section>
      ${prize(levelAt(standing.xp - sum), standing.level)}
      ${newTrophies(progress, day)}
      ${better.length ? `<section class="gh-sheet"><h2>What you know better</h2><ul class="gh-known">${better.map(row).join('')}</ul></section>` : ''}
      ${again.length ? `<section class="gh-sheet"><h2>Worth another look</h2><ul class="gh-known">${again.map(row).join('')}</ul></section>` : ''}
      ${button({ text: 'See your room', href: '#/', act: 'up', isPrimary: true })}
    </div>`;
}
