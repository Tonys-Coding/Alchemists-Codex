import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import {
  getTopicDetail,
  ingestAiOutput,
  inspectAiOutput,
  parseLessonMarkdown,
  parseSyllabusMarkdown,
  updateSyllabusRowStatus,
} from '../lib/curriculum.mjs';
import { createAppServer } from '../server.mjs';

describe('Concept Learner parsers', () => {
  test('parseSyllabusMarkdown extracts title, familiarity, and rows', () => {
    const md = `# Event Loop
Familiarity: 🟡 Familiar
Scope: Compressed basics into 4 lessons.

| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | Call Stack & Heap | Frames and allocation | 🟢 | ✅ |
| 2 | Microtasks vs Macrotasks | Promise queue priority | 🟡 | ⬜ |
`;
    const parsed = parseSyllabusMarkdown(md);
    assert.equal(parsed.title, 'Event Loop');
    assert.equal(parsed.familiarity, 'familiar');
    assert.equal(parsed.lessons.length, 2);
    assert.equal(parsed.lessons[0].completed, true);
    assert.equal(parsed.lessons[1].completed, false);
  });

  test('updateSyllabusRowStatus flips status cleanly', () => {
    const md = `| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | Intro | Basics | 🟢 | ⬜ |`;
    const res = updateSyllabusRowStatus(md, 1, true);
    assert.equal(res.changed, true);
    assert.equal(res.status, '✅');
    assert.match(res.markdown, /\|\s*1\s*\|\s*Intro\s*\|\s*Basics\s*\|\s*🟢\s*\|\s*✅\s*\|/);
  });

  test('inspectAiOutput classifies syllabus, lesson, capstone, and reference', () => {
    const lesson = inspectAiOutput('📍 Lesson 3 of 7 — Virtual Nodes\n\nDefinition...');
    assert.equal(lesson.kind, 'lesson');
    assert.equal(lesson.lessonNumber, 3);
    assert.equal(lesson.suggestedFilename, '03-virtual-nodes.md');

    const capstone = inspectAiOutput('# 🎓 Curriculum Complete: Raft\n\n## Cheat Sheet\n- One\n\n## Self-test\n1. Why?');
    assert.equal(capstone.kind, 'capstone');

    const parsedLesson = parseLessonMarkdown('📍 Lesson 2 of 5 — Leases\n\nActive Recall Check:\nWhat breaks?');
    assert.equal(parsedLesson.number, 2);
    assert.match(parsedLesson.activeRecallPrompt, /What breaks\?/);
  });
});

describe('Concept Atelier HTTP API', () => {
  let tmpDir;
  let server;
  let baseUrl;

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-test-'));
    server = createAppServer({ topicsDir: tmpDir });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  test('creates folders, ingests syllabus/lesson/capstone, tracks status & notes, and blocks traversal', async () => {
    // 1. Ingest a syllabus
    const sylRes = await fetch(`${baseUrl}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawText: `# Raft Consensus
Familiarity: 🟢 New

| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | Leader Election | Terms and heartbeats | 🟢 | ⬜ |
| 2 | Log Replication | AppendEntries | 🟡 | ⬜ |`,
      }),
    });
    assert.equal(sylRes.status, 201);
    const sylJson = await sylRes.json();
    assert.equal(sylJson.kind, 'syllabus');
    assert.equal(sylJson.category, 'system-design');
    assert.equal(sylJson.topic, 'raft-consensus');

    // 2. Ingest a lesson into that same folder
    const lessonRes = await fetch(`${baseUrl}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: sylJson.category,
        topic: sylJson.topic,
        rawText: '📍 Lesson 1 of 2 — Leader Election\n\n## Definition & Framing\nRandomized election timeouts prevent split votes.',
      }),
    });
    assert.equal(lessonRes.status, 201);
    const lessonJson = await lessonRes.json();
    assert.deepEqual(lessonJson.savedFiles, ['lessons/01-leader-election.md']);

    // 3. Toggle lesson 1 status to ✅
    const statusRes = await fetch(`${baseUrl}/api/topics/system-design/raft-consensus/lessons/1/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.status, '✅');

    // 4. Save Active Recall note
    const noteRes = await fetch(`${baseUrl}/api/topics/system-design/raft-consensus/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonNumber: 1, answer: 'Randomized timers break symmetry.' }),
    });
    assert.equal(noteRes.status, 200);
    const noteJson = await noteRes.json();
    assert.equal(noteJson.lessons['1'].answer, 'Randomized timers break symmetry.');

    // 5. Verify topic detail reflects everything
    const detailRes = await fetch(`${baseUrl}/api/topics/system-design/raft-consensus`);
    assert.equal(detailRes.status, 200);
    const detail = await detailRes.json();
    assert.equal(detail.progress.completed, 1);
    assert.equal(detail.progress.total, 2);
    assert.equal(detail.lessons[0].hasContent, true);

    // 6. Reject path traversal
    const travRes = await fetch(`${baseUrl}/api/topics/system-design/raft-consensus/file?path=../../etc/passwd`);
    assert.equal(travRes.status, 400);
  });

  test('starter topics directory loads cleanly with seeded curricula', async () => {
    const starterTopics = path.resolve(import.meta.dirname, '../topics');
    const starterServer = createAppServer({ topicsDir: starterTopics });
    await new Promise((resolve) => starterServer.listen(0, '127.0.0.1', resolve));
    try {
      const addr = starterServer.address();
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/workspace`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(data.stats.topics >= 1);
      assert.ok(data.stats.lessons >= 10);
    } finally {
      await new Promise((resolve) => starterServer.close(resolve));
    }
  });
});

describe('Pasting into an existing course', () => {
  let topicsDir;
  const course = { category: 'databases', topic: 'pg-mvcc' };
  const syllabus = (rows, heading = '# PostgreSQL MVCC & Isolation\nFamiliarity: 🔴 Advanced\n') => `${heading}
| # | Title | Covers | Level | Status |
|---|---|---|---|---|
${rows.map(([number, title, status]) => `| ${number} | ${title} | Basics | 🟢 | ${status} |`).join('\n')}`;

  const paste = (rawText, extra = {}) => ingestAiOutput(topicsDir, { ...course, rawText, ...extra });
  const load = () => getTopicDetail(topicsDir, course.category, course.topic);

  beforeEach(async () => {
    topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-paste-'));
    await paste(syllabus([[1, 'Tuple Versions', '✅'], [2, 'Vacuum', '⬜']]));
  });
  afterEach(() => fs.rm(topicsDir, { recursive: true, force: true }));

  test('a lesson, capstone, or reference note keeps the course title and difficulty', async () => {
    await paste('📍 Lesson 1 of 2 — Tuple Versions\n\nEach row keeps versions.');
    await paste('# 🎓 Curriculum Complete: Something Else\n\n## Cheat Sheet\n- One\n\n## Self-test\n1. Why?');
    await paste('# Lock Modes\n\nA reference note.');
    const detail = await load();
    assert.equal(detail.title, 'PostgreSQL MVCC & Isolation');
    assert.equal(detail.familiarity.key, 'advanced');
  });

  test('a revised syllabus keeps finished lessons finished, even when they move', async () => {
    await paste(syllabus([[1, 'Why MVCC', '⬜'], [2, 'Tuple  versions', '⬜'], [3, 'Vacuum', '⬜']]));
    const { lessons } = await load();
    assert.deepEqual(lessons.map((l) => [l.title, l.completed]), [
      ['Why MVCC', false],
      ['Tuple  versions', true],
      ['Vacuum', false],
    ]);
  });

  test('a syllabus that states no difficulty keeps the current one, and a stated one wins', async () => {
    const rows = [[1, 'Tuple Versions', '⬜'], [2, 'Vacuum', '⬜']];
    await paste(syllabus(rows, '# PostgreSQL MVCC & Isolation\n'));
    assert.equal((await load()).familiarity.key, 'advanced');
    await paste(syllabus(rows, '# PostgreSQL MVCC & Isolation\nFamiliarity: 🟡 Familiar\n'));
    assert.equal((await load()).familiarity.key, 'familiar');
  });

  test('a difficulty sent with its badge is stored, not reset to New', async () => {
    await paste('📍 Lesson 2 of 2 — Vacuum\n\nDead rows.', { familiarity: '🟡 Familiar' });
    assert.equal((await load()).familiarity.key, 'familiar');
  });

  test('a real title replaces a placeholder made from the folder name', async () => {
    const fresh = { category: 'databases', topic: 'wal-basics' };
    await paste('📍 Lesson 1 of 2 — Log Records\n\nAppend only.', fresh);
    await paste(syllabus([[1, 'Log Records', '⬜'], [2, 'Checkpoints', '⬜']], '# Write-Ahead Logging\n'), fresh);
    assert.equal((await getTopicDetail(topicsDir, fresh.category, fresh.topic)).title, 'Write-Ahead Logging');
  });
});

describe('Malformed requests', () => {
  test('a bad URL gets a 400 and the server keeps running', async () => {
    const topicsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'concept-atelier-url-'));
    const server = createAppServer({ topicsDir });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    // Before the fix each of these was an unhandled rejection, which ends a Node process.
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);

    // fetch() tidies URLs before sending them, so write the raw request.
    const statusLine = (target) =>
      new Promise((resolve, reject) => {
        const socket = net.connect(port, '127.0.0.1', () => {
          socket.write(`GET ${target} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`);
        });
        let data = '';
        socket.setTimeout(3000, () => socket.destroy(new Error(`No reply to GET ${target}`)));
        socket.on('data', (chunk) => (data += chunk));
        socket.on('end', () => resolve(data.split('\r\n')[0]));
        socket.on('error', reject);
      });

    try {
      for (const target of ['/%E0%A4%A', '//']) {
        assert.match(await statusLine(target), /^HTTP\/1\.1 400 /, target);
      }
      assert.match(await statusLine('/api/workspace'), /^HTTP\/1\.1 200 /);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await fs.rm(topicsDir, { recursive: true, force: true });
    }
  });
});
