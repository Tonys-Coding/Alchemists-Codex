/** Who the learner is: a name, a portrait, and how they like to study. Kept in this browser. */
import { readStore, writeStore } from './store.mjs?v=1';

export const PROFILE_KEY = 'codex-profile-v1';
export const GOALS = [2, 3, 4, 5, 6, 7];
export const MINUTES = [5, 10, 20];
export const LONGEST_NAME = 24;

const DEFAULTS = { name: '', portrait: 'owl', goal: 4, minutes: 10, interests: [], welcomed: false };

/** Keep only what makes sense, because a backup file can hold anything. */
function tidy(profile) {
  const { name, portrait, goal, minutes, interests, welcomed } = { ...DEFAULTS, ...profile };
  return {
    name: String(name || '').replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME),
    portrait: String(portrait || DEFAULTS.portrait),
    goal: GOALS.includes(goal) ? goal : DEFAULTS.goal,
    minutes: MINUTES.includes(minutes) ? minutes : DEFAULTS.minutes,
    interests: Array.isArray(interests) ? interests.filter((slug) => typeof slug === 'string') : [],
    welcomed: Boolean(welcomed),
  };
}

export const readProfile = () => tidy(readStore(PROFILE_KEY, {}));

export function saveProfile(changes) {
  const profile = tidy({ ...readProfile(), ...changes });
  writeStore(PROFILE_KEY, profile);
  return profile;
}
