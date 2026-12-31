/** The rooms of the Shipping Code Safely course, by the name each lesson uses for its lab. */
import { alarmLab } from './lab-alarm.mjs?v=1';
import { columnLab } from './lab-column.mjs?v=1';
import { fakeLab } from './lab-fake.mjs?v=1';
import { inputsLab } from './lab-inputs.mjs?v=1';
import { layersLab } from './lab-layers.mjs?v=1';
import { pipelineLab } from './lab-pipeline.mjs?v=1';
import { rippleLab } from './lab-ripple.mjs?v=1';
import { rolloutLab } from './lab-rollout.mjs?v=1';
import { spanLab } from './lab-span.mjs?v=1';
import { threewayLab } from './lab-threeway.mjs?v=1';
import { traceLab } from './lab-trace.mjs?v=1';
import { waitingLab } from './lab-waiting.mjs?v=1';

export const SHIPPING_LABS = {
  'ship-bug-path': rippleLab,
  'ship-pick-inputs': inputsLab,
  'ship-test-budget': spanLab,
  'ship-fakes': fakeLab,
  'ship-flaky': waitingLab,
  'ship-split-pr': threewayLab,
  'ship-review': traceLab,
  'ship-pipeline': pipelineLab,
  'ship-gradual': rolloutLab,
  'ship-incident': columnLab,
  'ship-safety-net': layersLab,
  'ship-alarm': alarmLab,
};
