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

  test('colors code, and leaves the words of a plain text alone', async () => {
    const words = 'Raises it from $50, for new customers. I\'m not sure.';
    for (const lang of ['text', 'markdown']) assert.doesNotMatch(await renderSafely(`\`\`\`${lang}\n${words}\n\`\`\``), /tok-/, lang);
    assert.match(await renderSafely('```js\nconst a = 1;\n```'), /<span class="tok-kw">const<\/span>/);
  });

  test('draws steps and conversations as lists that fit any screen, and reads them out', async () => {
    const flow = await renderSafely('```diagram-flow\nAsk -> Search <all> -> Answer\ncaption: Three steps\n```');
    assert.match(flow, /<ol class="flow"><li>Ask<\/li><li>Search &lt;all&gt;<\/li><li>Answer<\/li><\/ol><figcaption>Three steps<\/figcaption>/);
    const talk = await renderSafely('```diagram-sequence\nApp -> Model: a question\nModel -> App: an answer\n```');
    assert.match(talk, /App to Model: <\/span><span>a question/);
    assert.match(talk, /class="is-left" style="--from: 1; --span: 2">[^]*Model to App: <\/span><span>an answer/);
    assert.match(await renderSafely('```diagram-flow\nonly one\n```'), /<pre>only one/);
  });
});
