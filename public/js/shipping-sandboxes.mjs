/**
 * Lab screens for the "Shipping Code Safely" course.
 * The simulations live in shipping-engine.mjs. This file only draws them.
 */
import { escapeHtml } from './ai-sandboxes.mjs?v=10';
import { pxIcon } from './pixel-icons.mjs';
import { button, buttons, choice, count, panel, plural, startLab, stepList, table, toggle } from './lab-kit.mjs?v=2';
import {
  AI_ROUNDS,
  BROKEN_VERSIONS,
  BUGS,
  CHANGES,
  CLOCKS,
  FLAKY_FIXES,
  FLAKY_TESTS,
  GradualRelease,
  INCIDENTS,
  Incident,
  NET_CHECKS,
  PAYMENT_OPTIONS,
  PIECES,
  PR_SLOTS,
  RELEASES,
  REVIEW_LINES,
  STAGES,
  TEAMS,
  TEST_BUDGET,
  TEST_MENU,
  canComment,
  checkSplit,
  clockTime,
  followBug,
  judgeNet,
  judgeReview,
  money,
  releaseCheckout,
  runCheckoutTests,
  runFlaky,
  runPipeline,
  runTestSet,
  tryInput,
} from './shipping-engine.mjs?v=1';

const facts = (items) =>
  `<dl class="sb-facts">${items.map(([name, value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>`;

const tag = (text, look) => `<span class="sb-tag sb-tag-${look}">${escapeHtml(text)}</span>`;

const hint = (text) => `<p class="sb-hint">${escapeHtml(text)}</p>`;

/** A titled group of checkboxes. */
const checklist = (label, items) =>
  `<div class="sb-checklist" role="group" aria-label="${escapeHtml(label)}"><span class="sb-choice-label">${escapeHtml(label)}</span>${items.join('')}</div>`;

const select = (name, label, options, chosen) =>
  `<select class="sb-select" data-input="${name}" aria-label="${escapeHtml(label)}">${options
    .map(([value, text]) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${escapeHtml(text)}</option>`)
    .join('')}</select>`;

const duration = (minutes) => {
  if (minutes < 60) return plural(minutes, 'minute');
  if (minutes < 1440) return plural(minutes / 60, 'hour');
  return plural(minutes / 1440, 'day');
};

/* ---------- Lesson 1 ---------- */

const BUG_LABELS = { typo: 'Misspelled name', edge: 'Exactly $20', rule: 'Used twice', setup: 'Missing setting', slow: 'Slow with a crowd' };
const OPTIONAL_STAGES = STAGES.filter((stage) => stage.id !== 'live');

function mountBugPath(card, hooks) {
  startLab(card, hooks, {
    goals: [
      'Send a bug through with every check switched off.',
      'Find a bug that the tests miss, and stop it before any shopper sees it.',
      'Switch on every check, and find the bug that still reaches a few shoppers.',
    ],
    state: { bug: 'typo', tests: false, review: false, staging: false, gradual: false, result: null },
    controls: `
      ${choice('bug', 'Bug', BUGS.map(({ id }) => [id, BUG_LABELS[id]]))}
      ${checklist('Checks that are switched on', OPTIONAL_STAGES.map(({ id, name }) => toggle(id, name)))}
      ${buttons(button('send', 'Send the change', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      send(s, goal) {
        const on = OPTIONAL_STAGES.filter(({ id }) => s[id]).map(({ id }) => id);
        s.result = followBug(s.bug, on);
        if (!on.length) goal(0);
        if (s.result.path[0].state === 'missed' && !s.result.shoppers) goal(1);
        if (on.length === OPTIONAL_STAGES.length && s.result.shoppers) goal(2);
      },
    },
    message({ bug, result }) {
      if (!result) return { text: `The bug: ${BUGS.find((b) => b.id === bug).name}. Choose your checks and press “Send the change”.` };
      if (!result.shoppers) return { kind: 'good', text: `${result.foundAt.name} found it before any shopper did. ${result.bug.why}` };
      if (result.foundAt.id === 'gradual') return { kind: 'warn', text: `A few shoppers met it first, and then you stopped. ${result.bug.why}` };
      return { kind: 'bad', text: `Your shoppers found it. ${result.bug.why}` };
    },
    view({ result }) {
      if (!result) return '';
      const say = {
        off: (s) => ({ text: `${s.name}: switched off.`, kind: 'next' }),
        missed: (s) => ({ text: `${s.name}: didn’t notice.`, kind: 'stopped' }),
        caught: (s) => ({ text: `${s.name}: found it.`, kind: 'ok' }),
        hurt: (s) => ({ text: `${s.name}: found it, because shoppers ran into it.`, kind: 'bad' }),
      };
      return `
        ${panel('The way to the live store', stepList(result.path.map(({ stage, state }) => say[state](stage))))}
        ${facts([
          ['Found after about', duration(result.minutes)],
          ['Shoppers affected', result.shoppers ? count(result.shoppers) : 'None'],
        ])}
        ${hint('The times and numbers are made up, but the pattern is real: later means slower, and more people are hurt.')}`;
    },
  });
}

/* ---------- Lesson 2 ---------- */

/** Shows half cents too, because one of the broken versions leaves them behind. */
const exactMoney = (cents) => (Number.isInteger(cents) ? money(cents) : `$${Number((cents / 100).toFixed(4))}`);

function mountPickInputs(card, hooks) {
  const readCents = (text) => {
    const cents = Math.round(Number(String(text).trim().replace('$', '')) * 100);
    return String(text).trim() && cents >= 0 && cents <= 1_000_000 ? cents : null;
  };
  startLab(card, hooks, {
    goals: [
      'Run a test that all five broken versions pass. It looks fine, and it is useless.',
      'Catch the version that refuses an order of exactly $20.',
      'Catch all five. Use as many tests as you need.',
    ],
    state: { total: '100', code: 'SAVE10', result: null, tests: [], caught: new Map(), bad: false },
    controls: `
      <div class="sb-control-row">
        <div class="sb-field"><label for="ship-total">Order total in dollars</label><input id="ship-total" type="text" inputmode="decimal" autocomplete="off" data-input="total" value="100"></div>
        <div class="sb-field"><label for="ship-code">Discount code</label><input id="ship-code" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" data-input="code" value="SAVE10"></div>
      </div>
      ${buttons(button('run', 'Run the test', 'btn-crimson'), button('clear', 'Start over'))}`,
    onSet: (s) => { s.result = null; s.bad = false; },
    actions: {
      run(s, goal) {
        const cents = readCents(s.total);
        s.bad = cents === null;
        if (s.bad) return;
        s.result = { cents, code: s.code, ...tryInput(cents, s.code) };
        const hits = s.result.results.filter((r) => r.caught);
        const name = `${money(cents)} with “${s.code.replaceAll(' ', '\u00a0')}”`; // keep stray spaces visible
        if (!s.tests.includes(name)) s.tests.push(name);
        for (const hit of hits) if (!s.caught.has(hit.id)) s.caught.set(hit.id, name);
        if (!hits.length) goal(0);
        if (hits.some((r) => r.id === 'edge')) goal(1);
        if (s.caught.size === BROKEN_VERSIONS.length) goal(2);
      },
      clear(s) {
        Object.assign(s, { result: null, tests: [], caught: new Map(), bad: false });
      },
    },
    message({ result, bad, caught }) {
      if (bad) return { kind: 'warn', text: 'Type an order total between 0 and 10000, such as 64 or 19.99.' };
      if (!result) return { text: 'The rule: 10% off orders of $20 or more, in any letter case, rounded to a whole cent. Start with $100, or choose your own.' };
      const hits = result.results.filter((r) => r.caught).length;
      if (!hits) return { kind: 'warn', text: `The right answer is ${money(result.expected)}, and every broken version gives it too. This test would never warn you.` };
      if (caught.size === BROKEN_VERSIONS.length) return { kind: 'good', text: 'All five are caught. Look at which tests did it: the edge, the awkward number, and the messy typing.' };
      return { kind: 'good', text: `The right answer is ${money(result.expected)}. This input exposes ${hits} of the 5 broken versions.` };
    },
    view({ result, caught, tests }) {
      const rows = BROKEN_VERSIONS.map(({ id, name }) => {
        const now = result?.results.find((r) => r.id === id);
        return {
          'Broken version': name,
          'Its answer now': now ? `${exactMoney(now.actual)}${now.caught ? ' (wrong)' : ''}` : '–',
          'Caught by': caught.get(id) || 'Nothing yet',
          hit: now?.caught,
        };
      });
      return `
        ${table(['Broken version', 'Its answer now', 'Caught by'], rows, { caption: 'Five versions of the code, each with one bug', isMarked: (row) => row.hit })}
        ${tests.length ? `<p class="sb-hint">Your tests so far: ${tests.length}.</p>` : ''}`;
    },
  });
}

/* ---------- Lesson 3 ---------- */

const KINDS = [['unit', 'Unit tests'], ['integration', 'Integration tests'], ['browser', 'Browser tests']];

function mountTestBudget(card, hooks) {
  const picked = (s) => TEST_MENU.filter(({ id }) => s[id]).map(({ id }) => id);
  startLab(card, hooks, {
    goals: [
      'Switch on only the three unit tests, and see what gets through.',
      `Use only browser tests, and go over ${TEST_BUDGET} seconds.`,
      `Catch all six bugs in ${TEST_BUDGET} seconds or less.`,
    ],
    state: {},
    controls: KINDS.map(([kind, label]) =>
      checklist(label, TEST_MENU.filter((t) => t.kind === kind).map((t) => toggle(t.id, `${t.name} (${t.seconds} s)`)))).join(''),
    onSet(s, goal) {
      const ids = picked(s);
      const run = runTestSet(ids);
      if (run.kinds.join() === 'unit' && ids.length === 3) goal(0);
      if (run.kinds.join() === 'browser' && !run.fits) goal(1);
      if (run.good) goal(2);
    },
    message(s) {
      const ids = picked(s);
      if (!ids.length) return { text: 'Six bugs are waiting, and no tests are switched on.' };
      const { good, fits, missed, seconds } = runTestSet(ids);
      if (good) return { kind: 'good', text: `All six are caught in ${seconds} seconds. Every bug is caught by the smallest test that can see it.` };
      const through = missed.length ? `${plural(missed.length, 'bug')} would reach your shoppers.` : 'Every bug is caught.';
      return fits
        ? { kind: 'warn', text: `${through} The tests take ${seconds} seconds.` }
        : { kind: 'bad', text: `${through} But this takes ${seconds} seconds, and people will stop running it.` };
    },
    view(s) {
      const { bugs, seconds, fits } = runTestSet(picked(s));
      const width = Math.min(100, (seconds / 150) * 100);
      return `
        ${table(['Bug', 'Caught by'], bugs.map((b) => ({ Bug: b.name, 'Caught by': b.by.map((t) => t.name).join(' and ') || 'Nothing', open: !b.by.length })), { caption: 'The six bugs', isMarked: (row) => row.open })}
        <div class="sb-budget">
          <div class="sb-freq-track"><span class="sb-freq-fill ${fits ? 'is-calm' : ''}" style="inline-size:${width}%"></span><i style="inset-inline-start:${(TEST_BUDGET / 150) * 100}%"></i></div>
          <span>${seconds} of ${TEST_BUDGET} seconds</span>
        </div>`;
    },
  });
}

/* ---------- Lesson 4 ---------- */

function mountFakes(card, hooks) {
  const days = new Set();
  let sawRed = false;
  startLab(card, hooks, {
    goals: [
      'Get every test green with the fake that always says yes. Then release it.',
      'Find the same bug before a release, and fix the checkout.',
      'Test the last day of SAVE10 and the day after.',
    ],
    state: { payments: 'simple', clock: 'real', skipZero: false, tests: null, release: null },
    controls: `
      ${choice('payments', 'The tests take payments from', [['simple', 'A fake that always says yes'], ['strict', 'A fake with the real rules'], ['real', 'The real service, test mode']])}
      ${choice('clock', 'The tests’ clock says', [['real', 'Whatever today is'], ['last', CLOCKS.last.label], ['after', CLOCKS.after.label]])}
      ${toggle('skipZero', 'Fix the checkout: skip the payment when there is nothing to pay')}
      ${buttons(button('test', 'Run the tests'), button('release', 'Release it', 'btn-crimson'))}`,
    onSet: (s) => { s.tests = null; s.release = null; },
    actions: {
      test(s, goal) {
        s.release = null;
        s.tests = runCheckoutTests(s);
        if (!s.tests.green) sawRed = true;
        else if (sawRed && s.skipZero && s.payments !== 'simple') goal(1);
        if (s.clock !== 'real') days.add(s.clock);
        if (days.size === 2) goal(2);
      },
      release(s, goal) {
        s.release = releaseCheckout(s);
        if (!s.release.ok && s.tests?.green && s.payments === 'simple') goal(0);
      },
    },
    message({ tests, release, payments }) {
      if (release) {
        if (release.ok) return { kind: 'good', text: 'Released. The first shopper with a gift code gets their free mug, and nobody asks for a payment of nothing.' };
        return {
          kind: 'bad',
          text: `The first shopper with a gift code can’t check out. ${release.message}${tests?.green ? ' Your tests were all green, because the fake never says no.' : ''}`,
        };
      }
      if (!tests) return { text: 'The store has a new gift code that makes a mug free. Run the tests, and then release it.' };
      if (!tests.green) return { kind: 'warn', text: 'A test failed, and that is good news. You found the bug and no shopper did. Now fix the checkout.' };
      return payments === 'simple'
        ? { kind: 'good', text: 'Everything is green. Would you release it?' }
        : { kind: 'good', text: 'Everything is green, and this time the tests followed the real payment rules.' };
    },
    view({ tests, payments }) {
      if (!tests) return '';
      const { seconds, network } = PAYMENT_OPTIONS[payments];
      return `
        ${panel('Test results', stepList(tests.tests.map((t) => ({ text: `${t.ok ? 'Passed' : 'Failed'}: ${t.name}. ${t.note}`, kind: t.ok ? 'ok' : 'bad' }))))}
        ${facts([['Time for this run', `${seconds} seconds`], ['Needs the internet', network ? 'Yes' : 'No']])}`;
    },
  });
}

/* ---------- Lesson 5 ---------- */

function mountFlaky(card, hooks) {
  const passedOnce = new Set();
  const cured = new Set();
  let seed = 0;
  startLab(card, hooks, {
    goals: [
      'Run a test once and see it pass. Then run it 50 times and see it fail.',
      'Use “Try again” on the last-lamp test, and check what happens to real shoppers.',
      'Get all three tests to 50 out of 50 by fixing the real cause.',
    ],
    state: { test: 'apply', fix: 'none', result: null },
    controls: `
      ${choice('test', 'Test', [['apply', 'The discount shows'], ['shared', 'SAVE10 works for Ana'], ['lamp', 'The last lamp']])}
      ${choice('fix', 'What will you do about it?', FLAKY_FIXES)}
      ${buttons(button('once', 'Run it once'), button('many', 'Run it 50 times', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      once(s) {
        seed += 1;
        s.result = runFlaky(s.test, s.fix, { times: 1, seed });
        if (s.fix === 'none' && !s.result.failed) passedOnce.add(s.test);
      },
      many(s, goal) {
        seed += 1;
        s.result = runFlaky(s.test, s.fix, { seed });
        if (s.fix === 'none' && s.result.failed && passedOnce.has(s.test)) goal(0);
        if (s.fix === 'retry' && s.test === 'lamp') goal(1);
        if (s.result.cured) cured.add(s.test);
        if (cured.size === Object.keys(FLAKY_TESTS).length) goal(2);
      },
    },
    message({ test, result }) {
      const { name, cause, failure } = FLAKY_TESTS[test];
      if (!result) return { text: `The test: “${name}”. It passes most of the time. Run it and see.` };
      const { runs, failed, retried, passed, stillBroken, cured: fixed } = result;
      if (runs.length === 1) return failed ? { kind: 'bad', text: `It failed. ${failure}` } : { kind: 'good', text: 'It passed. Does one green run tell you enough?' };
      if (fixed) return { kind: 'good', text: `50 out of 50, for the right reason. The cause was: ${cause}` };
      const seen = `${passed} of 50 passed. A failing run saw: ${failure}`;
      if (retried) {
        return stillBroken
          ? { kind: 'bad', text: `${passed} of 50 are green, and ${retried} of those only after trying again. Nothing changed in the store, so about 1 in 10 real shoppers can still buy a lamp that isn’t there.` }
          : { kind: 'warn', text: `${passed} of 50 are green, and ${retried} of those only after trying again. The cause is still there, and every retry costs time. A failing run saw: ${failure}` };
      }
      return { kind: 'bad', text: seen };
    },
    view({ result }) {
      if (!result) return '';
      const look = { pass: ['is-memory', ''], retried: ['is-retried', 'R'], fail: ['is-disk', 'F'] };
      return `
        <div class="sb-pages sb-runs" role="img" aria-label="${plural(result.runs.length, 'run')}: ${result.failed} failed, ${result.retried} passed only after trying again.">
          ${result.runs.map((run) => `<span class="${look[run][0]}">${look[run][1]}</span>`).join('')}
        </div>
        <p class="sb-hint">Each square is one run. <b>F</b> = failed, <b>R</b> = passed after trying again, empty = passed the first time.</p>`;
    },
  });
}

/* ---------- Lesson 6 ---------- */

function mountSplitPr(card, hooks) {
  const slots = Array.from({ length: PR_SLOTS }, (_, i) => [String(i + 1), `Pull request ${i + 1}`]);
  startLab(card, hooks, {
    goals: [
      'Check the one big pull request, and see what is wrong with it.',
      'Make a split that would break the store partway through.',
      'Make every pull request small, about one kind of thing, and safe to merge in order.',
    ],
    state: { ...Object.fromEntries(PIECES.map(({ id }) => [id, '1'])), result: null },
    controls: `
      <div class="sb-rows">
        ${PIECES.map(({ id, name, lines }) => `<div class="sb-row"><span>${escapeHtml(name)} <small>${lines} lines</small></span>${select(id, `Pull request for: ${name}`, slots, '1')}</div>`).join('')}
      </div>
      ${buttons(button('check', 'Check this split', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      check(s, goal) {
        s.result = checkSplit(s);
        if (s.result.requests.length === 1) goal(0);
        if (s.result.breaks) goal(1);
        if (s.result.good) goal(2);
      },
    },
    message({ result }) {
      if (!result) return { text: 'They are merged in number order: 1 first, then 2, and so on. Press “Check this split”.' };
      if (result.good) return { kind: 'good', text: `${result.requests.length} pull requests, and each one can be read, merged, and undone by itself. You could stop after any of them and the store would work.` };
      if (result.breaks) return { kind: 'bad', text: 'The store would be broken for a while. Look at the order.' };
      const wrong = result.requests.filter((r) => r.problems.length).length;
      return { kind: 'warn', text: `${wrong} of ${plural(result.requests.length, 'pull request')} could be better.` };
    },
    view({ result }) {
      if (!result) return '';
      return result.requests
        .map((r) => panel(`Pull request ${r.number}`, `
          <p class="sb-mini-meta">${count(r.lines)} lines, about ${plural(r.minutes, 'minute')} to review carefully</p>
          <div class="sb-chips">${r.pieces.map((p) => `<span>${escapeHtml(p.name)}</span>`).join('')}</div>
          ${r.problems.length ? stepList(r.problems.map((text) => ({ text, kind: 'bad' }))) : hint('Small, about one kind of thing, and safe to merge.')}`))
        .join('');
    },
  });
}

/* ---------- Lesson 7 ---------- */

function mountReview(card, hooks) {
  const options = [['', 'No comment'], ['must', 'Must fix'], ['suggest', 'Suggestion']];
  const comments = (s) => Object.fromEntries(REVIEW_LINES.flatMap((_, i) => (s[`line${i}`] ? [[i, s[`line${i}`]]] : [])));
  const priceLine = REVIEW_LINES.findIndex((line) => line.must === 'price');
  startLab(card, hooks, {
    goals: [
      'Find the line that lets a shopper choose their own price.',
      'Mark all four real problems as “Must fix”.',
      'Send a review with all four, and nothing blocked that is only a matter of taste.',
    ],
    state: { result: null },
    controls: `
      <p class="sb-hint">What it should do: apply a discount code to an order and save the order. Lines marked + are new, and lines marked – were removed.</p>
      <ol class="sb-diff">
        ${REVIEW_LINES.map((line, i) => `
          <li class="${{ '+': 'is-new', '-': 'is-old' }[line.mark] || ''}">
            <code><span aria-hidden="true">${line.mark === '-' ? '–' : line.mark}</span><span class="visually-hidden">${{ '+': 'New: ', '-': 'Removed: ' }[line.mark] || ''}</span>${escapeHtml(line.code.trimEnd())}</code>
            ${canComment(line) ? select(`line${i}`, `Comment on line ${i + 1}`, options, '') : ''}
          </li>`).join('')}
      </ol>
      ${buttons(button('send', 'Send the review', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      send(s, goal) {
        s.result = judgeReview(comments(s));
        if (s.result.found.includes(priceLine)) goal(0);
        if (s.result.foundAll) goal(1);
        if (s.result.foundAll && !s.result.overBlocked.length) goal(2);
      },
    },
    message({ result }) {
      if (!result) return { text: 'Read each new line and ask: what could go wrong here? Then choose a label for the ones that need a comment.' };
      const { found, real, foundAll, overBlocked } = result;
      if (foundAll && !overBlocked.length) return { kind: 'good', text: 'All four real problems are marked, and nothing is blocked over taste. The author knows exactly what to do.' };
      if (foundAll) return { kind: 'warn', text: `You found all four. But ${plural(overBlocked.length, 'other line')} would hold up the change without a good reason.` };
      return { kind: 'warn', text: `You marked ${found.length} of ${real.length} real problems as “Must fix”.` };
    },
    view({ result }) {
      if (!result) return '';
      const at = (i, text, kind) => ({ text: `Line ${i + 1}: ${text}`, kind });
      const notes = [
        ...result.found.map((i) => at(i, REVIEW_LINES[i].note, 'ok')),
        ...result.softened.map((i) => at(i, `You only suggested this, but it can’t go in as it is. ${REVIEW_LINES[i].note}`, 'stopped')),
        ...result.overBlocked.map((i) => at(i, `Does this need to block the change? ${REVIEW_LINES[i].note}`, 'stopped')),
        ...result.missed.map((i) => ({ text: `Still missing: think about ${REVIEW_LINES[i].about}.`, kind: 'bad' })),
      ];
      return panel('What your review says', stepList(notes));
    },
  });
}

/* ---------- Lesson 8 ---------- */

function mountPipeline(card, hooks) {
  const wentLive = new Set();
  startLab(card, hooks, {
    goals: [
      'Let a broken change go live.',
      'Send the same broken change again, and stop it this time.',
      'Get the good change live in under 4 minutes, with the release waiting for every check.',
    ],
    state: { change: 'page', order: 'slow', gate: 'nothing', parallel: false, cache: false, result: null },
    controls: `
      ${choice('change', 'What are you sending?', Object.entries(CHANGES).map(([id, { name }]) => [id, name]))}
      ${choice('gate', 'The release waits for', [['nothing', 'Nothing'], ['unit', 'The unit tests'], ['all', 'Every check']])}
      ${choice('order', 'Run first', [['slow', 'The slowest check'], ['quick', 'The quickest check']])}
      ${checklist('Make it quicker', [toggle('parallel', 'Run the checks side by side'), toggle('cache', 'Keep downloaded packages (cache)')])}
      ${buttons(button('send', 'Send the change', 'btn-crimson'))}`,
    onSet: (s) => { s.result = null; },
    actions: {
      send(s, goal) {
        s.result = runPipeline(s, s.change);
        if (s.result.brokenLive) {
          wentLive.add(s.change);
          goal(0);
        } else if (wentLive.has(s.change)) goal(1);
        if (s.change === 'good' && s.gate === 'all' && s.result.liveAt < 240) goal(2);
      },
    },
    message({ result, gate, change }) {
      if (!result) return { text: 'Choose a change and a setup, and send it through.' };
      const { liveAt, answerAt, brokenLive } = result;
      if (brokenLive) return { kind: 'bad', text: `The broken change was live after ${clockTime(liveAt)}. The checks turned red at ${clockTime(answerAt)}, but the release never waited for the one that failed.` };
      if (liveAt === null) return { kind: 'good', text: `Stopped after ${clockTime(answerAt)}. The release never started, and no shopper noticed.` };
      if (gate !== 'all') return { kind: 'warn', text: `The good change was live after ${clockTime(liveAt)}. A broken one could have gone the same way.` };
      return liveAt < 240
        ? { kind: 'good', text: `Live after ${clockTime(liveAt)}, with every check passed. That is quick enough that nobody will want to skip it.` }
        : { kind: 'warn', text: `Live after ${clockTime(liveAt)}, with every check passed. It is safe. Can you make it quicker?` };
    },
    view({ result }) {
      if (!result) return '';
      const words = { ok: 'done', failed: 'failed', skipped: 'never ran' };
      return `
        <div class="sb-timeline" role="list" aria-label="What ran, and when">
          ${result.jobs.map((job) => `
            <div role="listitem" class="is-${job.state}">
              <span>${escapeHtml(job.name)}</span>
              <span class="sb-freq-track">${job.state === 'skipped' ? '' : `<span style="inset-inline-start:${(job.start / result.total) * 100}%;inline-size:${((job.end - job.start) / result.total) * 100}%"></span>`}</span>
              <span>${job.state === 'skipped' ? words.skipped : `${clockTime(job.end)} ${words[job.state]}`}</span>
            </div>`).join('')}
        </div>
        ${hint('Time runs from left to right. Bars that overlap ran at the same moment.')}`;
    },
  });
}

/* ---------- Lesson 9 ---------- */

function mountGradual(card, hooks) {
  const releases = Object.fromEntries(Object.keys(RELEASES).map((id) => [id, new GradualRelease(id)]));
  const live = (r) => r.steps.at(-1)?.percent === 100;
  startLab(card, hooks, {
    goals: [
      'Stop the release that crashes before it costs 50 orders.',
      'Find the release that has no extra errors and still loses sales. Stop it.',
      'Take the good release to everyone, after it did well with a smaller group.',
    ],
    state: { release: 'A', percent: '1' },
    controls: `
      ${choice('release', 'Release', Object.keys(RELEASES).map((id) => [id, `Release ${id}`]))}
      ${choice('percent', 'Shoppers on the new version', [['1', '1%'], ['5', '5%'], ['25', '25%'], ['100', 'Everyone']])}
      ${buttons(button('watch', 'Watch for an hour', 'btn-crimson'), button('stop', 'Stop, and go back'), button('reset', 'Start this release over'))}`,
    enabled: {
      watch: (s) => !releases[s.release].stopped,
      stop: (s) => releases[s.release].hours > 0 && !releases[s.release].stopped,
      reset: (s) => releases[s.release].hours > 0,
    },
    actions: {
      watch(s, goal) {
        const r = releases[s.release];
        const didWell = r.steps.some((step) => step.percent < 100 && step.verdict === 'fine');
        const verdict = r.watch(Number(s.percent));
        if (s.release === 'B' && s.percent === '100' && didWell && verdict === 'fine') goal(2);
      },
      stop(s, goal) {
        const r = releases[s.release];
        const verdict = r.verdict();
        r.stopped = true;
        if (verdict === 'errors' && r.lost < 50) goal(0);
        if (verdict === 'fewer') goal(1);
      },
      reset(s) {
        releases[s.release] = new GradualRelease(s.release);
      },
    },
    message(s) {
      const r = releases[s.release];
      const verdict = r.verdict();
      if (r.stopped) {
        const early = { unsure: 'You stopped before the numbers could tell you anything.', fine: 'You stopped a release that was doing well.' }[verdict];
        if (early) return { kind: 'warn', text: `${early} Start it over to find out more.` };
        return { kind: 'good', text: `Stopped after ${plural(r.hours, 'hour')}. About ${plural(r.lost, 'order')} lost. What was wrong: ${RELEASES[s.release].truth}` };
      }
      return {
        none: { text: `Nobody has seen release ${s.release} yet. About 2,000 shoppers reach the checkout each hour. How many should get the new version?` },
        unsure: { kind: 'info', text: `Only ${plural(r.new.shoppers, 'shopper')} so far. A difference this size could be luck. Watch longer, or let in a few more.` },
        errors: { kind: 'bad', text: 'Far more errors than on the old version. You don’t need more numbers. Stop.' },
        fewer: { kind: 'bad', text: 'The errors look normal, but fewer people finish their checkout. That is more than luck can explain.' },
        fine: live(r)
          ? { kind: 'good', text: `Everyone is on the new version, and the numbers are good. ${RELEASES[s.release].truth}` }
          : { kind: 'good', text: 'There are enough shoppers to compare now, and the new version is doing as well as the old one. Take the next step.' },
      }[verdict];
    },
    view(s) {
      const r = releases[s.release];
      if (!r.hours) return '';
      const share = (part, all) => (all ? `${((part / all) * 100).toFixed(1)}%` : '–');
      const row = (name, g) => ({ Version: name, People: count(g.shoppers), Finished: share(g.finished, g.shoppers), Errors: share(g.errors, g.shoppers) });
      return `
        ${table(['Version', 'People', 'Finished', 'Errors'], [row('Old', r.old), row('New', r.new)], { caption: 'The same hours, side by side' })}
        ${facts([['Hours watched', count(r.hours)], ['Orders lost so far', `About ${count(r.lost)}`], ['Steps', r.steps.map((step) => `${step.percent}%`).join(', ')]])}`;
    },
  });
}

/* ---------- Lesson 10 ---------- */

const DECISIONS = [['accept', 'Accept it'], ['fix', 'Ask for a fix'], ['reject', 'Reject it']];

function mountAiReview(card, hooks) {
  const fresh = () => ({ checked: [], tried: [] });
  startLab(card, hooks, {
    goals: ['Handle the first three changes well.', 'Handle all six.'],
    state: { round: 0, firstTries: 0, focus: null, ...fresh() },
    controls: '',
    actions: {
      check(s, _goal, el) {
        const i = Number(el.dataset.option);
        if (!s.checked.includes(i)) s.checked.push(i);
        s.focus = s.checked.length < 3 ? '[data-do="check"]:not(:disabled)' : '[data-do="decide"]:not(:disabled)';
      },
      decide(s, goal, el) {
        const pick = el.dataset.option;
        if (s.tried.includes(pick)) return;
        s.tried.push(pick);
        s.focus = '[data-do="next"], [data-do="again"], [data-do="decide"]:not(:disabled)';
        if (pick !== AI_ROUNDS[s.round].best) return;
        if (s.tried.length === 1) s.firstTries += 1;
        if (s.round === 2) goal(0);
        if (s.round === AI_ROUNDS.length - 1) goal(1);
      },
      next: (s) => Object.assign(s, fresh(), { round: s.round + 1, focus: '[data-round-title]' }),
      again: (s) => Object.assign(s, fresh(), { round: 0, firstTries: 0, focus: '[data-round-title]' }),
    },
    message(s) {
      const round = AI_ROUNDS[s.round];
      const last = s.tried.at(-1);
      if (last) return { kind: last === round.best ? 'good' : 'bad', text: `${last === round.best ? 'Yes.' : 'Not this time.'} ${round.replies[last]}` };
      if (!s.checked.length) return { text: `Change ${s.round + 1} of ${AI_ROUNDS.length}. Look for evidence before you decide.` };
      const [label, finding] = round.checks[s.checked.at(-1)];
      return { text: `${label}: ${finding}` };
    },
    view(s) {
      const round = AI_ROUNDS[s.round];
      const solved = s.tried.includes(round.best);
      const last = s.round === AI_ROUNDS.length - 1;
      return `
        <div class="sb-panel">
          <div class="sb-panel-head"><strong tabindex="-1" data-round-title>${s.round + 1}. ${escapeHtml(round.title)}</strong></div>
          <p class="sb-round-text"><b>You asked:</b> ${escapeHtml(round.asked)}</p>
          <p class="sb-round-text"><b>The assistant says:</b> ${escapeHtml(round.said)}</p>
          <div class="sb-code-out">${escapeHtml(round.code)}</div>
          <div class="sb-options" role="group" aria-label="Look for evidence">
            ${round.checks.map(([label, finding], i) => {
              const seen = s.checked.includes(i);
              return `<button type="button" class="sb-option ${seen ? 'is-read' : ''}" data-do="check" data-option="${i}"${seen ? ' disabled' : ''}><span>${seen ? `<b>${escapeHtml(label)}:</b> ${escapeHtml(finding)}` : escapeHtml(label)}</span></button>`;
            }).join('')}
          </div>
          <div class="sb-options sb-options-row" role="group" aria-label="Your decision">
            ${DECISIONS.map(([id, label]) => {
              const tried = s.tried.includes(id);
              const right = id === round.best;
              return `<button type="button" class="sb-option ${tried ? (right ? 'is-right' : 'is-wrong') : ''}" data-do="decide" data-option="${id}"${tried || solved || !s.checked.length ? ' disabled' : ''}>${tried ? pxIcon(right ? 'seal-done' : 'close') : ''}<span>${label}</span></button>`;
            }).join('')}
          </div>
          ${s.checked.length ? '' : hint('The decision buttons unlock once you have checked at least one thing.')}
        </div>
        ${solved && !last ? buttons(button('next', 'Next change', 'btn-crimson')) : ''}
        ${solved && last ? `${hint(`You got ${s.firstTries} of ${AI_ROUNDS.length} on the first try. Two were good as they were, two needed one fix, and two had to go back.`)}${buttons(button('again', 'Play again'))}` : ''}`;
    },
    after(s, body) {
      // Everything here is redrawn, so put keyboard focus back where it helps.
      if (!s.focus) return;
      body.querySelector(s.focus)?.focus({ preventScroll: true });
      s.focus = null;
    },
  });
}

/* ---------- Lesson 11 ---------- */

const evening = (minute) => `${6 + Math.floor(minute / 60)}:${String(((minute % 60) + 60) % 60).padStart(2, '0')}`;

/** The share of failing checkouts over time, as a stepped line. */
function errorGraph(incident) {
  const width = 560;
  const [left, right, top, bottom] = [62, 14, 16, 34];
  const end = Math.max(35, incident.log.at(-1).to);
  const x = (minute) => left + ((minute + 5) / (end + 5)) * (width - left - right);
  const y = (rate) => 190 - bottom - (rate / 100) * (190 - top - bottom);
  const line = incident.log.map(({ from, to, rate }) => `L${x(from).toFixed(1)} ${y(rate).toFixed(1)}L${x(to).toFixed(1)} ${y(rate).toFixed(1)}`).join('').replace('L', 'M');
  const step = [10, 20, 30, 60, 120].find((n) => end / n <= 6) || 240;
  const ticks = Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);
  return `
    <svg class="sb-graph" viewBox="0 0 ${width} 190" role="img" aria-label="Failing checkouts over time. Now ${incident.rate}% at ${evening(incident.minute)} pm.">
      ${[0, 50, 100].map((rate) => `<path class="is-grid" d="M${left} ${y(rate)}H${width - right}"/><text x="${left - 7}" y="${y(rate) + 5}" text-anchor="end">${rate}%</text>`).join('')}
      ${ticks.map((minute) => `<text x="${x(minute)}" y="180" text-anchor="middle">${evening(minute)}</text>`).join('')}
      <path class="is-release" d="M${x(0)} ${top}V${y(0)}"/><text class="is-label" x="${x(0) + 5}" y="${top + 11}">Release</text>
      <path class="is-line" d="${line}"/>
    </svg>`;
}

function mountIncident(card, hooks) {
  const start = (s) => { s.incident = new Incident(s.id, { safeSteps: s.safeSteps }); };
  const act = (action) => (s, goal) => {
    const { incident } = s;
    if (!incident.choose(action) || !incident.over) return;
    if (incident.minute <= 7) goal(0);
    if (incident.madeWorse) goal(1);
    if (s.id === 'rename' && s.safeSteps && action === 'rollback') goal(2);
  };
  const state = { id: 'switch', safeSteps: false };
  start(state);
  startLab(card, hooks, {
    goals: [
      'Recover the release that is behind a switch within two minutes.',
      'Roll back the release that renamed a column. See it get worse, and then recover.',
      'Repeat that release with safe database steps, and roll back cleanly.',
    ],
    state,
    controls: `
      ${choice('id', 'Release', Object.entries(INCIDENTS).map(([id, { name }]) => [id, name]))}
      ${toggle('safeSteps', 'Database changes were made in safe steps (add, use both, remove later)')}
      ${buttons(
        button('switch', 'Turn off the switch'),
        button('rollback', 'Roll back (10 min)'),
        button('forward', 'Fix it and release (40 min)'),
        button('restore', 'Restore last night’s backup (60 min)'),
        button('wait', 'Wait and see (10 min)'),
        button('reset', 'Start over')
      )}`,
    enabled: {
      ...Object.fromEntries(['switch', 'rollback', 'forward', 'restore', 'wait'].map((a) => [a, (s) => s.incident.can(a)])),
      reset: (s) => s.incident.minute > 5,
    },
    onSet: start,
    actions: {
      ...Object.fromEntries(['switch', 'rollback', 'forward', 'restore', 'wait'].map((a) => [a, act(a)])),
      reset: start,
    },
    message({ incident }) {
      if (!incident.last) return { kind: 'bad', text: INCIDENTS[incident.id].story };
      return { kind: incident.over ? (incident.lostOrders ? 'warn' : 'good') : 'bad', text: incident.last.text };
    },
    view({ incident }) {
      return `
        ${errorGraph(incident)}
        ${facts([
          ['Time now', `${evening(incident.minute)} pm`],
          ['Failing now', `${incident.rate}% of checkouts`],
          ['Failed checkouts so far', count(incident.failed)],
          ...(incident.lostOrders ? [['Saved orders wiped out', `About ${count(incident.lostOrders)}`]] : []),
        ])}
        ${hint('About 10 people check out each minute. Even on a good day, 1% fail, for example because a card has expired.')}`;
    },
  });
}

/* ---------- Lesson 12 ---------- */

function mountSafetyNet(card, hooks) {
  const plans = Object.fromEntries(Object.keys(TEAMS).map((id) => [id, new Set()]));
  const teamIds = Object.keys(TEAMS);
  startLab(card, hooks, {
    goals: ['the recipe site', 'the online store', 'the bank'].map((team) => `Cover every risk for ${team} without going over its budget.`),
    state: { team: 'solo' },
    controls: `
      ${choice('team', 'Team', teamIds.map((id) => [id, TEAMS[id].name]))}
      ${checklist('Checks, and what each one costs in time', NET_CHECKS.map((c) => toggle(c.id, `${c.name} (${c.cost})`)))}`,
    onSet(s, goal, name) {
      if (name === 'team') {
        for (const { id } of NET_CHECKS) s[id] = plans[s.team].has(id);
        return;
      }
      plans[s.team][s[name] ? 'add' : 'delete'](name);
      if (judgeNet(s.team, plans[s.team]).good) goal(teamIds.indexOf(s.team));
    },
    message(s) {
      const net = judgeNet(s.team, plans[s.team]);
      if (!plans[s.team].size) return { text: `${TEAMS[s.team].about} The budget is ${net.budget} points.` };
      if (net.good) return { kind: 'good', text: `Every risk is covered for ${net.cost} of ${net.budget} points. This net fits the team.` };
      if (net.over) return { kind: 'bad', text: `That costs ${net.cost} points, and this team has ${net.budget}. ${net.extra.length ? 'Something here isn’t worth it for them.' : 'Take something out.'}` };
      return { kind: 'warn', text: `${plural(net.open.length, 'risk')} still open. ${net.cost} of ${net.budget} points used.` };
    },
    view(s) {
      const net = judgeNet(s.team, plans[s.team]);
      return `
        ${panel('What could go wrong for this team', `<ul class="sb-entries sb-risks">${net.risks.map((r) => `<li><span>${escapeHtml(r.text)}</span>${tag(r.covered ? 'Covered' : 'Open', r.covered ? 'good' : 'warn')}</li>`).join('')}</ul>`)}
        ${net.extra.length ? panel('Not worth it here', stepList(net.extra.map((c) => ({ text: `${c.name}: ${c.why}`, kind: 'stopped' })))) : ''}`;
    },
  });
}

export const SHIPPING_SANDBOX_REGISTRY = {
  'ship-bug-path': mountBugPath,
  'ship-pick-inputs': mountPickInputs,
  'ship-test-budget': mountTestBudget,
  'ship-fakes': mountFakes,
  'ship-flaky': mountFlaky,
  'ship-split-pr': mountSplitPr,
  'ship-review': mountReview,
  'ship-pipeline': mountPipeline,
  'ship-gradual': mountGradual,
  'ship-ai-review': mountAiReview,
  'ship-incident': mountIncident,
  'ship-safety-net': mountSafetyNet,
};
