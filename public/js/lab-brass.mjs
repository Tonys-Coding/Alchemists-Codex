/** How AI Generates Code, lesson 3: a barkeeper made of brass, whose program is filled in, changed, and tested. */
import { editScene, nameScene, ruleScene } from './lab-brass-page.mjs?v=1';
import { barkeeper, mugShape, testScene } from './lab-brass-tests.mjs?v=1';
import { inScenes } from './lab-pieces.mjs?v=4';
import { backRoom, group, makeStage, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 344;
const SCENES = [['Gap', ruleScene], ['Name', nameScene], ['Edit', editScene], ['Tests', testScene]];
const SCENE_OF = [0, 1, 2, 3, 3, 3];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'The program of a barkeeper made of brass' });
  stage.append(backRoom({ height: HEIGHT, light: [180, 120, 230] }));
  room.stage.append(stage);
  inScenes(room, stage, SCENES, SCENE_OF);
}

export const brassLab = {
  title: 'Brass Barkeeper',
  invite: 'Hold candles to a program, and watch a model fill its gap. Then clamp an edit into place, and find the order that gives a perfect-looking program away.',
  emblem: () =>
    group(
      {},
      barkeeper(0, -34, 0.86).el,
      shape('rect', { x: -51, y: 4, width: 102, height: 75, class: 'brass-front' }),
      shape('path', { d: 'M-26 12v67M0 12v67M26 12v67', class: 'brass-ridge' }),
      shape('rect', { x: -54, y: 3, width: 108, height: 7, class: 'brass-front is-top' }),
      mugShape(26, 3, true)
    ),
  goals: [
    'You have two candles, and the model only sees the lines they shine on. Make it at least 80% sure of the right code.',
    'It’s making up a package. Let it see the line with the real name.',
    'A bowl of soup now costs 4. Clamp as few lines as you can, so that the edit fits only once, and stamp it.',
    'All tests are green. Find an order for which the barkeeper still asks the wrong price.',
    'The model now writes new programs until your tests pass. Add tests until only the right program is left.',
    'Do it again, with no more than three tests.',
  ],
  build: buildLab,
};
