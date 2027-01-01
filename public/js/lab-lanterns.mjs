/** What Git Stores, lesson 3: how content gets its name, how a name climbs up to the commit, and what the lanterns reach. */
import { historyScene, lanternShape } from './lab-history.mjs?v=1';
import { carryScene, namesScene } from './lab-names.mjs?v=1';
import { inScenes } from './lab-pieces.mjs?v=4';
import { backRoom, group, makeStage, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 392;
const SCENE_OF = [0, 1, 2, 2, 3, 4];
const SCENES = [['Name', namesScene], ['Folder', carryScene], ['Merge', historyScene], ['Lost', historyScene], ['Key', historyScene]];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Files, folders, and commits, with the names that Git gives them' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 150, 250] }));
  room.stage.append(stage);
  inScenes(room, stage, SCENES, SCENE_OF);
}

export const lanternLab = {
  title: 'Lantern Line',
  invite: 'Find a file by its name, tie two branches together, and bring lost commits back out of the dark.',
  emblem: () =>
    group(
      { class: 'git-emblem' },
      shape('path', { d: 'M-46 -22H46M-8 -22Q8 -50 34 -50', class: 'git-cord is-lit' }),
      ...[[-42, -22], [-8, -22], [34, -50]].map(([cx, cy]) => shape('circle', { cx, cy, r: 9, class: 'git-knob' })),
      group({ transform: 'translate(40 -22) scale(1.1)' }, shape('circle', { r: 9, class: 'git-knob' })),
      group({ transform: 'translate(40 -12) scale(1.5)' }, lanternShape())
    ),
  goals: [
    'Somewhere in here is the file named 43bbdd0. Find out what it says.',
    'site.css has changed. Carry its new name up, all the way to the commit.',
    'Bring tea and soup into main. Every commit keeps its name.',
    'The same again, but in one straight line: no commit with two parents.',
    'After a reset, two commits are gone. Find them in the dark.',
    'A key got into the history. Get rid of it, in the light and in the dark.',
  ],
  build: buildLab,
};
