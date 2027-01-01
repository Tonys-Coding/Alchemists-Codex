/** How AI Listens and Speaks, lesson 3: a voice and an ear that really calculate, from one vowel to a whole talk. */
import { face, mouthScene, wordScene } from './lab-mask-one.mjs?v=1';
import { tuneScene, turnScene } from './lab-mask-two.mjs?v=1';
import { inScenes } from './lab-pieces.mjs?v=4';
import { backRoom, makeStage } from './lab-scene.mjs?v=2';

const HEIGHT = 344;
const SCENES = [['Mouth', mouthScene], ['Word', wordScene], ['Tune', tuneScene], ['Turns', turnScene]];
const SCENE_OF = [0, 0, 1, 1, 2, 3, 3];

function buildLab(room) {
  const stage = makeStage({ height: HEIGHT, name: 'A carved mask of leaves that talks, and the picture of its sound' });
  stage.append(backRoom({ height: HEIGHT, light: [110, 130, 230] }));
  room.stage.append(stage);
  inScenes(room, stage, SCENES, SCENE_OF);
}

export const maskLab = {
  title: 'Talking Mask',
  invite: 'Move a carved mouth and hear it sing. Then make a word out of silence, fool its ear, and talk with it without being cut off.',
  emblem: () => {
    const still = face(0, -42, 0.36);
    still.showCorner(false);
    still.pose({ open: 0.5, wide: 0.5 });
    return still.el;
  },
  goals: [
    'Move the mouth until the ear has heard all three: “ah”, “ee”, and “oo”.',
    'The guest only ever says “ah”. Copy the voice, and then let it say “ee”.',
    'Turn “say” into “stay”, without adding any sound.',
    'The voice says “say”. Get the ear to write “stay” all the same, without touching the word.',
    'Make the same two words ask a question.',
    'Pause for a second without being cut off, and still get your answer within half a second.',
    'Cut in while the mask talks, before it names the price.',
  ],
  build: buildLab,
};
