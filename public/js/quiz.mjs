/** Sage's scrolls on the page: one question at a time, an answer you can't take back, and why it was right. */
import { escapeHtml } from './lab-log.mjs?v=3';
import { renderInline } from './markdown.mjs?v=25';
import { isClose, parseQuiz, questionsForReview, ratingFor } from './quiz-text.mjs?v=1';

const SAVED_PREFIX = 'codex-scroll-quiz:';
const SLIDER_STEPS = 1000;

const TICK = '<svg class="quiz-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 9l2-2 3 3 6-7 2 2-8 9z"/></svg>';
const CROSS = '<svg class="quiz-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5l2-2 3 3 3-3 2 2-3 3 3 3-2 2-3-3-3 3-2-2 3-3z"/></svg>';

const shuffled = (items) => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const readSaved = (key, storage) => {
  try {
    return JSON.parse(storage.getItem(SAVED_PREFIX + key)) || [];
  } catch {
    return [];
  }
};
const writeSaved = (key, storage, answers) => {
  try {
    storage.setItem(SAVED_PREFIX + key, JSON.stringify(answers));
  } catch {
    // Storage is full or turned off, so the quiz starts over next time.
  }
};

/** Two or three figures are plenty for an estimate. */
function readable(value) {
  const rounded = Number(value.toPrecision(value < 100 ? 2 : 3));
  const [size, word] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']].find(([least]) => rounded >= least) || [1, ''];
  return `${(rounded / size).toLocaleString('en-US', { maximumFractionDigits: 2 })}${word ? ` ${word}` : ''}`;
}

/*
 * The four kinds of question. Each draws itself into `el` and calls `mark(isRight)` once.
 * A pick explains each choice beside it, so it also passes on what a screen reader should say.
 */

function askPick(el, { options }, mark) {
  const list = document.createElement('div');
  list.className = 'quiz-options';
  for (const option of shuffled(options)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-option';
    button.innerHTML = `<span>${renderInline(option.text)}</span>`;
    button.addEventListener('click', () => {
      for (const other of list.children) other.disabled = true;
      button.classList.add('is-picked');
      for (const [i, other] of [...list.children].entries()) {
        const { isRight, why } = list.options[i];
        if (!isRight && other !== button) continue;
        other.classList.add(isRight ? 'is-right' : 'is-wrong');
        other.insertAdjacentHTML('afterbegin', isRight ? TICK : CROSS);
        if (why) other.insertAdjacentHTML('beforeend', `<small>${renderInline(why)}</small>`);
      }
      const right = options.find((item) => item.isRight);
      mark(option.isRight, option === right ? right.why : `${option.why} The right answer: ${right.text}. ${right.why}`);
    });
    (list.options ||= []).push(option);
    list.append(button);
  }
  el.append(list);
}

function askLine(el, { lines }, mark) {
  const list = document.createElement('div');
  list.className = 'quiz-code';
  for (const line of lines) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<code>${escapeHtml(line.text) || ' '}</code>`;
    button.addEventListener('click', () => {
      [...list.children].forEach((other, i) => {
        other.disabled = true;
        if (lines[i].isRight) other.classList.add('is-right');
      });
      if (!line.isRight) button.classList.add('is-wrong');
      mark(line.isRight);
    });
    list.append(button);
  }
  el.append(list);
}

function askOrder(el, { steps }, mark) {
  let order = [];
  const list = document.createElement('div');
  list.className = 'quiz-options';
  const check = document.createElement('button');
  check.type = 'button';
  check.className = 'quiz-button is-main';
  check.textContent = 'Check the order';
  check.disabled = true;
  const show = () => {
    for (const button of list.children) {
      const place = order.indexOf(button.step);
      button.firstElementChild.textContent = place < 0 ? '' : place + 1;
      button.setAttribute('aria-pressed', String(place >= 0));
    }
    check.disabled = order.length < steps.length;
  };
  let mixed = shuffled(steps);
  while (mixed.every((step, i) => step === steps[i])) mixed = shuffled(steps);
  for (const step of mixed) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-option is-step';
    button.step = step;
    button.innerHTML = `<b></b><span>${renderInline(step)}</span>`;
    button.addEventListener('click', () => {
      order = order.includes(step) ? order.filter((item) => item !== step) : [...order, step];
      show();
    });
    list.append(button);
  }
  check.addEventListener('click', () => {
    const isRight = order.every((step, i) => step === steps[i]);
    check.remove();
    // Put the steps where they belong, and show which numbers were off.
    const buttons = [...list.children].sort((a, b) => steps.indexOf(a.step) - steps.indexOf(b.step));
    buttons.forEach((button, i) => {
      button.disabled = true;
      button.removeAttribute('aria-pressed');
      button.classList.add(order[i] === button.step ? 'is-right' : 'is-wrong');
      if (order[i] !== button.step) button.insertAdjacentHTML('beforeend', `<small>You had this ${order.indexOf(button.step) + 1}${['st', 'nd', 'rd'][order.indexOf(button.step)] || 'th'}.</small>`);
      button.firstElementChild.textContent = i + 1;
      list.append(button);
    });
    mark(isRight);
  });
  el.insertAdjacentHTML('beforeend', '<p class="quiz-hint">Tap them from first to last. Tap one again to take it back.</p>');
  el.append(list, check);
  show();
}

function askGuess(el, question, mark) {
  const { low, high, isLog, unit = '', answer } = question;
  const valueAt = (place) => (isLog ? low * (high / low) ** (place / SLIDER_STEPS) : low + ((high - low) * place) / SLIDER_STEPS);
  const placeOf = (value) => (isLog ? Math.log(value / low) / Math.log(high / low) : (value - low) / (high - low));
  el.insertAdjacentHTML(
    'beforeend',
    `<div class="quiz-guess">
       <output></output>
       <div class="quiz-track"><input type="range" min="0" max="${SLIDER_STEPS}" value="${SLIDER_STEPS / 2}" aria-label="Your guess"></div>
       <p class="quiz-ends"><span>${readable(low)}</span><span>${readable(high)}</span></p>
     </div>
     <button type="button" class="quiz-button is-main">That’s my guess</button>`
  );
  const input = el.querySelector('input');
  const output = el.querySelector('output');
  const show = () => {
    const text = `${readable(valueAt(Number(input.value)))} ${unit}`.trim();
    output.textContent = text;
    input.setAttribute('aria-valuetext', text);
    input.style.setProperty('--at', `${(input.value / SLIDER_STEPS) * 100}%`);
  };
  input.addEventListener('input', show);
  show();
  el.querySelector('button').addEventListener('click', (event) => {
    const isRight = isClose(question, valueAt(Number(input.value)));
    input.disabled = true;
    event.target.remove();
    input.insertAdjacentHTML('afterend', `<i class="quiz-answer" style="--place: ${placeOf(answer).toFixed(3)}"></i>`);
    output.innerHTML = `${escapeHtml(output.textContent)}<small>The answer: ${readable(answer)} ${escapeHtml(unit)}</small>`;
    mark(isRight);
  });
}

const ASK = { pick: askPick, line: askLine, order: askOrder, guess: askGuess };

/**
 * Put a quiz into `el`.
 * `key` names the place in `storage` where answers are kept, so a half-finished quiz waits for the learner.
 * `onAnswer(isRight, index)` hears each answer, once per question. `index` is the question's place in its lesson.
 * `onDone({ right, total, rating, missed })` hears the result, and may resolve to a sentence to show under it.
 * `next` is an optional { text, press } for the button that leads on.
 */
export function mountQuiz(
  el,
  { title = '', kicker = 'Sage’s scroll', questions, key, storage = localStorage, playSfx = () => {}, onAnswer = () => {}, onDone = () => {}, next = null, canRepeat = true }
) {
  const total = questions.length;
  let answers = readSaved(key, storage).slice(0, total);
  let isPractice = false;
  const headingId = `quiz-${Math.random().toString(36).slice(2, 8)}`;
  el.classList.add('quiz');
  el.setAttribute('aria-labelledby', headingId);
  el.innerHTML = `
    <header class="quiz-head">
      <p class="quiz-kicker"></p>
      <h2 id="${headingId}" tabindex="-1">${escapeHtml(title || `${total} ${total === 1 ? 'question' : 'questions'}`)}</h2>
      <div class="quiz-beads" aria-hidden="true">${questions.map(() => '<i></i>').join('')}</div>
    </header>
    <div class="quiz-body"></div>`;
  const [heading, body, kickerEl] = ['h2', '.quiz-body', '.quiz-kicker'].map((selector) => el.querySelector(selector));

  function showBeads(at) {
    kickerEl.textContent = at < total ? `${kicker}, question ${at + 1} of ${total}` : kicker;
    [...el.querySelector('.quiz-beads').children].forEach((bead, i) => {
      bead.className = i === at ? 'is-now' : answers[i] === undefined ? '' : answers[i] ? 'is-right' : 'is-wrong';
    });
  }

  const button = (text, press, look = 'is-main') => {
    const made = document.createElement('button');
    made.type = 'button';
    made.className = `quiz-button ${look}`;
    made.textContent = text;
    made.addEventListener('click', () => {
      playSfx('select');
      press();
    });
    return made;
  };

  function showQuestion(at, { focus = false } = {}) {
    const question = questions[at];
    showBeads(at);
    body.innerHTML = `
      ${question.from || question.back ? `<p class="quiz-back">From ${question.from ? escapeHtml(question.from) : `lesson ${question.back}`}</p>` : ''}
      <p class="quiz-ask" tabindex="-1">${renderInline(question.ask)}</p>`;
    ASK[question.kind](body, question, (isRight, said = '') => {
      answers[at] = isRight;
      if (!isPractice) writeSaved(key, storage, answers);
      if (!isPractice) onAnswer(isRight, question.index ?? at);
      playSfx(isRight ? 'confirm' : 'crack');
      showBeads(at);
      kickerEl.textContent = `${kicker}, question ${at + 1} of ${total}`;
      const verdict = document.createElement('div');
      verdict.className = `quiz-verdict ${isRight ? 'is-right' : 'is-wrong'} ${said ? 'is-said' : ''}`;
      verdict.tabIndex = -1;
      verdict.innerHTML = `<p class="${said ? 'visually-hidden' : ''}"><strong>${isRight ? 'Right.' : 'Not quite.'}</strong> ${renderInline(said || question.why)}</p>`;
      const isLast = at === total - 1;
      body.append(verdict, button(isLast ? 'See how you did' : 'Next question', () => (isLast ? finish() : showQuestion(at + 1, { focus: true }))));
      verdict.focus({ preventScroll: true });
      body.lastElementChild.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    if (!focus) return;
    body.querySelector('.quiz-ask').focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }

  async function finish() {
    showResult();
    heading.focus({ preventScroll: true });
    if (isPractice) return;
    const right = answers.filter(Boolean).length;
    const note = await onDone({ right, total, rating: ratingFor(right, total), missed: questions.map((question, i) => question.index ?? i).filter((_, i) => !answers[i]) });
    const place = body.querySelector('.quiz-booked');
    if (note && place) place.textContent = note;
  }

  function showResult() {
    el.classList.add('is-done');
    showBeads(total);
    const right = answers.filter(Boolean).length;
    const missed = questions.filter((_, i) => !answers[i]);
    const words = right === total ? 'Every one of them.' : right / total >= 0.6 ? 'Most of it is there.' : 'Worth another read.';
    body.innerHTML = `
      <p class="quiz-score"><strong>${right} of ${total}</strong> ${words}</p>
      <p class="quiz-booked" role="status"></p>
      ${missed.length ? `<p class="quiz-hint">${missed.length === 1 ? 'This one comes' : 'These come'} back when you review:</p><ul class="quiz-missed">${missed.map(({ ask }) => `<li>${renderInline(ask)}</li>`).join('')}</ul>` : ''}`;
    if (next) body.append(button(next.text, next.press));
    if (canRepeat) {
      body.append(
        button(
          'Take it again',
          () => {
            isPractice = true;
            answers = [];
            el.classList.remove('is-done');
            showQuestion(0, { focus: true });
          },
          ''
        )
      );
    }
  }

  const started = answers.length;
  if (started >= total) showResult();
  else showQuestion(started);
}

/**
 * A lesson's questions, back for a review. `rate(rating, missed)` books the next one, and resolves to a sentence about it.
 * `answered(question, isRight)` hears each answer, with the question's name. `leave` moves on to the next card.
 */
export function mountReview(el, { path, lesson, playSfx, answered, rate, leave }) {
  mountQuiz(el, {
    title: lesson.title,
    kicker: 'From memory',
    questions: questionsForReview(lesson.quiz.questions, lesson.review),
    key: `review/${path}/${lesson.review?.due || ''}`,
    storage: sessionStorage,
    playSfx,
    onAnswer: (isRight, index) => answered(`${path}:${index}`, isRight),
    onDone: ({ rating, missed }) => rate(rating, missed),
    next: { text: 'Carry on', press: leave },
    canRepeat: false,
  });
}

/** A question in the middle of a lesson: one tap, no score, and the answer straight away. */
export function mountBet(el, raw) {
  const { questions } = parseQuiz(`# pick\n${raw}`);
  if (!questions.length) {
    el.remove();
    return;
  }
  const [question] = questions;
  el.innerHTML = `<p class="bet-kicker">Quick check</p><p class="quiz-ask">${renderInline(question.ask)}</p>`;
  askPick(el, question, (isRight, said) => {
    el.classList.add('is-settled');
    // The answers can't be pressed any more, so this is where the reading goes on from.
    const verdict = document.createElement('div');
    verdict.className = 'quiz-verdict is-said';
    verdict.tabIndex = -1;
    verdict.innerHTML = `<p class="visually-hidden"><strong>${isRight ? 'Right.' : 'Not quite.'}</strong> ${renderInline(said)}</p>`;
    el.append(verdict);
    verdict.focus({ preventScroll: true });
  });
}

/** Bring every quiz and bet in some rendered text to life. `forQuiz` gives the options for each quiz. */
export function mountQuestions(root, forQuiz) {
  for (const el of root.querySelectorAll('[data-bet]')) {
    mountBet(el, el.dataset.bet);
    el.removeAttribute('data-bet');
  }
  root.querySelectorAll('[data-quiz]').forEach((el, i) => {
    const quiz = parseQuiz(el.dataset.quiz);
    el.removeAttribute('data-quiz');
    if (quiz.questions.length) mountQuiz(el, { ...quiz, ...forQuiz(i) });
    else el.remove();
  });
}
