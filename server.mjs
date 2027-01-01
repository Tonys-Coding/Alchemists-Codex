import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  ensureTopicFolder,
  getTopicDetail,
  ingestAiOutput,
  inspectAiOutput,
  resolveSafeTopicFile,
  resolveTopicDir,
  scanWorkspace,
  saveTopicNote,
  slugify,
  updateSyllabusRowStatus,
} from './lib/curriculum.mjs';
import { generateConceptContent } from './lib/gemini.mjs';
import { isShort } from './public/js/slate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
};

function loadEnvFile(envPath) {
  const vars = {};
  try {
    const raw = fsSync.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key) vars[key] = val;
    }
  } catch {
    // Optional .env file
  }
  return vars;
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new Error('Request payload too large.');
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? JSON.parse(text) : {};
}

/**
 * Create the Concept Atelier HTTP server and live filesystem watcher.
 */
export function createAppServer({ rootDir = __dirname, topicsDir, publicDir } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTopics = path.resolve(topicsDir || path.join(resolvedRoot, 'topics'));
  const resolvedPublic = path.resolve(publicDir || path.join(resolvedRoot, 'public'));
  const envPath = path.join(resolvedRoot, '.env');

  fsSync.mkdirSync(resolvedTopics, { recursive: true });

  const sseClients = new Set();
  let broadcastTimer = null;

  function broadcastWorkspaceChange(reason = 'fs-change') {
    clearTimeout(broadcastTimer);
    broadcastTimer = setTimeout(() => {
      const payload = `event: workspace\ndata: ${JSON.stringify({ reason, at: Date.now() })}\n\n`;
      for (const client of sseClients) {
        client.write(payload);
      }
    }, 120);
  }

  let watcher = null;
  try {
    watcher = fsSync.watch(resolvedTopics, { recursive: true }, () => {
      broadcastWorkspaceChange('topics-updated');
    });
  } catch {
    // Graceful fallback if recursive watch is unsupported
  }

  function getEnvConfig() {
    const fileEnv = loadEnvFile(envPath);
    return {
      apiKey: process.env.GEMINI_API_KEY || fileEnv.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || fileEnv.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }

  async function serveStatic(reqPath, res) {
    let cleanPath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    if (cleanPath.endsWith('/')) cleanPath += 'index.html';
    const target = path.resolve(resolvedPublic, cleanPath);
    if (!target.startsWith(resolvedPublic + path.sep) && target !== resolvedPublic) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }
    try {
      const data = await fs.readFile(target);
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      sendJson(res, 404, { error: 'Not found' });
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      // Inside the try: a malformed URL must fail this request, not the whole process.
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method || 'GET';

      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (method === 'GET' && pathname === '/api/workspace') {
        const workspace = await scanWorkspace(resolvedTopics);
        sendJson(res, 200, workspace);
        return;
      }

      if (method === 'POST' && pathname === '/api/topics') {
        const body = await readJsonBody(req);
        if (!body.title && !body.topic) {
          sendJson(res, 400, { error: 'Topic title is required.' });
          return;
        }
        const created = await ensureTopicFolder(resolvedTopics, {
          category: body.category || 'cs-fundamentals',
          topic: body.topic || body.title,
          title: body.title || body.topic,
          familiarity: body.familiarity || '',
          scopeNote: body.scopeNote || '',
        });
        broadcastWorkspaceChange('topic-created');
        sendJson(res, 201, {
          category: created.catSlug,
          topic: created.topicSlug,
          meta: created.meta,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/ingest/inspect') {
        const body = await readJsonBody(req);
        sendJson(res, 200, inspectAiOutput(body.rawText || ''));
        return;
      }

      if (method === 'POST' && pathname === '/api/ingest') {
        const body = await readJsonBody(req);
        const result = await ingestAiOutput(resolvedTopics, body);
        broadcastWorkspaceChange('ingested');
        sendJson(res, 201, result);
        return;
      }

      const topicMatch = pathname.match(/^\/api\/topics\/([^/]+)\/([^/]+)$/);
      if (method === 'GET' && topicMatch) {
        const detail = await getTopicDetail(resolvedTopics, topicMatch[1], topicMatch[2]);
        if (!detail) {
          sendJson(res, 404, { error: 'Topic folder not found.' });
          return;
        }
        sendJson(res, 200, detail);
        return;
      }

      const fileMatch = pathname.match(/^\/api\/topics\/([^/]+)\/([^/]+)\/file$/);
      if (method === 'GET' && fileMatch) {
        const relPath = url.searchParams.get('path') || '';
        const { topicDir } = resolveTopicDir(resolvedTopics, fileMatch[1], fileMatch[2]);
        const target = resolveSafeTopicFile(topicDir, relPath);
        const content = await fs.readFile(target, 'utf8');
        sendJson(res, 200, { path: relPath, content });
        return;
      }

      const assetMatch = pathname.match(/^\/api\/topics\/([^/]+)\/([^/]+)\/asset$/);
      if (method === 'GET' && assetMatch) {
        const relPath = url.searchParams.get('path') || '';
        const { topicDir } = resolveTopicDir(resolvedTopics, assetMatch[1], assetMatch[2]);
        const target = resolveSafeTopicFile(topicDir, relPath);
        const data = await fs.readFile(target);
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(data);
        return;
      }

      const statusMatch = pathname.match(/^\/api\/topics\/([^/]+)\/([^/]+)\/lessons\/(\d+)\/status$/);
      if (method === 'POST' && statusMatch) {
        const body = await readJsonBody(req);
        const { topicDir } = resolveTopicDir(resolvedTopics, statusMatch[1], statusMatch[2]);
        const syllabusPath = path.join(topicDir, 'syllabus.md');
        const current = await fs.readFile(syllabusPath, 'utf8');
        const updated = updateSyllabusRowStatus(current, Number(statusMatch[3]), body.completed);
        if (!updated.changed) {
          sendJson(res, 404, { error: `Lesson ${statusMatch[3]} row not found in syllabus.md.` });
          return;
        }
        await fs.writeFile(syllabusPath, updated.markdown, 'utf8');
        broadcastWorkspaceChange('status-updated');
        sendJson(res, 200, { lessonNumber: Number(statusMatch[3]), status: updated.status });
        return;
      }

      const notesMatch = pathname.match(/^\/api\/topics\/([^/]+)\/([^/]+)\/notes$/);
      if (method === 'POST' && notesMatch) {
        const body = await readJsonBody(req);
        const notes = await saveTopicNote(resolvedTopics, notesMatch[1], notesMatch[2], body);
        sendJson(res, 200, notes);
        return;
      }

      if (method === 'GET' && pathname === '/api/settings') {
        const cfg = getEnvConfig();
        sendJson(res, 200, {
          hasGeminiKey: Boolean(cfg.apiKey),
          model: cfg.model,
          topicsPath: resolvedTopics,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/settings') {
        const body = await readJsonBody(req);
        const current = loadEnvFile(envPath);
        if (typeof body.apiKey === 'string' && body.apiKey.trim()) current.GEMINI_API_KEY = body.apiKey.trim();
        if (typeof body.model === 'string' && body.model.trim()) current.GEMINI_MODEL = body.model.trim();
        const lines = Object.entries(current).map(([k, v]) => `${k}=${v}`);
        await fs.writeFile(envPath, lines.join('\n') + '\n', 'utf8');
        sendJson(res, 200, {
          hasGeminiKey: Boolean(current.GEMINI_API_KEY),
          model: current.GEMINI_MODEL || 'gemini-2.5-flash',
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/generate') {
        const body = await readJsonBody(req);
        const cfg = getEnvConfig();
        const apiKey = body.apiKey?.trim() || cfg.apiKey;
        const model = body.model?.trim() || cfg.model;

        let detail = null;
        if (body.category && body.topic) {
          detail = await getTopicDetail(resolvedTopics, body.category, body.topic);
        }

        const generated = await generateConceptContent({
          apiKey,
          model,
          isShort: isShort({ category: slugify(body.category || detail?.category) }),
          mode: body.mode || 'syllabus',
          topicTitle: body.topicTitle || detail?.title || 'Untitled Concept',
          familiarity: body.familiarity || detail?.familiarity?.badge || '🟢 New',
          scopeHint: body.scopeHint || '',
          syllabusMarkdown: detail?.syllabusRaw || '',
          lessonNumber: body.lessonNumber,
          totalLessons: body.totalLessons || detail?.lessons?.length || 10,
          lessonTitle: body.lessonTitle,
          previousSummary: body.previousSummary,
        });

        const saved = await ingestAiOutput(resolvedTopics, {
          rawText: generated,
          category: body.category || detail?.category,
          topic: body.topic || detail?.slug,
          title: body.topicTitle || detail?.title,
          familiarity: body.familiarity,
        });

        broadcastWorkspaceChange('ai-generated');
        sendJson(res, 201, { ...saved, content: generated });
        return;
      }

      if (method === 'GET' && !pathname.startsWith('/api/')) {
        await serveStatic(pathname, res);
        return;
      }

      sendJson(res, 404, { error: 'Route not found.' });
    } catch (err) {
      sendJson(res, 400, { error: err?.message || 'Unexpected error.' });
    }
  });

  server.on('close', () => {
    clearTimeout(broadcastTimer);
    if (watcher) watcher.close();
    for (const client of sseClients) client.end();
  });

  return server;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const env = loadEnvFile(path.join(__dirname, '.env'));
  const port = Number(process.env.PORT || env.PORT || 3232);
  const server = createAppServer({ rootDir: __dirname });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Concept Atelier running at http://127.0.0.1:${port}`);
  });
}
