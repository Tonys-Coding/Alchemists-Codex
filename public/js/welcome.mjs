/** The short welcome for someone new: what this is, who they are, how much they want to study, and what. Four pages, each at its own address. */
import { roomState } from './home.mjs?v=1';
import { button, escapeHtml, frame, plural } from './panels.mjs?v=1';
import { readProfile, saveProfile } from './profile.mjs?v=1';
import { readProgress } from './progress.mjs?v=1';
import { mountRoom, roomWords } from './room.mjs?v=1';
import { isShort } from './slate.mjs?v=9';
import { subjectIcon } from './sprites.mjs?v=1';
import { facePicker, nameField, studyGoals } from './you.mjs?v=1';

const STEPS = ['', 'card', 'goal', 'courses'];
const addressOf = (at) => ['#/welcome', STEPS[at]].filter(Boolean).join('-');

const hello = (progress) => `
  <div class="gh-room"><div class="gh-room-view"><canvas data-room role="img" aria-label="${escapeHtml(roomWords(roomState(progress)))}"></canvas></div></div>
  <div class="gh-welcome-words">
    <h1 tabindex="-1">Welcome to Alchemist’s Codex</h1>
    <p>Short lessons on how software works, with labs where you try it yourself. This is your room. It fills up as you learn.</p>
  </div>`;

const heading = (title, text) => `<div class="gh-welcome-words"><h1 tabindex="-1">${title}</h1><p>${text}</p></div>`;

const who = ({ profile }) => `
  ${heading('Who’s studying?', 'Your name and portrait go on your guild card.')}
  <section class="gh-sheet gh-form">${nameField(profile)}</section>
  <section class="gh-sheet">${facePicker(profile)}</section>`;

const howMuch = ({ profile }) => `
  ${heading('How much do you want to study?', 'A little, often, works best. You can change this later in Settings.')}
  <section class="gh-sheet is-list">${studyGoals(profile)}</section>`;

function whatFirst({ profile, topics }) {
  const pick = (topic) => {
    const key = `${topic.category}/${topic.slug}`;
    return `
      <li><button type="button" class="gh-pick" data-act="interest" data-value="${escapeHtml(key)}" aria-pressed="${profile.interests.includes(key)}">
        ${frame(subjectIcon(topic.category))}
        <span><b>${escapeHtml(topic.title)}</b><small>${isShort(topic) ? 'Short course' : 'Course'}, ${plural(topic.lessons.length, 'lesson')}</small></span>
        <i class="gh-check" aria-hidden="true"></i>
      </button></li>`;
  };
  return `
    ${heading('What would you like to learn?', 'Pick any that sound good. Your plan begins with one of them.')}
    <section class="gh-sheet is-list"><ul class="gh-lines">${[...topics].sort((a, b) => isShort(a) - isShort(b)).map(pick).join('')}</ul></section>`;
}

/** `app` is described in guild.mjs. `award` puts trophies that a backup brought on the shelf. */
export function makeWelcome(app, { award }) {
  const read = () => readProgress(app.state.workspace);
  const finish = () => {
    saveProfile({ welcomed: true });
    app.playSfx('seal');
    return app.go('#/', { replace: true });
  };

  const pages = {
    welcome: {
      tab: 'today',
      load: (name) => {
        const progress = read();
        const at = STEPS.indexOf(name);
        // Which course to begin with matters only to someone who hasn't begun.
        const count = progress.topics.length && !progress.lessons.done ? STEPS.length : STEPS.length - 1;
        if (at < 0 || at >= count) return { redirect: addressOf(0) };
        const isLast = at === count - 1;
        const next = isLast ? { text: 'Enter the guild hall', act: 'welcome-done' } : { text: at ? 'Next' : 'Get started', href: addressOf(at + 1) };
        const html = `
          <div class="gh-welcome">
            <header class="gh-welcome-top">
              ${at ? `<a class="gh-welcome-link" href="${addressOf(at - 1)}" data-act="up"><i class="gh-chevron"></i>Back</a>` : '<span></span>'}
              <p class="gh-beads" role="img" aria-label="Step ${at + 1} of ${count}">${Array.from({ length: count }, (_, i) => `<i class="${i <= at ? 'is-on' : ''}"></i>`).join('')}</p>
              <button type="button" class="gh-welcome-link" data-act="welcome-done">Skip</button>
            </header>
            ${[hello, who, howMuch, whatFirst][at](progress)}
            <div class="gh-welcome-next">
              ${button({ ...next, isPrimary: true })}
              ${at ? '' : button({ text: 'I have a backup', act: 'welcome-backup' })}
            </div>
          </div>`;
        return { title: 'Welcome', up: '#/', html, hasOwnTitle: true, isQuiet: true };
      },
      setUp: (root) => {
        const canvas = root.querySelector('[data-room]');
        if (canvas) mountRoom(canvas, roomState(read()));
        root.querySelector('[data-field="name"]')?.addEventListener('input', (event) => saveProfile({ name: event.target.value }));
      },
    },
  };

  const actions = {
    'welcome-done': finish,
    'welcome-backup': async () => {
      if (!(await app.loadBackup())) return;
      award({ isOld: true });
      await finish();
    },
    interest: (el) => {
      const isChosen = el.getAttribute('aria-pressed') !== 'true';
      const others = readProfile().interests.filter((key) => key !== el.dataset.value);
      saveProfile({ interests: isChosen ? [...others, el.dataset.value] : others });
      el.setAttribute('aria-pressed', String(isChosen));
      app.playSfx('select');
    },
  };

  return { pages, actions };
}
