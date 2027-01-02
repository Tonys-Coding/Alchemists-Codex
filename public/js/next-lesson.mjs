/** The lesson to carry on with. */
import { readProfile } from './profile.mjs?v=1';
import { readStore, writeStore } from './store.mjs?v=1';

const LAST_VISITED_KEY = 'codex-last-visited';

export function saveLastVisited(category, topic, lessonNumber = null, view = 'lesson') {
  if (!category || !topic) return;
  writeStore(LAST_VISITED_KEY, { category, topic, lessonNumber, view, visitedAt: new Date().toISOString() });
}

export const getLastVisited = () => readStore(LAST_VISITED_KEY);

const allTopics = (workspace) => (workspace.categories || []).flatMap((category) => category.topics || []);
export const isStarted = (topic) => topic.progress.completed > 0;

/** The next lesson of a course that isn't done yet, after this one if there is one. */
export function nextLesson(topic, after = 0) {
  const open = topic.lessons.filter((lesson) => lesson.hasContent && !lesson.completed);
  return open.find((lesson) => lesson.number > after) || open[0] || null;
}

export function resolveContinueTarget(workspace) {
  const topics = allTopics(workspace);
  if (!topics.length) return null;

  const saved = getLastVisited();
  let topic = saved
    ? topics.find((t) => t.category === saved.category && t.slug === saved.topic)
    : null;
  if (!topic) topic = topics[0];

  let lesson = null;
  if (saved && saved.category === topic.category && saved.topic === topic.slug && saved.lessonNumber) {
    lesson = topic.lessons.find((l) => l.number === saved.lessonNumber) || null;
  }
  if (!lesson) {
    lesson = topic.lessons.find((l) => l.hasContent && !l.completed) || topic.lessons.find((l) => l.hasContent) || topic.lessons[0] || null;
  }

  return {
    topic,
    lesson,
    isResumed: Boolean(saved && saved.category === topic.category && saved.topic === topic.slug),
  };
}

/**
 * The lesson to carry on with: the one last open, or the next one that isn't done yet.
 * Someone who hasn't started anything begins in one of their `interests`.
 */
export function findUpNext(workspace, interests = readProfile().interests) {
  const topics = allTopics(workspace);
  const last = resolveContinueTarget(workspace);
  if (last?.isResumed && last.lesson && !last.lesson.completed) return last;
  const wanted = topics.filter((topic) => interests.includes(`${topic.category}/${topic.slug}`));
  const inOrder = [last?.isResumed && last.topic, ...topics.filter(isStarted), ...wanted, ...topics].filter(Boolean);
  const topic = inOrder.find((candidate) => nextLesson(candidate));
  return topic ? { topic, lesson: nextLesson(topic, last?.isResumed && topic === last.topic ? last.lesson?.number : 0) } : null;
}
