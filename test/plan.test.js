import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { plan } from '../src/plan.js';

test('planner validates a draft, preserves URL, and keeps the key out of the URL', async t => {
  const directory = await mkdtemp(join(tmpdir(), 're-omed-plan-test-'));
  const old = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(!url.includes('test-key'));
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ title: 'Draft', url: 'https://wrong.example', steps: [{ action: 'screenshot', narration: 'Welcome.' }] }) }] } }] }));
  });
  try {
    const output = join(directory, 'draft.json');
    await plan({ url: 'http://localhost:3000', event: 'Show the dashboard', output });
    assert.equal(JSON.parse(await readFile(output, 'utf8')).url, 'http://localhost:3000');
    await assert.rejects(plan({ url: 'http://localhost:3000', event: 'Again', output }), /EEXIST/);
  } finally {
    if (old === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = old;
    await rm(directory, { recursive: true, force: true });
  }
});
