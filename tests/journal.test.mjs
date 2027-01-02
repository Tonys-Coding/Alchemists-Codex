import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  JOURNAL_KEY, addMinutes, mergeJournals, mondayOf, readJournal, recordAnswer, recordLab, recordLesson, recordNote, recordPlan,
  recordReview, syncJournal, takeBackLesson, tidyJournal, xpOf,
} from '../public/js/journal.mjs';
import { RANKS, UNLOCKS, changesBetween, costOf, levelAt, rankAt, standingAt, totalFor } from '../public/js/levels.mjs';
import { extraWords, ownXp, xpWords } from '../public/js/panels.mjs';
import { readProfile, saveProfile } from '../public/js/profile.mjs';
import { useStorage } from './storage.mjs';

const at = (day, time = '10:30') => new Date(`${day}T${time}:00`);
const MONDAY = '2026-12-21';
const day = (n) => `2026-12-${21 + n}`;

const lesson = (number, extra = {}) => ({ number, title: `Lesson ${number}`, hasContent: true, completed: false, savedAnswer: '', review: null, ...extra });
const library = (lessons, { category = 'security', slug = 'encryption', stats = {}, recentNotes = [] } = {}) => ({
  categories: [{ slug: category, topics: [{ category, slug, title: 'Encryption', lessons }] }],
  stats: { completedLessons: lessons.filter((item) => item.completed).length, totalNotes: lessons.filter((item) => item.savedAnswer).length, ...stats },
  recentNotes,
});
const ids = (journal = readJournal()) => journal.log.map((entry) => entry.id);
const total = () => xpOf(readJournal());

beforeEach(() => useStorage());

describe('levels', () => {
  test('each level costs more than the last, and the totals add up', () => {
    let sum = 0;
    for (let level = 1; level < 60; level += 1) {
      assert.equal(totalFor(level), sum);
      assert.equal(levelAt(sum), level);
      if (sum) assert.equal(levelAt(sum - 1), level - 1);
      assert.ok(costOf(level + 1) > costOf(level));
      sum += costOf(level);
    }
  });

  test('a standing says how far it is to the next level, rank, and thing for the room', () => {
    const start = standingAt(0);
    assert.deepEqual([start.level, start.rank, start.into, start.need, start.share], [1, 'Apprentice', 0, 100, 0]);
    assert.equal(start.nextRank.name, 'Scribe');
    assert.equal(start.nextUnlock.level, 3);
    const last = standingAt(totalFor(30));
    assert.deepEqual([last.rank, last.nextRank, last.nextUnlock], ['Grand Alchemist', null, null]);
    assert.ok(last.need > 0);
  });

  test('every rank starts on a level that brings something, apart from the first', () => {
    for (const { name, level } of RANKS.slice(1)) {
      assert.ok(UNLOCKS[level], `${name} brings nothing`);
      assert.equal(rankAt(level).name, name);
      assert.notEqual(rankAt(level - 1).name, name);
    }
  });

  test('a climb over several levels brings everything on the way', () => {
    assert.deepEqual(changesBetween(4, 4), { level: null, rank: null, things: [] });
    const climb = changesBetween(2, 5);
    assert.deepEqual([climb.level, climb.rank, climb.things.map((thing) => thing.level)], [5, 'Scribe', [3, 5]]);
  });
});

describe('writing things down', () => {
  test('each thing counts once, and short lessons count less', () => {
    assert.equal(recordLesson('security', 'encryption', 3, at(MONDAY)).xp, 50);
    assert.equal(recordLesson('security', 'encryption', 3, at(day(1))).xp, 0);
    assert.equal(recordLesson('short-courses', 'chromium', 1, at(MONDAY)).xp, 30);
    assert.equal(recordLab('crypto-tls-handshake', at(MONDAY)).xp, 40);
    assert.equal(recordLab('crypto-tls-handshake', at(MONDAY)).xp, 0);
    assert.equal(recordNote('security/encryption/3', at(MONDAY)).xp, 0);
    assert.equal(recordPlan(at(MONDAY)).xp, 20);
    assert.equal(recordPlan(at(MONDAY)).xp, 0);
    assert.equal(total(), 140);
    assert.equal(readJournal().log[0].at, '10:30');
  });

  test('doing something again earns nothing but still lights the candle', () => {
    recordLab('a-lab', at(MONDAY));
    recordLab('a-lab', at(day(1)));
    assert.deepEqual(Object.keys(readJournal().days), [MONDAY, day(1)]);
  });

  test('finishing, reopening, and finishing again on one day pays once', () => {
    recordLesson('security', 'encryption', 1, at(MONDAY));
    takeBackLesson('security', 'encryption', 1, at(MONDAY));
    assert.equal(total(), 0);
    assert.equal(recordLesson('security', 'encryption', 1, at(MONDAY)).xp, 50);
    assert.equal(total(), 50);
  });

  test('a lesson reopened on a later day stays earned', () => {
    recordLesson('security', 'encryption', 1, at(MONDAY));
    takeBackLesson('security', 'encryption', 1, at(day(1)));
    assert.equal(total(), 50);
    assert.equal(recordLesson('security', 'encryption', 1, at(day(1))).xp, 0);
  });

  test('a right answer pays the first time only', () => {
    assert.equal(recordAnswer('q:1', true, at(MONDAY)).xp, 5);
    assert.equal(recordAnswer('q:1', true, at(MONDAY)).xp, 0);
    assert.deepEqual(readJournal().quiz, { asked: 2, right: 2 });
  });

  test('a mistake waits to be fixed, and fixing it on a later day pays more, once', () => {
    assert.equal(recordAnswer('q:1', false, at(MONDAY)).xp, 0);
    assert.deepEqual(readJournal().missed, { 'q:1': MONDAY });
    recordAnswer('q:1', false, at(day(1)));
    assert.deepEqual(readJournal().missed, { 'q:1': MONDAY }, 'it keeps the day it was first missed');
    assert.equal(recordAnswer('q:1', true, at(day(2))).xp, 10);
    assert.deepEqual(readJournal().missed, {});
    assert.equal(recordAnswer('q:1', true, at(day(3))).gains.some(({ id }) => id.startsWith('answer')), false);
  });

  test('missing a question and putting it right the same day is no way to earn more', () => {
    recordAnswer('q:1', false, at(MONDAY));
    assert.equal(recordAnswer('q:1', true, at(MONDAY)).xp, 0);
  });

  test('only a review that was due pays, once a day', () => {
    const key = 'security/encryption/1';
    assert.equal(recordReview(key, { rating: 'solid', wasDue: false }, at(MONDAY)).xp, 0);
    assert.equal(recordReview(key, { rating: 'solid', wasDue: true }, at(MONDAY)).xp, 15);
    assert.equal(recordReview(key, { rating: 'missed', wasDue: true }, at(MONDAY)).xp, 0);
    assert.equal(recordReview(key, { rating: 'missed', wasDue: true }, at(day(1))).xp, 10);
  });

  test('reading time adds up but lights no candle', () => {
    addMinutes(1.5, 'security/encryption/1', at(MONDAY));
    addMinutes(2, 'security/encryption/1', at(MONDAY));
    assert.deepEqual(readJournal().days[MONDAY], { n: 0, min: 3.5, read: { 'security/encryption/1': 3.5 } });
  });
});

describe('the week', () => {
  test('starts on Monday, also across a year', () => {
    assert.equal(mondayOf('2026-12-27'), MONDAY);
    assert.equal(mondayOf(MONDAY), MONDAY);
    assert.equal(mondayOf('2027-01-01'), '2026-12-28');
  });

  test('is kept once, on the day that reaches the goal, whichever days those are', () => {
    saveProfile({ goal: 3 });
    assert.equal(recordLab('a', at(day(0))).xp, 40);
    assert.equal(recordLab('b', at(day(2))).xp, 40);
    const third = recordLab('c', at(day(6)));
    assert.equal(third.xp, 90);
    assert.equal(ownXp(third), 40);
    assert.equal(xpWords(third), ' (+40 XP)');
    assert.match(extraWords(third), /^You kept the week \(\+50 XP\)\./);
    assert.equal(recordLab('d', at(day(6))).xp, 40);
    assert.equal(recordLab('e', at('2026-12-28')).xp, 40, 'a new week starts from nothing');
  });

  test('stays kept when the goal goes up', () => {
    saveProfile({ goal: 2 });
    recordLab('a', at(day(0)));
    recordLab('b', at(day(1)));
    saveProfile({ goal: 7 });
    recordLab('c', at(day(2)));
    assert.ok(ids().includes(`week:${MONDAY}`));
  });
});

test('a new level is announced with what it brings, and a small step says nothing', () => {
  assert.equal(extraWords({ gains: [], before: 10, after: 20 }), '');
  assert.equal(extraWords({ gains: [], before: 90, after: 140 }), 'Level 2.');
  assert.equal(extraWords({ gains: [], before: 200, after: totalFor(5) }), 'Level 5, Scribe. A lantern goes up by the window. A rug covers the floor.');
  assert.equal(xpWords({ gains: [] }), '');
});

describe('starting from what the app already knew', () => {
  const TODAY = '2026-12-31';

  test('earlier lessons, labs, notes, answers, and days come along, each once', () => {
    useStorage({
      'codex-activity': { days: { [day(0)]: 4, [day(1)]: 2, [day(2)]: 9, [day(3)]: 1, '2027-02-01': 3 }, xpBonus: 25 },
      'codex-quiz-stats': { answered: 8, correct: 6 },
      'codex-scroll-quiz:security/encryption/1': [true, false, true],
    });
    syncJournal(library([lesson(1, { completed: true, savedAnswer: 'Mine' }), lesson(2)]), ['a-lab'], TODAY);
    const journal = readJournal();
    assert.deepEqual(ids().sort(), [
      'answer:security/encryption/1:0', 'answer:security/encryption/1:2', 'lab:a-lab', 'lesson:security/encryption/1', 'note:security/encryption/1', `week:${MONDAY}`,
    ]);
    assert.equal(total(), 50 + 40 + 10 + 50);
    assert.deepEqual(journal.quiz, { asked: 8, right: 6 });
    assert.deepEqual(Object.keys(journal.missed), ['security/encryption/1:1']);
    assert.equal(journal.days['2027-02-01'], undefined, 'a day that hasn’t come yet can’t have been studied');
    assert.equal(recordAnswer('security/encryption/1:1', true, at(TODAY)).gains[0].xp, 10, 'an old mistake can be fixed at once');
  });

  test('doing it again changes nothing', () => {
    const before = library([lesson(1, { completed: true })]);
    assert.equal(syncJournal(before, ['a-lab'], TODAY), true);
    const saved = localStorage.getItem(JOURNAL_KEY);
    assert.equal(syncJournal(before, ['a-lab'], TODAY), false);
    assert.equal(localStorage.getItem(JOURNAL_KEY), saved);
  });

  test('a lesson’s date comes from its first review', () => {
    syncJournal(library([lesson(1, { completed: true, review: { step: 0, due: day(3) } })]), [], TODAY);
    assert.equal(readJournal().log[0].on, day(2));
    assert.ok(readJournal().days[day(2)]);
  });

  test('a review counts if there was one before it, and not if it was the lesson’s own quiz', () => {
    const rated = { step: 1, due: '2027-01-02', rating: 'solid', ratedOn: day(9) };
    syncJournal(
      library([lesson(1, { completed: true, review: { ...rated, previous: null } }), lesson(2, { completed: true, review: { ...rated, previous: { step: 0, due: day(8) } } })]),
      [],
      TODAY
    );
    assert.deepEqual(ids().filter((id) => id.startsWith('review')), [`review:security/encryption/2:${day(9)}`]);
  });

  test('an old rank that was higher stays as a trophy', () => {
    useStorage({ 'codex-activity': { days: {}, xpBonus: 700 } });
    syncJournal(library([lesson(1, { completed: true }), lesson(2, { completed: true })]), [], TODAY);
    assert.ok(ids().includes('rank:Arcanist'));
    assert.equal(total(), 100);
  });

  test('a broken saved value doesn’t stop it', () => {
    useStorage({ 'codex-activity': '{nope', 'codex-quiz-stats': 'null', 'codex-scroll-quiz:security/encryption/1': '7' });
    syncJournal(library([lesson(1, { completed: true })]), [], TODAY);
    assert.equal(total(), 50);
  });

  test('later on, it picks up what was finished somewhere else', () => {
    syncJournal(library([lesson(1)]), [], TODAY);
    assert.equal(syncJournal(library([lesson(1, { completed: true })]), ['a-lab'], TODAY), true);
    assert.equal(total(), 90);
  });
});

describe('two journals', () => {
  test('become one with each thing once, at its first date, and the busier day', () => {
    recordLesson('security', 'encryption', 1, at(day(1)));
    recordLab('mine', at(day(1)));
    recordAnswer('q:1', false, at(day(1)));
    const mine = readJournal();
    useStorage();
    recordLesson('security', 'encryption', 1, at(MONDAY));
    recordAnswer('q:1', true, at(MONDAY));
    recordLab('theirs', at(day(1)));
    const merged = mergeJournals(mine, readJournal());
    assert.deepEqual(ids(merged).sort(), ['answer:q:1', 'lab:mine', 'lab:theirs', 'lesson:security/encryption/1']);
    assert.equal(merged.log.find(({ id }) => id.startsWith('lesson')).on, MONDAY);
    assert.equal(merged.days[day(1)].n, 3);
    assert.deepEqual(merged.missed, {}, 'a question answered right on one of them isn’t a mistake any more');
    assert.deepEqual(mergeJournals(merged, merged), merged);
    assert.deepEqual(ids(mergeJournals(readJournal(), mine)).sort(), ids(merged).sort(), 'whichever way round');
  });
});

test('a journal with nonsense in it is cleaned, not thrown away', () => {
  const clean = tidyJournal(
    { log: [{ id: 'lab:a', on: day(0), at: '', xp: 40 }, { id: 'lab:a', on: day(1), xp: 40 }, { id: 7 }, { id: 'lab:b', xp: -5 }, { id: 'lab:c', on: 'soon', xp: 4 }], days: { x: { n: 1 }, [MONDAY]: { n: 'many', min: 3 } }, missed: { q: 'x' }, quiz: { asked: 3, right: 9 } },
    MONDAY
  );
  assert.deepEqual(clean, { v: 1, since: MONDAY, log: [{ id: 'lab:a', on: day(0), at: '', xp: 40 }], days: { [MONDAY]: { n: 0, min: 3 } }, missed: {}, quiz: { asked: 3, right: 3 } });
  assert.deepEqual(tidyJournal('hello', MONDAY).log, []);
});

test('everything still works for the visit when the browser won’t keep anything', () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error('full'); } };
  recordLab('blocked-a', at(MONDAY));
  recordLab('blocked-b', at(MONDAY));
  assert.equal(total(), 80);
});

test('a profile keeps only what makes sense', () => {
  const profile = saveProfile({ name: '  Ada \n Lovelace, first of her name ', goal: 99, minutes: 3, interests: ['security', 4] });
  assert.deepEqual(profile, { name: 'Ada Lovelace, first of h', portrait: 'owl', goal: 4, minutes: 10, interests: ['security'], welcomed: false });
  assert.deepEqual(readProfile(), profile);
});
