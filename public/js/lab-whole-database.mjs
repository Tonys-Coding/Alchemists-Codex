/** Databases, Final Challenge: the whole database in one picture. Requests come in, and the learner sends each one through the right parts. */
import { sprite } from './lab-pieces.mjs?v=2';
import { backRoom, group, label, makeStage, onTap, shape } from './lab-scene.mjs?v=2';

const PARTS = {
  planner: { at: [66, 124], name: 'Planner', icon: 'M-14 8L-2 -8L4 2L14 -10M8 -10h6v6', does: 'compares the ways to get the rows' },
  index: { at: [180, 124], name: 'Index', icon: 'M0 -10L-13 8M0 -10V8M0 -10L13 8M-17 9h8M-4 9h8M9 9h8', does: 'finds where a row is' },
  locks: { at: [294, 124], name: 'Locks', icon: 'M-6 -2v-5a6 6 0 0 1 12 0v5M-10 -2h20v12h-20z', does: 'makes others wait for a row' },
  memory: { at: [112, 206], name: 'Memory', icon: 'M-15 -8h9v16h-9zM-4 -8h9v16h-9zM7 -8h9v16h-9z', does: 'keeps pages that were used recently' },
  log: { at: [248, 206], name: 'Log', icon: 'M-10 -11h20v21h-20zM-6 -5h12M-6 0h12M-6 5h8', does: 'writes changes down in order' },
  disk: { at: [112, 288], name: 'Pages on disk', icon: 'M-14 -7c0 -5 28 -5 28 0v14c0 5 -28 5 -28 0zM-14 -7c0 5 28 5 28 0', does: 'keeps every page' },
  follower: { at: [248, 288], name: 'Follower', icon: 'M-16 -9h13v18h-13zM3 -9h13v18h-13zM-3 0h6', does: 'has a copy on another machine' },
};

/* One list of requests for each task. `ask` is shown when it comes in, and each step says why this part is next. */
const TASKS = [
  [
    {
      text: ['SELECT * FROM orders', 'WHERE id = 1006'],
      ask: 'The database has just started, and nobody has asked anything yet. Who looks at the query first?',
      steps: [
        ['planner', 'One row out of a million, and there is an index on id. The planner chooses the index.', 'SQL only says what you want. Somebody has to decide how to get it.'],
        ['index', 'Three signposts down, and there is the address: a page, and a place on it.', 'The plan is made: use the index. So go and look up the address.'],
        ['memory', 'The page isn’t here. That’s no surprise right after a start.', 'You know which page you need. Where do you look before you take the slow way?'],
        ['disk', 'The page comes from disk and stays in memory for next time.', 'It isn’t in memory. There is only one other place on this machine.'],
      ],
    },
    {
      text: ['SELECT * FROM orders', 'WHERE id = 1006'],
      ask: 'The same query, a moment later.',
      steps: [
        ['planner', 'The same plan: use the index.', 'Every query is planned first.'],
        ['index', 'The same address.', 'The plan says index.'],
        ['memory', 'A cache hit. No trip to the disk this time, and the answer is there about a thousand times faster.', 'You know the page. Where is it now?'],
      ],
    },
    {
      text: ['SELECT AVG(total)', 'FROM orders'],
      ask: 'This one needs every row of the table.',
      steps: [
        ['planner', 'All rows are needed, so an index would only be a detour. The planner chooses a full scan.', 'Every query is planned first.'],
        ['memory', 'One page is here already, the one from before. That saves one trip out of 8,334.', 'No index this time. Which pages do you have already?'],
        ['disk', 'All the other pages, one after another. Reading in order is what disks do best.', 'Nearly the whole table is still missing.'],
      ],
    },
  ],
  [
    {
      text: ['UPDATE products SET stock = stock − 1', 'WHERE id = 1;  COMMIT'],
      ask: 'Someone buys a lamp, and others may want the same one. The page is in memory. Send the change through.',
      steps: [
        ['planner', 'An UPDATE has to find its row too. The planner chooses the index.', 'Changing a row begins like reading one.'],
        ['index', 'Found: the page and the place on it.', 'The plan says index.'],
        ['locks', 'The row is locked. Anyone else who wants to change it has to wait until the COMMIT.', 'Before you touch the row, make sure that nobody else is changing it.'],
        ['memory', 'A new version of the row is on the page, in memory. On disk, the page is still the old one.', 'The row is yours. The page is in memory already, so change it there.'],
        ['log', 'The change and the commit record are on disk. Now the app hears “saved”, and the lock is released.', 'If the power failed now, the change would be gone. What has to be on disk before you may say “saved”?'],
        ['follower', 'The follower gets the same log lines and replays them. The page itself goes to disk later, at the next checkpoint.', 'This machine is done for now. Who else needs to hear about it?'],
      ],
    },
  ],
  [
    {
      text: ['The power fails.', 'Then the database starts again.'],
      ask: 'Memory is empty. The page on disk is old, and the lamp was reported as sold. Where do you begin?',
      steps: [
        ['log', 'The transaction has a commit record, so it counts. The change has to be made again.', 'One place on this disk knows what was promised.'],
        ['disk', 'Here is the old page. It’s loaded, and the change is replayed on it.', 'You know the change. Now you need the page that it belongs on.'],
      ],
    },
    {
      text: ['The leader’s disk breaks.', 'Everything on it is gone.'],
      ask: 'The log, the pages, and the index are all lost. What’s left?',
      steps: [['follower', 'It has replayed the same log, so it has the data. It becomes the new leader. With asynchronous replication, the last few changes could be missing.', 'Nothing on this machine survived.']],
    },
    {
      text: ['SELECT * FROM orders', 'WHERE placed_at > \u2026 (90% of all rows)'],
      ask: 'The new leader gets its first query. There is an index on placed_at, but nine out of ten rows match.',
      steps: [
        ['planner', 'With that many rows, nearly every page is needed anyway. A full scan is cheaper, although there is an index.', 'Every query is planned first.'],
        ['memory', 'A few pages are here, because the follower kept them while it was replaying.', 'The planner decided against the index. What comes next in a full scan?'],
        ['disk', 'And the rest from disk.', 'Most pages are still missing.'],
      ],
    },
  ],
];

const WRONG = {
  planner: 'The plan is made only once, at the start.',
  index: 'The index only knows addresses.',
  locks: 'There is nothing to lock at this point.',
  memory: '',
  log: '',
  disk: 'That would be a slow trip too early.',
  follower: 'That’s another machine. This one isn’t finished yet.',
};

function build(room) {
  const stage = makeStage({ height: 332, name: 'A whole database: planner, index, locks, memory, log, pages on disk, and a follower' });
  const paper = group({});
  const numbers = group({ 'pointer-events': 'none' });
  const token = sprite(group({ 'pointer-events': 'none' }, shape('circle', { r: 9, class: 'tool-brass' }), shape('circle', { r: 4, class: 'result-board' })), 180, 78);
  stage.append(backRoom({ height: 332, light: [180, 60, 210] }), shape('path', { d: 'M66 124H294M112 206H248M112 206V288M248 206V288M180 124L112 206M294 124L248 206', class: 'wire is-dim' }), paper);
  const plates = Object.entries(PARTS).map(([id, { at, name, icon, does }]) => {
    const el = group(
      { transform: `translate(${at.join(' ')})`, class: 'db-part' },
      shape('rect', { x: -53, y: -31, width: 106, height: 62, class: 'result-board' }),
      shape('path', { d: icon, transform: 'translate(0 -8)', class: 'part-icon' }),
      label(name, 0, 21, { class: 's-small' })
    );
    onTap(el, `${name}: ${does}`, () => press(id));
    stage.append(el);
    return { id, el };
  });
  stage.append(numbers, token.el);
  room.stage.append(stage);

  let turn = 0; // which request of this task
  let step = 0;
  let mistakes = 0;
  let isWaiting = false; // the request is done, and the next one hasn't come in yet
  const [nextButton] = room.bench.buttons([['Next request', () => begin(turn + 1), 'is-main']]);

  const requests = () => TASKS[room.task()];

  function begin(next) {
    turn = next;
    step = 0;
    isWaiting = false;
    nextButton.parentElement.hidden = true;
    const { text, ask } = requests()[turn];
    paper.replaceChildren(shape('rect', { x: 14, y: 10, width: 332, height: 56, class: 'tag-paper' }), label(text[0], 180, 34, { class: 's-ink is-strong' }), label(text[1], 180, 53, { class: 's-ink is-strong' }));
    numbers.replaceChildren();
    for (const { el } of plates) el.classList.remove('is-used', 'is-now');
    token.jump(180, 76);
    room.say(ask);
  }

  function press(id) {
    if (isWaiting) return;
    const { steps } = requests()[turn];
    const [part, said, hint] = steps[step];
    if (id !== part) {
      mistakes += 1;
      room.sound('crack');
      room.say(`Not the ${PARTS[id].name.toLowerCase()} yet. ${steps.slice(0, step).some(([done]) => done === id) ? 'You’ve been there.' : WRONG[id]} ${hint}`.replace('  ', ' ').replace('pages on disk yet', 'disk yet'), 'is-bad');
      return;
    }
    step += 1;
    const [x, y] = PARTS[id].at;
    for (const plate of plates) plate.el.classList.toggle('is-now', plate.id === id);
    plates.find((plate) => plate.id === id).el.classList.add('is-used');
    token.to(x + 40, y - 20, 340);
    numbers.append(group({ transform: `translate(${x - 41} ${y - 19})` }, shape('circle', { r: 9, class: 'read-dot' }), label(step, 0, 4.5, { class: 's-ink is-strong' })));
    room.sound('tick');
    if (step < steps.length) {
      room.say(said);
      return;
    }
    isWaiting = true;
    room.sound('seal');
    if (turn + 1 < requests().length) {
      room.say(said, 'is-good');
      nextButton.parentElement.hidden = false;
      return;
    }
    const task = room.task();
    room.reach(task);
    room.say(task < 2 ? said : `${said} That was the last request. ${mistakes ? `You took ${mistakes} wrong ${mistakes === 1 ? 'turn' : 'turns'} in all. Come back in a few days and try it with none.` : 'And not one wrong turn.'}`, 'is-good');
  }

  room.onTask = (task) => {
    if (task === 0) mistakes = 0;
    begin(0);
  };
  room.onTask(0);
}

const emblem = () =>
  group(
    {},
    shape('path', { d: 'M-28 -24H28M-28 24H28M-28 -24V24M28 -24V24M-28 -24L28 24', class: 'wire' }),
    ...[[-28, -24], [28, -24], [-28, 24], [28, 24]].map(([x, y]) => shape('rect', { x: x - 15, y: y - 12, width: 30, height: 24, class: 'tag-paper' })),
    shape('circle', { r: 9, class: 'tool-brass' })
  );

export const wholeDatabaseLab = {
  title: 'The whole database',
  invite: 'All the parts in one picture. Requests come in, then the power fails, and you decide which part acts next.',
  emblem,
  goals: ['Answer three queries', 'Save a change so that it can’t get lost', 'Bring the database back after two failures'],
  build,
};
