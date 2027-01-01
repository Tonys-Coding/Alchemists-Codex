/** More pieces for drawing labs: cards, tables, and things that move. Used by the rooms of the Databases course. */
import { between, glide, group, label, onTap, set, shape } from './lab-scene.mjs?v=2';

/**
 * Something with a place of its own. A newer move takes over from one that is still going on. To add to it, use
 * Object.assign(sprite(…), {…}): a copy made with { ...sprite(…) } would never hear of its later places.
 */
export function sprite(el, x = 0, y = 0) {
  let turn = 0;
  const me = { el };
  const put = (left, top) => {
    Object.assign(me, { x: left, y: top });
    el.setAttribute('transform', `translate(${left.toFixed(1)} ${top.toFixed(1)})`);
  };
  me.jump = (left, top) => {
    turn += 1;
    put(left, top);
    return me;
  };
  me.to = (left, top, ms = 320) => {
    turn += 1;
    const [mine, from] = [turn, [me.x, me.y]];
    return glide(ms, (t) => mine === turn && put(between(from[0], left, t), between(from[1], top, t)));
  };
  me.fade = (from, to, ms = 240) => glide(ms, (t) => el.setAttribute('opacity', between(from, to, t).toFixed(2)));
  return me.jump(x, y);
}

export const showIf = (el, isShown) => set(el, { display: isShown ? 'inline' : 'none' });

/**
 * A table on paper. `columns` are [name, width] pairs. `cell(row, column)` may return { look, name, press }.
 */
export function drawTable({ at: [x, y], title, columns, rows, height = 22, cell = () => null }) {
  const lefts = columns.map((_, i) => columns.slice(0, i).reduce((sum, [, width]) => sum + width, 0));
  const width = lefts.at(-1) + columns.at(-1)[1];
  const draw = (text, column, top, look, isHead) =>
    group(
      { transform: `translate(${lefts[column]} ${top})` },
      shape('rect', { width: columns[column][1], height, class: isHead ? 't-head' : `t-cell ${look}` }),
      label(text, columns[column][1] / 2, height / 2 + 4, { class: isHead ? 's-tiny is-lit' : 's-ink' })
    );
  return group(
    { transform: `translate(${x} ${y})` },
    title ? label(title, 0, -6, { class: 's-small', 'text-anchor': 'start' }) : null,
    ...columns.map(([name], column) => draw(name, column, 0, '', true)),
    ...rows.flatMap((row, r) =>
      row.map((value, column) => {
        const { look = '', name, press } = cell(r, column) || {};
        const el = draw(value, column, (r + 1) * height, look);
        if (press) {
          onTap(el, name, press);
          el.dataset.key = `${title}-${r}-${column}`;
        }
        return el;
      })
    ),
    shape('rect', { width, height: (rows.length + 1) * height, class: 't-edge' })
  );
}

/** Draw a layer again, and leave the keyboard where it was. */
export function redraw(layer, ...parts) {
  const key = layer.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  layer.replaceChildren(...parts);
  if (key) layer.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

/** A line between two things, such as the thread from an order to its customer. */
export const thread = (from, to, look = '') =>
  shape('path', { d: `M${from.join(' ')}C${(from[0] + to[0]) / 2} ${from[1]} ${(from[0] + to[0]) / 2} ${to[1]} ${to.join(' ')}`, class: `thread ${look}` });

const flame = (x, tall) => shape('path', { d: `M${x} ${18 - tall}q${tall * 0.42} ${tall * 0.55} 0 ${tall}q${-tall * 0.42} ${-tall * 0.45} 0 ${-tall}z`, class: 'flame hearth-flame' });

/** A fireplace around `x`, `y`, for whatever has to go. `is-near` lights its edge. */
export const fireplace = (x, y) =>
  group(
    { class: 'hearth', transform: `translate(${x} ${y})`, 'aria-hidden': 'true' },
    shape('path', { d: 'M-58 34v-64h116v64z', class: 'hearth-brick' }),
    shape('path', { d: 'M-58 -14h16M42 -14h16M-58 4h12M46 4h12M-58 20h16M42 20h16M-30 -30v8M4 -30v8M34 -30v8', class: 'hearth-mortar' }),
    shape('path', { d: 'M-42 34v-40q0 -14 14 -14h56q14 0 14 14v40z', class: 'hearth-mouth' }),
    flame(-16, 26),
    flame(14, 28),
    flame(0, 36),
    shape('path', { d: 'M-28 24h56', class: 'hearth-log' })
  );

/**
 * A lab in several parts, which share one picture. `scenes` holds [name, make] pairs, where `make(room, stage)` returns
 * { show(task), hide() }. `sceneOf` says for each goal which part it belongs to. Each part is made when it's first needed,
 * and once everything is done, the way back to each of them stands under the picture.
 */
export function inScenes(room, stage, scenes, sceneOf) {
  const made = [];
  let open = null;

  function enter(index, task) {
    if (open !== null && open !== index) made[open].hide();
    made[index] ||= scenes[index][1](room, stage);
    open = index;
    made[index].show(task);
    addWays();
  }

  function addWays() {
    if (!sceneOf.every((_, goal) => room.isMet(goal))) return;
    room.bench.choice({
      name: 'Go back to',
      options: scenes.map(([name], i) => [String(i), name]),
      value: String(open),
      pick: (index) => enter(Number(index), sceneOf.lastIndexOf(Number(index))),
    });
  }

  const { reach } = room;
  room.reach = (goal) => {
    const isNew = !room.isMet(goal);
    reach(goal);
    if (isNew) addWays();
  };
  room.onTask = (task) => enter(sceneOf[task], task);
  enter(0, 0);
}
