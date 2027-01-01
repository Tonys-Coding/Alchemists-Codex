/** The rooms of the Shipping Code Safely course, by the name each lesson uses for its lab. */
import { alarmLab } from './lab-alarm.mjs?v=2';
import { columnLab } from './lab-column.mjs?v=2';
import { fakeLab } from './lab-fake.mjs?v=2';
import { inputsLab } from './lab-inputs.mjs?v=2';
import { layersLab } from './lab-layers.mjs?v=2';
import { pipelineLab } from './lab-pipeline.mjs?v=2';
import { rippleLab } from './lab-ripple.mjs?v=2';
import { rolloutLab } from './lab-rollout.mjs?v=2';
import { spanLab } from './lab-span.mjs?v=2';
import { threewayLab } from './lab-threeway.mjs?v=2';
import { traceLab } from './lab-trace.mjs?v=2';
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
