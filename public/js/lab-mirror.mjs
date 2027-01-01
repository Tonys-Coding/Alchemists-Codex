/** How AI Generates Pictures and Videos, lesson 3: a diffusion model that really runs, and everything that can steer it. */
import { clipScene, wordsScene } from './lab-mirror-many.mjs?v=1';
import { noiseScene, patchScene } from './lab-mirror-one.mjs?v=1';
import { inScenes } from './lab-pieces.mjs?v=4';
import { backRoom, group, makeStage, shape } from './lab-scene.mjs?v=2';

const HEIGHT = 344;
const SCENES = [['Noise', noiseScene], ['Words', wordsScene], ['Patch', patchScene], ['Clip', clipScene]];
const SCENE_OF = [0, 0, 1, 2, 3, 3];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'Mirrors on a wall. The pictures in them come out of noise' });
  stage.append(backRoom({ height: HEIGHT, light: [150, 120, 240] }));
  room.stage.append(stage);
  inScenes(room, stage, SCENES, SCENE_OF);
}

/** The mirror over the door: noise on the left, and a moon over a hill on the right. */
const specks = Array.from({ length: 34 }, (_, i) => `M${-27 + ((i * 11) % 27)} ${-62 + ((i * 17) % 46)}h3`).join('');

export const mirrorLab = {
  title: 'Clouded Mirror',
  invite: 'Turn a crank until a picture comes out of the noise. Then move its moon, swap its cat, and make a boat sail.',
  emblem: () =>
    group(
      { class: 'fog-emblem' },
      shape('rect', { x: -34, y: -68, width: 68, height: 60, rx: 2, class: 'fog-frame' }),
      shape('rect', { x: -28, y: -62, width: 56, height: 48, class: 'fog-night' }),
      shape('circle', { cx: 14, cy: -48, r: 6, class: 'fog-moon' }),
      shape('path', { d: 'M0 -14v-10q14 -12 28 -2v12z', class: 'fog-hill' }),
      shape('path', { d: specks, class: 'fog-specks' })
    ),
  goals: [
    'Turn the crank until the noise is gone.',
    'Seed 14 has its moon on the right. Hold the lamp to the noise, so that it comes up on the left.',
    'Get a cat at night in all four mirrors, but not the same cat four times.',
    'Turn the cat into a tower. The moon and the sky must stay.',
    'Eight frames, eight different boats. Make them one clip.',
    'Let the boat sail from the right edge to the left. You may only change the first and the last frame.',
  ],
  build: buildLab,
};
