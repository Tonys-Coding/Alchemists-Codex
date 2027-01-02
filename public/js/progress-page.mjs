/** What the learner knows, what is slipping, when they studied, and what comes back. Each function returns HTML. */
import { button, dayName, escapeHtml, frame, line, number, plural, stack } from './panels.mjs?v=1';
import { MASTERY, calendarOf, comingBack, courseMastery, daysBetween, describeEntry, hazyLessons, libraryMastery, recordsOf } from './progress.mjs?v=1';
import { LAB_COUNT } from './sandboxes.mjs?v=25';
import { subjectIcon } from './sprites.mjs?v=1';

/** Weeks in the calendar. Twelve of them leave every day big enough for a finger on a small phone. */
const WEEKS = 12;
const SHOWN_HAZY = 4;
const SHOWN_THINGS = 5;

const MEANING = {
  solid: 'You still knew it a week later',
  steady: 'You still knew it days later',
  learning: 'New, or just starting to stick',
  hazy: 'Missed last time, or its review is late',
};

const homeOf = ({ category, slug }) => `#/${category}/${slug}`;

/* ---------- What you know ---------- */

function knowledge({ topics, today }) {
  const sum = libraryMastery(topics, today);
  const row = ([state, name]) => `
    <li><i class="gh-swatch is-${state}"></i><span><b>${name}</b><small>${MEANING[state]}</small></span><span class="gh-count">${number(sum[state])}</span></li>`;
  return `
    <section class="gh-sheet" aria-labelledby="gh-know">
      <div class="gh-split"><h2 id="gh-know">What you know</h2><span class="gh-aside">${sum.done} of ${sum.all} lessons done</span></div>
      ${stack(sum, 'is-tall')}
      <ul class="gh-states">${Object.entries(MASTERY).map(row).join('')}</ul>
    </section>`;
}

/* ---------- What is slipping ---------- */

function slipping({ topics, today }) {
  const hazy = hazyLessons(topics, today);
  if (!hazy.length) return '';
  const why = ({ lesson, mastery }) => (mastery.isLate ? `${plural(daysBetween(lesson.review.due, today), 'day')} late` : 'missed last time');
  const rows = hazy.slice(0, SHOWN_HAZY).map((item) =>
    `<li>${line({ href: `${homeOf(item.topic)}/lesson/${item.lesson.number}`, title: item.lesson.title, detail: `${item.topic.title}, ${why(item)}` })}</li>`
  );
  const due = comingBack(topics, 1, today)[0].lessons.length;
  const more = hazy.length - rows.length;
  return `
    <section class="gh-sheet">
      <h2>Getting hazy</h2>
      <p class="gh-soft">One good review makes each of them clear again.</p>
      <ul class="gh-lines">${rows.join('')}</ul>
      ${more > 0 ? `<p class="gh-soft">And ${number(more)} more</p>` : ''}
      ${due ? button({ text: `Review ${plural(due, 'lesson')}`, href: '#/reviews', isPrimary: true }) : ''}
    </section>`;
}

/* ---------- Course by course ---------- */

/** "9 of 10 lessons done, 5 solid" */
export const courseWords = ({ done, all, solid }) => `${done} of ${plural(all, 'lesson')} done${solid ? `, ${solid} solid` : ''}`;

function courses({ topics, today }) {
  const rows = topics
    .map((topic) => ({ topic, mastery: courseMastery(topic, today) }))
    .filter(({ mastery }) => mastery.done)
    .map(({ topic, mastery }) =>
      `<li>${line({ href: homeOf(topic), lead: frame(subjectIcon(topic.category)), title: topic.title, extra: stack(mastery), detail: courseWords(mastery) })}</li>`
    );
  return rows.length ? `<section class="gh-sheet"><h2>Course by course</h2><ul class="gh-lines">${rows.join('')}</ul></section>` : '';
}

/* ---------- What comes back ---------- */

function ahead({ topics, today }, more = '') {
  const days = comingBack(topics, 7, today).map(({ day, lessons }) => ({ day, n: lessons.length }));
  const most = Math.max(...days.map(({ n }) => n));
  const column = ({ day, n }) => `
    <li class="${day === today ? 'is-today' : ''}">
      <span class="visually-hidden">${dayName(day)}: ${plural(n, 'lesson')}</span>
      <span class="gh-column" aria-hidden="true"><b>${n || ''}</b><i style="--share: ${most ? n / most : 0}"></i></span>
      <span aria-hidden="true">${day === today ? 'Now' : dayName(day, { weekday: 'short' })}</span>
    </li>`;
  return `
    <section class="gh-sheet">
      <h2>Coming back for review</h2>
      ${most ? `<ol class="gh-columns">${days.map(column).join('')}</ol>` : '<p class="gh-soft">Nothing this week. Finished lessons come back after a day, then after longer and longer breaks.</p>'}
      ${more}
    </section>`;
}

/* ---------- When they studied ---------- */

/** What was done on one day, most XP first. The same thing done several times is one line. */
export function dayDetail({ journal, topics }, day) {
  const entries = journal.log.filter((entry) => entry.on === day);
  const things = new Map();
  for (const entry of entries) {
    const words = describeEntry(entry, topics);
    const { n, xp } = things.get(words) || { n: 0, xp: 0 };
    things.set(words, { n: n + 1, xp: xp + entry.xp });
  }
  const sorted = [...things].sort(([, a], [, b]) => b.xp - a.xp);
  const xp = entries.reduce((sum, entry) => sum + entry.xp, 0);
  const aside = xp ? `${number(xp)} XP` : journal.days[day]?.n ? plural(journal.days[day].n, 'thing') : 'No study';
  const more = sorted.length - SHOWN_THINGS;
  return `
    <p class="gh-split"><b>${dayName(day)}</b><span class="gh-aside">${aside}</span></p>
    ${sorted.length ? `<ul class="gh-things">${sorted.slice(0, SHOWN_THINGS).map(([words, { n }]) => `<li>${escapeHtml(words)}${n > 1 ? `, ${n} times` : ''}</li>`).join('')}${more > 0 ? `<li>And ${more} more</li>` : ''}</ul>` : ''}`;
}

function calendar(progress) {
  const { journal, today } = progress;
  const weeks = calendarOf(journal, WEEKS, today);
  const days = weeks.flatMap((week) => week.days);
  const chosen = days.findLast((day) => day.n > 0)?.day || today;
  const month = ({ monday }, i) => {
    const isNew = i === 0 ? weeks[1].monday.slice(0, 7) === monday.slice(0, 7) : weeks[i - 1].monday.slice(0, 7) !== monday.slice(0, 7);
    return isNew ? `<span style="grid-column: ${i + 2}">${dayName(monday, { month: 'short' })}</span>` : '';
  };
  const cell = ({ day, n, heat, isToday, isAhead }) =>
    isAhead
      ? '<i></i>'
      : `<button type="button" class="heat-${heat} ${isToday ? 'is-today' : ''}" data-day="${day}" aria-pressed="${day === chosen}" tabindex="${day === chosen ? 0 : -1}" aria-label="${dayName(day)}: ${plural(n, 'thing')} done"></button>`;
  const names = weeks[0].days.map(({ day }, i) => `<span>${i % 2 ? '' : dayName(day, { weekday: 'narrow' })}</span>`);
  const kept = weeks.map(({ isKept }, i) => (isKept ? `<i class="gh-kept" style="grid-column: ${i + 2}"></i>` : ''));
  return `
    <section class="gh-sheet" aria-labelledby="gh-when">
      <h2 id="gh-when">When you studied</h2>
      <div class="gh-calendar" style="--weeks: ${WEEKS}">
        <div class="gh-months" aria-hidden="true">${weeks.map(month).join('')}</div>
        <div class="gh-cells" role="group" aria-label="The last ${WEEKS} weeks, day by day. Arrow keys move.">
          <div class="gh-day-names" aria-hidden="true">${names.join('')}</div>
          ${days.map(cell).join('')}
        </div>
        <div class="gh-months" aria-hidden="true">${kept.join('')}</div>
      </div>
      <p class="gh-key gh-soft" aria-hidden="true"><span>Less</span>${[0, 1, 2, 3, 4].map((heat) => `<i class="heat-${heat}"></i>`).join('')}<span>More</span><i class="gh-kept"></i><span>Week kept</span></p>
      <div class="gh-day" data-day-detail aria-live="polite">${dayDetail(progress, chosen)}</div>
    </section>`;
}

/* ---------- Bests and sums ---------- */

function bests({ journal }) {
  const { day, week, run } = recordsOf(journal);
  const on = (key) => dayName(key, { month: 'short', day: 'numeric' });
  const facts = [
    day.sum && ['Best day', `${number(day.sum)} XP`, on(day.key)],
    week.sum && ['Best week', `${number(week.sum)} XP`, `Week of ${on(week.key)}`],
    run && ['Most weeks kept in a row', number(run), ''],
  ].filter(Boolean);
  if (!facts.length) return '';
  return `<section class="gh-sheet"><h2>Your bests</h2><dl class="gh-table">${facts.map(([name, value, when]) => `<div><dt>${name}${when ? `<small>${when}</small>` : ''}</dt><dd>${value}</dd></div>`).join('')}</dl></section>`;
}

function sums({ labs, notes, quiz, standing, weeksKept, daysStudied, solid }) {
  const facts = [
    ['XP', number(standing.xp)],
    ['Solid lessons', number(solid)],
    ['Labs finished', `${labs} of ${LAB_COUNT}`],
    ['Quiz answers right', quiz.share === null ? 'None yet' : `${Math.round(quiz.share * 100)}% of ${number(quiz.asked)}`],
    ['Notes written', number(notes)],
    ['Days studied', number(daysStudied)],
    ['Weeks kept', number(weeksKept)],
  ];
  return `<section class="gh-sheet"><h2>All together</h2><dl class="gh-table">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl></section>`;
}

/* ---------- In short ---------- */

/** What the computer's home page has room for. On a phone this is on the Progress page only. */
export const glance = (progress) => (progress.lessons.done ? `<div class="gh-glance">${knowledge(progress)}${ahead(progress, '<a class="gh-link" href="#/progress">See all your progress</a>')}</div>` : '');

/* ---------- The page ---------- */

export function progressPage(progress) {
  if (!progress.lessons.done && !progress.daysStudied) {
    return `
      <section class="gh-sheet">
        <h2>Nothing here yet</h2>
        <p>Finish your first lesson, and this page starts to show what you know, what is slipping, and when you studied.</p>
        ${button({ text: 'See today’s plan', href: '#/', act: 'up', isPrimary: true })}
      </section>`;
  }
  return `
    <div class="gh-two">
      <div>${knowledge(progress)}${slipping(progress)}${courses(progress)}${bests(progress)}</div>
      <div>${calendar(progress)}${ahead(progress)}${sums(progress)}</div>
    </div>`;
}

const STEPS = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

/** Let the learner look at any day of the calendar. */
export function setUpProgress(root, read) {
  const cells = root.querySelector('.gh-cells');
  if (!cells) return;
  const buttons = [...cells.querySelectorAll('[data-day]')];
  const choose = (chosen) => {
    for (const el of buttons) {
      el.setAttribute('aria-pressed', String(el === chosen));
      el.tabIndex = el === chosen ? 0 : -1;
    }
    root.querySelector('[data-day-detail]').innerHTML = dayDetail(read(), chosen.dataset.day);
  };
  cells.addEventListener('click', (event) => {
    const el = event.target.closest('[data-day]');
    if (el) choose(el);
  });
  cells.addEventListener('keydown', (event) => {
    const next = STEPS[event.key] && buttons[buttons.indexOf(event.target) + STEPS[event.key]];
    if (!next) return;
    event.preventDefault();
    choose(next);
    next.focus();
  });
}
