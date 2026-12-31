const KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default',
  'def', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'fn',
  'for', 'from', 'func', 'function', 'if', 'impl', 'import', 'in', 'interface', 'let',
  'match', 'new', 'null', 'nil', 'None', 'package', 'private', 'public', 'return',
  'select', 'self', 'struct', 'super', 'switch', 'this', 'throw', 'true', 'True',
  'False', 'try', 'type', 'typeof', 'undefined', 'using', 'var', 'void', 'while', 'with',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'BEGIN', 'COMMIT',
  'ROLLBACK', 'CREATE', 'TABLE', 'INDEX', 'ON', 'CONFLICT', 'DO', 'NOTHING', 'RETURNING',
]);

const TYPES = new Set([
  'string', 'number', 'boolean', 'Promise', 'Map', 'Set', 'Array', 'Record', 'Error',
  'Uint32Array', 'Buffer', 'int', 'int64', 'uint32', 'str', 'bool', 'dict', 'list',
  'UUID', 'TEXT', 'JSONB', 'TIMESTAMPTZ', 'INT', 'BIGINT',
]);

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Lightweight, XSS-safe code tokenizer producing semantic spans.
 */
export function highlightCode(code, lang = '') {
  const source = String(code || '');
  const normalizedLang = String(lang || '').toLowerCase();
  // Plain text has no keywords. Words like "with" and "from" are just words in it.
  if (['text', 'markdown'].includes(normalizedLang)) return escapeHtml(source);
  const tokenPattern =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let out = '';
  let lastIndex = 0;

  for (const match of source.matchAll(tokenPattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      out += escapeHtml(source.slice(lastIndex, idx));
    }

    const token = match[0];
    const isComment =
      token.startsWith('//') ||
      token.startsWith('/*') ||
      (token.startsWith('#') && !['css', 'html'].includes(normalizedLang)) ||
      (token.startsWith('--') && normalizedLang === 'sql');

    if (isComment) {
      out += `<span class="tok-com">${escapeHtml(token)}</span>`;
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      out += `<span class="tok-str">${escapeHtml(token)}</span>`;
    } else if (/^\d/.test(token)) {
      out += `<span class="tok-num">${escapeHtml(token)}</span>`;
    } else if (KEYWORDS.has(token)) {
      out += `<span class="tok-kw">${escapeHtml(token)}</span>`;
    } else if (TYPES.has(token) || /^[A-Z][A-Za-z0-9]+$/.test(token)) {
      out += `<span class="tok-type">${escapeHtml(token)}</span>`;
    } else {
      out += escapeHtml(token);
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < source.length) {
    out += escapeHtml(source.slice(lastIndex));
  }
  return out;
}
