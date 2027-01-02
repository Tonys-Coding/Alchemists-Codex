/** The Practice page and everything it leads to, and what the buttons there do. guild.mjs puts them with the rest. */
import { lessonKey, readJournal, recordMixed } from './journal.mjs?v=1';
import { getCompletedLabs } from './lab-log.mjs?v=3';
import { openForVisitors } from './lab-room.mjs?v=6';
import { button, plural } from './panels.mjs?v=1';
import { cardsPage, hallCounts, hallPage, inHallOrder, labsOf, nextWords, notice, practicePage, quizzesPage, reviewPage, wordLists, wordsOf, wordsPage } from './practice.mjs?v=1';
import { readProgress, topicsOf } from './progress.mjs?v=1';
import { findQuestion, mixedQuestions, oldMistakes } from './questions.mjs?v=1';
import { QUIZ_BANKS } from './quiz-banks.mjs?v=1';
import { buildReviewQueue, dayKey, describeDay, reviewAfterQuizMiss, reviewDay } from './review.mjs?v=1';
import { LAB_COUNT } from './sandboxes.mjs?v=25';
import { cardPath, recallCard } from './session.mjs?v=1';

const PRACTICE = '#/practice';
const MIXED = 5;
const MISTAKES = 10; // as many as one sitting asks
const QUIZ_PLACE = '<section class="gh-sheet gh-card"><div data-questions></div></section>';
const wayBack = button({ text: 'Back to practice', href: PRACTICE, act: 'up', isPrimary: true });
const names = (list) => `#${list.map(({ id }) => id).join()}`;

/**
 * `app` is described in guild.mjs, and `player` in player.mjs. `settle` brings the plan and the trophies up to date,
 * and `selfTests` has the text of the self-tests that hold an old mistake, once `findSelfTests` has run.
 */
export function makePracticePages(app, { player, settle, selfTests, findSelfTests }) {
  let card = null; // the lesson being reviewed
  let done = 0; // how many have been, since the learner came to the page
  let round = null; // the questions of the quiz on the page
  let courses = null; // the words of every course
  let search = '';

  const topics = () => topicsOf(app.state.workspace);
  const queueNow = () => buildReviewQueue(topics(), dayKey());
  const mistakesNow = () => oldMistakes(readJournal(), app.state.workspace, dayKey(), selfTests);
  const startAfresh = () => {
    card = null;
    done = 0;
    round = null;
    player.reset();
  };

  const finishMixed = () => {
    recordMixed();
    settle();
    return '';
  };

  const doors = () => inHallOrder(labsOf(topics()));

  /** Bring the numbers in the hall up to date after a lab. */
  function showCounts(root) {
    const { all, share, rows } = hallCounts(doors(), getCompletedLabs());
    root.querySelector('[data-hall-all]').textContent = all;
    root.querySelector('.gh-hall-count .gh-rod > i').style.inlineSize = `${share * 100}%`;
    root.querySelectorAll('[data-hall-row]').forEach((el, i) => (el.textContent = rows[i]));
  }

  /** Missing a question about a lesson that was done brings its review forward to tomorrow. */
  function bringBack({ topic, lesson }) {
    const today = dayKey();
    const day = lesson && reviewDay(lesson, today);
    if (!day || day <= today) return; // not done yet, or already among today's reviews
    const previous = lesson.review;
    lesson.review = reviewAfterQuizMiss(previous, today);
    app.saveReview(topic.category, topic.slug, lesson.number, lesson.review).catch((err) => {
      lesson.review = previous;
      app.showToast(err.message || 'Could not save your review');
    });
  }

  const pages = {
    practice: {
      load: async () => {
        await findSelfTests();
        const { journal, today, labs } = readProgress(app.state.workspace);
        const mistakes = mistakesNow().length;
        const html = practicePage({
          queue: queueNow(),
          mistakes,
          waiting: Math.max(0, Object.keys(journal.missed).length - mistakes),
          cards: topics().some((topic) => topic.lessons.some((lesson) => lesson.completed)),
          labs,
          labCount: LAB_COUNT,
          today,
        });
        return { title: 'Practice', up: '#/', html, isTab: true };
      },
    },

    /* Its address before it grew. */
    review: { load: () => ({ redirect: PRACTICE }) },

    reviews: {
      open: startAfresh,
      load: () => {
        const queue = queueNow();
        card ||= queue.due[0] || null;
        if (!card) {
          const words = [done ? `${plural(done, 'lesson')} reviewed.` : '', nextWords(queue, dayKey())].filter(Boolean).join(' ') || 'Finish a lesson and it comes back here the next day.';
          return { title: 'Reviews', up: PRACTICE, html: notice({ title: 'All caught up', text: words, isDone: done > 0, action: wayBack }) };
        }
        const isShown = player.isTurned(card);
        return { title: 'Reviews', up: PRACTICE, html: reviewPage(card, { done, all: done + queue.due.length, isShown }), signature: `${cardPath(card)} ${isShown} ${done}`, hasOwnTitle: true };
      },
      setUp: (root, host) => {
        if (!card) return;
        player.showCard(root, card, () => {
          card = null;
          done += 1;
          return host.redraw('h1');
        });
      },
    },

    cards: {
      load: () => ({ title: 'Review any lesson', up: PRACTICE, html: cardsPage(topics(), dayKey()) }),
    },

    /** One lesson out of that list. Its address ends with the lesson's own. */
    card: {
      open: startAfresh,
      load: (path) => {
        const [category, slug, number] = path.split('/');
        const topic = topics().find((item) => item.category === category && item.slug === slug);
        const lesson = topic?.lessons.find((item) => String(item.number) === number);
        if (!lesson) return { redirect: '#/cards' };
        card = { topic, lesson };
        const isShown = player.isTurned(card);
        return { title: lesson.title, up: '#/cards', html: recallCard(card, isShown), signature: `${path} ${isShown}` };
      },
      setUp: (root, host) => player.showCard(root, card, () => host.up('#/cards')),
    },

    mistakes: {
      open: startAfresh,
      load: async () => {
        await findSelfTests();
        round ||= mistakesNow().slice(0, MISTAKES);
        const isEmpty = !round.length;
        const waiting = Object.keys(readJournal().missed).length;
        const words = waiting ? `The ${waiting > 1 ? `${waiting} questions` : 'question'} you missed today can be fixed tomorrow, once the answer isn’t fresh any more.` : 'A question you get wrong waits here until you get it right on another day.';
        const html = isEmpty ? notice({ title: 'No mistakes to fix', text: words, isDone: !waiting, action: wayBack }) : QUIZ_PLACE;
        return { title: 'Mistakes to fix', up: PRACTICE, html, signature: isEmpty ? html : names(round) };
      },
      setUp: (root, host) => {
        const el = root.querySelector('[data-questions]');
        const leave = () => {
          round = null;
          return host.redraw('h1');
        };
        if (el) player.ask(el, round, { kicker: 'Once more', leave });
      },
    },

    mixed: {
      open: startAfresh,
      load: () => {
        round ||= mixedQuestions(app.state.workspace, MIXED);
        const html = round.length ? QUIZ_PLACE : notice({ title: 'No questions yet', text: 'They come with the lessons of a course.' });
        return { title: 'Mixed quiz', up: PRACTICE, html, signature: names(round) };
      },
      setUp: (root, host) => {
        const el = root.querySelector('[data-questions]');
        const leave = () => {
          round = null;
          return host.redraw('h1');
        };
        if (el) player.ask(el, round, { kicker: 'From all your courses', leave, onDone: finishMixed });
      },
    },

    quiz: {
      open: startAfresh,
      load: (id) => {
        if (!id) return { title: 'Quick quizzes', up: PRACTICE, below: 'A question earns 5 XP the first time you get it right.', html: quizzesPage() };
        const bank = QUIZ_BANKS[id];
        if (!bank) return { redirect: '#/quiz' };
        round = bank.questions.map((_, i) => ({ ...findQuestion(app.state.workspace, `quick/${id}:${i}`), from: '' }));
        return { title: bank.title, up: '#/quiz', html: QUIZ_PLACE, signature: id };
      },
      setUp: (root, host) => {
        const el = root.querySelector('[data-questions]');
        if (!el) return;
        const missed = new Set();
        player.ask(el, round, {
          kicker: 'Quick quiz',
          canRepeat: true,
          leave: () => host.up('#/quiz'),
          onAnswer: (question, isRight) => {
            if (isRight) return;
            bringBack(question);
            if (question.lesson?.review) missed.add(question.lesson);
          },
          onDone: () => {
            const words = [...missed].map((lesson) => `“${lesson.title}” comes back for review ${describeDay(lesson.review.due, dayKey())}.`);
            missed.clear();
            return words.join(' ');
          },
        });
      },
    },

    labs: {
      hasRooms: true,
      load: () => {
        const labs = doors();
        return { title: 'Labs', up: PRACTICE, html: hallPage(labs, getCompletedLabs()), signature: labs.map(({ name }) => name).join(), isWide: true };
      },
      setUp: (root, host) => {
        app.mountLabs(root);
        openForVisitors(root, { hrefOf: (index) => `#/labs/lab/${index + 1}`, leave: host.leaveLab, exit: 'Labs', back: 'Back to the labs' });
        // A dialog's close event doesn't bubble, but it can be caught on the way down.
        root.querySelector('.gh-hall')?.closest('.gh-page, .ph-screen').addEventListener('close', () => showCounts(root), true);
      },
    },

    words: {
      load: async () => {
        courses = wordsOf(await app.getDetails());
        return { title: 'Word list', up: PRACTICE, below: 'Say what a word means, then open it to check.', html: wordsPage(courses, search), signature: 'words', isWide: true };
      },
      setUp: (root) => {
        root.querySelector('#gh-word-search')?.addEventListener('input', (event) => {
          search = event.target.value;
          root.querySelector('[data-words]').innerHTML = wordLists(courses, search);
        });
      },
    },
  };

  for (const page of Object.values(pages)) page.tab = 'practice';
  /** The lesson that lab number `index` of the hall belongs to, by its name in the journal. */
  const lessonOfLab = (index) => {
    const lab = doors()[index];
    return lab ? lessonKey(lab.topic.category, lab.topic.slug, lab.lesson ? lab.lesson.number : lab.file) : '';
  };

  return { pages, finishMixed, lessonOfLab };
}
