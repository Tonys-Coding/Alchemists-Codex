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

/** The one code sample of a lesson that contains `part`. */
async function sample(number, part) {
  const name = (await fs.readdir(lessons)).find((file) => file.startsWith(number));
  const text = await fs.readFile(new URL(name, lessons), 'utf8');
  const found = [...text.matchAll(/^```js\n([\s\S]*?)^```/gm)].map((match) => match[1]).filter((code) => code.includes(part));
  assert.equal(found.length, 1, `lesson ${number} has one sample with "${part}"`);
  return found[0];
}

const save = (name, code) => fs.writeFile(path.join(dir, name), code);
const node = async (...args) => (await run(process.execPath, args, { cwd: dir, env })).stdout;
/** Runs a file and returns how many tests passed. It throws when one fails. */
const passes = async (file) => Number((await node('--test', '--test-reporter=tap', file)).match(/^# pass (\d+)$/m)[1]);

/* Every sample that prints something, and what its comments say it prints. */
const PRINTS = [
  ['01', 'discounted', '5200\n5380\n4680'],
  ['01', 'pairs', '1 45 780'],
  ['03', 'makeOrder', 'INSERT ... VALUES (5760.00)'],
  ['04', 'isActiveNow', 'true\nfalse'],
  ['04', 'contract', '49 true\n50 true\n99999999 true\n100000000 true'],
  ['05', 'falseAlarm', '1%\n63%'],
  ['06', 'priceOf', 'costOf is not defined'],
  ['07', 'totalOf', '8000'],
  ['09', 'luck', '20 21\n100 10\n500 4\n2000 2'],
  ['09', 'newCheckout', 'the old page\nthe new page'],
  ['09', 'createHash', '505 2473\ntrue'],
  ['10', 'noon', 'true'],
  ['10', 'cases', 'true\ntrue\ntrue'],
  ['11', 'log2', '5 10'],
  ['12', 'through', '0.40\n0.16\n0.06'],
];
for (const [number, part, printed] of PRINTS) {
  test(`lesson ${number} prints what its comments promise: ${part}`, async () => {
    const file = `print-${number}-${part}.js`;
    await save(file, await sample(number, part));
    assert.equal((await node(file)).trim(), printed);
  });
}

test('lesson 2: four tests pass, and one of them catches the $20 mistake', async () => {
  const code = await sample('02', '// discount.test.js');
  await save('discount.test.js', code);
  assert.equal(await passes('discount.test.js'), 4);
  assert.ok(code.includes('cents < 2000'));
  await save('discount.test.js', code.replace('cents < 2000', 'cents <= 2000'));
  await assert.rejects(passes('discount.test.js'), ({ stdout }) => /# pass 3/.test(stdout) && /not ok \d+ - \$20 is enough/.test(stdout) && /2000 !== 1800/.test(stdout));
});

test('lesson 3: the database refuses a second use', async (t) => {
  try {
    await import('node:sqlite');
  } catch {
    t.skip('this version of Node.js has no built-in SQLite');
    return;
  }
  await save('code-uses.test.js', await sample('03', '// code-uses.test.js'));
  assert.equal(await passes('code-uses.test.js'), 1);
});

test('lesson 4: a refused payment sends no email, and the test would notice one', async () => {
  const code = await sample('04', '// checkout.test.js');
  await save('checkout.test.js', code);
  assert.equal(await passes('checkout.test.js'), 1);
  assert.ok(code.includes('if (ok) await send'));
  await save('checkout.test.js', code.replace('if (ok) await send', 'await send'));
  await assert.rejects(passes('checkout.test.js'));
});

test('lesson 5: waiting until the answer is there works for a slow answer', async () => {
  const code = await sample('05', 'async function waitFor');
  const page = `import assert from 'node:assert/strict';
    const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
    const page = { total: '' };
    setTimeout(() => { page.total = '$57.60'; }, 300);\n`;
  await save('wait.js', `${page}${code}\nconsole.log('there');\nawait assert.rejects(waitFor(() => false, 60), /Waited too long/);`);
  assert.equal(await node('wait.js'), 'there\n');
});

test('lesson 12: the check after a release tells a working page from a broken one', async () => {
  const { createServer } = await import('node:http');
  await save('smoke.js', await sample('12', '// smoke.js'));
  let checkout = 'Discount code';
  const server = createServer((request, response) => response.end(request.url === '/' ? 'Add to cart' : checkout)).listen(0, '127.0.0.1');
  await new Promise((ready) => server.once('listening', ready));
  const site = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(await node('smoke.js', site), 'ok     /\nok     /checkout\n');
    checkout = 'Something went wrong'; // and the status is still 200
    await assert.rejects(node('smoke.js', site), ({ code, stdout }) => code === 1 && stdout === 'ok     /\nBROKEN /checkout\n');
  } finally {
    server.close();
  }
});
