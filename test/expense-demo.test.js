import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { validateWorkflow } from '../src/workflow.js';
import { makeAss } from '../examples/expense-approval/captions.mjs';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));

test('featured expense workflow and caption formatting are valid', async () => {
  const workflow = validateWorkflow(JSON.parse(await readFile(
    new URL('../examples/expense-approval/workflow.json', import.meta.url), 'utf8')));
  assert.equal(workflow.steps.length, 14);
  assert.equal(workflow.voice, 'bf_emma');
  const ass = makeAss('1\n00:00:00,000 --> 00:00:02,000\nReview the request.\n');
  assert.match(ass, /Dialogue: 0,0:00:00.00,0:00:02.00/);
  assert.match(ass, /Review the request\./);
});

test('default and explicit expense demos protect existing outputs', async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-expense-test-'));
  try {
    const output = join(root, 'demo.mp4');
    await writeFile(output, 'keep');
    for (const args of [[], ['--example', 'expense']]) {
      await assert.rejects(exec(process.execPath, [cli, 'demo', ...args, '-o', output]), /Output already exists/);
    }
    assert.equal(await readFile(output, 'utf8'), 'keep');
  } finally { await rm(root, { recursive: true, force: true }); }
});
