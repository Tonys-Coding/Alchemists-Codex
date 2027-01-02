/** The pages about the learner, and what the buttons on them do. guild.mjs puts them with the rest. */
import { roomState } from './home.mjs?v=1';
import { setTouch } from './feel.mjs?v=1';
import { isHomeScreenApp } from './offline.mjs?v=1';
import { button, escapeHtml, pxIcon } from './panels.mjs?v=1';
import { readProfile, saveProfile } from './profile.mjs?v=1';
import { progressPage, setUpProgress } from './progress-page.mjs?v=1';
import { readProgress } from './progress.mjs?v=1';
import { calendarFile, daysFor, googleLink, setBadge, WEEKDAYS } from './reminders.mjs?v=1';
import { cardWords, drawShareCard, SIZE } from './share-card.mjs?v=1';
import { shelfOf } from './trophies.mjs?v=1';
import { notesPage, profilePage, reminderPage, settingsPage, trophiesPage, youPage } from './you.mjs?v=1';

const YOU = '#/you';

/**
 * `app` is described in guild.mjs. `award` puts trophies that have been reached on the shelf,
 * and `drawDue` shows again how many lessons are due.
 */
export function makeYouPages(app, { award, drawDue }) {
  const read = () => readProgress(app.state.workspace);
  let reminder = null; // { days, time }, while the learner sets it up
  const isAppleApp = () => 'standalone' in navigator && isHomeScreenApp();
  const eventNow = () => ({ ...reminder, minutes: readProfile().minutes, address: new URL('.', location.href).href });

  const pages = {
    you: {
      load: () => ({ title: 'You', up: '#/', html: youPage(read()), isTab: true, corner: [{ href: '#/settings', label: 'Settings', icon: pxIcon('gear') }] }),
    },

    profile: {
      load: () => ({ title: 'Your card', up: YOU, html: profilePage(read()) }),
      setUp: (root) => {
        const input = root.querySelector('[data-field="name"]');
        input.addEventListener('input', () => saveProfile({ name: input.value }));
        input.addEventListener('keydown', (event) => event.key === 'Enter' && input.blur());
      },
    },

    trophies: {
      load: () => {
        const progress = read();
        const items = shelfOf(progress);
        return { title: 'Trophies', up: YOU, below: `${items.filter((item) => item.isEarned).length} of ${items.length} earned`, html: trophiesPage(progress) };
      },
    },

    settings: {
      load: () => ({ title: 'Settings', up: YOU, html: settingsPage(read(), app.device()) }),
    },

    reminder: {
      open: () => (reminder = { days: daysFor(readProfile().goal), time: '18:00' }),
      load: () => {
        const html = reminderPage({ weekdays: WEEKDAYS, ...reminder, google: googleLink(eventNow()), isAppleApp: isAppleApp() });
        return { title: 'Remind me', up: '#/settings', below: 'Your calendar does the reminding, so it works while the Codex is closed.', html };
      },
      setUp: (root) => {
        root.querySelector('[data-field="time"]').addEventListener('input', (event) => {
          if (!event.target.value) return;
          reminder.time = event.target.value;
          root.querySelector('[data-google]').href = googleLink(eventNow());
        });
      },
    },

    notes: {
      load: async () => ({ title: 'My notes', up: YOU, html: notesPage(await app.getDetails()) }),
    },

    progress: {
      load: () => ({ title: 'Progress', up: YOU, html: progressPage(read()), isWide: true }),
      setUp: (root) => setUpProgress(root, read),
    },

    /* Its address before the Progress page took it in. */
    history: { load: () => ({ redirect: '#/progress' }) },

    share: {
      load: () => {
        const progress = read();
        const [width, height] = SIZE;
        const html = `
          <canvas class="gh-picture" data-share width="${width}" height="${height}" role="img" aria-label="${escapeHtml(cardWords(progress))}"></canvas>
          ${button({ text: app.canShare() ? 'Share it' : 'Save the picture', act: 'share-card', isPrimary: true })}`;
        return { title: 'Share your card', up: YOU, html };
      },
      setUp: (root) => {
        const progress = read();
        return drawShareCard(root.querySelector('[data-share]'), progress, roomState(progress));
      },
    },
  };

  /** Change something, and show the page again with the focus where it was. */
  const change = (work) => async (el, host) => {
    await work(el.dataset.value);
    app.playSfx('select');
    await host.redraw(`[data-act="${el.dataset.act}"][data-value="${el.dataset.value}"]`, { keepPlace: true });
  };
  const backup = (work) => async (el, host) => {
    el.disabled = true;
    const isDone = await work();
    el.disabled = false;
    if (isDone) await host.redraw(`[data-act="${el.dataset.act}"]`, { keepPlace: true });
  };

  const actions = {
    portrait: change((value) => saveProfile({ portrait: value })),
    goal: change((value) => saveProfile({ goal: Number(value) })),
    look: change((value) => app.chooseLook(value)),
    sound: change((value) => app.setSound(value === 'true')),
    touch: change((value) => setTouch(value === 'true')),
    badge: change(async (value) => {
      const isOn = await setBadge(value === 'true');
      if (value === 'true' && !isOn) app.showToast('Allow notifications for the Codex in your phone’s settings first');
      drawDue();
    }),
    'reminder-day': change((day) => {
      const { days } = reminder;
      const left = days.includes(day) ? days.filter((other) => other !== day) : [...days, day];
      if (left.length) reminder.days = left;
    }),
    'reminder-save': async () => {
      const file = new Blob([calendarFile(eventNow())], { type: 'text/calendar' });
      const how = await app.handOver(file, 'codex-reminder.ics', { share: isAppleApp() });
      if (how === 'downloaded') app.showToast('Open the file to add it to your calendar');
    },
    tools: () => app.openTools(),
    'backup-save': backup(() => app.saveBackup()),
    'backup-load': backup(async () => {
      const isDone = await app.loadBackup();
      if (isDone) award({ isOld: true });
      return isDone;
    }),
    'share-card': async (el) => {
      const canvas = document.querySelector('[data-share]');
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const how = blob && (await app.handOver(blob, 'alchemists-codex-card.png', { share: app.canShare() }));
      if (how === 'downloaded') app.showToast('The picture is in your downloads');
      el.focus({ preventScroll: true });
    },
  };

  for (const page of Object.values(pages)) page.tab = 'you';
  return { pages, actions };
}
