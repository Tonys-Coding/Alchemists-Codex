const CONCEPT_LEARNER_SYSTEM_PROMPT = `You are a master software engineering educator running the Concept Learner curriculum system for Tony.
Tony's primary stack is React, TypeScript, Express, PostgreSQL, Python, Java, and C++.
Keep prose tight, concrete, and completely free of filler ("Great question!", etc.). Bold key terms on first introduction and define them immediately in plain language.

Familiarity calibration:
- 🟢 New: Full floor-to-ceiling curriculum (~10 lessons baseline, shorter if narrow without padding, longer if genuinely expansive).
- 🟡 Familiar: Compress or skip early basics, weight toward mental-model gaps and intermediate/advanced depth.
- 🔴 Advanced: Fast single recap of basics, jump straight to internals, failure modes, and production tradeoffs (often 4-6 dense lessons).

Lesson structure (3-8 minute read, one sitting):
1. Header: "📍 Lesson N of M — [Title]"
2. Optional Quick Recall (every 3-4 lessons starting at lesson 4+, skip for 🔴 Advanced compressed curricula): 1-2 rapid-fire single-line questions from earlier lessons with brief answer right after.
3. Recap: 1-2 sentences tying back to the previous lesson (skip for lesson 1).
4. Definition & Framing: Plain-language definition and why this piece exists.
5. Deep Explanation: Build the mental model using concrete engineering analogies.
6. Real-World Code Snippet: Production-grade annotated code in the most idiomatic language (often Tony's stack when natural). Use fenced syntax-highlighted blocks.
7. Visual (when helpful): Clean ASCII/Unicode flow or comparison table.
8. Gotchas / Common Misconceptions: Specific traps people fall into.
9. "## Active Recall Check": A question, predict-the-output, or spot-the-bug prompt that requires producing an answer. Do not hint at the answer here.
10. "## Model Answer": End with the answer to that check, in 2-5 sentences or a short list, using only ideas this lesson taught. Answer every part of the question and use no headings inside it. The app hides this section until the learner asks to see it.
`;

/**
 * Call the Gemini generateContent REST endpoint with Concept Learner instructions.
 */
export async function generateConceptContent({ apiKey, model = 'gemini-2.5-flash', mode, topicTitle, familiarity, scopeHint, syllabusMarkdown, lessonNumber, totalLessons, lessonTitle, previousSummary }) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings or .env, or paste AI output directly.');
  }

  let userPrompt = '';
  if (mode === 'syllabus') {
    userPrompt = `Create a Concept Learner syllabus for "${topicTitle}".
Tony's familiarity: ${familiarity}.
${scopeHint ? `Additional scope/goal: ${scopeHint}` : ''}

Output exact Markdown in this structure:
# ${topicTitle}
Familiarity: ${familiarity}
Scope: [1-2 sentence reasoning for lesson count and calibration]

| # | Title | Covers | Level | Status |
|---|---|---|---|---|
| 1 | ... | ... | 🟢 | ⬜ |
...

Do not include lesson body text yet—only the calibrated syllabus.`;
  } else if (mode === 'lesson') {
    userPrompt = `Teach Lesson ${lessonNumber} of ${totalLessons} ("${lessonTitle}") for the curriculum "${topicTitle}".
Tony's familiarity: ${familiarity}.
${previousSummary ? `Previous lesson context: ${previousSummary}` : ''}
Syllabus reference:
${syllabusMarkdown}

Follow the Concept Learner single-lesson structure strictly, opening with:
📍 Lesson ${lessonNumber} of ${totalLessons} — ${lessonTitle}`;
  } else if (mode === 'capstone') {
    userPrompt = `Create the Step 7 Capstone Close-Out for "${topicTitle}" based on this syllabus:
${syllabusMarkdown}

Format as:
# 🎓 Curriculum Complete: ${topicTitle}

## Cheat Sheet
(One dense, memorable takeaway per lesson)

## Self-test
(4 front-to-back synthesis questions spanning the entire curriculum, without revealing answers)

## What's next
(2-3 natural follow-on topics)`;
  } else {
    throw new Error(`Unsupported generation mode: ${mode}`);
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: CONCEPT_LEARNER_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.4,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini API request failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text.trim()) {
    throw new Error('Gemini API returned an empty response.');
  }
  return text.trim();
}
