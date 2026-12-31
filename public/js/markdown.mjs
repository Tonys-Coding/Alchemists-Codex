import { highlightCode } from './highlighter.mjs';
import { pxIcon, replaceNativeEmojis } from './pixel-icons.mjs';

let blockSeq = 0;

function slugHeading(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeUrl(url) {
  const trimmed = String(url || '').trim();
  if (/^(https?:|mailto:|#)/i.test(trimmed)) return escapeHtml(trimmed);
  return '#';
}

export function renderInline(text) {
  let out = '';
  let rest = String(text || '');
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/;

  while (rest.length > 0) {
    const match = rest.match(tokenRegex);
    if (!match) {
      out += escapeHtml(rest);
      break;
    }
    const idx = match.index ?? 0;
    if (idx > 0) {
      out += escapeHtml(rest.slice(0, idx));
    }
    const token = match[0];
    if (token.startsWith('`')) {
      out += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
    } else if (token.startsWith('**')) {
      out += `<strong>${renderInline(token.slice(2, -2))}</strong>`;
    } else if (token.startsWith('*')) {
      out += `<em>${renderInline(token.slice(1, -1))}</em>`;
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        out += `<a href="${sanitizeUrl(linkMatch[2])}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkMatch[1])}</a>`;
      } else {
        out += escapeHtml(token);
      }
    }
    rest = rest.slice(idx + token.length);
  }
  return out;
}

/** The lines of a diagram, without its caption, and the caption's own HTML. */
function readDiagram(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const isCaption = (line) => /^caption:/i.test(line);
  const caption = lines.find(isCaption)?.slice('caption:'.length).trim();
  return { lines: lines.filter((line) => !isCaption(line)), caption: caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '' };
}

const plainFigure = (raw) => `<figure class="diagram-figure"><pre>${escapeHtml(raw)}</pre></figure>`;

/** Steps in a row, or below each other where there is no room for a row: `one -> two -> three`. */
function renderFlowDiagram(raw) {
  const { lines, caption } = readDiagram(raw);
  const steps = lines.join(' ').split(/\s*->\s*/).filter(Boolean);
  if (steps.length < 2) return plainFigure(raw);
  return `<figure class="diagram-figure"><ol class="flow">${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>${caption}</figure>`;
}

/** Who tells whom what, one message to a line: `App -> Model: a question`. Each party has a column, and time runs down. */
function renderSequenceDiagram(raw) {
  const { lines, caption } = readDiagram(raw);
  const messages = lines.map((line) => line.match(/^([^->]+?)\s*->\s*([^:]+?)\s*:\s*(.+)$/)?.slice(1)).filter(Boolean);
  const parties = [...new Set(messages.flatMap(([from, to]) => [from, to]))];
  if (parties.length < 2) return plainFigure(raw);

  const rows = messages.map(([from, to, text]) => {
    const [start, end] = [parties.indexOf(from), parties.indexOf(to)];
    const [left, right] = [Math.min(start, end), Math.max(start, end)];
    const way = start === end ? 'is-own' : end > start ? 'is-right' : 'is-left';
    return `<li class="${way}" style="--from: ${left + 1}; --span: ${right - left + 1}"><span class="visually-hidden">${escapeHtml(from)} to ${escapeHtml(to)}: </span><span>${escapeHtml(text)}</span></li>`;
  });
  return `
    <figure class="diagram-figure">
      <div class="talk" style="--parties: ${parties.length}">
        <div class="talk-parties" aria-hidden="true">${parties.map((party) => `<b>${escapeHtml(party)}</b>`).join('')}</div>
        <ol>${rows.join('')}</ol>
      </div>
      ${caption}
    </figure>`;
}

function renderCompareDiagram(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const captionLine = lines.find((l) => l.toLowerCase().startsWith('caption:'));
  const cards = lines
    .filter((l) => !l.toLowerCase().startsWith('caption:'))
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      const [badgeAndTitle, ...bullets] = parts;
      const isBad = /^BAD:/i.test(badgeAndTitle);
      const isGood = /^GOOD:/i.test(badgeAndTitle);
      const title = badgeAndTitle.replace(/^(BAD|GOOD|CARD)\s*:\s*/i, '');
      const variant = isBad ? 'compare-card-bad' : isGood ? 'compare-card-good' : '';
      return `
        <div class="compare-card ${variant}">
          <div class="compare-card-title">${escapeHtml(title)}</div>
          <ul>${bullets.map((b) => `<li>${renderInline(b)}</li>`).join('')}</ul>
        </div>
      `;
    })
    .join('');

  const caption = captionLine ? `<figcaption>${escapeHtml(captionLine.slice(8).trim())}</figcaption>` : '';
  return `<figure class="diagram-figure"><div class="compare-grid">${cards}</div>${caption}</figure>`;
}

function resolveAssetUrl(rawSrc, assetBaseUrl) {
  const src = String(rawSrc || '').trim();
  if (/^https?:\/\//i.test(src)) return escapeHtml(src);
  if (assetBaseUrl && src && !src.includes('..')) {
    if (assetBaseUrl.endsWith('/asset')) {
      return escapeHtml(`${assetBaseUrl}?path=${encodeURIComponent(src)}`);
    }
    const cleanRel = src.replace(/^\/+/, '');
    return escapeHtml(`${assetBaseUrl}/${cleanRel}`);
  }
  return '';
}

function renderTogglePaneContent(spec, assetBaseUrl) {
  if (!spec) return '';
  if (spec.startsWith('flow:')) {
    return renderFlowDiagram(spec.slice(5).trim());
  }
  if (spec.startsWith('sequence:')) {
    const seqRaw = spec.slice(9).trim().replace(/\s*;;\s*/g, '\n');
    return renderSequenceDiagram(seqRaw);
  }
  const paths = spec.split(',').map((p) => p.trim()).filter(Boolean);
  const imgs = paths
    .map((p) => {
      const [filePart, labelPart] = p.split('|').map((s) => s.trim());
      const url = resolveAssetUrl(filePart, assetBaseUrl);
      if (!url) return '';
      return `<div class="visual-pair-item"><img src="${url}" alt="${escapeHtml(labelPart || filePart)}" loading="lazy" decoding="async" class="lesson-visual-img">${labelPart ? `<span class="visual-sublabel">${escapeHtml(labelPart)}</span>` : ''}</div>`;
    })
    .filter(Boolean)
    .join('');
  return paths.length > 1 ? `<div class="visual-pair-grid">${imgs}</div>` : imgs;
}

function renderVisualToggle(raw, assetBaseUrl) {
  const fields = {};
  for (const line of String(raw || '').split(/\r?\n/)) {
    const m = line.trim().match(/^([a-z0-9_-]+)\s*:\s*(.+)$/i);
    if (m) fields[m[1].toLowerCase()] = m[2].trim();
  }
  blockSeq += 1;
  const uid = `vtoggle-${blockSeq}`;
  const t1Label = fields['tier1-label'] || 'Tier 1 · Custom Diagram';
  const t2Label = fields['tier2-label'] || 'Tier 2 · Wikimedia Commons';
  const t3Label = fields['tier3-label'] || 'Tier 3 · AI Illustration';
  const t1Html = renderTogglePaneContent(fields.tier1 || '', assetBaseUrl);
  const t2Html = renderTogglePaneContent(fields.tier2 || '', assetBaseUrl);
  const t3Html = fields.tier3 ? renderTogglePaneContent(fields.tier3, assetBaseUrl) : '';
  const t1Cap = fields['tier1-caption'] || '';
  const t2Cap = fields['tier2-caption'] || '';
  const t3Cap = fields['tier3-caption'] || '';

  return `
    <figure class="diagram-figure visual-toggle-figure" data-vtoggle="${uid}">
      <div class="visual-toggle-bar" role="group" aria-label="Compare visual tiers">
        <span class="visual-toggle-tag">VISUAL COMPARE</span>
        <div class="visual-toggle-btns">
          <button type="button" class="visual-toggle-btn" data-vtoggle-btn="tier1" aria-pressed="true">${escapeHtml(t1Label)}</button>
          <button type="button" class="visual-toggle-btn" data-vtoggle-btn="tier2" aria-pressed="false">${escapeHtml(t2Label)}</button>
          ${t3Html ? `<button type="button" class="visual-toggle-btn" data-vtoggle-btn="tier3" aria-pressed="false">${escapeHtml(t3Label)}</button>` : ''}
          <button type="button" class="visual-toggle-btn" data-vtoggle-btn="both" aria-pressed="false">${t3Html ? 'Compare All' : 'Side-by-Side'}</button>
        </div>
      </div>
      <div class="visual-toggle-panes" data-mode="tier1">
        <div class="visual-toggle-pane" data-vtoggle-pane="tier1">
          ${t1Html}
          ${t1Cap ? `<figcaption>${escapeHtml(t1Cap)}</figcaption>` : ''}
        </div>
        <div class="visual-toggle-pane" data-vtoggle-pane="tier2" hidden>
          ${t2Html}
          ${t2Cap ? `<figcaption>${escapeHtml(t2Cap)}</figcaption>` : ''}
        </div>
        ${
          t3Html
            ? `<div class="visual-toggle-pane" data-vtoggle-pane="tier3" hidden>
                 ${t3Html}
                 ${t3Cap ? `<figcaption>${escapeHtml(t3Cap)}</figcaption>` : ''}
               </div>`
            : ''
        }
      </div>
    </figure>
  `;
}

function renderSandboxBlock(raw) {
  const fields = {};
  for (const line of String(raw || '').split(/\r?\n/)) {
    const m = line.trim().match(/^([a-z0-9_-]+)\s*:\s*(.+)$/i);
    if (m) fields[m[1].toLowerCase()] = m[2].trim();
  }
  const type = fields.type || 'unknown';
  const title = fields.title || 'Interactive In-Scroll Sandbox';
  const prompt = fields.prompt || 'Experiment directly inside this scroll using live browser computation.';
  blockSeq += 1;
  const headingId = `sandbox-heading-${blockSeq}`;

  return `
    <section class="sandbox-card" data-sandbox-type="${escapeHtml(type)}" aria-labelledby="${headingId}">
      <header class="sandbox-head">
        <div class="sandbox-head-left">
          <span class="sandbox-status-badge">${pxIcon('bolt')} LIVE SANDBOX</span>
          <h3 id="${headingId}" class="sandbox-title">${escapeHtml(title)}</h3>
        </div>
        <span class="sandbox-runtime-tag">Local · Browser</span>
      </header>
      <p class="sandbox-prompt">${renderInline(prompt)}</p>
      <div class="sandbox-body"></div>
    </section>
  `;
}

/** Moments in order, one to a line: `when | title | what happened`. */
function renderTimeline(raw) {
  const moments = raw
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => line.split(/\s+\|\s+/).map(renderInline))
    .map(([when, title, text = '']) => `<li><time>${when}</time><div><strong>${title}</strong>${text ? `<p>${text}</p>` : ''}</div></li>`);
  return `<ol class="timeline">${moments.join('')}</ol>`;
}

function renderCodeBlock(lang, code, assetBaseUrl = '') {
  const cleanLang = String(lang || 'text').trim().toLowerCase();
  if (cleanLang === 'sandbox') {
    return renderSandboxBlock(code);
  }
  if (cleanLang === 'quiz') {
    return `<section class="quiz" id="sages-scroll" data-quiz="${escapeHtml(code)}"></section>`;
  }
  if (cleanLang === 'bet') {
    return `<aside class="bet" data-bet="${escapeHtml(code)}"></aside>`;
  }
  if (cleanLang === 'timeline') {
    return renderTimeline(code);
  }
  if (cleanLang === 'visual-toggle') {
    return renderVisualToggle(code, assetBaseUrl);
  }
  if (cleanLang === 'diagram-flow') {
    return renderFlowDiagram(code);
  }
  if (cleanLang === 'diagram-sequence') {
    return renderSequenceDiagram(code);
  }
  if (cleanLang === 'diagram-compare') {
    return renderCompareDiagram(code);
  }
  if (cleanLang === 'diagram' || cleanLang === 'ascii') {
    return `<figure class="diagram-figure"><pre tabindex="0">${escapeHtml(code)}</pre><figcaption>Conceptual Diagram</figcaption></figure>`;
  }

  blockSeq += 1;
  const captionId = `code-cap-${blockSeq}`;
  const codeId = `code-body-${blockSeq}`;
  const label = cleanLang ? cleanLang.toUpperCase() : 'CODE';
  const highlighted = highlightCode(code, cleanLang);

  return `
    <figure class="code-figure">
      <figcaption class="code-figure-caption" id="${captionId}">
        <span>${escapeHtml(label)} snippet</span>
        <button type="button" class="code-copy-btn" data-copy-target="${codeId}" aria-label="Copy ${escapeHtml(label)} snippet">
          ${pxIcon('copy')}
          <span>COPY</span>
        </button>
      </figcaption>
      <pre role="region" aria-labelledby="${captionId}" tabindex="0"><code id="${codeId}" class="language-${escapeHtml(cleanLang)}">${highlighted}</code></pre>
    </figure>
  `;
}

function renderTable(tableLines) {
  const parseRow = (line) =>
    line
      .trim()
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());

  const headers = parseRow(tableLines[0]);
  const bodyRows = tableLines.slice(2).map(parseRow);

  const thead = `<thead><tr>${headers.map((h) => `<th scope="col">${renderInline(h)}</th>`).join('')}</tr></thead>`;
  const tbody = `<tbody>${bodyRows
    .map((cells) => `<tr>${cells.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;

  return `<div class="table-scroll" tabindex="0" aria-label="Scrollable comparison table"><table class="atelier-table">${thead}${tbody}</table></div>`;
}

/** Remove the model answer, so it only appears when the learner asks for it. Matches curriculum.mjs. */
function withoutModelAnswer(text) {
  return text.replace(
    /(^|\n)(?:#{1,4}[ \t]*Model Answer\b[^\n]*|\*\*Model Answer:?\*\*:?|Model Answer:)[\s\S]*?(?=\n##\s|\n---\s*$|$)/i,
    '$1'
  );
}

/** About how long a page takes to read. Code and labs don't count. */
export function readingMinutes(markdown) {
  const text = withoutModelAnswer(String(markdown || '')).replace(/```[\s\S]*?```/g, ' ');
  return Math.max(2, Math.round(text.trim().split(/\s+/).filter(Boolean).length / 185));
}

/**
 * Render Concept Learner markdown safely into structured semantic HTML.
 * `keepListNumbers` numbers each list as it was written, so a list that is split by blank lines counts on.
 */
export function renderMarkdown(
  markdown,
  { skipFirstHeading = false, stripActiveRecall = false, keepListNumbers = false, assetBaseUrl = '' } = {}
) {
  let sourceText = String(markdown || '');
  if (stripActiveRecall) {
    sourceText = withoutModelAnswer(sourceText).replace(/\n##\s+Active Recall Check[\s\S]*$/i, '').trim();
  }
  // Includes U+2028/2029 and lone CR: "." in the block patterns below stops at them too.
  const lines = sourceText.split(/\r\n|[\n\r\u2028\u2029]/);
  const html = [];
  let i = 0;
  let skippedTopHeading = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Standalone Markdown image: ![Alt / Caption](assets/file.svg)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1].trim();
      const rawSrc = imgMatch[2].trim();
      let resolvedSrc = resolveAssetUrl(rawSrc, assetBaseUrl);
      if (resolvedSrc) {
        html.push(
          `<figure class="diagram-figure"><img src="${resolvedSrc}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" class="lesson-visual-img">${alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : ''}</figure>`
        );
      }
      i += 1;
      continue;
    }

    // Fenced code blocks
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(renderCodeBlock(lang, buf.join('\n'), assetBaseUrl));
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      html.push('<hr>');
      i += 1;
      continue;
    }

    // Headings (normalized so page keeps a single <h1>)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (skipFirstHeading && !skippedTopHeading && (level === 1 || /^📍\s*Lesson\s+\d+/i.test(text))) {
        skippedTopHeading = true;
        i += 1;
        continue;
      }
      const mappedLevel = Math.min(4, Math.max(2, level === 1 ? 2 : level));
      const secId = mappedLevel === 2 ? ` id="sec-${slugHeading(text)}"` : '';
      const isGotcha = mappedLevel === 2 && /gotchas|misconceptions/i.test(text);
      const prefix = isGotcha ? `${pxIcon('warning')} ` : '';
      const cls = isGotcha ? ' class="gotchas-heading"' : '';
      html.push(`<h${mappedLevel}${secId}${cls}>${prefix}${renderInline(text)}</h${mappedLevel}>`);
      i += 1;
      continue;
    }

    // Skip duplicate plain-text 📍 Lesson N of M header line when topic header already shows it
    if (skipFirstHeading && !skippedTopHeading && /^📍\s*Lesson\s+\d+/i.test(trimmed)) {
      skippedTopHeading = true;
      i += 1;
      continue;
    }

    // Tables
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|(?:\s*:?-+:?\s*\|)+$/.test(lines[i + 1].trim())
    ) {
      const tableLines = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i += 1;
      }
      html.push(renderTable(tableLines));
      continue;
    }

    // Blockquotes
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Unordered / Ordered lists
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      const tag = isOrdered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const itemMatch = isOrdered ? cur.match(/^\d+\.\s+(.+)$/) : cur.match(/^[-*]\s+(.+)$/);
        if (!itemMatch) break;
        items.push(`<li>${renderInline(itemMatch[1])}</li>`);
        i += 1;
      }
      const first = keepListNumbers && isOrdered ? Number.parseInt(trimmed, 10) : 1;
      html.push(`<${tag}${first > 1 ? ` start="${first}"` : ''}>${items.join('')}</${tag}>`);
      continue;
    }

    // Paragraph. Always take the first line: it may look like a block ("#hashtag", a lone
    // "| row |") that no branch above accepted, and leaving it unread would loop forever.
    const paraLines = [trimmed];
    i += 1;
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        cur.startsWith('#') ||
        cur.startsWith('>') ||
        cur.startsWith('|') ||
        /^[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(-{3,}|\*{3,})$/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    html.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
  }

  return replaceNativeEmojis(html.join('\n'));
}
