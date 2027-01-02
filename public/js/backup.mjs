/**
 * A backup is one file with everything the learner has done: finished lessons, reviews, notes, and the journal.
 * Loading one adds what it holds to what is here. Nothing here is ever lost, so the same file can be loaded twice,
 * and a phone's file can be loaded on a computer.
 */
import { mergeJournals, readJournal, saveJournal, tidyJournal } from './journal.mjs?v=1';
import { PROFILE_KEY, readProfile, saveProfile } from './profile.mjs?v=1';
import { isReview } from './review.mjs?v=1';
import { readStore, writeStore } from './store.mjs?v=1';

const APP = 'alchemists-codex';
const LABS_KEY = 'codex-labs-done';
const SAVED_ON_KEY = 'codex-backup-saved';
/** Settings and markings that are only brought over where this device has none of its own. */
const EXTRAS = /^(color-scheme$|codex-(sfx|type-scale|topbar-locked|roadmap-pins|parts-folded|last-visited)$|codex-(highlights|scroll-quiz):)/;

const nameOf = (topic) => `${topic.category}/${topic.slug}`;

function readExtras() {
  const extras = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (EXTRAS.test(key)) extras[key] = localStorage.getItem(key);
  }
  return extras;
}

/** What goes in the file. `details` are the full courses, and `custom` is what the learner added in this browser. */
export function makeBackup(details, custom, now = new Date()) {
  const courses = {};
  for (const topic of details) {
    const { notes } = topic;
    const course = {
      done: topic.lessons.filter((lesson) => lesson.completed).map((lesson) => lesson.number),
      reviews: Object.fromEntries(topic.lessons.filter((lesson) => lesson.review).map((lesson) => [lesson.number, lesson.review])),
      notes: Object.fromEntries(Object.entries(notes?.lessons || {}).filter(([, note]) => note?.answer?.trim()).map(([number, note]) => [number, note.answer])),
      selfTest: notes?.selfTest || '',
    };
    if (course.done.length || Object.keys(course.reviews).length || Object.keys(course.notes).length || course.selfTest.trim()) courses[nameOf(topic)] = course;
  }
  return {
    app: APP,
    version: 1,
    savedAt: now.toISOString(),
    profile: readProfile(),
    journal: readJournal(),
    labs: readStore(LABS_KEY, []),
    courses,
    custom,
    extras: readExtras(),
  };
}

/** Read a backup file's text. Throws a plain sentence if it isn't one. */
export function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t a backup from the Codex.');
  }
  if (backup?.app !== APP || !backup.courses || typeof backup.courses !== 'object') throw new Error('That file isn’t a backup from the Codex.');
  if (backup.version > 1) throw new Error('That backup is from a newer version of the Codex. Update this one first.');
  return backup;
}

/** Of two reviews of a lesson, the one that says more: the last one given, or else the one further along. */
function laterReview(here, there) {
  if (!here) return there;
  if (!isReview(there)) return here;
  const order = (review) => `${review.ratedOn || ''}/${review.step}/${review.due}`;
  return order(there) > order(here) ? there : here;
}

/** Two versions of a note. Both are kept unless one already has the other in it. */
export function joinNotes(here, there) {
  const [mine, other] = [here.trim(), String(there || '').trim()];
  if (!other || mine.includes(other)) return here;
  if (!mine || other.includes(mine)) return other;
  return `${mine}\n\nFrom the backup:\n${other}`;
}

/**
 * Add a backup to what is here. `save` writes to the library: { status, review, note, selfTest, custom }.
 * Resolves to how much of it was new: { lessons, notes, labs, xp }.
 */
export async function restoreBackup(backup, details, save) {
  const added = { lessons: 0, notes: 0, labs: 0, xp: 0 };
  await save.custom(backup.custom || {});

  const here = new Map(details.map((topic) => [nameOf(topic), topic]));
  for (const [name, course] of Object.entries(backup.courses)) {
    const topic = here.get(name);
    if (!topic) continue;
    const { category, slug } = topic;
    for (const lesson of topic.lessons) {
      const review = course.reviews?.[lesson.number];
      const next = isReview(review) ? laterReview(lesson.review, review) : lesson.review;
      if (next && next !== lesson.review) await save.review(category, slug, lesson.number, next);
      if (course.done?.includes(lesson.number) && !lesson.completed) {
        await save.status(category, slug, lesson.number, true);
        added.lessons += 1;
      }
      const mine = topic.notes?.lessons?.[lesson.number]?.answer || '';
      const note = joinNotes(mine, course.notes?.[lesson.number]);
      if (note !== mine) {
        await save.note(category, slug, { lessonNumber: lesson.number, answer: note });
        added.notes += 1;
      }
    }
    const selfTest = joinNotes(topic.notes?.selfTest || '', course.selfTest);
    if (selfTest !== (topic.notes?.selfTest || '')) await save.note(category, slug, { selfTestNote: selfTest });
  }

  const labs = readStore(LABS_KEY, []);
  const allLabs = [...new Set([...labs, ...(Array.isArray(backup.labs) ? backup.labs.filter((id) => typeof id === 'string') : [])])];
  added.labs = allLabs.length - labs.length;
  writeStore(LABS_KEY, allLabs);

  const journal = readJournal();
  const merged = mergeJournals(journal, tidyJournal(backup.journal));
  const sum = ({ log }) => log.reduce((total, entry) => total + entry.xp, 0);
  added.xp = sum(merged) - sum(journal);
  saveJournal(merged);

  // A name or a goal chosen here stays. Someone who hasn't chosen yet gets the one in the file.
  if (!readStore(PROFILE_KEY)?.welcomed && backup.profile) saveProfile(backup.profile);
  for (const [key, value] of Object.entries(backup.extras || {})) {
    if (EXTRAS.test(key) && typeof value === 'string' && localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }
  return added;
}

/* ---------- The file itself ---------- */

const fileName = (now) => `codex-backup-${now.toISOString().slice(0, 10)}.json`;

/** Hand the file to the learner: the share sheet where a phone has one that takes it, and a download anywhere else. */
export async function handOver(blob, name, { share = false } = {}) {
  const file = new File([blob], name, { type: blob.type });
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled';
      // This browser changed its mind about sharing, so download instead.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return 'downloaded';
}

export async function saveBackupFile(backup, options) {
  const now = new Date(backup.savedAt);
  const how = await handOver(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }), fileName(now), options);
  if (how !== 'cancelled') writeStore(SAVED_ON_KEY, backup.savedAt);
  return how;
}

/** When the last backup was saved on this device, as a date, or null. */
export function lastBackup() {
  const savedAt = readStore(SAVED_ON_KEY);
  return savedAt ? new Date(savedAt) : null;
}

/** Let the learner pick a file. Resolves to its text, or to null if they change their mind. */
export function pickFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.addEventListener('change', async () => {
      resolve(input.files[0] ? await input.files[0].text() : null);
      input.remove();
    });
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}
