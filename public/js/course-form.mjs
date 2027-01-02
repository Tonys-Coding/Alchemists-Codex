/** Courses that have a shape of their own. Everything that shows such a course asks here, so each shape stays in its own file. */
import { cabinet, drawerOf, indexCard, openDrawer } from './cabinet.mjs?v=4';
import { chartSlip, seaChart, shipArrives, stopOf } from './chart.mjs?v=2';
import { clockwork, namePlate, wheelOf, wheelTurns } from './clockwork.mjs?v=3';
import { lockArt, lockCard, lockOf, lockWall } from './locks.mjs?v=6';
import { slateEntry, slateFront, slateNote, slateTicked } from './slate.mjs?v=9';

export { numberStops } from './locks.mjs?v=6';

/**
 * For each shape: the course's front page, the card above a lesson, what the course says about a lesson,
 * something to see when it is finished, and one sentence on how it all works.
 */
const SHAPES = {
  locks: {
    front: lockWall,
    card: lockCard,
    entryOf: lockOf,
    finish: (art) => `<span class="lock-falls">${lockArt(art, true)}</span>`,
    how: 'Read a scroll, step through its door, then take the quiz at the end. Stamp the seal and its lock swings open.',
  },
  cabinet: {
    front: cabinet,
    card: indexCard,
    entryOf: drawerOf,
    finish: openDrawer,
    how: 'Read a scroll, try its lab where it has one, then take the quiz at the end. Stamp the seal and its drawer opens.',
  },
  clockwork: {
    front: clockwork,
    card: namePlate,
    entryOf: wheelOf,
    finish: wheelTurns,
    how: 'Read a scroll, try its lab where it has one, then take the quiz at the end. Stamp the seal and its wheel starts to turn.',
  },
  chart: {
    front: seaChart,
    card: chartSlip,
    entryOf: stopOf,
    finish: shipArrives,
    how: 'Read a scroll, try its lab where it has one, then take the quiz at the end. Stamp the seal and your ship sails on.',
  },
  slate: {
    front: slateFront,
    card: slateNote,
    entryOf: slateEntry,
    finish: slateTicked,
    how: 'A few short lessons for one sitting, with one lab at most. Take the quiz at the end of each, and it gets a tick on the slate.',
  },
};
const shapeOf = (detail) => SHAPES[detail.form?.kind];

/** `linkTo` turns { lesson } or { filePath } into the attributes of a link. `head` goes above the front page, or onto it if it is a slate. */
export const courseFront = (detail, linkTo, head = '') =>
  detail.form.kind === 'slate' ? slateFront(detail, linkTo, head) : head + shapeOf(detail).front(detail, linkTo);

/** What a lesson shows above its title. Nothing, in a course without a shape of its own. */
export const lessonCard = (detail, lesson) => shapeOf(detail)?.card(detail, lesson) || '';

/** For the moment a lesson is finished: its main idea, and something to see. */
export function lessonEnd(detail, lesson) {
  const shape = shapeOf(detail);
  const entry = shape?.entryOf(detail, lesson);
  return entry ? { takeaway: entry.takeaway, art: shape.finish(entry.art) } : null;
}

/** One sentence on how the course works, for the page beside its lessons. */
export const howItWorks = (detail) => shapeOf(detail).how;
