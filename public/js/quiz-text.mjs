/**
 * Sage's scrolls: the 3 to 5 questions at the end of a lesson, written as text in a ```quiz block.
 * Reading and marking them happens here, with no page involved, so the server can use it too.
 *
 *   title: Before you lock anything
 *
 *   # pick
 *   Which of these needs a key to undo?
 *   - Base64 | Anyone can decode it.
 *   * AES | Without the key it stays noise.
 *
 *   # order            the steps are written in their right order, and shuffled on the page
 *   Put the visit in order.
 *   1. Hello
 *   2. Fresh keys
 *   = Why this order.
 *
 *   # guess
 *   How many keys does a letter wheel have?
 *   scale: 1 to 1000000 log
 *   unit: keys
 *   answer: 25
 *   within: 4          times too high or low on a log scale, otherwise a plain difference
 *   = Why.
 *
 *   # line
 *   Which line gives the key away?
 *   | const a = 1;
 *   > const KEY = 'abc';
 *   = Why.
 *
 * `back: 2` anywhere in a question says that it reaches back to lesson 2.
 */

export const QUIZ_BLOCK = /^```quiz[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/m;

const KINDS = ['pick', 'order', 'guess', 'line'];

function readQuestion(block) {
  const [head, ...lines] = block.split(/\r?\n/);
  const kind = head.trim();
  if (!KINDS.includes(kind)) return null;
  const question = { kind, ask: '', why: '' };
  if (kind === 'pick') question.options = [];
  if (kind === 'order') question.steps = [];
  if (kind === 'line') question.lines = [];
  const add = (part, text) => {
    question[part] = `${question[part]} ${text.trim()}`.trim();
  };
  let isWhy = false;

  for (const line of lines) {
    const text = line.trim();
    const option = kind === 'pick' && text.match(/^([-*])\s+(.+)$/);
    const step = kind === 'order' && text.match(/^\d+\.\s+(.+)$/);
    const code = kind === 'line' && line.match(/^([|>]) ?(.*)$/);
    const field = text.match(/^(back|scale|unit|answer|within):\s*(.+)$/);
    if (option) {
      const [answer, why = ''] = option[2].split(/\s+\|\s+/);
      question.options.push({ text: answer, why, isRight: option[1] === '*' });
    } else if (step) question.steps.push(step[1]);
    else if (code) question.lines.push({ text: code[2], isRight: code[1] === '>' });
    else if (field) {
      const [, name, value] = field;
      if (name === 'scale') {
        const [, low, high, log] = value.match(/^([\d.]+) to ([\d.]+)( log)?$/) || [];
        Object.assign(question, { low: Number(low), high: Number(high), isLog: Boolean(log) });
      } else question[name] = name === 'unit' ? value : Number(value);
    } else if (text.startsWith('=')) {
      isWhy = true;
      add('why', text.slice(1));
    } else if (text) add(isWhy ? 'why' : 'ask', text);
  }
  return question;
}

/** What is wrong with a question, or an empty string. A question with a fault is left out rather than shown broken. */
export function faultIn(question) {
  if (!question) return 'unknown kind';
  if (!question.ask) return 'no question';
  const rightOnes = (items) => items.filter((item) => item.isRight).length;
  switch (question.kind) {
    case 'pick':
      return question.options.length < 2 || rightOnes(question.options) !== 1 ? 'needs one right option out of two or more' : '';
    case 'line':
      return question.lines.length < 2 || rightOnes(question.lines) !== 1 ? 'needs one right line out of two or more' : '';
    case 'order':
      return question.steps.length < 3 ? 'needs three steps or more' : '';
    default: {
      const { low, high, answer, within, isLog } = question;
      return [low, high, answer, within].every(Number.isFinite) && low < high && answer >= low && answer <= high && (!isLog || low > 0) ? '' : 'needs a scale, an answer on it, and within';
    }
  }
}

/** Read the inside of a ```quiz block. */
export function parseQuiz(text) {
  const [head, ...blocks] = `\n${String(text || '')}`.split(/\r?\n#[ \t]+/);
  return {
    title: head.match(/^title:\s*(.+)$/m)?.[1].trim() || '',
    questions: blocks.map(readQuestion).filter((question) => !faultIn(question)),
  };
}

/** The quiz in a lesson's text. */
export const findQuiz = (markdown) => parseQuiz(String(markdown || '').match(QUIZ_BLOCK)?.[1]);

/** Whether an estimate is close enough. */
export function isClose({ answer, within, isLog }, value) {
  return isLog ? value <= answer * within && value >= answer / within : Math.abs(value - answer) <= within;
}

/** Turn a number of right answers into the rating the review schedule uses. */
export function ratingFor(right, total) {
  if (right === total) return 'solid';
  return right / total >= 0.6 ? 'shaky' : 'missed';
}

/**
 * The questions to bring back in a review: the missed ones, or three of all of them, taking turns from one review
 * to the next. Each remembers its place in the quiz as `index`.
 */
export function questionsForReview(questions, review) {
  const all = questions.map((question, index) => ({ ...question, index }));
  const again = all.filter(({ index }) => review?.missed?.includes(index));
  if (again.length) return again;
  const first = (review?.step ?? 0) * 3;
  return all.slice(0, 3).map((_, i) => all[(first + i) % all.length]);
}
