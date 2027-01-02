/** What puts a lesson to remember, or a quiz with questions from several lessons, on a page. Today's plan and practice share it. */
import { mountQuiz, mountReview } from './quiz.mjs?v=14';
import { cardPath } from './session.mjs?v=1';

/** Answers that only matter while their quiz is on the page. */
const forNow = () => {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
};

/** `app` is described in guild.mjs. */
export function makePlayer(app) {
  let turned = ''; // the lesson whose card shows its answer
  let now = null; // { card, leave } of the card on the page

  return {
    reset: () => {
      turned = '';
    },
    isTurned: (card) => turned === cardPath(card),

    /** Bring the card in `root` to life. `leave` is what happens once it has been rated. */
    showCard(root, card, leave) {
      const { topic, lesson } = card;
      now = {
        card,
        leave: () => {
          turned = '';
          return leave();
        },
      };
      const el = root.querySelector('[data-review]');
      if (!el) return;
      mountReview(el, {
        path: cardPath(card),
        lesson,
        playSfx: app.playSfx,
        answered: app.answered,
        rate: (rating, missed) => app.rateLesson(topic.category, topic.slug, lesson, rating, missed),
        leave: now.leave,
      });
    },

    /** Ask questions, each { id, question, from }, as one quiz. `onDone` may return words for its last page. */
    ask(el, questions, { kicker, leave, onAnswer = () => {}, onDone = () => '', canRepeat = false }) {
      let earned = 0;
      mountQuiz(el, {
        kicker,
        questions: questions.map(({ question, from }, index) => ({ ...question, back: 0, from, index })),
        key: 'now',
        storage: forNow(),
        playSfx: app.playSfx,
        onAnswer: (isRight, index) => {
          earned += app.answered(questions[index].id, isRight);
          onAnswer(questions[index], isRight);
        },
        onDone: async (result) => {
          const words = await onDone(result);
          const xp = earned;
          earned = 0; // another round counts anew
          return [words, xp ? `Right answers earned ${xp} XP.` : ''].filter(Boolean).join(' ');
        },
        next: { text: 'Carry on', press: leave },
        canRepeat,
      });
    },

    actions: {
      'turn-card': (el, host) => {
        app.playSfx('scroll');
        turned = cardPath(now.card);
        return host.redraw('.gh-answer');
      },
      'rate-card': async (el) => {
        const { card, leave } = now;
        if (await app.rateLesson(card.topic.category, card.topic.slug, card.lesson, el.dataset.recallRating)) await leave();
      },
    },
  };
}
