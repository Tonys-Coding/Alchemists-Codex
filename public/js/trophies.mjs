/**
 * The trophy shelf. Every trophy is for learning something, never for only showing up.
 * One that is earned goes into the journal and stays, whatever happens to the numbers later.
 */
import { addDays } from './review.mjs?v=1';
import { LAB_COUNT } from './sandboxes.mjs?v=25';
import { isShort } from './slate.mjs?v=9';

const AWAY = 14; // days without study that make coming back worth a trophy
const kindOf = (id) => id.slice(0, id.indexOf(':'));
const entriesOf = ({ journal }, kind) => journal.log.filter(({ id }) => kindOf(id) === kind);

/* ---------- How far along each one is: [what there is, what it takes] ---------- */

const course = (slug) => ({ topics }) => {
  const topic = topics.find((item) => item.slug === slug);
  return topic?.progress.total ? [topic.progress.completed, topic.progress.total] : [0, 1];
};
const shortCourses = (count) => ({ topics }) => [topics.filter((topic) => isShort(topic) && topic.progress.total && topic.progress.completed === topic.progress.total).length, count];
const subjects = (count) => ({ topics }) => [new Set(topics.filter((topic) => !isShort(topic) && topic.progress.completed).map((topic) => topic.category)).size, count];
const solid = (count) => (progress) => [progress.solid, count];
const entries = (kind, count, isGood = () => true) => (progress) => [entriesOf(progress, kind).filter(isGood).length, count];
const remembered = ({ xp }) => xp >= 15;

/** The longest time between two days of study. */
function longestBreak({ journal }) {
  const days = Object.keys(journal.days).filter((day) => journal.days[day].n > 0).sort();
  return days.some((day, i) => i > 0 && addDays(days[i - 1], AWAY) < day);
}

const SUBJECT_KINDS = ['lesson', 'review'];
/** The most subjects that were studied on one day. */
function mostSubjects({ journal }) {
  const byDay = {};
  for (const { id, on } of journal.log) {
    if (!on || !SUBJECT_KINDS.includes(kindOf(id))) continue;
    (byDay[on] ||= new Set()).add(id.slice(id.indexOf(':') + 1).split('/')[0]);
  }
  return Math.max(0, ...Object.values(byDay).map((set) => set.size));
}

/** How often the best-kept lesson was remembered. */
function mostRemembered(progress) {
  const counts = {};
  for (const { id } of entriesOf(progress, 'review').filter(remembered)) {
    const lesson = id.split(':')[1];
    counts[lesson] = (counts[lesson] || 0) + 1;
  }
  return Math.max(0, ...Object.values(counts));
}

/* ---------- The shelf ---------- */

/** `picture` names a subject or an icon. A secret one shows its name only once it is earned. */
export const TROPHIES = [
  { id: 'first-lesson', name: 'First lesson', picture: 'scroll', measure: entries('lesson', 1) },
  { id: 'modern-ai', name: 'All of Modern AI', picture: 'artificial-intelligence', measure: course('modern-ai-concepts') },
  { id: 'databases', name: 'All of Databases', picture: 'databases', measure: course('how-databases-work') },
  { id: 'encryption', name: 'All of Encryption', picture: 'security', measure: course('encryption') },
  { id: 'shipping', name: 'All of Shipping', picture: 'software-engineering', measure: course('shipping-code-safely') },
  { id: 'short-course', name: 'One short course', picture: 'short-courses', measure: shortCourses(1) },
  { id: 'short-courses', name: '5 short courses', picture: 'shelf', measure: shortCourses(5) },
  { id: 'subjects', name: '3 subjects started', picture: 'compass', measure: subjects(3) },
  { id: 'solid-10', name: '10 solid lessons', picture: 'gem-new', measure: solid(10) },
  { id: 'solid-25', name: '25 solid lessons', picture: 'gem-familiar', measure: solid(25) },
  { id: 'solid-50', name: '50 solid lessons', picture: 'gem-advanced', measure: solid(50) },
  { id: 'remembered-25', name: '25 reviews remembered', picture: 'books', measure: entries('review', 25, remembered) },
  { id: 'remembered-100', name: '100 reviews remembered', picture: 'capstone', measure: entries('review', 100, remembered) },
  { id: 'fixed-10', name: '10 mistakes fixed', picture: 'bolt', measure: entries('fix', 10) },
  { id: 'right-100', name: '100 questions right', picture: 'spark', measure: entries('answer', 100) },
  { id: 'labs-5', name: '5 labs finished', picture: 'flask', measure: entries('lab', 5) },
  { id: 'labs-20', name: '20 labs finished', picture: 'magnifier', measure: entries('lab', 20) },
  { id: 'labs-all', name: 'Every lab finished', picture: 'castle', measure: entries('lab', LAB_COUNT) },
  { id: 'notes-10', name: '10 notes written', picture: 'quill', measure: entries('note', 10) },
  { id: 'weeks-4', name: '4 weeks kept', picture: 'flame', measure: entries('week', 4) },
  { id: 'weeks-12', name: '12 weeks kept', picture: 'sun', measure: entries('week', 12) },
  { id: 'came-back', name: 'Came back after a break', picture: 'moon', isSecret: true, measure: (progress) => [Number(longestBreak(progress)), 1] },
  { id: 'three-in-a-day', name: '3 subjects in one day', picture: 'guild', isSecret: true, measure: (progress) => [mostSubjects(progress), 3] },
  { id: 'never-forgotten', name: 'One lesson remembered 4 times', picture: 'unlock', isSecret: true, measure: (progress) => [mostRemembered(progress), 4] },
];

/**
 * The whole shelf: earned ones first, the newest in front, then the others by how close they are, and the secrets last.
 * Each is { id, name, picture, isSecret, isEarned, on, have, need, share }.
 */
export function shelfOf(progress) {
  const earned = new Map(entriesOf(progress, 'trophy').map(({ id, on }, i) => [id.slice('trophy:'.length), { on, order: i }]));
  const items = TROPHIES.map(({ measure, isSecret = false, ...trophy }, place) => {
    const [have, need] = measure(progress);
    const entry = earned.get(trophy.id);
    return { ...trophy, isSecret, place, isEarned: Boolean(entry), on: entry?.on || '', order: entry?.order ?? -1, have: Math.min(have, need), need, share: Math.min(1, have / need) };
  });
  const rank = (item) => (item.isEarned ? 0 : item.isSecret ? 2 : 1);
  return items.sort((a, b) => rank(a) - rank(b) || b.on.localeCompare(a.on) || b.order - a.order || b.share - a.share || a.place - b.place);
}

/** The ones that have just been reached and aren't in the journal yet. */
export const reached = (progress) => shelfOf(progress).filter((item) => !item.isEarned && item.have >= item.need);
