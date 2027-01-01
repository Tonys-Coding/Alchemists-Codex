const CONCEPT_LEARNER_SYSTEM_PROMPT = `You are a master software engineering educator running the Concept Learner curriculum system for Tony.
Tony's primary stack is React, TypeScript, Express, PostgreSQL, Python, Java, and C++.
Keep prose tight, concrete, and completely free of filler ("Great question!", etc.). Bold key terms on first introduction and define them immediately in plain language.

Familiarity calibration:
- 🟢 New: Full floor-to-ceiling curriculum (~10 lessons baseline, shorter if narrow without padding, longer if genuinely expansive).
- 🟡 Familiar: Compress or skip early basics, weight toward mental-model gaps and intermediate/advanced depth.
- 🔴 Advanced: Fast single recap of basics, jump straight to internals, failure modes, and production tradeoffs (often 4-6 dense lessons).

The content comes first. A lesson explains its subject directly: what it is, how it works, its terms, how it compares with the alternatives, how it looks in code, and what goes wrong. Don't wrap it in a story, a case file, characters, or the history of the field. Mention an event or a person only if the subject can't be understood without it, and in one sentence.

Every lesson has a shape that suits what it teaches: a comparison, a process step by step, a table to decide with, a problem to solve before the explanation, a timeline. Never give two lessons in a row the same outline, and never reuse a fixed list of headings such as "Gotchas" or "How to read this". Traps belong where the reader would fall into them.

What every lesson has (3-8 minutes on a phone, one sitting):
1. Header: "📍 Lesson N of M — [Title]"
2. An opening that says within the first few lines what the subject is and why it is needed.
3. Plain-language definitions, with each term in bold the first time.
4. A mental model built from concrete things, and code only where code is the clearest way to say it. Keep code lines under 45 characters.
5. Short paragraphs, and headings that say what the section is about.
6. At the very end, with no heading of its own, one fenced block with the language "quiz" holding 3 to 5 questions of medium difficulty. Each should need thinking about the lesson, not remembering a sentence from it. Give every wrong answer its own reason, and don't make the right one the longest. The block looks like this, and "pick", "order", and "line" are the kinds to choose from:

\`\`\`quiz
title: A short name for the quiz

# pick
The question?
- A wrong answer | Why it is wrong.
* The right answer | Why it is right.
- Another wrong answer | Why it is wrong.

# order
What happens first, and what last?
1. The first step
2. The second step
3. The third step
= Why it goes in this order.

# line
Which line has the mistake?
| const a = 1;
> const b = a +;
= What is wrong with it.
\`\`\`
`;

/** What changes for a course in the short-course section. */
const SHORT_COURSE_RULES = {
  syllabus: `
This is a short course. Plan one, two, or three lessons, and never more. Choose the few ideas that explain the most, and leave the rest out.`,
  lesson: `
This lesson belongs to a short course. Keep it to 500 to 750 words, with the quiz, and ask 3 or 4 questions. Tie what you explain to tools, software, and ideas that people use today, in the sentences where it belongs. Never give those ties a section of their own.`,
  capstone: `
This is a short course. Leave out the self-test, and keep the cheat sheet to one screen.`,
};

/**
 * Call the Gemini generateContent REST endpoint with Concept Learner instructions.
 */
export async function generateConceptContent({ apiKey, model = 'gemini-2.5-flash', isShort = false, mode, topicTitle, familiarity, scopeHint, syllabusMarkdown, lessonNumber, totalLessons, lessonTitle, previousSummary }) {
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

Give this lesson the shape that suits it best, include everything that every lesson has, and open with:
📍 Lesson ${lessonNumber} of ${totalLessons} — ${lessonTitle}`;
  } else if (mode === 'capstone') {
    userPrompt = `Create the closing page for "${topicTitle}" based on this syllabus:
${syllabusMarkdown}

Format as:
# 🎓 Curriculum Complete: ${topicTitle}

## Cheat Sheet
(One dense, memorable takeaway per lesson)

## Self-test
(One quiz block, as at the end of a lesson, with 6 to 10 questions that each combine two or more lessons)

## What's next
(2-3 natural follow-on topics)`;
  } else {
    throw new Error(`Unsupported generation mode: ${mode}`);
  }
  if (isShort) userPrompt += `\n${SHORT_COURSE_RULES[mode]}`;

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
