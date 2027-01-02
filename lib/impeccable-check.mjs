import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');

/**
 * Deterministic check inspired by pbakaus/impeccable and Modern Web Guidance.
 */
async function runChecks() {
  const html = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const cssFiles = ['tokens.css', 'layout.css', 'components.css', 'phone.css', 'scrolls.css', 'rooms.css', 'slate.css'];
  const cssMap = {};
  for (const file of cssFiles) {
    cssMap[file] = await fs.readFile(path.join(PUBLIC_DIR, 'styles', file), 'utf8');
  }
  const allCss = Object.values(cssMap).join('\n');

  const findings = [];

  // Impeccable typography anti-slop checks
  if (/font-family[^;]*['"]?Inter['"]?/i.test(allCss)) {
    findings.push('Avoid Inter-everywhere default font family.');
  }
  // Impeccable color checks: OKLCH + light-dark + no pure #000000/#ffffff backgrounds
  if (!/oklch\(/i.test(cssMap['tokens.css'])) {
    findings.push('tokens.css should use perceptually uniform OKLCH colors.');
  }
  if (!/light-dark\(/i.test(cssMap['tokens.css'])) {
    findings.push('tokens.css should leverage light-dark() for adaptive color tokens.');
  }
  // Modern Web Guidance checks
  if (!/<meta\s+name="color-scheme"\s+content="light dark">/i.test(html)) {
    findings.push('index.html must declare <meta name="color-scheme" content="light dark">.');
  }
  if (/role="dialog"|aria-modal=/i.test(html)) {
    findings.push('Native <dialog> elements must not carry redundant role="dialog" or aria-modal attributes.');
  }
  const strippedHtml = html.replace(/<!--[\s\S]*?-->/g, '');
  if (/<summary\b[^>]*>(?:(?!<\/summary>)[\s\S])*?<h[1-6]\b/i.test(strippedHtml)) {
    findings.push('Never place heading elements (<h1>-<h6>) inside <summary>.');
  }
  if (/animation-duration\s*:\s*0\.01ms/i.test(allCss)) {
    findings.push('Do not use animation-duration: 0.01ms; opt in to motion with prefers-reduced-motion: no-preference.');
  }
  if (!/overscroll-behavior\s*:\s*contain/i.test(allCss)) {
    findings.push('Modal dialogs must include overscroll-behavior: contain on dialog:modal and dialog::backdrop.');
  }
  if (!/forced-colors:\s*active/i.test(allCss)) {
    findings.push('Include @media (forced-colors: active) support for high-contrast accessibility.');
  }

  // Established Alchemist's Codex UX Rule: Never expose raw local folder/file paths in the web UI
  const uiJsFiles = [
    'app.mjs', 'courses.mjs', 'ideas.mjs', 'sandboxes.mjs', 'lab-log.mjs', 'reader.mjs',
    'guild.mjs', 'welcome.mjs', 'reminders.mjs', 'feel.mjs', 'you.mjs', 'you-pages.mjs', 'trophies.mjs', 'share-card.mjs', 'home.mjs', 'session.mjs', 'progress-page.mjs', 'practice.mjs', 'practice-pages.mjs', 'player.mjs', 'panels.mjs', 'room.mjs', 'plan.mjs', 'questions.mjs', 'next-lesson.mjs', 'progress.mjs', 'backup.mjs',
    'phone.mjs', 'phone-lesson.mjs', 'phone-parts.mjs', 'phone-screens.mjs', 'phone-sheet.mjs',
    'locks.mjs', 'quiz.mjs', 'lab-room.mjs', 'lab-scene.mjs', 'lab-basics.mjs', 'lab-letters.mjs', 'lab-aes.mjs', 'lab-modes.mjs', 'lab-hashing.mjs',
    'course-form.mjs', 'cabinet.mjs', 'clockwork.mjs', 'chart.mjs', 'parts.mjs', 'lab-pieces.mjs', 'lab-split.mjs', 'lab-query.mjs', 'lab-pages.mjs', 'lab-tree.mjs', 'lab-merge.mjs',
    'lab-planner.mjs', 'lab-crash.mjs', 'lab-locks.mjs', 'lab-snapshots.mjs', 'lab-copies.mjs', 'lab-whole-database.mjs',
    'lab-key-exchange.mjs', 'lab-signature.mjs', 'lab-tls.mjs', 'lab-ratchet.mjs', 'lab-envelope.mjs', 'lab-attacks.mjs',
    'lab-training.mjs', 'lab-tokens.mjs', 'lab-attention.mjs', 'lab-sampling.mjs', 'lab-words.mjs', 'lab-notes.mjs', 'lab-tools.mjs', 'lab-picture.mjs',
    'lab-tuning.mjs', 'lab-proof.mjs', 'lab-injection.mjs', 'lab-cost.mjs', 'lab-feature.mjs',
    'lab-ripple.mjs', 'lab-inputs.mjs', 'lab-span.mjs', 'lab-fake.mjs', 'lab-waiting.mjs', 'lab-threeway.mjs', 'lab-trace.mjs', 'lab-pipeline.mjs',
    'lab-rollout.mjs', 'lab-column.mjs', 'lab-layers.mjs', 'lab-alarm.mjs',
    'slate.mjs', 'chalk.mjs', 'lab-apart.mjs', 'lab-frames.mjs', 'lab-image.mjs', 'lab-running.mjs',
    'lab-messenger.mjs', 'lab-taps.mjs', 'lab-keeper.mjs', 'lab-copy-clock.mjs', 'lab-copy-key.mjs',
    'lab-lanterns.mjs', 'lab-names.mjs', 'lab-history.mjs', 'lab-mirror.mjs', 'lab-mirror-one.mjs', 'lab-mirror-many.mjs', 'lab-mask.mjs', 'lab-mask-one.mjs', 'lab-mask-two.mjs', 'lab-brass.mjs', 'lab-brass-page.mjs', 'lab-brass-tests.mjs',
  ];
  const uiSources = [{ name: 'index.html', content: strippedHtml }];
  for (const jsFile of uiJsFiles) {
    uiSources.push({
      name: `js/${jsFile}`,
      content: await fs.readFile(path.join(PUBLIC_DIR, 'js', jsFile), 'utf8'),
    });
  }
  const forbiddenUiPatterns = [
    { regex: /<code>[^<]*(?:topics\/|notes\.json|syllabus\.md|capstone\/|references\/|lessons\/|\.env)[^<]*<\/code>/i, label: 'raw file/folder path in <code>' },
    { regex: /topics\/[a-z0-9_$-]+\//i, label: 'topics/<path>/ string' },
    { regex: /notes\.json|syllabus\.md/i, label: 'notes.json or syllabus.md reference' },
  ];
  for (const src of uiSources) {
    for (const rule of forbiddenUiPatterns) {
      if (rule.regex.test(src.content)) {
        findings.push(`UI hygiene rule violated in ${src.name}: never expose ${rule.label} inside the web app.`);
      }
    }
  }

  if (findings.length > 0) {
    console.error('Impeccable / Modern Web Guidance audit failed:\n- ' + findings.join('\n- '));
    process.exitCode = 1;
  } else {
    console.log('All Impeccable & Modern Web Guidance checks passed.');
  }
}

runChecks();
