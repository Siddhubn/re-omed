import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { plan } from '../src/plan.js';

test('local planner composes supplied UI steps without network access', async t => {
  const directory = await mkdtemp(join(tmpdir(), 're-omed-plan-test-'));
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Network must not be used'); });
  const context = JSON.stringify({ steps: [{ action: 'click', selector: '#settings', instruction: 'Open Settings' }] });
  try {
    const output = join(directory, 'draft.json');
    await plan({ url: 'http://localhost:3000', event: 'open settings', context, output });
    const workflow = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(workflow.url, 'http://localhost:3000');
    assert.equal(workflow.steps[1].selector, '#settings');
    await assert.rejects(plan({ url: 'http://localhost:3000', event: 'again', context, output }), /EEXIST/);
    await assert.rejects(plan({ url: 'http://localhost:3000', event: 'again', context: 'plain text', output }), /JSON brief/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
