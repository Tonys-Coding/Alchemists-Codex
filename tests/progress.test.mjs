import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { joinNotes, makeBackup, parseBackup, restoreBackup } from '../public/js/backup.mjs';
import { readJournal, recordAnswer, recordLab, recordLesson, recordReview, syncJournal, xpOf } from '../public/js/journal.mjs';
import { readProfile, saveProfile } from '../public/js/profile.mjs';
import { calendarOf, comingBack, courseMastery, daysBetween, describeEntry, hazyLessons, masteryOf, readProgress, recordsOf, weekOf } from '../public/js/progress.mjs';
import { addDays, firstReview, rateReview, reviewAfterQuizMiss } from '../public/js/review.mjs?v=1';
import { useStorage } from './storage.mjs';
import { dayDetail, progressPage } from '../public/js/progress-page.mjs';

const TODAY = '2027-01-01';
const at = (day) => new Date(`${day}T10:30:00`);
const lesson = (number, extra = {}) => ({ number, title: `Lesson ${number}`, hasContent: true, completed: true, savedAnswer: '', review: null, ...extra });
const course = (lessons, slug = 'encryption') => ({ category: 'security', slug, title: 'Encryption', lessons });
const library = (...topics) => ({ categories: [{ slug: 'security', topics }], stats: {}, recentNotes: [] });
const stateOf = (review, today = TODAY) => masteryOf(lesson(1, { review }), today).state;

beforeEach(() => useStorage());

describe('mastery', () => {
  test('grows with each good review, all the way from sealed to solid', () => {
    let review = firstReview(TODAY);
    let day = TODAY;
    const states = [stateOf(review)];
    for (let i = 0; i < 4; i += 1) {
      day = review.due;
      review = rateReview(review, 'solid', day);
      states.push(stateOf(review, day));
    }
    assert.deepEqual(states, ['learning', 'learning', 'steady', 'solid', 'solid']);
  });

  test('a lesson that is late or was missed is hazy, and one good review clears it', () => {
    const solid = { step: 3, due: TODAY, rating: 'solid', ratedOn: '2026-12-11', previous: null };
    assert.equal(stateOf(solid), 'solid', 'due today is not late');
    assert.equal(stateOf(solid, addDays(TODAY, 1)), 'hazy');
    assert.equal(stateOf(rateReview(solid, 'missed', TODAY)), 'hazy');
    assert.equal(stateOf(reviewAfterQuizMiss(solid, TODAY)), 'hazy');
    const late = addDays(TODAY, 5);
    assert.equal(stateOf(rateReview(solid, 'solid', late), late), 'solid');
  });

  test('an unfinished lesson has none, and one without a review is being learned', () => {
    assert.equal(masteryOf(lesson(1, { completed: false }), TODAY), null);
    assert.equal(stateOf(null), 'learning');
  });

  test('a course adds them up', () => {
    const topic = course([
      lesson(1, { review: { step: 3, due: '2027-01-20', rating: 'solid', ratedOn: '2026-12-30' } }),
      lesson(2, { review: { step: 1, due: '2026-12-20', rating: 'solid', ratedOn: '2026-12-17' } }),
      lesson(3),
      lesson(4, { completed: false }),
    ]);
    assert.deepEqual(courseMastery(topic, TODAY), { solid: 1, steady: 0, learning: 1, hazy: 1, done: 3, all: 4 });
    assert.deepEqual(hazyLessons([topic], TODAY).map((item) => item.lesson.number), [2]);
    assert.deepEqual(comingBack([topic], 7, TODAY).map((day) => day.lessons.length), [2, 0, 0, 0, 0, 0, 0]);
    assert.equal(comingBack([topic], 20, TODAY)[19].lessons.length, 1);
  });
});

describe('the calendar', () => {
  test('a week says which days were studied and whether it is kept', () => {
    saveProfile({ goal: 2 });
    recordLab('a', at('2026-12-28'));
    let week = weekOf(readJournal(), 2, TODAY);
    assert.deepEqual([week.monday, week.count, week.isKept], ['2026-12-28', 1, false]);
    assert.deepEqual(week.days.map((day) => [day.isDone, day.isToday, day.isAhead].map(Number).join('')), ['100', '000', '000', '000', '010', '001', '001']);
    recordLab('b', at(TODAY));
    week = weekOf(readJournal(), 2, TODAY);
    assert.equal(week.isKept, true);
    assert.equal(weekOf(readJournal(), 7, TODAY).isKept, true, 'a kept week stays kept');
  });

  test('covers whole weeks and ends with this one', () => {
    recordLab('a', at(TODAY));
    const weeks = calendarOf(readJournal(), 12, TODAY);
    assert.equal(weeks.length, 12);
    assert.equal(weeks.at(-1).monday, '2026-12-28');
    assert.deepEqual(weeks.at(-1).days.map((day) => day.heat), [0, 0, 0, 0, 1, 0, 0]);
    assert.equal(weeks[0].days[0].day, addDays('2026-12-28', -77));
  });

  test('records name the best day, the best week, and the longest run', () => {
    saveProfile({ goal: 2 });
    for (const [day, labs] of [['2026-12-01', 1], ['2026-12-02', 1], ['2026-12-08', 2], ['2026-12-09', 1], ['2026-12-22', 1], ['2026-12-23', 1]])
      for (let i = 0; i < labs; i += 1) recordLab(`${day}-${i}`, at(day));
    const records = recordsOf(readJournal());
    assert.equal(records.day.sum, 90);
    assert.deepEqual(records.week, { key: '2026-12-07', sum: 170 });
    assert.equal(records.run, 2);
    assert.equal(recordsOf({ log: [] }).run, 0);
  });
});

describe('the progress page', () => {
  test('counts days across a change of the clocks', () => {
    assert.equal(daysBetween('2027-03-13', '2027-03-15'), 2);
    assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  });

  test('a day says what was done, the same thing only once, most XP first', () => {
    const entry = (id, xp) => ({ id, on: TODAY, at: '', xp });
    const journal = { log: [...[1, 2, 3].map((n) => entry(`answer:quick/a#${n}`, 5)), entry('lab:x', 20), ...[1, 2, 3, 4, 5].map((n) => entry(`note:a/b/${n}`, 1))], days: {} };
    const html = dayDetail({ journal, topics: [] }, TODAY);
    assert.deepEqual([...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, words]) => words), ['Finished a lab', 'Right answer in a quick quiz, 3 times', 'Wrote a note, A lesson, 5 times']);
    assert.match(html, /40 XP/);
    assert.match(dayDetail({ journal: { log: [], days: {} }, topics: [] }, TODAY), /No study/);
    assert.match(dayDetail({ journal: { log: [], days: { [TODAY]: { n: 1 } } }, topics: [] }, TODAY), /1 thing</, 'from before the journal');
  });

  test('a newcomer gets one plain sheet, and course names can’t break the page', () => {
    assert.match(progressPage(readProgress(library(course([lesson(1, { completed: false })])), TODAY)), /Nothing here yet/);
    const html = progressPage(readProgress(library({ ...course([lesson(1, { title: '<b>x</b>' })]), title: '<i>y</i>' }), addDays(TODAY, 2)));
    assert.doesNotMatch(html, /<b>x<\/b>|<i>y<\/i>/);
  });
});

test('the phone and the computer read the same summary', () => {
  const workspace = library(course([lesson(1, { savedAnswer: 'Mine' }), lesson(2, { completed: false })]));
  syncJournal(workspace, [], TODAY);
  recordAnswer('security/encryption/1:0', true, at(TODAY));
  recordAnswer('security/encryption/1:1', false, at(TODAY));
  const progress = readProgress(workspace, TODAY);
  assert.deepEqual(progress.lessons, { done: 1, all: 2 });
  assert.deepEqual([progress.standing.xp, progress.notes, progress.daysStudied, progress.quiz.share], [55, 1, 1, 0.5]);
});

test('every kind of entry has words of its own', () => {
  const topics = [course([lesson(1, { title: 'What a Key Does' })])];
  const kinds = ['lesson:security/encryption/1', 'lab:x', 'answer:security/encryption/1:0', 'answer:quick/db:1', `review:security/encryption/1:${TODAY}`, 'fix:q', 'note:security/encryption/1', `plan:${TODAY}`, `week:${TODAY}`, 'trophy:x', 'rank:Arcanist'];
  const words = kinds.map((id) => describeEntry({ id, xp: 15 }, topics));
  assert.equal(new Set(words).size, kinds.length);
  assert.equal(words[0], 'Finished What a Key Does');
  assert.ok(words.every((text) => text !== 'Studied' && !text.includes('undefined')));
});

describe('a backup', () => {
  /** A library that saves the way the app does, and remembers what it was told. */
  const makeLibrary = (lessons, notes = { lessons: {}, selfTest: '' }) => {
    const topic = { ...course(lessons), notes };
    const find = (number) => topic.lessons.find((item) => item.number === number);
    const calls = [];
    return {
      topic,
      calls,
      save: {
        custom: async () => {},
        status: async (_c, _s, number, done) => { calls.push(`status ${number}`); find(number).completed = done; },
        review: async (_c, _s, number, review) => { calls.push(`review ${number}`); find(number).review = review; },
        note: async (_c, _s, { lessonNumber, answer, selfTestNote }) => {
          calls.push(`note ${lessonNumber ?? 'self-test'}`);
          if (lessonNumber) topic.notes.lessons[lessonNumber] = { answer };
          else topic.notes.selfTest = selfTestNote;
        },
      },
    };
  };
  const open = (number) => lesson(number, { completed: false });
  const later = { step: 2, due: '2027-01-07', rating: 'solid', ratedOn: '2026-12-31', previous: null };
  const earlier = { step: 1, due: '2026-12-30', rating: 'solid', ratedOn: '2026-12-27', previous: null };

  const phoneFile = () => {
    useStorage({ 'codex-labs-done': ['lab-a', 'lab-b'], 'codex-type-scale': '1.1', 'codex-settings-secret': 'no' });
    saveProfile({ name: 'Ada', goal: 3, welcomed: true });
    recordLesson('security', 'encryption', 1, at('2026-12-27'));
    recordReview('security/encryption/1', { rating: 'solid', wasDue: true }, at('2026-12-31'));
    const phone = makeLibrary([lesson(1, { review: later }), open(2)], { lessons: { 1: { answer: 'From the phone' } }, selfTest: 'All of it' });
    return JSON.stringify(makeBackup([phone.topic], {}, at(TODAY)));
  };

  test('brings everything to an empty device', async () => {
    const file = phoneFile();
    assert.ok(!file.includes('codex-settings-secret'), 'only known settings go into the file');
    useStorage();
    const computer = makeLibrary([open(1), open(2)]);
    const added = await restoreBackup(parseBackup(file), [computer.topic], computer.save);
    assert.deepEqual(added, { lessons: 1, notes: 1, labs: 2, xp: 65 });
    assert.deepEqual(computer.topic.lessons[0].review, later);
    assert.equal(computer.topic.lessons[1].completed, false);
    assert.equal(computer.topic.notes.selfTest, 'All of it');
    assert.equal(readProfile().name, 'Ada');
    assert.equal(localStorage.getItem('codex-type-scale'), '1.1');
  });

  test('never takes anything away, and a second time does nothing', async () => {
    const file = phoneFile();
    useStorage({ 'codex-labs-done': ['lab-c'], 'codex-type-scale': '0.9' });
    saveProfile({ name: 'Grace', welcomed: true });
    recordLesson('security', 'encryption', 2, at('2026-12-30'));
    const computer = makeLibrary([lesson(1, { review: earlier }), lesson(2)], { lessons: { 1: { answer: 'From the computer' } }, selfTest: '' });
    await restoreBackup(parseBackup(file), [computer.topic], computer.save);
    assert.ok(computer.topic.lessons.every((item) => item.completed));
    assert.deepEqual(computer.topic.lessons[0].review, later, 'the later review wins');
    assert.match(computer.topic.notes.lessons[1].answer, /From the computer[^]*From the phone/);
    assert.deepEqual(JSON.parse(localStorage.getItem('codex-labs-done')), ['lab-c', 'lab-a', 'lab-b']);
    assert.equal(xpOf(readJournal()), 50 + 15 + 50);
    assert.equal(readProfile().name, 'Grace');
    assert.equal(localStorage.getItem('codex-type-scale'), '0.9');

    computer.calls.length = 0;
    const again = await restoreBackup(parseBackup(file), [computer.topic], computer.save);
    assert.deepEqual(again, { lessons: 0, notes: 0, labs: 0, xp: 0 });
    assert.deepEqual(computer.calls, []);
  });

  test('an older backup doesn’t undo a later review', async () => {
    const file = phoneFile();
    const newest = { step: 3, due: '2027-01-28', rating: 'solid', ratedOn: '2027-01-07', previous: null };
    const computer = makeLibrary([lesson(1, { review: newest }), open(2)]);
    await restoreBackup(parseBackup(file), [computer.topic], computer.save);
    assert.deepEqual(computer.topic.lessons[0].review, newest);
  });

  test('another file is refused in plain words', () => {
    for (const text of ['hello', '{}', '[]', 'null', '{"app":"other","courses":{}}', '{"app":"alchemists-codex","courses":null}']) assert.throws(() => parseBackup(text), /isn’t a backup/, text);
    assert.throws(() => parseBackup('{"app":"alchemists-codex","version":9,"courses":{}}'), /newer version/);
  });

  test('notes are joined only when they differ', () => {
    assert.equal(joinNotes('Same', 'Same'), 'Same');
    assert.equal(joinNotes('Same and more', 'Same'), 'Same and more');
    assert.equal(joinNotes('', 'Theirs'), 'Theirs');
    assert.equal(joinNotes('Mine', undefined), 'Mine');
    assert.equal(joinNotes('Mine', 'Theirs'), 'Mine\n\nFrom the backup:\nTheirs');
  });
});
