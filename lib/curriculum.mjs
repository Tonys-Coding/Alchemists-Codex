import fs from 'node:fs/promises';
import path from 'node:path';
import { findQuiz } from '../public/js/quiz-text.mjs';
import { findWords } from './words.mjs';
import { isReview } from '../public/js/review.mjs';
import { formOf, minutesOf } from '../public/js/slate.mjs';

export const FAMILIARITY_META = {
  new: { key: 'new', badge: '🟢', label: 'New', description: 'Full floor-to-ceiling curriculum' },
  familiar: { key: 'familiar', badge: '🟡', label: 'Familiar', description: 'Compressed basics, deeper mental models' },
  advanced: { key: 'advanced', badge: '🔴', label: 'Advanced', description: 'Fast recap, production internals & tradeoffs' },
};

const CATEGORY_KEYWORDS = [
  { slug: 'system-design', label: 'System Design', keywords: ['hashing', 'distributed', 'cache', 'caching', 'replication', 'sharding', 'consensus', 'raft', 'paxos', 'load balancer', 'queue', 'kafka', 'gossip', 'rate limit', 'circuit breaker', 'cap theorem'] },
  { slug: 'databases', label: 'Databases', keywords: ['postgres', 'sql', 'index', 'btree', 'b-tree', 'mvcc', 'transaction', 'isolation', 'acid', 'wal', 'vacuum', 'nosql', 'lsm'] },
  { slug: 'concurrency', label: 'Concurrency', keywords: ['thread', 'mutex', 'lock', 'async', 'event loop', 'coroutine', 'deadlock', 'actor', 'atomics', 'memory model', 'race condition'] },
  { slug: 'algorithms', label: 'Algorithms', keywords: ['graph', 'dijkstra', 'dynamic programming', 'trie', 'heap', 'sort', 'search', 'tree', 'backtracking', 'greedy', 'big-o'] },
  { slug: 'frontend-architecture', label: 'Frontend Architecture', keywords: ['css', 'html', 'dom', 'oklch', 'accessibility', 'a11y', 'impeccable', 'react', 'hydration', 'browser', 'rendering', 'web component', 'dialog', 'popover', 'typography'] },
  { slug: 'cs-fundamentals', label: 'CS Fundamentals', keywords: ['idempotency', 'tcp', 'http', 'tls', 'dns', 'compiler', 'os', 'virtual memory', 'garbage collection', 'encoding', 'unicode'] },
  { slug: 'artificial-intelligence', label: 'Artificial Intelligence', keywords: ['language model', 'transformer', 'embedding', 'retrieval', 'prompt', 'token', 'fine-tun', 'hallucination', 'agent loop'] },
  { slug: 'software-engineering', label: 'Software Engineering', keywords: ['code review', 'unit test', 'automated test', 'continuous integration', 'pull request', 'feature flag', 'refactor', 'debugging', 'shipping code'] },
];

/**
 * Convert an arbitrary string into a safe lowercase kebab-case slug.
 */
export function slugify(input, fallback = 'untitled') {
  const cleaned = String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

/**
 * Convert a slug into a readable title when explicit metadata is missing.
 */
export function titleFromSlug(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((word) => {
      if (['cs', 'ui', 'api', 'sql', 'tcp', 'http', 'tls', 'dns', 'os', 'ai'].includes(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Resolve a category + topic directory strictly within topicsRoot.
 */
export function resolveTopicDir(topicsRoot, category, topic) {
  const catSlug = slugify(category, '');
  const topicSlug = slugify(topic, '');
  if (!catSlug || !topicSlug) {
    throw new Error('Both category and topic slugs must be non-empty.');
  }
  const root = path.resolve(topicsRoot);
  const target = path.resolve(root, catSlug, topicSlug);
  if (!target.startsWith(root + path.sep)) {
    throw new Error('Invalid topic path.');
  }
  return { catSlug, topicSlug, topicDir: target };
}

/**
 * Resolve a relative file path safely inside a topic directory.
 */
export function resolveSafeTopicFile(topicDir, relPath) {
  const base = path.resolve(topicDir);
  const target = path.resolve(base, String(relPath || ''));
  if (!target.startsWith(base + path.sep)) {
    throw new Error('Path traversal rejected.');
  }
  return target;
}

/**
 * Infer a category slug from topic title or text content.
 */
export function inferCategorySlug(text, fallback = 'cs-fundamentals') {
  const haystack = String(text || '').toLowerCase();
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      return entry.slug;
    }
  }
  return fallback;
}

/**
 * Normalize familiarity tokens (🟢/🟡/🔴 or new/familiar/advanced).
 */
export function normalizeFamiliarity(raw) {
  const val = String(raw || '').toLowerCase();
  if (val.includes('🔴') || val.includes('advanced')) return 'advanced';
  if (val.includes('🟡') || val.includes('familiar') || val.includes('intermediate')) return 'familiar';
  return 'new';
}

function normalizeLevelTag(raw) {
  const val = String(raw || '').toLowerCase();
  if (val.includes('🔴') || val.includes('advanced')) return { badge: '🔴', key: 'advanced', label: 'Advanced' };
  if (val.includes('🟡') || val.includes('intermediate') || val.includes('familiar')) return { badge: '🟡', key: 'intermediate', label: 'Intermediate' };
  return { badge: '🟢', key: 'foundational', label: 'Foundational' };
}

function normalizeStatusCell(raw) {
  const val = String(raw || '').trim();
  return val.includes('✅') || val.toLowerCase() === 'done' || val.toLowerCase() === 'completed' ? '✅' : '⬜';
}

/**
 * Parse a Concept Learner syllabus markdown document into structured rows and metadata.
 */
export function parseSyllabusMarkdown(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const lessons = [];
  let title = '';
  let familiarity = '';
  let scopeNote = '';
  let headerFound = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!title && /^#\s+/.test(trimmed)) {
      title = trimmed.replace(/^#\s+/, '').replace(/^Syllabus:\s*/i, '').trim();
      continue;
    }
    if (!familiarity && /(familiarity|level)\s*:/i.test(trimmed)) {
      familiarity = normalizeFamiliarity(trimmed);
      continue;
    }
    if (!scopeNote && /(scope|reasoning|calibration)\s*:/i.test(trimmed)) {
      scopeNote = trimmed.replace(/^[-*>\s]*[^:]+:\s*/i, '').trim();
      continue;
    }
    if (!trimmed.startsWith('|')) continue;

    const cells = trimmed
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());

    if (cells.length < 3) continue;
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) {
      headerFound = true;
      continue;
    }
    if (!headerFound && /^#|lesson/i.test(cells[0])) {
      continue;
    }

    const num = Number.parseInt(cells[0].replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(num)) continue;

    const lessonTitle = cells[1] || `Lesson ${num}`;
    const covers = cells[2] || '';
    const level = normalizeLevelTag(cells[3] || '');
    const status = normalizeStatusCell(cells[4] || '⬜');

    lessons.push({
      number: num,
      title: lessonTitle,
      covers,
      level,
      status,
      completed: status === '✅',
    });
  }

  lessons.sort((a, b) => a.number - b.number);
  return { title, familiarity, scopeNote, lessons };
}

/**
 * Toggle or explicitly set lesson status (⬜ <-> ✅) inside syllabus.md.
 */
export function updateSyllabusRowStatus(markdown, lessonNumber, targetCompleted) {
  const lines = String(markdown || '').split(/\r?\n/);
  let changed = false;
  let newStatus = '✅';

  const updated = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) return line;
    const rawCells = line.split('|');
    if (rawCells.length < 6) return line;

    const num = Number.parseInt(rawCells[1].trim().replace(/[^0-9]/g, ''), 10);
    if (num !== Number(lessonNumber)) return line;

    const currentDone = normalizeStatusCell(rawCells[5]) === '✅';
    const nextDone = typeof targetCompleted === 'boolean' ? targetCompleted : !currentDone;
    newStatus = nextDone ? '✅' : '⬜';
    rawCells[5] = ` ${newStatus} `;
    changed = true;
    return rawCells.join('|');
  });

  return { markdown: updated.join('\n'), changed, status: newStatus };
}

/** The line that starts a lesson's model answer, as a heading or an inline label. Matches markdown.mjs. */
const MODEL_ANSWER_LINE = String.raw`(?:#{1,4}[ \t]*Model Answer\b[^\n]*|\*\*Model Answer:?\*\*:?|Model Answer:)`;

const RECALL_PATTERN = new RegExp(
  String.raw`(?:^|\n)(?:#{1,4}\s*|\*\*)?Active Recall Check(?:\*\*|:)*\s*([\s\S]*?)(?=(?<=\n)(?:#{2,3}\s|${MODEL_ANSWER_LINE})|\n---\s*$|$)`,
  'i'
);
const MODEL_ANSWER_PATTERN = new RegExp(
  String.raw`(?:^|\n)${MODEL_ANSWER_LINE}([\s\S]*?)(?=\n##\s|\n---\s*$|$)`,
  'i'
);

/** The names of the labs in a page, in order. */
const findLabs = (markdown) => [...markdown.matchAll(/^```sandbox\s*\n\s*type\s*:\s*(\S+)/gim)].map(([, name]) => name);

/**
 * Parse lesson header metadata and what the lesson asks at its end from a lesson markdown file:
 * a quiz, or an Active Recall prompt with its model answer.
 */
export function parseLessonMarkdown(markdown, filename = '') {
  const text = String(markdown || '');
  const lines = text.split(/\r?\n/);
  let number = null;
  let total = null;
  let title = '';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^(?:#+\s*)?(?:📍\s*)?Lesson\s+(\d+)(?:\s+of\s+(\d+))?\s*[—\-–:]\s*(.+)$/i);
    if (match) {
      number = Number.parseInt(match[1], 10);
      total = match[2] ? Number.parseInt(match[2], 10) : null;
      title = match[3].trim();
      break;
    }
    if (/^#\s+/.test(trimmed)) {
      title = trimmed.replace(/^#\s+/, '').trim();
      break;
    }
  }

  if (number === null && filename) {
    const fileMatch = filename.match(/^(\d+)-/);
    if (fileMatch) number = Number.parseInt(fileMatch[1], 10);
  }
  if (!title && filename) {
    title = titleFromSlug(filename.replace(/^\d+-/, '').replace(/\.md$/i, ''));
  }

  const quickRecallMatch = text.match(/(?:^|\n)(?:#{1,4}\s*|\*\*)?Quick Recall(?:\*\*|:)?\s*([\s\S]*?)(?=\n#{1,3}\s|\n📍|\n\*\*Recap|\nRecap|$)/i);

  const quiz = findQuiz(text);
  return {
    number,
    total,
    title,
    hasQuickRecall: Boolean(quickRecallMatch),
    quiz: quiz.questions.length ? quiz : null,
    activeRecallPrompt: text.match(RECALL_PATTERN)?.[1].trim() || '',
    modelAnswer: text.match(MODEL_ANSWER_PATTERN)?.[1].trim() || '',
  };
}

/**
 * Classify raw AI output into syllabus, lesson, capstone, or reference and extract metadata.
 */
export function inspectAiOutput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { kind: 'empty', summary: 'Paste AI output to detect its Concept Learner type.' };
  }

  // 1. Capstone detection
  if (/🎓\s*Curriculum Complete/i.test(text) || (/Cheat\s*sheet/i.test(text) && /Self-test/i.test(text))) {
    const topicMatch = text.match(/Curriculum Complete\s*:\s*(.+)/i);
    const topicTitle = topicMatch ? topicMatch[1].trim() : '';
    return {
      kind: 'capstone',
      topicTitle,
      suggestedCategory: inferCategorySlug(`${topicTitle}\n${text}`),
      summary: topicTitle ? `Capstone Close-Out for "${topicTitle}"` : 'Capstone Close-Out (Cheat-sheet + Self-test)',
    };
  }

  // 2. Single lesson detection
  const lessonHeader = text.match(/^(?:#+\s*)?(?:📍\s*)?Lesson\s+(\d+)(?:\s+of\s+(\d+))?\s*[—\-–:]\s*(.+)$/im);
  if (lessonHeader) {
    const lessonNumber = Number.parseInt(lessonHeader[1], 10);
    const totalLessons = lessonHeader[2] ? Number.parseInt(lessonHeader[2], 10) : null;
    const lessonTitle = lessonHeader[3].trim();
    const topicHintMatch = text.match(/^Topic\s*:\s*(.+)$/im);
    const topicTitle = topicHintMatch ? topicHintMatch[1].trim() : '';
    return {
      kind: 'lesson',
      lessonNumber,
      totalLessons,
      lessonTitle,
      topicTitle,
      suggestedFilename: `${String(lessonNumber).padStart(2, '0')}-${slugify(lessonTitle)}.md`,
      suggestedCategory: inferCategorySlug(`${topicTitle}\n${lessonTitle}\n${text.slice(0, 600)}`),
      summary: `Lesson ${lessonNumber}${totalLessons ? ` of ${totalLessons}` : ''}: ${lessonTitle}`,
    };
  }

  // 3. Syllabus table detection
  const parsedSyllabus = parseSyllabusMarkdown(text);
  // One lesson is enough for a short course, if the table comes with the line that only a syllabus has.
  if (parsedSyllabus.lessons.length >= 2 || (parsedSyllabus.lessons.length === 1 && parsedSyllabus.familiarity)) {
    const topicMatch =
      text.match(/Topic\s*:\s*"?([^"\n,]+)"?/i) ||
      text.match(/^#\s+(.+?)(?:\s+Syllabus)?$/im);
    const topicTitle = parsedSyllabus.title || (topicMatch ? topicMatch[1].trim() : 'New Curriculum');
    return {
      kind: 'syllabus',
      topicTitle,
      declaredFamiliarity: parsedSyllabus.familiarity,
      familiarity: parsedSyllabus.familiarity || normalizeFamiliarity(text),
      lessonCount: parsedSyllabus.lessons.length,
      suggestedCategory: inferCategorySlug(`${topicTitle}\n${text.slice(0, 600)}`),
      summary: `Syllabus "${topicTitle}" (${parsedSyllabus.lessons.length} lessons)`,
    };
  }

  // 4. Fallback: durable reference file
  const heading = text.match(/^#\s+(.+)$/m);
  const refTitle = heading ? heading[1].trim() : 'Reference Note';
  return {
    kind: 'reference',
    topicTitle: refTitle,
    suggestedFilename: `${slugify(refTitle)}.md`,
    suggestedCategory: inferCategorySlug(text.slice(0, 600)),
    summary: `Reference Document: ${refTitle}`,
  };
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function readTextSafe(filePath, fallback = '') {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch {
    return fallback;
  }
}

async function listMarkdownFiles(dirPath) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch {
    return [];
  }
}

/**
 * Ensure a topic folder exists with its standard subdirectories and metadata.
 * Title, familiarity, and scope only overwrite an existing topic when the caller passes them.
 */
export async function ensureTopicFolder(topicsRoot, { category, topic, title = '', familiarity = '', scopeNote = '' }) {
  const { catSlug, topicSlug, topicDir } = resolveTopicDir(topicsRoot, category, topic);
  await fs.mkdir(path.join(topicDir, 'lessons'), { recursive: true });
  await fs.mkdir(path.join(topicDir, 'capstone'), { recursive: true });
  await fs.mkdir(path.join(topicDir, 'references'), { recursive: true });

  const metaPath = path.join(topicDir, 'meta.json');
  const existing = await readJsonSafe(metaPath, null);
  const now = new Date().toISOString();
  const meta = {
    title: title || existing?.title || titleFromSlug(topicSlug),
    category: catSlug,
    categoryLabel: existing?.categoryLabel || titleFromSlug(catSlug),
    familiarity: familiarity ? normalizeFamiliarity(familiarity) : existing?.familiarity || 'new',
    scopeNote: scopeNote || existing?.scopeNote || '',
    form: existing?.form,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  return { catSlug, topicSlug, topicDir, meta };
}

/**
 * Load full details for a single topic folder.
 */
export async function getTopicDetail(topicsRoot, category, topic) {
  const { catSlug, topicSlug, topicDir } = resolveTopicDir(topicsRoot, category, topic);
  const stat = await fs.stat(topicDir).catch(() => null);
  if (!stat || !stat.isDirectory()) return null;

  const meta = await readJsonSafe(path.join(topicDir, 'meta.json'), {});
  const syllabusRaw = await readTextSafe(path.join(topicDir, 'syllabus.md'), '');
  const parsedSyllabus = parseSyllabusMarkdown(syllabusRaw);

  const lessonFiles = await listMarkdownFiles(path.join(topicDir, 'lessons'));
  const lessonsMap = new Map();
  const labs = []; // { name, lesson } or { name, file }, each with its `place` among the labs of that page

  for (const row of parsedSyllabus.lessons) {
    lessonsMap.set(row.number, {
      number: row.number,
      title: row.title,
      covers: row.covers,
      level: row.level,
      status: row.status,
      completed: row.completed,
      filePath: null,
      hasContent: false,
    });
  }

  for (const filename of lessonFiles) {
    const relPath = `lessons/${filename}`;
    const content = await readTextSafe(path.join(topicDir, relPath), '');
    const parsed = parseLessonMarkdown(content, filename);
    const num = parsed.number ?? lessonsMap.size + 1;
    const existing = lessonsMap.get(num);
    lessonsMap.set(num, {
      number: num,
      title: existing?.title || parsed.title || titleFromSlug(filename),
      covers: existing?.covers || '',
      level: existing?.level || normalizeLevelTag(''),
      status: existing?.status || '⬜',
      completed: existing?.completed || false,
      filePath: relPath,
      hasContent: Boolean(content.trim()),
      quiz: parsed.quiz,
      activeRecallPrompt: parsed.activeRecallPrompt,
      modelAnswer: parsed.modelAnswer,
      words: findWords(content),
    });
    labs.push(...findLabs(content).map((name, place) => ({ name, lesson: num, place })));
  }

  const notes = await readJsonSafe(path.join(topicDir, 'notes.json'), { lessons: {}, selfTest: '' });
  const lessons = Array.from(lessonsMap.values())
    .sort((a, b) => a.number - b.number)
    .map((lesson) => {
      const review = notes.reviews?.[lesson.number];
      return { ...lesson, review: isReview(review) ? review : null };
    });
  const completedCount = lessons.filter((l) => l.completed).length;

  const capstoneFiles = await listMarkdownFiles(path.join(topicDir, 'capstone'));
  const referenceFiles = await listMarkdownFiles(path.join(topicDir, 'references'));
  for (const name of capstoneFiles) {
    const file = `capstone/${name}`;
    labs.push(...findLabs(await readTextSafe(path.join(topicDir, file), '')).map((lab, place) => ({ name: lab, file, place })));
  }

  // A course with a form of its own can call its pages what it likes.
  const nameFile = (folder) => (name) => {
    const filePath = `${folder}/${name}`;
    return { name, title: meta.form?.pages?.[filePath] || titleFromSlug(name.replace(/\.md$/i, '')), filePath };
  };
  const familiarityKey = meta.familiarity || parsedSyllabus.familiarity || 'new';
  return {
    category: catSlug,
    categoryLabel: meta.categoryLabel || titleFromSlug(catSlug),
    slug: topicSlug,
    title: meta.title || parsedSyllabus.title || titleFromSlug(topicSlug),
    familiarity: FAMILIARITY_META[familiarityKey] || FAMILIARITY_META.new,
    scopeNote: meta.scopeNote || parsedSyllabus.scopeNote || '',
    form: formOf(catSlug, meta.form),
    updatedAt: meta.updatedAt || null,
    hasSyllabus: Boolean(syllabusRaw.trim()),
    syllabusRaw,
    lessons,
    progress: {
      completed: completedCount,
      total: lessons.length,
      percent: lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0,
    },
    capstone: capstoneFiles.map(nameFile('capstone')),
    references: referenceFiles.map(nameFile('references')),
    labs,
    notes,
  };
}

/**
 * Scan the entire topics/ folder tree into organized categories and topics.
 */
export async function scanWorkspace(topicsRoot) {
  await fs.mkdir(topicsRoot, { recursive: true });
  const catEntries = await fs.readdir(topicsRoot, { withFileTypes: true });
  const categories = [];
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

  for (const catEntry of catEntries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!catEntry.isDirectory() || catEntry.name.startsWith('.')) continue;
    const catSlug = catEntry.name;
    const catDir = path.join(topicsRoot, catSlug);
    const topicEntries = await fs.readdir(catDir, { withFileTypes: true });
    const topics = [];

    for (const topicEntry of topicEntries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!topicEntry.isDirectory() || topicEntry.name.startsWith('.')) continue;
      const detail = await getTopicDetail(topicsRoot, catSlug, topicEntry.name);
      if (!detail) continue;
      totalTopics += 1;
      totalLessons += detail.progress.total;
      completedLessons += detail.progress.completed;

      for (const l of detail.lessons) {
        const bucket = levelBreakdown[l.level?.key] || levelBreakdown.foundational;
        bucket.total += 1;
        if (l.completed) bucket.completed += 1;
      }

      const lessonNotes = detail.notes?.lessons || {};
      const filledNoteEntries = Object.entries(lessonNotes).filter(([, v]) => String(v?.answer || '').trim().length > 0);
      totalNotes += filledNoteEntries.length;
      for (const [lessonNum, entry] of filledNoteEntries) {
        const matchedLesson = detail.lessons.find((l) => String(l.number) === String(lessonNum));
        recentNotes.push({
          category: detail.category,
          topic: detail.slug,
          topicTitle: detail.title,
          lessonNumber: Number(lessonNum),
          lessonTitle: matchedLesson?.title || `Lesson ${lessonNum}`,
          answer: String(entry.answer || '').trim(),
          updatedAt: entry.updatedAt || detail.updatedAt,
        });
      }

      topics.push({
        category: detail.category,
        categoryLabel: detail.categoryLabel,
        slug: detail.slug,
        title: detail.title,
        familiarity: detail.familiarity,
        scopeNote: detail.scopeNote,
        hasSyllabus: detail.hasSyllabus,
        progress: detail.progress,
        notesCount: filledNoteEntries.length,
        lessons: detail.lessons.map((l) => ({
          number: l.number,
          title: l.title,
          covers: l.covers,
          level: l.level,
          status: l.status,
          completed: l.completed,
          filePath: l.filePath,
          hasContent: l.hasContent,
          quiz: l.quiz || null,
          activeRecallPrompt: l.activeRecallPrompt || '',
          modelAnswer: l.modelAnswer || '',
          savedAnswer: lessonNotes[l.number]?.answer || '',
          review: l.review,
        })),
        capstoneCount: detail.capstone.length,
        referenceCount: detail.references.length,
        labs: detail.labs,
        minutes: minutesOf(detail.form),
        updatedAt: detail.updatedAt,
      });
    }

    categories.push({
      slug: catSlug,
      label: topics[0]?.categoryLabel || titleFromSlug(catSlug),
      topics,
    });
  }

  recentNotes.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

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

/** Comparable form of a lesson title, so spacing, case, and punctuation don't matter. */
function lessonTitleKey(title) {
  return String(title || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
}

/**
 * Copy ✅ marks from an existing syllabus onto a replacement, matched by lesson title.
 * Titles, not numbers: a revised syllabus often inserts or reorders lessons.
 */
export function carryOverCompletedLessons(previousMarkdown, nextMarkdown) {
  const previous = parseSyllabusMarkdown(previousMarkdown).lessons;
  const completed = new Set(previous.filter((l) => l.completed).map((l) => lessonTitleKey(l.title)));
  // A title shared by finished and unfinished lessons is ambiguous, so leave it unmarked.
  for (const l of previous) if (!l.completed) completed.delete(lessonTitleKey(l.title));
  completed.delete('');

  let markdown = String(nextMarkdown || '');
  for (const lesson of parseSyllabusMarkdown(markdown).lessons) {
    if (lesson.completed || !completed.has(lessonTitleKey(lesson.title))) continue;
    markdown = updateSyllabusRowStatus(markdown, lesson.number, true).markdown;
  }
  return markdown;
}

/**
 * Save pasted or AI-generated markdown into the appropriate organized folder.
 */
export async function ingestAiOutput(topicsRoot, { rawText, category, topic, title, familiarity }) {
  const inspection = inspectAiOutput(rawText);
  if (inspection.kind === 'empty') {
    throw new Error('Cannot save empty content.');
  }

  const explicitTitle = title?.trim() || '';
  const resolvedCategory = slugify(category?.trim() || inspection.suggestedCategory || 'cs-fundamentals');
  const resolvedTopic = slugify(topic?.trim() || explicitTitle || inspection.topicTitle || 'new-topic');

  // What this course already says about itself, so a paste adds to it instead of resetting it.
  const existingDir = resolveTopicDir(topicsRoot, resolvedCategory, resolvedTopic).topicDir;
  const existingMeta = await readJsonSafe(path.join(existingDir, 'meta.json'), null);
  const existingSyllabusRaw = await readTextSafe(path.join(existingDir, 'syllabus.md'), '');
  const existingSyllabus = parseSyllabusMarkdown(existingSyllabusRaw);
  const isExistingTopic = Boolean(existingMeta || existingSyllabusRaw.trim());

  const placeholderTitle = titleFromSlug(resolvedTopic);
  const savedTitle = existingMeta?.title || existingSyllabus.title;
  const currentTitle = savedTitle === placeholderTitle ? '' : savedTitle;
  // A reference note's heading names the note, so it can only title a brand-new course.
  const pastedTitle = isExistingTopic && inspection.kind === 'reference' ? '' : inspection.topicTitle;

  const { topicDir } = await ensureTopicFolder(topicsRoot, {
    category: resolvedCategory,
    topic: resolvedTopic,
    title: explicitTitle || currentTitle || pastedTitle || placeholderTitle,
    familiarity:
      familiarity ||
      inspection.declaredFamiliarity ||
      existingMeta?.familiarity ||
      existingSyllabus.familiarity ||
      inspection.familiarity,
  });

  const savedFiles = [];

  if (inspection.kind === 'syllabus') {
    const syllabusPath = path.join(topicDir, 'syllabus.md');
    const nextSyllabus = carryOverCompletedLessons(existingSyllabusRaw, rawText.trim());
    await fs.writeFile(syllabusPath, nextSyllabus + '\n', 'utf8');
    savedFiles.push('syllabus.md');
  } else if (inspection.kind === 'lesson') {
    const filename = inspection.suggestedFilename;
    const relPath = `lessons/${filename}`;
    await fs.writeFile(path.join(topicDir, relPath), rawText.trim() + '\n', 'utf8');
    savedFiles.push(relPath);
  } else if (inspection.kind === 'capstone') {
    const parts = splitCapstoneContent(rawText);
    await fs.writeFile(path.join(topicDir, 'capstone/cheatsheet.md'), parts.cheatsheet + '\n', 'utf8');
    savedFiles.push('capstone/cheatsheet.md');
    if (parts.selfTest) {
      await fs.writeFile(path.join(topicDir, 'capstone/self-test.md'), parts.selfTest + '\n', 'utf8');
      savedFiles.push('capstone/self-test.md');
    }
  } else {
    const relPath = `references/${inspection.suggestedFilename}`;
    await fs.writeFile(path.join(topicDir, relPath), rawText.trim() + '\n', 'utf8');
    savedFiles.push(relPath);
  }

  return {
    kind: inspection.kind,
    category: resolvedCategory,
    topic: resolvedTopic,
    savedFiles,
    summary: inspection.summary,
  };
}

function splitCapstoneContent(rawText) {
  const text = String(rawText || '').trim();
  const selfTestIdx = text.search(/(?:^|\n)(?:#{1,4}\s*|\*\*)?Self-test\s*:?/i);
  if (selfTestIdx === -1) {
    return { cheatsheet: text, selfTest: '' };
  }
  const cheatsheet = text.slice(0, selfTestIdx).trim();
  const selfTest = text.slice(selfTestIdx).trim();
  return { cheatsheet, selfTest };
}

/** The latest save for each notes file. Every save rewrites the whole file, so they must take turns. */
const noteSaves = new Map();

/**
 * Persist a learner's Active Recall answer, self-test reflection, or lesson reviews inside notes.json.
 * Only the fields present in `changes` are touched.
 */
export async function saveTopicNote(topicsRoot, category, topic, changes) {
  const { topicDir } = resolveTopicDir(topicsRoot, category, topic);
  const notesPath = path.join(topicDir, 'notes.json');
  const save = (noteSaves.get(notesPath) || Promise.resolve()).then(() => writeTopicNote(notesPath, changes));
  const settled = save.catch(() => {}); // A failed save must not block the ones after it.
  noteSaves.set(notesPath, settled);
  try {
    return await save;
  } finally {
    if (noteSaves.get(notesPath) === settled) noteSaves.delete(notesPath);
  }
}

async function writeTopicNote(notesPath, { lessonNumber, answer, selfTestNote, reviews }) {
  for (const [number, review] of Object.entries(reviews || {})) {
    if (!/^\d+$/.test(number) || !isReview(review)) throw new Error(`Invalid review for lesson ${number}.`);
  }
  const existing = await readJsonSafe(notesPath, { lessons: {}, selfTest: '' });
  const now = new Date().toISOString();

  let changed = false;
  if (lessonNumber !== undefined && lessonNumber !== null) {
    existing.lessons = existing.lessons || {};
    const key = String(lessonNumber);
    const nextAnswer = String(answer || '');
    if ((existing.lessons[key]?.answer || '') !== nextAnswer) {
      existing.lessons[key] = {
        answer: nextAnswer,
        updatedAt: now,
      };
      changed = true;
    }
  }
  if (typeof selfTestNote === 'string' && existing.selfTest !== selfTestNote) {
    existing.selfTest = selfTestNote;
    existing.selfTestUpdatedAt = now;
    changed = true;
  }
  if (reviews) {
    existing.reviews = { ...existing.reviews, ...reviews };
    changed = true;
  }

  if (changed) {
    await fs.writeFile(notesPath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
  }
  return existing;
}
