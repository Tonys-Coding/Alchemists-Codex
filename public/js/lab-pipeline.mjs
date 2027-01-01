/** Shipping Code Safely, lesson 8: arrange the jobs of a pipeline on three computers, and decide what the release waits for. */
import { redraw, sprite } from './lab-pieces.mjs?v=4';
import { asButton, backRoom, clamp, glide, group, label, makeStage, onDrag, set, shape } from './lab-scene.mjs?v=2';
import { JOBS, RELEASE, clock, runPipeline } from './shipping-engine.mjs?v=1';

const HEIGHT = 312;
const LEFT = 16;
const PER_SECOND = 328 / 300;
const LANES = [48, 104, 160];
const RELEASE_Y = 220;
const BAR = 32;
const timeX = (seconds) => LEFT + seconds * PER_SECOND;
const SHORT = { unit: 'unit', browser: 'browser tests', build: 'build' };
const ALL = Object.keys(JOBS);
/* The narrow ones are drawn last, so that a finger finds them between the wide ones. */
const WIDEST_FIRST = [...ALL].sort((a, b) => JOBS[b].seconds - JOBS[a].seconds);

function build(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Three computers and the jobs they run, from left to right in time' });
  const layer = group({});
  const cursor = shape('path', { d: `M0 34V${RELEASE_Y + BAR + 8}`, class: 'tuning-line', display: 'none' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 130, 230] }), layer, cursor);
  room.stage.append(stage);

  let lanes = [['lint', 'unit', 'browser', 'build'], [], []];
  let needs = [...ALL];
  let isCached = false;
  let result = null; // what happened in the last run
  let upTo = Infinity; // while a change runs through, how far it has come
  let isBusy = false;
  const LIMIT = [240, null, 190];
  const plan = () => runPipeline({ lanes, needs, isCached });

  function jobBlock(id, { computer, start, end }) {
    const width = (end - start) * PER_SECOND;
    const state = result && upTo >= (result.jobs[id].end ?? start) ? result.jobs[id].state : '';
    const el = group(
      { class: `job is-${id} ${state ? `is-${state}` : ''}` },
      shape('rect', { x: Math.min(0, width / 2 - 17), y: -10, width: Math.max(width, 34), height: BAR + 20, fill: 'transparent' }),
      shape('rect', { width, height: BAR, class: 'job-bar' }),
      SHORT[id] ? label(SHORT[id], width / 2, BAR / 2 + 3.5, { class: 's-tiny is-inked is-tight' }) : label('lint', width / 2, -6, { class: 's-tiny is-lit' })
    );
    const home = [timeX(start), LANES[computer]];
    const me = sprite(el, ...home);
    asButton(el, `${JOBS[id].text}, ${JOBS[id].seconds} seconds, on computer ${computer + 1}. Press to move it to the next computer`, () => place(id, (computer + 1) % 3, Infinity));
    el.dataset.key = `job-${id}`;
    el.addEventListener('keydown', (event) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!by) return;
      event.preventDefault();
      place(id, computer, clamp(lanes[computer].indexOf(id) + by, 0, lanes[computer].length - 1));
    });
    onDrag(stage, el, {
      start: () => !isBusy && (layer.append(el), true),
      move: ({ x, y }, { from }) => me.jump(home[0] + x - from.x, home[1] + y - from.y),
      end: ({ x, y }, { hasMoved }) => {
        if (!hasMoved) {
          place(id, (computer + 1) % 3, Infinity);
          return;
        }
        const lane = LANES.map((top) => Math.abs(y - top - BAR / 2)).reduce((best, far, i, all) => (far < all[best] ? i : best), 0);
        const { jobs } = plan();
        const before = lanes[lane].filter((other) => other !== id && (timeX(jobs[other].start) + timeX(jobs[other].end)) / 2 < x).length;
        place(id, lane, before);
      },
    });
    return el;
  }

  function place(id, lane, index) {
    if (isBusy) return;
    lanes = lanes.map((jobs) => jobs.filter((other) => other !== id));
    lanes[lane].splice(index, 0, id);
    result = null;
    room.sound('select');
    show();
    const { release } = plan();
    room.say(`A change would now be released after ${clock(release.end)}. Send one through to see it.`);
  }

  function connect(id) {
    if (!needs.includes(id)) needs.push(id);
    result = null;
    room.sound('select');
    show();
    room.say(`The release waits for the ${JOBS[id].text} now. Send the broken change again.`);
  }

  function show() {
    const now = plan();
    const isStopped = result && !result.release;
    const start = timeX(now.release.start);
    const end = now.release.end;
    const limit = LIMIT[room.task()];
    const isOut = result?.release && upTo >= end;
    const plug = group({ transform: `translate(${start} ${RELEASE_Y + BAR / 2})` }, shape('circle', { r: 22, fill: 'transparent' }), shape('circle', { r: 8, class: 'tool-brass' }));
    const missing = ALL.filter((id) => !needs.includes(id));
    const loose = shape('path', { class: 'thread is-waiting' });
    if (missing.length) {
      asButton(plug, `The release waits for ${needs.map((id) => JOBS[id].text).join(', ')}. Press to let it wait for the ${JOBS[missing[0]].text}, too`, () => connect(missing[0]));
      plug.dataset.key = 'plug';
      onDrag(stage, plug, {
        start: () => !isBusy && (layer.append(loose), true),
        move: ({ x, y }) => set(loose, { d: `M${start} ${RELEASE_Y + BAR / 2}L${x} ${y}` }),
        end: ({ x, y }) => {
          loose.remove();
          const over = ALL.find((id) => {
            const job = now.jobs[id];
            return x > timeX(job.start) - 12 && x < timeX(job.end) + 12 && y > LANES[job.computer] - 12 && y < LANES[job.computer] + BAR + 12;
          });
          if (over) connect(over);
        },
      });
    }
    redraw(
      layer,
      ...LANES.flatMap((y, i) => [
        shape('rect', { x: LEFT - 6, y: y - 4, width: 340, height: BAR + 8, class: 'memory-slot' }),
        lanes[i].length
          ? group({}, shape('rect', { x: LEFT, y, width: now.install * PER_SECOND, height: BAR, class: 'machine' }), isCached ? null : label('setup', LEFT + 22, y + BAR / 2 + 4, { class: 's-tiny' }))
          : label(`computer ${i + 1}, free`, LEFT + 4, y + BAR / 2 + 4, { class: 's-tiny', 'text-anchor': 'start' }),
      ]),
      ...needs.map((id) => {
        const job = now.jobs[id];
        const [x, y] = [timeX(job.end), LANES[job.computer] + BAR];
        return shape('path', { d: `M${x - 2} ${y}C${x - 2} ${y + 24} ${start} ${RELEASE_Y - 24} ${start} ${RELEASE_Y + BAR / 2}`, class: `thread ${result?.jobs[id].state === 'failed' && upTo >= job.end ? 'is-waiting' : ''}` });
      }),
      shape('path', { d: `M${LEFT} 268H344`, class: 'chart-axis' }),
      ...[0, 1, 2, 3, 4, 5].flatMap((minute) => [shape('path', { d: `M${timeX(minute * 60)} 264v8`, class: 'chart-axis' }), label(`${minute}:00`, clamp(timeX(minute * 60), 20, 336), 287, { class: 's-tiny' })]),
      limit ? group({}, shape('path', { d: `M${timeX(limit)} 34V268`, class: 'cut-line' }), label(clock(limit), timeX(limit), 28, { class: 's-tiny is-lit' })) : null,
      group(
        { class: `job is-release ${isStopped ? 'is-skipped' : isOut ? (result.toldAt ? 'is-failed' : 'is-passed') : ''}` },
        shape('rect', { x: start, y: RELEASE_Y, width: RELEASE * PER_SECOND, height: BAR, class: 'job-bar' }),
        label(isStopped ? 'no release' : `released ${clock(end)}`, start > 190 ? start - 14 : start + RELEASE * PER_SECOND + 8, RELEASE_Y + BAR / 2 + 4, { class: 's-label is-lit', 'text-anchor': start > 190 ? 'end' : 'start' })
      ),
      ...WIDEST_FIRST.map((id) => jobBlock(id, now.jobs[id])),
      plug
    );
  }

  /** Send one change through. `fails` is the check that finds a mistake in it, if there is one. */
  async function sendChange() {
    if (isBusy) return;
    isBusy = true;
    const task = room.task();
    const fails = [null, 'browser', 'lint'][task];
    result = runPipeline({ lanes, needs, isCached, fails });
    const until = Math.max(...ALL.map((id) => result.jobs[id].end || 0), result.release?.end || 0);
    set(cursor, { display: null });
    let last = '';
    await glide(until * 9, (t) => {
      upTo = t * until;
      set(cursor, { transform: `translate(${timeX(upTo)} 0)` });
      const now = ALL.map((id) => upTo >= (result.jobs[id].end ?? Infinity)).join();
      if (now === last && t < 1) return;
      last = now;
      room.sound('tick');
      show();
    }, (t) => t);
    set(cursor, { display: 'none' });
    upTo = Infinity;
    isBusy = false;
    show();
    judge();
  }

  function judge() {
    const { release, toldAt } = result;
    const planned = plan().release.end;
    const isLongest = plan().release.start === plan().jobs.browser.end;
    if (room.task() === 0) {
      if (planned < 240) {
        room.say(`Released after ${clock(planned)}. The jobs run at the same time, so only the longest chain counts: setup, browser tests, release. That’s the critical path.`, 'is-good');
        room.reach(0);
      } else room.say(`${clock(planned)}. ${lanes.some((jobs) => jobs.length === 4) ? 'Everything waits in one line, although two other computers are free. Drag some jobs over.' : 'The browser tests are the longest job. What still has to wait for them, or keeps them waiting?'}`);
    } else if (room.task() === 1) {
      if (release) {
        room.sound('crack');
        const isEarly = release.start < toldAt;
        room.say(isEarly ? `It was released after ${clock(release.end)}, while the browser tests were still running. They found the mistake at ${clock(toldAt)}. Too late: the release isn’t connected to them.` : 'The browser tests failed, and it was released all the same. Nothing told the release to wait for them.', 'is-bad');
      } else {
        room.say('The browser tests failed, and nothing went out. A check only protects the release if the release waits for it.', 'is-good');
        room.reach(1);
      }
    } else if (toldAt <= 20 && planned < 190) {
      room.say(`A typing mistake shows after ${toldAt} seconds, and a good change is out after ${clock(planned)}. More computers wouldn’t help. Next, you’d have to split the browser tests.`, 'is-good');
      room.reach(2);
    } else if (toldAt > 20) room.say(`You hear about the typing mistake after ${clock(toldAt)}. ${lanes.some((jobs) => jobs[0] === 'lint') ? 'The lint job is first already, but every computer downloads all packages again.' : 'The quickest check should come first.'}`, 'is-bad');
    else room.say(`The mistake shows after ${toldAt} seconds. That’s good. But a change without one takes ${clock(planned)}${isLongest ? '.' : ', because something other than the browser tests holds it up.'}`, 'is-bad');
  }

  function furnish() {
    room.bench.clear();
    if (room.task() === 2) {
      room.bench.choice({
        name: 'The packages it needs',
        options: [['new', 'Download each time'], ['kept', 'Keep for next time']],
        value: isCached ? 'kept' : 'new',
        pick: (value) => {
          isCached = value === 'kept';
          result = null;
          show();
          room.say(isCached ? 'Now each computer is ready after 5 seconds instead of 40.' : 'Each computer downloads everything again. That takes 40 seconds.');
        },
      });
    }
    room.bench.buttons([[['Send a change through', 'Send a broken change', 'Send a typing mistake'][room.task()], sendChange, 'is-main']]);
  }

  room.onTask = (task) => {
    result = null;
    if (task === 1) needs = ['lint', 'unit', 'build'];
    else {
      needs = [...ALL];
      lanes = [['build', 'unit', 'lint'], ['browser'], []];
    }
    furnish();
    show();
    room.say(task === 1 ? 'One wire is missing now. In this change, the Pay button doesn’t work, and only the browser tests can see that. Send it through.' : 'Someone has rearranged the jobs. Drag them into a better order, and see what keeping the packages does.');
  };

  furnish();
  show();
  room.say('One computer does everything, one job after another. Two more are free. Drag the jobs onto them. The release waits for all four.');
}

export const pipelineLab = {
  title: 'The Road to the Release',
  invite: 'Arrange the jobs on three computers, send changes through, and keep a broken one from getting out.',
  emblem: () =>
    group(
      {},
      ...[[-52, -36, 34], [-52, -8, 78], [-52, 20, 50]].map(([x, y, width], i) => shape('rect', { x, y, width, height: 17, class: ['tool-brass', 'tool-wood', 'tool-brass'][i] })),
      shape('path', { d: 'M-18 -28H44V28H0M26 0H44', class: 'wire' }),
      shape('circle', { cx: 46, r: 10, class: 's-wax-edge' })
    ),
  goals: ['Get a change released in less than 4 minutes.', 'Keep a broken change from being released.', 'Hear about a typing mistake within 20 seconds, and release in less than 3:10.'],
  build,
};
