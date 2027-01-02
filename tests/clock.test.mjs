import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { startClock } from '../public/js/clock.mjs';

describe('the reading clock', () => {
  let heard;
  let place;
  const signs = {};

  beforeEach(() => {
    mock.timers.enable({ apis: ['setInterval', 'Date'] });
    heard = [];
    place = 'a/b/1';
    globalThis.window = { addEventListener: (name, hear) => (signs[name] = hear) };
    globalThis.document = { hidden: false };
    startClock({ where: () => place, count: (minutes, name) => heard.push([minutes, name]) });
  });
  afterEach(() => {
    mock.timers.reset();
    delete globalThis.window;
    delete globalThis.document;
  });

  test('counts a quarter of a minute at a time, for the lesson that is open', () => {
    mock.timers.tick(30_000);
    assert.deepEqual(heard, [[0.25, 'a/b/1'], [0.25, 'a/b/1']]);
  });

  test('stands still outside a lesson and in another tab', () => {
    place = '';
    mock.timers.tick(15_000);
    place = 'a/b/1';
    document.hidden = true;
    mock.timers.tick(15_000);
    assert.deepEqual(heard, []);
    document.hidden = false;
    mock.timers.tick(15_000);
    assert.equal(heard.length, 1);
  });

  test('stops when nobody has moved for a minute and a half, and goes on with the next scroll', () => {
    for (let i = 0; i < 40; i += 1) mock.timers.tick(15_000);
    assert.equal(heard.length, 5);
    signs.scroll();
    mock.timers.tick(15_000);
    assert.equal(heard.length, 6);
  });
});
