/** Questions by name. The journal remembers a question as "<lesson>:<place>", and this finds the question again. */
import { findUpNext } from './next-lesson.mjs?v=1';
import { QUIZ_BANKS, findQuizLesson } from './quiz-banks.mjs?v=1';
import { findQuiz } from './quiz-text.mjs?v=1';

const split = (id) => {
  const at = id.lastIndexOf(':');
  return [id.slice(0, at), Number(id.slice(at + 1))];
};

const findLesson = (workspace, path) => {
  const [category, slug, number] = path.split('/');
  const topic = workspace.categories.flatMap((item) => item.topics).find((item) => item.category === category && item.slug === slug);
  return { topic, lesson: topic?.lessons.find((item) => String(item.number) === number) };
};

/** A question from a quick quiz, in the form that lessons have them. */
const fromBank = ({ question, options, correctIndex, explanation }) => ({
  kind: 'pick',
  ask: question,
  options: options.map((text, i) => ({ text, isRight: i === correctIndex, why: i === correctIndex ? explanation : '' })),
  why: explanation,
});

/**
 * The question with this name, as { id, question, topic, lesson, from }, or null if it isn't in the library any more.
 * `pages` holds the text of pages with a quiz of their own, such as a self-test, by "category/slug/path".
 */
export function findQuestion(workspace, id, pages = {}) {
  const [path, place] = split(id);
  if (path.startsWith('quick/')) {
    const bank = QUIZ_BANKS[path.slice(6)];
    const item = bank?.questions[place];
    if (!item) return null;
    const lesson = findQuizLesson(workspace, bank, item);
    const topic = workspace.categories.flatMap((category) => category.topics).find((one) => one.category === bank.category && one.slug === bank.topicSlug);
    return { id, question: fromBank(item), topic, lesson, from: lesson?.title || bank.title };
  }
  const { topic, lesson } = findLesson(workspace, path);
  if (lesson) {
    const question = lesson.quiz?.questions[place];
    return question ? { id, question, topic, lesson, from: lesson.title } : null;
  }
  const question = pages[path] && findQuiz(pages[path]).questions[place];
  return question ? { id, question, topic, lesson: null, from: topic?.title || 'Self-test' } : null;
}

/** Questions missed before `today` that can still be asked, the oldest first. Ones already tried today wait for tomorrow. */
export function oldMistakes(journal, workspace, today, pages) {
  const tried = new Set(journal.days[today]?.again || []);
  return Object.entries(journal.missed)
    .filter(([id, day]) => day < today && !tried.has(id))
    .sort(([, a], [, b]) => a.localeCompare(b))
    .map(([id]) => findQuestion(workspace, id, pages))
    .filter(Boolean);
}

/**
 * Questions from all over: from lessons that are done, a different lesson for each where that can be.
 * Someone who hasn't finished any gets them from the course they would start with.
 */
export function mixedQuestions(workspace, count, random = Math.random) {
  const all = workspace.categories.flatMap((category) => category.topics).flatMap((topic) => topic.lessons.map((lesson) => ({ topic, lesson })));
  const withQuiz = all.filter(({ lesson }) => lesson.quiz?.questions.length);
  const done = withQuiz.filter(({ lesson }) => lesson.completed);
  const first = findUpNext(workspace)?.topic;
  const from = done.length ? done : withQuiz.filter(({ topic }) => topic === first);
  const mix = (items) => items.map((item) => [random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  const ids = mix(from).map(({ topic, lesson }) => mix(lesson.quiz.questions.map((_, i) => `${topic.category}/${topic.slug}/${lesson.number}:${i}`)));
  const picked = [];
  for (let round = 0; picked.length < count && ids.some((list) => list[round]); round += 1) picked.push(...ids.map((list) => list[round]).filter(Boolean));
  return picked.slice(0, count).map((id) => findQuestion(workspace, id));
}
