/**
 * The words a lesson explains, for the word list. A lesson sets a new word in bold in the sentence that says what it means,
 * so the word list is taken from there, and nobody has to keep a second list up to date.
 */

const LONGEST_WORD = 40;
const LONGEST_MEANING = 320;
const SHORT = 60;

/** Words that only the start of a label would make look like a term. */
const NOT_A_TERM = /^(?:\d|it\b|its\b|not\b|no\b|nothing\b|never\b|don’t\b|you\b|your\b|what\b|how\b|why\b|when\b|who\b|where\b|which\b|every\b|all\b|only\b|one\b|two\b|three\b|first\b|second\b|third\b|step\b|lesson\b|example|answer|task\b|recap|tip\b|note\b)/i;

/** The start of a sentence that points at the one before it. */
const LEANS_BACK = /^(?:and |so |but )?(?:this|that|that’s|that's|it|its|they|such|these|those|there)\b|like (?:this|that)\b/i;

/** The plain text of a piece of Markdown, without its marks. */
const plain = (text) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** The sentences of a paragraph. A point inside a name, a number, or code doesn't end one. */
function sentencesOf(text) {
  const held = text.replace(/`[^`]*`/g, (code) => code.replace(/[.?!]/g, (mark) => ({ '.': '\u0001', '?': '\u0002', '!': '\u0003' })[mark]));
  return held
    .split(/(?<=[.?!](?:\*\*|[”"’)])*)\s+(?=[A-Z“"*`(\d])/)
    .map((sentence) => sentence.replace(/\u0001/g, '.').replace(/\u0002/g, '?').replace(/\u0003/g, '!'));
}

/** Whether the words around a bold term are the kind that say what it is. */
function isExplained(before, after) {
  return (
    /(?:\b(?:called|named|known as|means?|is|are|a|an|the|this|that’s|as|into|uses?|have|has|or|and|by)|[,:(]|^)\s*(?:a|an|the)?\s*$/i.test(before) &&
    (/^(?:\s*\([^)]*\))?,?\s+(?:is|are|was|means?|does|turns?|takes?|keeps?|holds?|says?|uses?|has|have|lets?|gives?|stores?|writes?|replaces?|compares?|or|also|which|that|rewrites?|encrypts?|checks?|runs?|makes?|sends?|sets?|splits?|groups?|adds?|puts?|tells?|moves?|reads?|finds?|hides?|measures?|describes?)\b/i.test(after) ||
      /\b(?:called|named|known as|this is|that’s|that is|it’s)\s*(?:a|an|the)?\s*$/i.test(before))
  );
}

/** Every word a lesson explains, as [word, what it says about it], in the order of the lesson. */
export function findWords(markdown) {
  const text = String(markdown || '').replace(/^(```|~~~)[\s\S]*?^\1[^\S\n]*$/gm, '');
  const found = new Map();
  const keep = (word, meaning) => {
    const name = plain(word).replace(/[.:,;]+$/, '').replace(/^(?:an?|the)\s+/i, '');
    const key = name.toLowerCase();
    if (!name || name.length > LONGEST_WORD || name.split(' ').length > 4 || /[?!="“”]/.test(name) || NOT_A_TERM.test(name)) return;
    const words = plain(meaning).replace(/:$/, '.');
    if (words.length < 20 || words.length > LONGEST_MEANING || found.has(key)) return;
    found.set(key, [name.charAt(0).toUpperCase() + name.slice(1), words.charAt(0).toUpperCase() + words.slice(1)]);
  };
  for (const block of text.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/)) {
    const line = block.replace(/^\s*(?:[-*]|\d+\.|>)\s+/, '').replace(/\n\s*/g, ' ').trim();
    if (!line || /^[#|]/.test(line)) continue;
    const sentences = sentencesOf(line);
    sentences.forEach((sentence, i) => {
      for (const match of sentence.matchAll(/\*\*([^*]+)\*\*/g)) {
        const before = sentence.slice(0, match.index);
        const after = sentence.slice(match.index + match[0].length);
        if (!isExplained(before, after)) continue;
        // "That's called a harness." says nothing without the sentence before it, and "TLS is the best-known example." little without the next.
        if (i > 0 && LEANS_BACK.test(sentence)) keep(match[1], `${sentences[i - 1]} ${sentence}`);
        else keep(match[1], sentence.length < SHORT && sentences[i + 1] ? `${sentence} ${sentences[i + 1]}` : sentence);
      }
    });
  }
  return [...found.values()];
}
