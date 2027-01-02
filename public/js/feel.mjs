/** What pressing things feels like: quiet sounds, and short vibrations on phones that can do them from a web page. */
import { readStore, writeStore } from './store.mjs?v=1';

const SOUND_KEY = 'codex-sfx';
const TOUCH_KEY = 'codex-touch';

/**
 * Each sound is a few notes, [Hz, start] in seconds, or one that glides from its first pitch to its last.
 * `touch` is the vibration that goes with it, in milliseconds on, off, and on again.
 */
const FEELS = {
  select: { wave: 'triangle', notes: [[340, 0], [460, 0.03]], length: 0.08, loudness: 0.035, touch: 8 },
  confirm: { wave: 'square', notes: [[440, 0], [660, 0.05]], length: 0.13, loudness: 0.03, touch: 14 },
  seal: { wave: 'square', notes: [[523.25, 0], [659.25, 0.06], [783.99, 0.12], [1046.5, 0.18]], length: 0.32, loudness: 0.035, touch: [14, 60, 26] },
  scroll: { wave: 'triangle', glide: [280, 520, 0.12], length: 0.14, loudness: 0.03 },
  tick: { wave: 'square', glide: [190, 120, 0.02], length: 0.025, loudness: 0.015 },
  crack: { wave: 'square', glide: [150, 45, 0.14], length: 0.17, loudness: 0.04, touch: [22, 50, 22] },
};

let audio = null;
let softly = null; // takes the edge off the square waves

export const isSoundOn = () => readStore(SOUND_KEY, false) === true;
export const setSound = (isOn) => writeStore(SOUND_KEY, isOn);

/** Only Android lets a page do this. An iPhone has no way to, so there it isn't offered. */
export const canTouch = () => typeof navigator.vibrate === 'function' && window.matchMedia('(pointer: coarse)').matches;
export const isTouchOn = () => canTouch() && readStore(TOUCH_KEY, true) !== false;
export const setTouch = (isOn) => writeStore(TOUCH_KEY, isOn);

function sound({ wave, notes, glide, length, loudness }) {
  if (!audio) {
    audio = new AudioContext();
    softly = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 2400 });
    softly.connect(audio.destination);
  }
  if (audio.state !== 'running') audio.resume().catch(() => {}); // a phone stops it when the app goes to the background
  const now = audio.currentTime;
  const tone = new OscillatorNode(audio, { type: wave });
  const volume = new GainNode(audio, { gain: 0 });
  if (glide) {
    tone.frequency.setValueAtTime(glide[0], now);
    tone.frequency.exponentialRampToValueAtTime(glide[1], now + glide[2]);
  } else for (const [pitch, start] of notes) tone.frequency.setValueAtTime(pitch, now + start);
  volume.gain.setValueAtTime(loudness, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + length);
  tone.connect(volume).connect(softly);
  tone.start(now);
  tone.stop(now + length + 0.01);
}

/** Let the learner hear and feel what just happened. `name` is one of FEELS. */
export function feel(name = 'select') {
  const what = FEELS[name] || FEELS.select;
  try {
    if (what.touch && isTouchOn()) navigator.vibrate(what.touch);
    if (isSoundOn()) sound(what);
  } catch {
    // It is only decoration, so the app goes on without it.
  }
}
