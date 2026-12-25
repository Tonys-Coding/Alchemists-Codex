import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { describe, test } from 'node:test';
import { promisify } from 'node:util';

const run = promisify(execFile);
const rendererUrl = new URL('../public/js/markdown.mjs', import.meta.url).href;

/**
 * Render in a separate process with a time and memory limit. An endless loop never yields,
 * so inside this process it would hang the whole test run instead of failing one test.
 */
async function renderSafely(markdown) {
  const script = `
    const { renderMarkdown } = await import(${JSON.stringify(rendererUrl)});
    process.stdout.write(renderMarkdown(${JSON.stringify(markdown)}));
  `;
  try {
    const { stdout } = await run(
      process.execPath,
      ['--max-old-space-size=128', '--input-type=module', '-e', script],
      { timeout: 8000, killSignal: 'SIGKILL' }
    );
    return stdout;
  } catch {
    assert.fail(`The renderer never finished on ${JSON.stringify(markdown)}`);
  }
}

describe('Markdown renderer', { concurrency: true }, () => {
  const cases = [
    ['a hashtag line', '#hashtag line', /<p>#hashtag line<\/p>/],
    ['a shebang line', 'Run this:\n\n#!/bin/bash\n\ndone', /<p>#!\/bin\/bash<\/p>\n<p>done<\/p>/],
    ['a pipe row with no divider', '| a | b |\n\nafter', /<p>\| a \| b \|<\/p>\n<p>after<\/p>/],
    ['a lone divider row', '|-|-|', /<p>\|-\|-\|<\/p>/],
    ['a list item holding a Unicode line separator', '- one\u2028two', /<li>one<\/li>[\s\S]*two/],
    ['old Mac line endings', '- one\r- two', /<li>one<\/li><li>two<\/li>/],
  ];
  for (const [name, markdown, expected] of cases) {
    test(`finishes and keeps the text for ${name}`, async () => {
      assert.match(await renderSafely(markdown), expected);
    });
  }

  test('accepts one-dash table dividers', async () => {
    const html = await renderSafely('| a | b |\n|-|:-:|\n| 1 | 2 |');
    assert.match(html, /<th scope="col">a<\/th>/);
    assert.match(html, /<td>1<\/td><td>2<\/td>/);
  });
});
