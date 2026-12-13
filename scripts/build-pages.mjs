import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTopicDetail, scanWorkspace } from '../lib/curriculum.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const TOPICS_DIR = path.join(ROOT, 'topics');
const DIST_DIR = path.join(ROOT, 'dist');
const STATIC_DATA_DIR = path.join(DIST_DIR, 'static-data');
const STATIC_ASSETS_DIR = path.join(STATIC_DATA_DIR, 'assets');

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

async function buildPages() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await copyDir(PUBLIC_DIR, DIST_DIR);
  await fs.mkdir(STATIC_DATA_DIR, { recursive: true });

  const workspace = await scanWorkspace(TOPICS_DIR);
  const topics = {};
  const files = {};

  for (const cat of workspace.categories) {
    for (const topicSummary of cat.topics) {
      const detail = await getTopicDetail(TOPICS_DIR, topicSummary.category, topicSummary.slug);
      if (!detail) continue;
      const topicKey = `${detail.category}/${detail.slug}`;
      topics[topicKey] = detail;

      const topicDir = path.join(TOPICS_DIR, detail.category, detail.slug);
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
        await copyDir(assetsSrc, path.join(STATIC_ASSETS_DIR, detail.category, detail.slug, 'assets'));
      }
    }
  }

  const bundle = {
    generatedAt: new Date().toISOString(),
    workspace,
    topics,
    files,
  };

  await fs.writeFile(path.join(STATIC_DATA_DIR, 'bundle.json'), JSON.stringify(bundle), 'utf8');
  await fs.writeFile(path.join(DIST_DIR, '.nojekyll'), '\n', 'utf8');

  console.log(
    `Built static GitHub Pages bundle in dist/: ${workspace.stats.topics} topic(s), ${workspace.stats.lessons} scroll(s), ${Object.keys(files).length} markdown files.`
  );
}

buildPages().catch((err) => {
  console.error('Failed to build GitHub Pages bundle:', err);
  process.exitCode = 1;
});
