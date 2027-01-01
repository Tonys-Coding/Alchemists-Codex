/** The rooms of the short courses. Each of those courses has one at most. */
import { apartLab } from './lab-apart.mjs?v=2';
import { imageLab } from './lab-image.mjs?v=2';
import { messengerLab } from './lab-messenger.mjs?v=1';

export const SHORT_LABS = {
  'chromium-page': apartLab,
  'containers-layers': imageLab,
  'mcp-messenger': messengerLab,
};
