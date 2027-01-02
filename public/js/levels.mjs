/** What earns XP, what each level costs, and what a level brings. Every number the app shows about XP starts here. */

export const XP = {
  lesson: 50,
  shortLesson: 30,
  lab: 40,
  answer: 5, // a quiz question, answered right the first time
  remembered: 15, // a lesson that was due, remembered
  tried: 10, // a lesson that was due, missed
  fix: 10, // a question missed on an earlier day, answered right
  plan: 20,
  week: 50,
  note: 0, // worth writing down, but nothing to play for
};

export const RANKS = [
  { name: 'Apprentice', level: 1 },
  { name: 'Scribe', level: 5 },
  { name: 'Artificer', level: 12 },
  { name: 'Arcanist', level: 20 },
  { name: 'Grand Alchemist', level: 30 },
];

/** What appears in the room, by the level that brings it. */
export const UNLOCKS = {
  3: { thing: 'a lantern', text: 'A lantern goes up by the window.' },
  5: { thing: 'a rug', text: 'A rug covers the floor.' },
  8: { thing: 'a writing table', text: 'You get a writing table.' },
  12: { thing: 'the guild banner', text: 'The guild banner hangs over the fire.' },
  14: { thing: 'a cat', text: 'A cat moves in. It sleeps in front of your fire.' },
  17: { thing: 'an armchair', text: 'An armchair stands by the books.' },
  20: { thing: 'a bubbling flask', text: 'Something bubbles on the table.' },
  25: { thing: 'stained glass', text: 'The window gets stained glass.' },
  30: { thing: 'a chandelier', text: 'A chandelier lights the room.' },
};

/** The XP it takes to get from this level to the next. Each level costs a little more than the last. */
export const costOf = (level) => 100 + 40 * (level - 1);

/** All the XP it takes to reach a level. */
export const totalFor = (level) => 100 * (level - 1) + 20 * (level - 1) * (level - 2);

export function levelAt(xp) {
  let level = 1;
  while (xp >= totalFor(level + 1)) level += 1;
  return level;
}

export const rankAt = (level) => RANKS.findLast((rank) => level >= rank.level);

/** Where this much XP puts the learner. There is always a next level, and a next rank until the last one. */
export function standingAt(xp) {
  const level = levelAt(xp);
  const into = xp - totalFor(level);
  const need = costOf(level);
  const nextUnlock = Object.keys(UNLOCKS).map(Number).find((at) => at > level) || null;
  return {
    xp,
    level,
    rank: rankAt(level).name,
    into,
    need,
    share: into / need,
    nextRank: RANKS.find((rank) => rank.level > level) || null,
    nextUnlock: nextUnlock && { level: nextUnlock, ...UNLOCKS[nextUnlock] },
  };
}

/** What a climb from one level to another brought: every new thing for the room, and the new rank if there is one. */
export function changesBetween(before, after) {
  const things = Object.entries(UNLOCKS).filter(([level]) => level > before && level <= after).map(([level, unlock]) => ({ level: Number(level), ...unlock }));
  const rank = rankAt(after).name === rankAt(before).name ? null : rankAt(after).name;
  return { level: after > before ? after : null, rank, things };
}
