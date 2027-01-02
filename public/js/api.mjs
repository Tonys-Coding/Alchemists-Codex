import { isReview } from './review.mjs?v=1';
import { formOf, minutesOf } from './slate.mjs?v=9';

const STATIC_OVERLAY_KEY = 'codex-static-overlay-v1';
// Found from this file, not from the page, because the prototype gallery sits in a folder of its own.
const STATIC_DATA_URL = new URL('../static-data', import.meta.url).href;

let mode = null; // 'live' | 'static'
let staticBundlePromise = null;

function isLocalDevHost() {
  const host = location.hostname;
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

function readOverlay() {
  try {
    const raw = localStorage.getItem(STATIC_OVERLAY_KEY);
    return raw ? JSON.parse(raw) : { statuses: {}, notes: {}, customTopics: {}, customFiles: {} };
  } catch {
    return { statuses: {}, notes: {}, customTopics: {}, customFiles: {} };
  }
}

function writeOverlay(overlay) {
  try {
    localStorage.setItem(STATIC_OVERLAY_KEY, JSON.stringify(overlay));
  } catch {
    // Ignore storage errors
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const ct = response.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(`Non-JSON response (${response.status})`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

async function loadStaticBundle() {
  if (!staticBundlePromise) {
    staticBundlePromise = fetch(`${STATIC_DATA_URL}/bundle.json`).then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load static bundle (${res.status})`);
      return res.json();
    });
  }
  return staticBundlePromise;
}

async function detectMode() {
  if (mode) return mode;
  if (!isLocalDevHost()) {
    mode = 'static';
    return mode;
  }
  try {
    await requestJson('/api/workspace');
    mode = 'live';
  } catch {
    mode = 'static';
  }
  return mode;
}

function slugify(input, fallback = 'untitled') {
  const cleaned = String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function titleFromSlug(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((w) => (['cs', 'ui', 'api', 'sql', 'tcp', 'http', 'tls', 'dns', 'os', 'ai'].includes(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

function applyOverlayToTopicDetail(rawDetail, overlay) {
  const detail = structuredClone(rawDetail);
  const key = `${detail.category}/${detail.slug}`;
  const statusOverrides = overlay.statuses?.[key] || {};
  const noteOverrides = overlay.notes?.[key] || null;

  if (noteOverrides) {
    detail.notes = {
      lessons: { ...(detail.notes?.lessons || {}), ...(noteOverrides.lessons || {}) },
      reviews: { ...(detail.notes?.reviews || {}), ...(noteOverrides.reviews || {}) },
      selfTest: noteOverrides.selfTest !== undefined ? noteOverrides.selfTest : detail.notes?.selfTest || '',
      selfTestUpdatedAt: noteOverrides.selfTestUpdatedAt || detail.notes?.selfTestUpdatedAt,
    };
  }

  let completed = 0;
  detail.lessons = (detail.lessons || []).map((l) => {
    const ov = statusOverrides[String(l.number)];
    const isDone = typeof ov === 'boolean' ? ov : Boolean(l.completed);
    if (isDone) completed += 1;
    const review = detail.notes?.reviews?.[l.number];
    return {
      ...l,
      completed: isDone,
      status: isDone ? '✅' : '⬜',
      review: isReview(review) ? review : null,
      savedAnswer: detail.notes?.lessons?.[l.number]?.answer || '',
    };
  });

  const total = detail.lessons.length;
  detail.progress = {
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
  };
  return detail;
}

async function buildStaticWorkspace() {
  const bundle = await loadStaticBundle();
  const overlay = readOverlay();
  const mergedTopics = { ...(bundle.topics || {}), ...(overlay.customTopics || {}) };

  const catMap = new Map();
  let totalTopics = 0;
  let totalLessons = 0;
  let completedLessons = 0;
  let totalNotes = 0;
  const levelBreakdown = {
    foundational: { total: 0, completed: 0 },
    intermediate: { total: 0, completed: 0 },
    advanced: { total: 0, completed: 0 },
  };
  const recentNotes = [];

  for (const rawDetail of Object.values(mergedTopics)) {
    const detail = applyOverlayToTopicDetail(rawDetail, overlay);
    totalTopics += 1;
    totalLessons += detail.progress.total;
    completedLessons += detail.progress.completed;

    for (const l of detail.lessons) {
      const bucket = levelBreakdown[l.level?.key] || levelBreakdown.foundational;
      bucket.total += 1;
      if (l.completed) bucket.completed += 1;
    }

    const lessonNotes = detail.notes?.lessons || {};
    const filled = Object.entries(lessonNotes).filter(([, v]) => String(v?.answer || '').trim().length > 0);
    totalNotes += filled.length;
    for (const [lessonNum, entry] of filled) {
      const matched = detail.lessons.find((l) => String(l.number) === String(lessonNum));
      recentNotes.push({
        category: detail.category,
        topic: detail.slug,
        topicTitle: detail.title,
        lessonNumber: Number(lessonNum),
        lessonTitle: matched?.title || `Lesson ${lessonNum}`,
        answer: String(entry.answer || '').trim(),
        updatedAt: entry.updatedAt || detail.updatedAt,
      });
    }

    if (!catMap.has(detail.category)) {
      catMap.set(detail.category, { slug: detail.category, label: detail.categoryLabel, topics: [] });
    }
    catMap.get(detail.category).topics.push({
      category: detail.category,
      categoryLabel: detail.categoryLabel,
      slug: detail.slug,
      title: detail.title,
      familiarity: detail.familiarity,
      scopeNote: detail.scopeNote,
      hasSyllabus: detail.hasSyllabus,
      progress: detail.progress,
      notesCount: filled.length,
      lessons: detail.lessons,
      capstoneCount: (detail.capstone || []).length,
      referenceCount: (detail.references || []).length,
      labs: detail.labs || [],
      minutes: minutesOf(detail.form),
      updatedAt: detail.updatedAt,
    });
  }

  recentNotes.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const categories = Array.from(catMap.values()).sort((a, b) => a.slug.localeCompare(b.slug));

  return {
    categories,
    stats: {
      categories: categories.length,
      topics: totalTopics,
      lessons: totalLessons,
      completedLessons,
      totalNotes,
      levelBreakdown,
    },
    recentNotes: recentNotes.slice(0, 8),
  };
}

export const api = {
  isStaticMode: () => mode === 'static',

  getAssetBaseUrl: (category, slug) => {
    if (mode === 'static') {
      return `${STATIC_DATA_URL}/assets/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`;
    }
    return `/api/topics/${encodeURIComponent(category)}/${encodeURIComponent(slug)}/asset`;
  },

  getWorkspace: async () => {
    const activeMode = await detectMode();
    if (activeMode === 'live') return requestJson('/api/workspace');
    return buildStaticWorkspace();
  },

  getTopic: async (category, topic) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson(`/api/topics/${encodeURIComponent(category)}/${encodeURIComponent(topic)}`);
    }
    const bundle = await loadStaticBundle();
    const overlay = readOverlay();
    const key = `${category}/${topic}`;
    const raw = overlay.customTopics?.[key] || bundle.topics?.[key];
    if (!raw) throw new Error('Topic not found');
    return applyOverlayToTopicDetail(raw, overlay);
  },

  getTopicFile: async (category, topic, relPath) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson(
        `/api/topics/${encodeURIComponent(category)}/${encodeURIComponent(topic)}/file?path=${encodeURIComponent(relPath)}`
      );
    }
    const bundle = await loadStaticBundle();
    const overlay = readOverlay();
    const fullKey = `${category}/${topic}/${relPath}`;
    const content = overlay.customFiles?.[fullKey] ?? bundle.files?.[fullKey] ?? '';
    return { path: relPath, content };
  },

  createTopic: async (payload) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson('/api/topics', { method: 'POST', body: JSON.stringify(payload) });
    }
    const catSlug = slugify(payload.category || 'system-design');
    const topicSlug = slugify(payload.title || 'new-topic');
    const overlay = readOverlay();
    const key = `${catSlug}/${topicSlug}`;
    const famMap = {
      new: { key: 'new', badge: '🟢', label: 'New' },
      familiar: { key: 'familiar', badge: '🟡', label: 'Familiar' },
      advanced: { key: 'advanced', badge: '🔴', label: 'Advanced' },
    };
    overlay.customTopics[key] = {
      category: catSlug,
      categoryLabel: titleFromSlug(catSlug),
      slug: topicSlug,
      title: payload.title || titleFromSlug(topicSlug),
      familiarity: famMap[payload.familiarity] || famMap.new,
      scopeNote: payload.scopeNote || '',
      form: formOf(catSlug),
      updatedAt: new Date().toISOString(),
      hasSyllabus: false,
      syllabusRaw: '',
      lessons: [],
      progress: { completed: 0, total: 0, percent: 0 },
      capstone: [],
      references: [],
      notes: { lessons: {}, selfTest: '' },
    };
    writeOverlay(overlay);
    return { category: catSlug, topic: topicSlug };
  },

  inspectOutput: async (rawText) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson('/api/ingest/inspect', { method: 'POST', body: JSON.stringify({ rawText }) });
    }
    const text = String(rawText || '').trim();
    if (!text) return { kind: 'empty', summary: 'Paste markdown content to preview.' };
    if (/Lesson\s+\d+/i.test(text)) return { kind: 'lesson', summary: 'Detected Lesson Scroll (saved in browser storage)' };
    if (/\|.+\|/.test(text)) return { kind: 'syllabus', summary: 'Detected Syllabus Table (saved in browser storage)' };
    return { kind: 'reference', summary: 'Detected Reference Note (saved in browser storage)' };
  },

  ingestOutput: async (payload) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson('/api/ingest', { method: 'POST', body: JSON.stringify(payload) });
    }
    const catSlug = slugify(payload.category || 'cs-fundamentals');
    const topicSlug = slugify(payload.topic || 'pasted-notes');
    const overlay = readOverlay();
    const key = `${catSlug}/${topicSlug}`;
    const bundle = await loadStaticBundle();
    const baseTopic = overlay.customTopics[key] || bundle.topics?.[key] || {
      category: catSlug,
      categoryLabel: titleFromSlug(catSlug),
      slug: topicSlug,
      title: titleFromSlug(topicSlug),
      familiarity: { key: 'new', badge: '🟢', label: 'New' },
      scopeNote: 'Saved locally in browser storage.',
      form: formOf(catSlug),
      updatedAt: new Date().toISOString(),
      hasSyllabus: false,
      syllabusRaw: '',
      lessons: [],
      progress: { completed: 0, total: 0, percent: 0 },
      capstone: [],
      references: [],
      notes: { lessons: {}, selfTest: '' },
    };
    const filename = `references/note-${Date.now().toString(36)}.md`;
    baseTopic.references = [...(baseTopic.references || []), { name: filename, title: 'Pasted AI Note', filePath: filename }];
    overlay.customTopics[key] = baseTopic;
    overlay.customFiles[`${key}/${filename}`] = String(payload.rawText || '');
    writeOverlay(overlay);
    return { kind: 'reference', category: catSlug, topic: topicSlug, savedFiles: [filename] };
  },

  setLessonStatus: async (category, topic, lessonNumber, completed) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson(
        `/api/topics/${encodeURIComponent(category)}/${encodeURIComponent(topic)}/lessons/${lessonNumber}/status`,
        { method: 'POST', body: JSON.stringify({ completed }) }
      );
    }
    const overlay = readOverlay();
    const key = `${category}/${topic}`;
    overlay.statuses[key] = overlay.statuses[key] || {};
    overlay.statuses[key][String(lessonNumber)] = Boolean(completed);
    writeOverlay(overlay);
    return { ok: true, completed: Boolean(completed) };
  },

  saveNote: async (category, topic, payload) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson(
        `/api/topics/${encodeURIComponent(category)}/${encodeURIComponent(topic)}/notes`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
    }
    const overlay = readOverlay();
    const key = `${category}/${topic}`;
    overlay.notes[key] = overlay.notes[key] || { lessons: {}, selfTest: '' };
    const now = new Date().toISOString();
    if (payload.lessonNumber !== undefined && payload.lessonNumber !== null) {
      overlay.notes[key].lessons = overlay.notes[key].lessons || {};
      overlay.notes[key].lessons[String(payload.lessonNumber)] = {
        answer: String(payload.answer || ''),
        updatedAt: now,
      };
    }
    if (typeof payload.selfTestNote === 'string') {
      overlay.notes[key].selfTest = payload.selfTestNote;
      overlay.notes[key].selfTestUpdatedAt = now;
    }
    if (payload.reviews) {
      overlay.notes[key].reviews = { ...overlay.notes[key].reviews, ...payload.reviews };
    }
    writeOverlay(overlay);
    return overlay.notes[key];
  },

  saveReview: async (category, topic, lessonNumber, review) => {
    const notes = await api.saveNote(category, topic, { reviews: { [lessonNumber]: review } });
    // A server still running from before reviews existed accepts this request but doesn't store it.
    if (!notes.reviews?.[lessonNumber]) throw new Error('Restart the Codex server to save reviews.');
  },

  /** Courses and pages the learner added in this browser. With a server they are files, and nothing is kept here. */
  getCustom: () => {
    const { customTopics = {}, customFiles = {} } = mode === 'static' ? readOverlay() : {};
    return { customTopics, customFiles };
  },

  /** Add courses and pages from a backup. What is already here stays as it is. */
  addCustom: ({ customTopics = {}, customFiles = {} }) => {
    if (mode !== 'static') return;
    const overlay = readOverlay();
    overlay.customTopics = { ...customTopics, ...overlay.customTopics };
    overlay.customFiles = { ...customFiles, ...overlay.customFiles };
    writeOverlay(overlay);
  },

  generate: async (payload) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson('/api/generate', { method: 'POST', body: JSON.stringify(payload) });
    }
    throw new Error('Gemini API generation requires running locally via "npm start" with a GEMINI_API_KEY.');
  },

  getSettings: async () => {
    const activeMode = await detectMode();
    if (activeMode === 'live') return requestJson('/api/settings');
    return {
      hasGeminiKey: false,
      model: 'gemini-2.5-flash',
      topicsPath: 'Browser Storage (GitHub Pages Static Mode)',
      staticMode: true,
    };
  },

  saveSettings: async (payload) => {
    const activeMode = await detectMode();
    if (activeMode === 'live') {
      return requestJson('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
    }
    return { ok: true, staticMode: true };
  },
};
