/** Courses that have a shape of their own. Everything that shows such a course asks here, so each shape stays in its own file. */
import { cabinet, drawerOf, indexCard, openDrawer } from './cabinet.mjs?v=1';
import { lockArt, lockCard, lockOf, lockWall } from './locks.mjs?v=3';

export { numberStops } from './locks.mjs?v=3';

/** The course's front page. `linkTo` turns { lesson } or { filePath } into the attributes of a link. */
export const courseFront = (detail, linkTo) => (detail.form.kind === 'cabinet' ? cabinet : lockWall)(detail, linkTo);

/** What a lesson shows above its title. Nothing, in a course without a shape of its own. */
export const lessonCard = (detail, lesson) => indexCard(detail, lesson) || lockCard(detail, lesson);

/** For the moment a lesson is finished: its main idea, and something to see. */
export function lessonEnd(detail, lesson) {
  const drawer = drawerOf(detail, lesson);
  if (drawer) return { takeaway: drawer.takeaway, art: openDrawer(drawer.art) };
  const lock = lockOf(detail, lesson);
  return lock && { takeaway: lock.takeaway, art: `<span class="lock-falls">${lockArt(lock.art, true)}</span>` };
}

/** One sentence on how the course works, for the page beside its lessons. */
export const howItWorks = (detail) =>
  detail.form.kind === 'cabinet'
    ? 'Read a scroll, try its lab where it has one, then take the quiz at the end. Stamp the seal and its drawer opens.'
    : 'Read a scroll, step through its door, then take the quiz at the end. Stamp the seal and its lock swings open.';
