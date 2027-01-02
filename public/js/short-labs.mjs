/** The rooms of the short courses. Each of those courses has one at most. */
import { apartLab } from './lab-apart.mjs?v=3';
import { brassLab } from './lab-brass.mjs?v=1';
import { imageLab } from './lab-image.mjs?v=3';
import { keeperLab } from './lab-keeper.mjs?v=1';
import { lanternLab } from './lab-lanterns.mjs?v=1';
import { maskLab } from './lab-mask.mjs?v=1';
import { messengerLab } from './lab-messenger.mjs?v=2';
import { mirrorLab } from './lab-mirror.mjs?v=1';

export const SHORT_LABS = {
  'chromium-page': apartLab,
  'containers-layers': imageLab,
  'mcp-messenger': messengerLab,
  'cdn-keeper': keeperLab,
  'git-lanterns': lanternLab,
  'pictures-noise': mirrorLab,
  'voice-mask': maskLab,
  'code-barkeeper': brassLab,
};
