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

function renderFlowDiagram(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const captionLine = lines.find((l) => l.toLowerCase().startsWith('caption:'));
  const flowLines = lines.filter((l) => !l.toLowerCase().startsWith('caption:'));
  const steps = flowLines.join(' ').split(/\s*->\s*/).filter(Boolean);

  if (steps.length < 2) {
    return `<figure class="diagram-figure"><pre>${escapeHtml(raw)}</pre></figure>`;
  }

  const gap = 34;
  const height = 94;
  const widths = steps.map((label) => Math.max(150, Math.round(label.length * 7.6 + 28)));
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + (steps.length - 1) * gap + 24;

  let cursorX = 12;
  const nodes = steps
    .map((label, idx) => {
      const boxWidth = widths[idx];
      const x = cursorX;
      cursorX += boxWidth + gap;
      const y = 20;
      const arrow =
        idx < steps.length - 1
          ? `<line x1="${x + boxWidth + 4}" y1="${y + 27}" x2="${x + boxWidth + gap - 6}" y2="${y + 27}" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.75" /><polygon points="${x + boxWidth + gap - 6},${y + 22} ${x + boxWidth + gap + 1},${y + 27} ${x + boxWidth + gap - 6},${y + 32}" fill="currentColor" fill-opacity="0.75" />`
          : '';
      return `
        <rect x="${x}" y="${y}" width="${boxWidth}" height="54" rx="6" fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-width="1.5" />
        <text x="${x + boxWidth / 2}" y="${y + 31}" text-anchor="middle" fill="var(--ink-primary)" font-family="var(--font-mono)" font-size="11.5">${escapeHtml(label)}</text>
        ${arrow}
      `;
    })
    .join('');

  const caption = captionLine ? captionLine.slice(8).trim() : `Flow: ${steps.join(' → ')}`;
  const wideCls = totalWidth > 420 ? ' class="diagram-svg-wide"' : '';
  return `<figure class="diagram-figure ${totalWidth > 420 ? 'is-pannable' : ''}"><div class="diagram-scroll-wrap"><svg${wideCls} role="img" aria-label="${escapeHtml(caption)}" viewBox="0 0 ${totalWidth} ${height}" width="${totalWidth}" height="${height}">${nodes}</svg></div><figcaption>${escapeHtml(caption)}${totalWidth > 420 ? '<span class="mobile-pan-hint"> · Swipe horizontally to inspect</span>' : ''}</figcaption></figure>`;
}

function renderSequenceDiagram(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const captionLine = lines.find((l) => l.toLowerCase().startsWith('caption:'));
  const msgLines = lines.filter((l) => !l.toLowerCase().startsWith('caption:'));

  const messages = [];
  const actors = [];
  for (const line of msgLines) {
    const m = line.match(/^([^->]+?)\s*->\s*([^:]+?)\s*:\s*(.+)$/);
    if (!m) continue;
    const from = m[1].trim();
    const to = m[2].trim();
    const label = m[3].trim();
    if (!actors.includes(from)) actors.push(from);
    if (!actors.includes(to)) actors.push(to);
    messages.push({ from, to, label });
  }

  if (actors.length < 2 || messages.length === 0) {
    return `<figure class="diagram-figure"><pre>${escapeHtml(raw)}</pre></figure>`;
  }

  const maxLabelLen = Math.max(...messages.map((m) => m.label.length), 24);
  const colSpacing = Math.max(270, Math.min(420, Math.round(maxLabelLen * 6.6)));
  const padX = 110;
  let width = (actors.length - 1) * colSpacing + padX * 2;
  const topY = 48;
  const rowH = 54;
  const height = topY + messages.length * rowH + 34;

  const actorX = new Map(actors.map((a, idx) => [a, padX + idx * colSpacing]));
  for (const msg of messages) {
    if (msg.from === msg.to) {
      const rightEdge = actorX.get(msg.from) + 48 + Math.round(msg.label.length * 6.8) + 24;
      if (rightEdge > width) width = rightEdge;
    }
  }

  const actorSvg = actors
    .map((actor) => {
      const x = actorX.get(actor);
      const boxW = Math.max(118, Math.round(actor.length * 7.8 + 24));
      return `
        <line x1="${x}" y1="${topY + 14}" x2="${x}" y2="${height - 14}" stroke="var(--border-strong)" stroke-dasharray="5 5" stroke-width="1.4" />
        <rect x="${x - boxW / 2}" y="12" width="${boxW}" height="34" rx="5" fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-width="1.5" />
        <text x="${x}" y="33" text-anchor="middle" fill="var(--ink-primary)" font-family="var(--font-mono)" font-size="11.5" font-weight="600">${escapeHtml(actor)}</text>
      `;
    })
    .join('');

  const msgSvg = messages
    .map((msg, idx) => {
      const y = topY + 34 + idx * rowH;
      const x1 = actorX.get(msg.from);
      const x2 = actorX.get(msg.to);
      if (x1 === x2) {
        return `
          <path d="M ${x1} ${y - 6} H ${x1 + 36} V ${y + 12} H ${x1 + 6}" fill="none" stroke="var(--ink-heading, currentColor)" stroke-width="1.6" />
          <polygon points="${x1 + 8},${y + 7} ${x1 + 1},${y + 12} ${x1 + 8},${y + 17}" fill="var(--ink-heading, currentColor)" />
          <text x="${x1 + 42}" y="${y + 6}" fill="var(--ink-primary)" font-family="var(--font-mono)" font-size="11">${escapeHtml(msg.label)}</text>
        `;
      }
      const dir = x2 > x1 ? 1 : -1;
      const tipX = x2 - dir * 2;
      const baseX = x2 - dir * 10;
      const midX = (x1 + x2) / 2;
      return `
        <line x1="${x1}" y1="${y}" x2="${baseX}" y2="${y}" stroke="var(--ink-heading, currentColor)" stroke-width="1.6" />
        <polygon points="${baseX},${y - 5} ${tipX},${y} ${baseX},${y + 5}" fill="var(--ink-heading, currentColor)" />
        <text x="${midX}" y="${y - 8}" text-anchor="middle" fill="var(--ink-primary)" font-family="var(--font-mono)" font-size="11">${escapeHtml(msg.label)}</text>
      `;
    })
    .join('');

  const caption = captionLine ? captionLine.slice(8).trim() : `Sequence: ${actors.join(' ↔ ')}`;
  const wideCls = width > 420 ? ' class="diagram-svg-wide"' : '';
  return `<figure class="diagram-figure ${width > 420 ? 'is-pannable' : ''}"><div class="diagram-scroll-wrap"><svg${wideCls} role="img" aria-label="${escapeHtml(caption)}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${actorSvg}${msgSvg}</svg></div><figcaption>${escapeHtml(caption)}${width > 420 ? '<span class="mobile-pan-hint"> · Swipe horizontally to inspect</span>' : ''}</figcaption></figure>`;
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

/** A letter to read closely. `ask` and `verdict` give it a question whose answer stays folded until it is tapped. */
function renderLetter(raw) {
  const fields = {};
  const body = raw.replace(/^(from|to|ask|verdict):[ \t]*(.+)\n?/gm, (_, name, value) => {
    fields[name] = value;
    return '';
  });
  const paragraphs = body.trim().split(/\n{2,}/).map((text) => `<p>${text.split('\n').map(renderInline).join('<br>')}</p>`);
  const names = ['from', 'to'].filter((name) => fields[name]).map((name) => `<span>${name === 'to' ? 'To' : 'From'} ${renderInline(fields[name])}</span>`);
  return `
    <figure class="missive">
      ${names.length ? `<figcaption>${names.join('')}</figcaption>` : ''}
      <blockquote>${paragraphs.join('')}</blockquote>
      ${fields.verdict ? `<details><summary>${renderInline(fields.ask || 'What do you think?')}</summary><p>${renderInline(fields.verdict)}</p></details>` : ''}
    </figure>`;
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
  if (cleanLang === 'letter') {
    return renderLetter(code);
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

/**
 * Extract top-level H2 section metadata and estimated reading time from lesson markdown.
 */
export function extractLessonOutline(markdown, { excludeActiveRecall = true } = {}) {
  const text = withoutModelAnswer(String(markdown || ''));
  const words = text.replace(/```[\s\S]*?```/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(2, Math.round(words / 185));
  const sections = [];

  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^##\s+(.+)$/);
    if (!m) continue;
    const rawTitle = m[1].trim();
    if (excludeActiveRecall && /^active recall check/i.test(rawTitle)) continue;
    sections.push({
      id: `sec-${slugHeading(rawTitle)}`,
      label: rawTitle
        .replace(/Definition\s*&\s*Framing/i, 'Definition')
        .replace(/Deep Explanation/i, 'Explanation')
        .replace(/Interactive Sandbox Lab/i, 'Sandbox Lab')
        .replace(/Real-World Code Snippet/i, 'Code')
        .replace(/Gotchas\s*\/\s*Common Misconceptions/i, 'Gotchas'),
      fullTitle: rawTitle,
    });
  }
  if (/^```quiz\b/m.test(text)) sections.push({ id: 'sages-scroll', label: 'Quiz', fullTitle: 'Quiz' });
  return { minutes, sections };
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
