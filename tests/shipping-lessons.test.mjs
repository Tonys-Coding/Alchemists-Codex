import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';

/** Runs the code printed in the lessons, so what learners copy is known to work. */
const run = promisify(execFile);
const lessons = new URL('../topics/software-engineering/shipping-code-safely/lessons/', import.meta.url);
// node --test marks its children, and a marked child reports to its parent and prints nothing.
const { NODE_TEST_CONTEXT, ...env } = process.env;
let dir;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipping-lessons-'));
  await fs.writeFile(path.join(dir, 'package.json'), '{ "type": "module" }');
});
after(() => fs.rm(dir, { recursive: true, force: true }));

async function snippets(number) {
  const name = (await fs.readdir(lessons)).find((file) => file.startsWith(number));
  const text = (await fs.readFile(new URL(name, lessons), 'utf8')).split('## Real-World Code Snippet')[1].split('\n## ')[0];
  return [...text.matchAll(/```js\n([\s\S]*?)```/g)].map((match) => match[1]);
}

const save = (name, code) => fs.writeFile(path.join(dir, name), code);
const node = async (...args) => (await run(process.execPath, args, { cwd: dir, env })).stdout;
/** Runs a file and returns how many tests passed. It throws when one fails. */
const passes = async (file) => Number((await node('--test', '--test-reporter=tap', file)).match(/^# pass (\d+)$/m)[1]);

test('lesson 1 prints the totals its comments promise', async () => {
  const [code] = await snippets('01');
  await save('one.js', code);
  assert.equal(await node('one.js'), '5200\n5380\n4680\n');
});

test('lesson 2: six tests pass, and one of them catches the $20 mistake', async () => {
  const [rule, tests] = await snippets('02');
  await save('discount.js', rule);
  await save('discount.test.js', tests);
  assert.equal(await passes('discount.test.js'), 6);

  await save('discount.js', rule.replace('totalCents < rule.minimumCents', 'totalCents <= rule.minimumCents'));
  await assert.rejects(passes('discount.test.js'), ({ stdout }) => /# pass 5/.test(stdout) && /not ok \d+ - works on an order of exactly \$20/.test(stdout));
});

test('lesson 3: the database refuses a second use', async (t) => {
  const [store, tests] = await snippets('03');
  try {
    await import('node:sqlite');
  } catch {
    t.skip('this version of Node.js has no built-in SQLite');
    return;
  }
  await save('code-uses.js', store);
  await save('code-uses.test.js', tests);
  assert.equal(await passes('code-uses.test.js'), 1);
});

test('lesson 4: the checkout works with a fake world', async () => {
  const [checkout, tests] = await snippets('04');
  await save('checkout.js', checkout);
  await save('checkout.test.js', tests);
  assert.equal(await passes('checkout.test.js'), 3);
});

test('lesson 5: waiting for the answer passes', async () => {
  const [code] = await snippets('05');
  await save('wait.test.js', code);
  assert.equal(await passes('wait.test.js'), 1);
});

test('lesson 9: the rollout gives the shares the lesson shows', async () => {
  const [rollout, example] = await snippets('09');
  await save('rollout.js', rollout);
  await save('example.js', example);
  assert.equal(await node('example.js'), '505\n2473\n0\ntrue\n');
});

test('lesson 10: the corrected end date includes all of December 31', async () => {
  const [code] = await snippets('10');
  await save('active.test.js', code);
  assert.equal(await passes('active.test.js'), 1);
});
