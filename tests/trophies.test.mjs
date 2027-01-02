import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readJournal, recordLesson, recordTrophies, saveJournal, tidyJournal, xpOf } from '../public/js/journal.mjs';
import { addDays } from '../public/js/review.mjs';
import { useStorage } from './storage.mjs';

useStorage();
const { TROPHIES, reached, shelfOf } = await import('../public/js/trophies.mjs');

const TODAY = '2027-01-01';
const entry = (id, on = TODAY, xp = 0) => ({ id, on, at: '', xp });
const many = (count, name, xp = 0) => Array.from({ length: count }, (_, i) => entry(name(i), TODAY, xp));
const course = (category, slug, completed, total) => ({ category, slug, progress: { completed, total } });
const progress = ({ log = [], days = {}, topics = [], solid = 0 } = {}) => ({ journal: tidyJournal({ log, days }, TODAY), topics, solid });
const names = (state) => reached(progress(state)).map(({ id }) => id);

describe('the trophy shelf', () => {
  test('has 24 places, each with its own name and picture, and three of them are secret', () => {
    assert.equal(TROPHIES.length, 24);
    for (const key of ['id', 'name', 'picture']) assert.equal(new Set(TROPHIES.map((trophy) => trophy[key])).size, 24, key);
    assert.equal(TROPHIES.filter((trophy) => trophy.isSecret).length, 3);
  });

  test('is empty at the start, and no trophy is reached by opening the app', () => {
    assert.deepEqual(names(), []);
    assert.deepEqual(names({ days: { [TODAY]: { n: 0, min: 60 } } }), []);
  });

  test('a course counts when every lesson in it is done', () => {
    const topics = (done) => [course('security', 'encryption', done, 10)];
    assert.deepEqual(names({ topics: topics(9) }), []);
    assert.deepEqual(names({ topics: topics(10) }), ['encryption']);
  });

  test('short courses and subjects are counted apart', () => {
    const shorts = Array.from({ length: 5 }, (_, i) => course('short-courses', `short-${i}`, 3, 3));
    assert.deepEqual(names({ topics: shorts.slice(0, 1) }), ['short-course']);
    assert.deepEqual(names({ topics: shorts }), ['short-course', 'short-courses']);
    assert.deepEqual(names({ topics: ['a', 'b', 'c'].map((category) => course(category, category, 1, 5)) }), ['subjects']);
  });

  test('a review that was missed doesn’t count as remembered', () => {
    const reviews = (xp) => many(25, (i) => `review:a/b/${i}:${TODAY}`, xp);
    assert.deepEqual(names({ log: reviews(10) }), []);
    assert.deepEqual(names({ log: reviews(15) }), ['remembered-25']);
  });

  test('the secrets: a break, three subjects in a day, and a lesson that stayed', () => {
    const away = (gap) => ({ days: { [addDays(TODAY, -gap)]: { n: 1 }, [TODAY]: { n: 1 } } });
    assert.deepEqual(names(away(14)), []);
    assert.deepEqual(names(away(15)), ['came-back']);
    assert.deepEqual(names({ log: ['a', 'b', 'c'].map((subject) => entry(`review:${subject}/x/1:${TODAY}`)) }), ['three-in-a-day']);
    assert.deepEqual(names({ log: [1, 2, 3, 4].map((n) => entry(`review:a/b/1:2026-12-0${n}`, `2026-12-0${n}`, 15)) }), ['never-forgotten']);
  });

  test('earned ones come first, then the closest, and secrets last', () => {
    const shelf = shelfOf(progress({ log: [entry('trophy:notes-10', '2026-12-01'), entry('trophy:labs-5', '2026-12-20'), ...many(8, (i) => `fix:${i}`)] }));
    assert.deepEqual(shelf.slice(0, 3).map(({ id }) => id), ['labs-5', 'notes-10', 'fixed-10']);
    assert.ok(shelf.slice(-3).every(({ isSecret }) => isSecret));
  });

  test('once earned, a trophy stays, earns no XP, and is written down once', () => {
    useStorage();
    saveJournal(tidyJournal({}, TODAY));
    recordLesson('security', 'encryption', 1);
    const before = xpOf(readJournal());
    recordTrophies(['solid-10']);
    recordTrophies(['solid-10', 'fixed-10'], { isOld: true });
    const { log } = readJournal();
    assert.equal(xpOf(readJournal()), before);
    assert.deepEqual(log.filter(({ id }) => id.startsWith('trophy:')).map(({ id, on }) => [id, Boolean(on)]), [['trophy:solid-10', true], ['trophy:fixed-10', false]]);
    const shelf = shelfOf({ journal: readJournal(), topics: [], solid: 0 });
    assert.equal(shelf.find(({ id }) => id === 'solid-10').isEarned, true, 'even when fewer lessons are solid now');
  });
});
