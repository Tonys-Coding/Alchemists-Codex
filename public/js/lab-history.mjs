/**
 * The parts of the Git lab where a history hangs on the wall: commits on a cord, and a lantern for every branch and tag. A
 * lantern lights the commit it hangs on and everything before it, and what no lantern lights, Git may throw away. The
 * learner ties branches together, finds lost commits, and gets a key out. The lab itself is in lab-lanterns.mjs.
 */
import { afterReset, changeOf, fromHex, hasSecret, leakedKey, leaveOut, merge, point, reach, rebase, short, sweep, twoBranches } from './git-engine.mjs?v=1';
import { showIf, sprite } from './lab-pieces.mjs?v=4';
import { asButton, clamp, group, keyShape, label, onDrag, set, shape, waxStamp } from './lab-scene.mjs?v=2';

const LANES = [44, 134, 224];
const LEFT = 30;
const PAPER = { x: 12, y: 290, width: 336, height: 96 };
const NEAR = 38;
const CALL = { merge: 'Merge', rebase: 'Rebase' };
const ALL = { 'bread.txt': 'Bread $1\n', 'hours.txt': '9 to 5\n', 'menu.txt': 'Soup $5\n', 'tea.txt': 'Tea $3\n' };

/** A lantern, drawn from its hook down. */
export const lanternShape = (look = '') =>
  group(
    { class: `git-lantern ${look}` },
    shape('path', { d: 'M-5 3a5 5 0 0 1 10 0', class: 'git-lantern-ring' }),
    shape('path', { d: 'M-9 8l5 -5h8l5 5z', class: 'git-lantern-metal' }),
    shape('rect', { x: -7, y: 8, width: 14, height: 13, class: 'git-lantern-glass' }),
    shape('path', { d: 'M0 19.5q-4.5 -3.5 0 -9.5q4.5 6 0 9.5z', class: 'git-lantern-flame' }),
    shape('rect', { x: -9, y: 21, width: 18, height: 3.5, class: 'git-lantern-metal' })
  );

/* ---------- What each task starts with ---------- */

const named = (repo, places) => Object.fromEntries(Object.values(repo.commits).map(({ id, message }) => [id, places[message]]));
const fork = () => {
  const repo = twoBranches();
  const places = { 'Add the menu': [0, 1], 'Add the hours': [1, 1], 'Add tea': [2, 0], 'Raise the tea price': [3, 0], 'Cheaper soup': [2, 2], 'Add bread': [3, 2] };
  return { repo, places: named(repo, places), step: 60 };
};
const STARTS = {
  2: fork,
  3: fork,
  4: () => {
    const { repo, ...rest } = afterReset();
    const places = named(repo, { 'Add the menu': [0, 1], 'Add the hours': [1, 1], 'Try blue': [1, 0], 'Add tea': [2, 1] });
    return { repo, places: { ...places, [rest.draft]: [3, 0], [rest.lost]: [3, 2] }, step: 92, ...rest };
  },
  5: () => {
    const repo = leakedKey();
    return { repo, places: named(repo, { 'Add the menu': [0, 0], 'Add the settings': [1, 0], 'Raise the price': [2, 0], 'Delete the settings': [3, 0] }), step: 92 };
  },
};
const FIRST_WORDS = {
  2: 'Each lantern is a branch. It lights its commit, and everything before it. Drag a commit onto the one where main hangs, to merge it into main.',
  3: 'Rebase copies a commit, and all that follow it on its branch, onto another one. Which commit do you have to drag?',
  4: 'Drag the lantern over the dark wall, and read the log below. Where was main before the reset?',
  5: 'Two commits hold the file with the key. Pull the one that added it down, out of the line. The green lantern is a tag.',
};
const LATER_WORDS = {
  2: 'Drag a commit onto a lantern’s place, and watch which commits are made.',
  3: 'Rebase as you like, and watch which commits go dark.',
  4: 'Hang main wherever you like. The log tells you where it was.',
  5: 'Pull commits out of the line, and sweep up what’s left in the dark.',
};

const inQuotes = ({ message }) => `“${message}”`;
const count = (n, one, many = `${one}s`) => `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] ?? n} ${n === 1 ? one : many}`;
const starting = (text) => text[0].toUpperCase() + text.slice(1);

/* ---------- The wall ---------- */

export function historyScene(room, stage) {
  let task = null;
  let begun = null; // what the task started with
  let repo = null;
  let places = {};
  let past = [];
  let mode = 'merge';
  let held = null; // { bead: id } or { ref: name }, when it was tapped and not dragged
  const beads = new Map();
  const cords = new Map();
  const lamps = new Map();
  const [cordLayer, beadLayer, lampLayer, paper] = Array.from({ length: 4 }, () => group({}));
  set(paper, { transform: `translate(${PAPER.x} ${PAPER.y})` });
  const scene = group({}, cordLayer, beadLayer, lampLayer, paper);
  stage.append(scene);

  const spotOf = (id) => [LEFT + places[id][0] * begun.step, LANES[places[id][1]]];
  const commitOf = (id) => repo.commits[id];
  const isLit = (id) => reach(repo).has(id);

  /* ----- The paper below ----- */

  function write(...rows) {
    paper.replaceChildren(
      shape('rect', { width: PAPER.width, height: PAPER.height, class: 'git-paper' }),
      ...rows.map(([text, look = ''], i) => label(text, 12, rows.length > 4 ? 16 + i * 14.6 : 20 + i * 20, { class: `git-code ${look}`, 'text-anchor': 'start' }))
    );
  }

  function read(id) {
    if (begun.log) {
      write(['git reflog', 'is-soft'], ...begun.log.map((entry, i) => [`${short(entry.id)} HEAD@{${i}}: ${entry.what}`]));
      return;
    }
    const commit = commitOf(id);
    const changed = Object.entries(changeOf(repo, id)).map(([path, text]) => `${path}${text === null ? ' (deleted)' : ''}`);
    write(
      [id],
      [commit.parents.length ? `parent${commit.parents.length > 1 ? 's' : ''} ${commit.parents.map(short).join(' and ')}` : 'no parent', 'is-soft'],
      [inQuotes(commit)],
      [`changes ${changed.join(', ')}`, 'is-soft']
    );
  }

  /* ----- Places ----- */

  /** A free place to the right of the parents, as close to the first of them as possible. */
  function findPlace({ parents }) {
    const [column, lane] = [1 + Math.max(...parents.map((id) => places[id][0])), parents.length > 1 ? 1 : places[parents[0]][1]];
    const lanes = [0, 1, 2].sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane));
    const taken = new Set(Object.keys(repo.commits).filter((id) => places[id]).map((id) => places[id].join()));
    for (let at = column; ; at += 1) {
      const free = lanes.find((one) => !taken.has([at, one].join()));
      if (free !== undefined) return [at, free];
    }
  }

  const beadAt = (x, y, but = null) => {
    let best = null;
    for (const id of Object.keys(repo.commits)) {
      if (id === but) continue;
      const [left, top] = spotOf(id);
      const far = Math.hypot(left - x, top - y);
      if (far < NEAR && (!best || far < best.far)) best = { id, far };
    }
    return best?.id ?? null;
  };
  const markNear = (near) => {
    for (const [id, { el }] of beads) el.classList.toggle('is-near', id === near);
  };
  /** In the dark, the lantern shows what it passes. */
  function shine(x, y) {
    for (const [id, bead] of beads) {
      if (!bead.el.classList.contains('is-dark')) continue;
      const [left, top] = spotOf(id);
      bead.el.style.opacity = x === undefined ? '' : clamp(1.25 - Math.hypot(left - x, top - y) / 90, 0.16, 1).toFixed(2);
    }
  }

  /* ----- Beads and lanterns ----- */

  function makeBead(id, [x, y]) {
    const commit = commitOf(id);
    const el = group(
      { class: 'git-bead' },
      shape('circle', { r: 27, class: 'git-halo' }),
      shape('circle', { r: 19, class: 'git-ring' }),
      waxStamp(fromHex(id), { size: 34 }),
      label(short(id), 0, -23, { class: 'git-hash' }),
      hasSecret(commit) ? group({ class: 'git-key', transform: 'translate(-22 19) rotate(-30) scale(.62)' }, keyShape()) : null
    );
    const bead = sprite(el, x, y);
    asButton(el, '', () => press({ bead: id }));
    let grip = null;
    onDrag(stage, el, {
      start: (at) => {
        grip = [at.x - bead.x, at.y - bead.y];
        return true;
      },
      move: (at) => {
        bead.jump(clamp(at.x - grip[0], 18, 342), clamp(at.y - grip[1], 20, 274));
        markNear(beadAt(bead.x, bead.y, id));
      },
      end: (_at, { hasMoved }) => {
        markNear(null);
        const near = beadAt(bead.x, bead.y, id);
        const [left, top] = spotOf(id);
        const isOut = Math.abs(bead.y - top) > NEAR;
        bead.to(left, top, 220);
        if (!hasMoved) return press({ bead: id });
        letGo();
        if (near) act({ bead: id }, near);
        else if (task === 5 && isOut) takeOut(id);
      },
    });
    beadLayer.append(el);
    return bead;
  }

  function makeLamp(ref) {
    const isTag = /^v\d/.test(ref);
    const el = group(
      { class: `git-lamp ${isTag ? 'is-tag' : ''}` },
      shape('rect', { x: -15, y: 14, width: 30, height: 42, class: 'git-grip' }),
      shape('path', { d: 'M0 16v5', class: 'git-hook' }),
      group({ transform: 'translate(0 19)' }, lanternShape()),
      label(ref, 0, 54, { class: 'git-ref' })
    );
    const lamp = sprite(el, ...spotOf(repo.refs[ref]));
    asButton(el, '', () => press({ ref }));
    let grip = null;
    onDrag(stage, el, {
      start: (at) => {
        grip = [at.x - lamp.x, at.y - lamp.y];
        return true;
      },
      move: (at) => {
        lamp.jump(clamp(at.x - grip[0], 16, 344), clamp(at.y - grip[1], 4, 236));
        markNear(beadAt(lamp.x, lamp.y));
        if (task === 4) shine(lamp.x, lamp.y);
      },
      end: (_at, { hasMoved }) => {
        markNear(null);
        shine();
        if (!hasMoved) return press({ ref });
        letGo();
        const near = beadAt(lamp.x, lamp.y);
        if (near && near !== repo.refs[ref]) act({ ref }, near);
        else hangLamps();
      },
    });
    lampLayer.append(el);
    lamps.set(ref, lamp);
  }

  /** Lanterns on the same commit hang side by side. */
  function hangLamps(ms = 260) {
    const groups = new Map();
    for (const [ref, id] of Object.entries(repo.refs)) groups.set(id, [...(groups.get(id) ?? []), ref]);
    for (const [id, refs] of groups) {
      const [x, y] = spotOf(id);
      const first = clamp(x - (refs.length - 1) * 15, 16, 344 - (refs.length - 1) * 30);
      refs.forEach((ref, i) => {
        const lamp = lamps.get(ref);
        if (ms) lamp.to(first + i * 30, y, ms);
        else lamp.jump(first + i * 30, y);
        set(lamp.el, { 'aria-label': `${/^v\d/.test(ref) ? 'Tag' : 'Branch'} ${ref}, on ${short(id)}` });
      });
    }
  }

  /* ----- Drawing ----- */

  /** How many steps each commit is away from a lantern, so that the light can walk along the cord. */
  function stepsFromLight() {
    const steps = new Map();
    let edge = Object.values(repo.refs);
    for (let n = 0; edge.length; n += 1) {
      edge = edge.filter((id) => commitOf(id) && !steps.has(id));
      for (const id of edge) steps.set(id, n);
      edge = edge.flatMap((id) => commitOf(id).parents);
    }
    return steps;
  }

  const cordPath = ([x, y], [toX, toY]) => (y === toY ? `M${x} ${y}H${toX}` : `M${x} ${y}C${(x + toX) / 2} ${y} ${(x + toX) / 2} ${toY} ${toX} ${toY}`);

  /** `from` says where a new commit comes from, by its name. */
  function draw({ from = {}, isSudden = false } = {}) {
    for (const id of Object.keys(places)) if (!commitOf(id)) delete places[id];
    for (const commit of Object.values(repo.commits).sort((a, b) => a.made - b.made)) {
      places[commit.id] ??= findPlace(commit);
      if (beads.has(commit.id)) continue;
      const start = from[commit.id] && places[from[commit.id]] ? spotOf(from[commit.id]) : spotOf(commit.id);
      beads.set(commit.id, makeBead(commit.id, start));
    }
    for (const [id, bead] of beads) {
      if (commitOf(id)) bead.to(...spotOf(id), isSudden ? 0 : 420);
      else {
        beads.delete(id);
        bead.el.classList.add('is-gone');
        bead.to(bead.x, bead.y + 26, 360);
        bead.fade(0.4, 0, 360).then(() => bead.el.remove());
      }
    }
    const steps = stepsFromLight();
    const ties = new Set();
    for (const { id, parents } of Object.values(repo.commits)) {
      for (const parent of parents.filter(commitOf)) {
        const name = `${id}-${parent}`;
        ties.add(name);
        if (!cords.has(name)) {
          const el = shape('path', { class: 'git-cord' });
          cordLayer.append(el);
          cords.set(name, el);
        }
        const el = cords.get(name);
        set(el, { d: cordPath(spotOf(id), spotOf(parent)) });
        el.style.transitionDelay = `${(steps.get(id) ?? 0) * 110 + 60}ms`;
        el.classList.toggle('is-lit', steps.has(id));
      }
    }
    for (const [name, el] of cords) {
      if (ties.has(name)) continue;
      el.remove();
      cords.delete(name);
    }
    for (const [id, { el }] of beads) {
      const isOn = steps.has(id);
      el.style.setProperty('--wait', `${(steps.get(id) ?? 0) * 110}ms`);
      el.classList.toggle('is-dark', !isOn);
      set(el, { 'aria-label': `${inQuotes(commitOf(id))}, ${short(id)}${hasSecret(commitOf(id)) ? ', holds the key' : ''}${isOn ? '' : ', in the dark'}` });
    }
    for (const ref of Object.keys(repo.refs)) if (!lamps.has(ref)) makeLamp(ref);
    hangLamps(isSudden ? 0 : 320);
  }

  /* ----- Tapping, in place of dragging ----- */

  const partOf = ({ bead, ref }) => (ref ? lamps.get(ref) : beads.get(bead));
  function letGo() {
    const el = held && partOf(held)?.el;
    el?.classList.remove('is-ready');
    el?.setAttribute('aria-pressed', 'false');
    held = null;
  }

  function press(what) {
    const isSame = held && held.bead === what.bead && held.ref === what.ref;
    if (held && what.bead && !isSame) {
      const mover = held;
      letGo();
      act(mover, what.bead);
      return;
    }
    letGo();
    if (isSame) return;
    held = what;
    const { el } = partOf(what);
    el.classList.add('is-ready');
    el.setAttribute('aria-pressed', 'true');
    room.sound('tick');
    if (what.ref) {
      room.say(`Where should ${what.ref} hang? Tap a commit, or tap the lantern again to leave it.`);
      return;
    }
    read(what.bead);
    const commit = commitOf(what.bead);
    if (task === 4) room.say(`${inQuotes(commit)}. To move main, drag its lantern, or tap it first.`);
    else if (task === 5) room.say(`${inQuotes(commit)}. ${hasSecret(commit) ? 'The key is in this one.' : 'There’s no key in this one.'} Pull it out of the line, or press “Leave out”.`);
    else room.say(`${inQuotes(commit)}. Tap the commit it should go to, to ${CALL[mode].toLowerCase()} it. Tap it again to leave it.`);
  }

  /* ----- What a drop does ----- */

  function change(next, options) {
    past.push(repo);
    repo = next;
    room.sound('select');
    draw(options);
  }

  function act({ bead, ref }, target) {
    if (ref) return moveLamp(ref, target);
    if (task === 4) return room.say('Commits stay where they are. It’s the lantern that moves.');
    if (task === 2 || task === 3) return mode === 'merge' ? mergeInto(bead, target) : rebaseOnto(bead, target);
    return rebaseOnto(bead, target);
  }

  function moveLamp(ref, id) {
    const before = reach(repo);
    const old = repo.refs[ref];
    change(point(repo, ref, id));
    read(id);
    if (task === 4) return judgeLost(id);
    const now = reach(repo);
    const gone = [...before].filter((one) => !now.has(one)).length;
    const isAhead = reach(repo, [id]).has(old);
    const text = `${ref} hangs on ${short(id)} now. ${gone ? `${starting(count(gone, 'commit'))} went dark.` : isAhead ? 'It only moved ahead, and that’s all a fast-forward does.' : 'Nothing went dark.'}`;
    judge(text);
  }

  function mergeInto(bead, target) {
    const here = Object.keys(repo.refs).filter((ref) => repo.refs[ref] === target);
    const into = here.includes('main') ? 'main' : here[0];
    if (!into) {
      read(target);
      room.say('You always merge into a branch, and no lantern hangs there.', 'is-bad');
      return;
    }
    const result = merge(repo, bead, into);
    if (result.why === 'has-it') return room.say(`${into} can already reach ${inQuotes(commitOf(bead))}, so there’s nothing to do.`);
    if (result.why === 'conflict') return room.say(`Git stops here: both sides have changed ${result.clash}, and it can’t know which one you want.`, 'is-bad');
    change(result.repo, { from: { [result.made[0]]: bead } });
    read(repo.refs[into]);
    judge(
      result.why === 'moved'
        ? `${into} had nothing of its own, so the lantern only moved ahead. That’s a fast-forward, and no commit was made.`
        : `A new commit, ${short(result.made[0])}, with two parents. Everything else is as it was.`
    );
  }

  const WHY_NOT = {
    'no-branch': ['A rebase works on a branch, without its merge commits. No lantern leads here in a straight line.', 'is-bad'],
    itself: ['That commit comes after this one. It can’t be put on top of itself.', 'is-bad'],
    there: ['It’s right behind that commit already.'],
    first: ['That’s the first commit. There’s nothing before it to go back to.', 'is-bad'],
  };
  const sayWhyNot = ({ why, clash, at }) =>
    why === 'conflict' ? room.say(`Git stops at ${inQuotes(commitOf(at))}: it changes ${clash}, and that isn’t there in the same form.`, 'is-bad') : room.say(...WHY_NOT[why]);

  function takeResult(result, tell) {
    if (result.why !== 'copied') return sayWhyNot(result);
    const before = reach(repo);
    const copied = result.line.filter((id) => !result.dropped.includes(id));
    change(result.repo, { from: Object.fromEntries(result.made.map((id, i) => [id, copied[i]])) });
    read(repo.refs[result.ref]);
    const now = reach(repo);
    const isMissing = (id) => !now.has(id) && !result.line.includes(id);
    judge(tell(result, [...before].filter(isMissing)));
  }

  const rebaseOnto = (bead, target) =>
    takeResult(rebase(repo, bead, target, task === 5 ? 'main' : null), ({ made, dropped, ref }, missing) => {
      if (missing.length && task !== 5) return `Only what you dragged came along. ${inQuotes(commitOf(missing[0]))} came before it on ${ref}, and was left behind.`;
      if (!made.length) return `Everything in there is already on ${short(target)}, so ${ref} only moved.`;
      return `${starting(count(made.length, 'copy', 'copies'))} with new names: ${made.map(short).join(' and ')}. ${dropped.length ? `${inQuotes(commitOf(dropped[0]))} had nothing left to do, and was left out.` : `The old ${made.length > 1 ? 'ones are' : 'one is'} still there, but no lantern leads to ${made.length > 1 ? 'them' : 'it'}.`}`;
    });

  function takeOut(id) {
    const { message } = commitOf(id);
    takeResult(leaveOut(repo, id, 'main'), ({ made, dropped }) => {
      const [first] = dropped;
      return `“${message}” is out of main. ${made.length ? `What came after it has a new name: ${made.map(short).join(' and ')}. ` : ''}${first ? `${inQuotes(commitOf(first))} had nothing left to do, and was left out, too.` : ''}`.trim();
    });
  }

  function sweepUp() {
    letGo();
    const next = sweep(repo);
    const swept = Object.keys(repo.commits).length - Object.keys(next.commits).length;
    if (!swept) {
      room.say('Every commit has light, so there’s nothing to sweep up.');
      return;
    }
    change(next);
    read(repo.refs.main);
    judge(`${starting(count(swept, 'commit'))} swept up, out of the dark.`);
  }

  /* ----- Is the task done? ----- */

  function judge(text) {
    const main = commitOf(repo.refs.main);
    const line = [...reach(repo, [main.id])];
    if (task === 5) return judgeKey(text, main);
    const hasAll = Object.entries(ALL).every(([path, content]) => main.files[path] === content);
    if (!hasAll) return room.say(text);
    const origins = begun.repo.refs;
    const hasOld = [origins.tea, origins.soup].every((id) => line.includes(id));
    const tied = line.find((id) => commitOf(id).parents.length > 1);
    if (task === 2) {
      if (!hasOld) return room.say('Everything is in main now, but as copies with new names. Press “Undo”, and merge instead.', 'is-bad');
      room.say(`${text} Now main leads to both branches, and every old commit has its old name.`, 'is-good');
      return room.reach(2);
    }
    if (tied) return room.say(`Everything is in main, but ${short(tied)} has two parents. Press “Undo”, and rebase one of the branches first.`, 'is-bad');
    room.say('One straight line, and everything is in main. Some commits had to be copied for that, and the old ones stay in the dark.', 'is-good');
    return room.reach(3);
  }

  function judgeLost(id) {
    const { lost, draft, tea, old, log } = begun;
    const words = {
      [lost]: `That’s it. The top line of the log is the reset, so the one below it, ${short(log[1].id)}, is where main was before. In a terminal: git reset --hard 'HEAD@{1}'`,
      [draft]: 'That’s the cake before the last amend. The log has a newer one.',
      [tea]: 'The tea is back, but something came after it. Look at the log again.',
      [old]: 'That’s from another branch. It isn’t in the log at all.',
    };
    room.say(words[id] ?? `main hangs on ${short(id)} now. Two commits are still missing.`, id === lost ? 'is-good' : 'is-bad');
    if (id === lost) room.reach(4);
  }

  function judgeKey(text, main) {
    const holders = Object.values(repo.commits).filter(hasSecret).map(({ id }) => id);
    const lit = holders.filter(isLit);
    const isFromTag = reach(repo, [repo.refs.v1]);
    if (main.files['menu.txt'] !== 'Soup $8\n') return room.say(`${text} But now main has lost the new price, too. Press “Undo”.`, 'is-bad');
    if (!holders.length) {
      room.say('The key is gone from here, in the light and in the dark. Everyone with a clone still has it, so it has to be revoked all the same.', 'is-good');
      return room.reach(5);
    }
    if (!lit.length) return room.say(`${text} No lantern leads to the key anymore, but it’s still there in the dark. Sweep up with git gc. In your own folder, it would wait for about a month first.`);
    if (lit.every((id) => isFromTag.has(id)) && !reach(repo, [repo.refs.main]).has(lit[0])) return room.say(`${text} But v1 still lights the old line, and the key with it.`);
    return room.say(`${text} The key is still in the history of main.`);
  }

  /* ----- The bench ----- */

  function undo() {
    letGo();
    if (!past.length) return room.say('There’s nothing to undo.');
    repo = past.pop();
    draw();
    read(repo.refs.main);
    room.say('One step back.');
  }

  function setBench() {
    room.bench.clear();
    if (task === 2 || task === 3) {
      room.bench.choice({
        name: 'A dragged commit',
        options: [['merge', 'is merged'], ['rebase', 'is rebased']],
        value: mode,
        pick: (next) => {
          letGo();
          mode = next;
          room.say(mode === 'merge' ? 'Merge: drag a commit onto a place with a lantern, and that branch gets it.' : 'Rebase: drag a commit, and it’s copied onto another one, with all that follow it on its branch.');
        },
      });
      room.bench.buttons([['Undo', undo], ['Start again', () => start(task)]]);
    } else if (task === 4) room.bench.buttons([['Start again', () => start(task)]]);
    else {
      const leave = () => {
        if (!held?.bead) return room.say('Tap a commit first, and then leave it out.');
        const { bead } = held;
        letGo();
        return takeOut(bead);
      };
      room.bench.buttons([['Leave out', leave], ['git gc', sweepUp], ['Undo', undo]]);
    }
  }

  function start(next) {
    task = next;
    begun = STARTS[task]();
    ({ repo } = begun);
    places = { ...begun.places };
    past = [];
    held = null;
    mode = task === 2 ? 'merge' : 'rebase';
    for (const layer of [cordLayer, beadLayer, lampLayer]) layer.replaceChildren();
    for (const map of [beads, cords, lamps]) map.clear();
    scene.classList.toggle('is-night', task === 4);
    draw({ isSudden: true });
    read(repo.refs.main);
    setBench();
    room.say((room.isMet(task) ? LATER_WORDS : FIRST_WORDS)[task]);
  }

  return {
    show(next) {
      showIf(scene, true);
      start(next);
    },
    hide: () => showIf(scene, false),
  };
}
