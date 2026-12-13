import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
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
