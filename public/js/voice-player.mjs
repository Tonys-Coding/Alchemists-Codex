/** Plays what the voice engine makes. Where there's no sound, everything else still runs on time. */
import { RATE, thirdOf } from './voice-engine.mjs?v=1';

const LOUDEST = 0.5;
let speaker = null;
let isSilent = false;

/** Turn the voice off for places where nobody else should hear it. Returns whether it's silent now. */
export function toggleVoice() {
  isSilent = !isSilent;
  return isSilent;
}

/** The way out to the speaker. Browsers only open it after a tap or a key, so nothing may ask for it earlier. */
function getSpeaker() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || isSilent) return null;
  speaker ||= new Context();
  if (speaker.state !== 'running') speaker.resume().catch(() => {});
  return speaker;
}

/** Play `sound` once. `stop` ends it early. */
export function playSound(sound) {
  const out = getSpeaker();
  if (!out) return { stop() {} };
  const peak = sound.reduce((most, value) => Math.max(most, Math.abs(value)), 0.001);
  const buffer = out.createBuffer(1, sound.length, RATE);
  buffer.getChannelData(0).set(sound);
  const [source, volume] = [out.createBufferSource(), out.createGain()];
  source.buffer = buffer;
  volume.gain.value = Math.min(0.6, LOUDEST / peak);
  source.connect(volume).connect(out.destination);
  source.start();
  return {
    stop() {
      volume.gain.setTargetAtTime(0, out.currentTime, 0.012);
      source.stop(out.currentTime + 0.08);
    },
  };
}

const WIDTHS = [75, 90, 140, 220];

/** A vowel that goes on for as long as it's held, and follows the mouth: the same buzz and resonances as in the engine. */
export function holdVowel(first) {
  const out = getSpeaker();
  if (!out) return { change() {}, stop() {} };
  const [buzz, volume] = [out.createOscillator(), out.createGain()];
  buzz.type = 'sawtooth';
  const throat = WIDTHS.map(() => Object.assign(out.createBiquadFilter(), { type: 'lowpass' }));
  [buzz, ...throat, volume, out.destination].reduce((from, to) => from.connect(to));
  const change = ({ bands: [one, two], pitch, size }, isNow = false) => {
    const go = (setting, value) => (isNow ? setting.setValueAtTime(value, out.currentTime) : setting.setTargetAtTime(value, out.currentTime, 0.015));
    go(buzz.frequency, pitch);
    [one / size, two / size, thirdOf(two) / size, 3500 / size].forEach((at, i) => {
      go(throat[i].frequency, at);
      go(throat[i].Q, 20 * Math.log10(at / WIDTHS[i])); // browsers want the sharpness of this filter in decibels
    });
  };
  change(first, true);
  volume.gain.setValueAtTime(0, out.currentTime);
  volume.gain.setTargetAtTime(0.09, out.currentTime, 0.03);
  buzz.start();
  return {
    change,
    stop() {
      volume.gain.setTargetAtTime(0, out.currentTime, 0.03);
      buzz.stop(out.currentTime + 0.25);
    },
  };
}
