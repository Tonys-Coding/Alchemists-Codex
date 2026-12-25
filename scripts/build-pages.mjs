import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getTopicDetail, scanWorkspace } from '../lib/curriculum.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const TOPICS_DIR = path.join(ROOT, 'topics');
const DIST_DIR = path.join(ROOT, 'dist');
const SERVICE_WORKER = path.join(__dirname, 'service-worker.js');

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

/** Write the service worker with a hash of every file, so the browser can save the whole site. */
async function writeServiceWorker(distDir) {
  const entries = await fs.readdir(distDir, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(distDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
  const files = await Promise.all(
    paths.map(async (file) => {
      const hash = createHash('sha256').update(await fs.readFile(path.join(distDir, file)));
      return [file, `sha256-${hash.digest('base64')}`];
    })
  );
  const template = await fs.readFile(SERVICE_WORKER, 'utf8');
  await fs.writeFile(path.join(distDir, 'sw.js'), template.replace('__FILES__', () => JSON.stringify(files)), 'utf8');
}

export async function buildPages({ topicsDir = TOPICS_DIR, distDir = DIST_DIR } = {}) {
  const staticDataDir = path.join(distDir, 'static-data');
  await fs.rm(distDir, { recursive: true, force: true });
  await copyDir(PUBLIC_DIR, distDir);
  await fs.mkdir(staticDataDir, { recursive: true });

  const workspace = await scanWorkspace(topicsDir);
  const topics = {};
  const files = {};

  for (const cat of workspace.categories) {
    for (const topicSummary of cat.topics) {
      const detail = await getTopicDetail(topicsDir, topicSummary.category, topicSummary.slug);
      if (!detail) continue;
      const topicKey = `${detail.category}/${detail.slug}`;
      topics[topicKey] = detail;

      const topicDir = path.join(topicsDir, detail.category, detail.slug);
      const allRelFiles = [
        ...detail.lessons.map((l) => l.filePath).filter(Boolean),
        ...detail.capstone.map((c) => c.filePath),
        ...detail.references.map((r) => r.filePath),
      ];

      for (const relPath of allRelFiles) {
        const content = await fs.readFile(path.join(topicDir, relPath), 'utf8').catch(() => '');
        files[`${topicKey}/${relPath}`] = content;
      }

      // Copy visual assets (Tier 1 SVGs + Tier 2 Wikimedia diagrams)
      const assetsSrc = path.join(topicDir, 'assets');
      const assetsStat = await fs.stat(assetsSrc).catch(() => null);
      if (assetsStat?.isDirectory()) {
        await copyDir(assetsSrc, path.join(staticDataDir, 'assets', detail.category, detail.slug, 'assets'));
      }
    }
  }

  // No build time in here: devices download this file again whenever it changes.
  const bundle = { workspace, topics, files };

  await fs.writeFile(path.join(staticDataDir, 'bundle.json'), JSON.stringify(bundle), 'utf8');
  await writeServiceWorker(distDir);
  await fs.writeFile(path.join(distDir, '.nojekyll'), '\n', 'utf8');

  return `${workspace.stats.topics} topic(s), ${workspace.stats.lessons} scroll(s), ${Object.keys(files).length} markdown files`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildPages().then(
    (summary) => console.log(`Built static GitHub Pages bundle in dist/: ${summary}.`),
    (err) => {
      console.error('Failed to build GitHub Pages bundle:', err);
      process.exitCode = 1;
    }
  );
}
