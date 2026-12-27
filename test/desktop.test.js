import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { desktopAdapter, saveDesktopWorkflow, validateWorkflow } from '../src/index.js';

test('desktop adapters report unsupported systems and missing capture tools', async () => {
  assert.throws(() => desktopAdapter('freebsd'), /unsupported/);
  const adapter = desktopAdapter('linux', async () => { const error = new Error('missing'); error.code = 'ENOENT'; throw error; });
  assert.match((await adapter.available()).reason, /wmctrl is unavailable/);
  await assert.rejects(adapter.listWindows(), /wmctrl is unavailable/);
});

test('desktop capture selects a window and saves a reviewable image workflow', async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-desktop-'));
  const calls = [];
  const runner = async (command, args) => {
    calls.push([command, ...args]);
    if (command === 'wmctrl') return { stdout: '0x01234567  0  1234  desktop-host  Settings\n' };
    if (command === 'import') { await writeFile(args[2].slice(4), Buffer.from('PNG screenshot')); return { stdout: '' }; }
    return { stdout: '[]' };
  };
  try {
    const adapter = desktopAdapter('linux', runner);
    assert.equal((await adapter.listWindows())[0].title, 'Settings');
    const image = join(root, 'settings.png');
    await adapter.captureWindow('0x01234567', image);
    assert.ok(calls.some(call => call[0] === 'import'));
    await assert.rejects(adapter.captureWindow('0x01234567', image), /already exists/);
    await assert.rejects(adapter.captureWindow('0x99999999', join(root, 'missing.png')), /no longer available/);
    const workflow = await saveDesktopWorkflow([{ file: image, narration: 'Open settings.' }], join(root, 'workflow.json'));
    assert.equal(validateWorkflow(workflow).source, 'images');
    assert.equal(JSON.parse(await readFile(join(root, 'workflow.json'), 'utf8')).steps[0].file, image);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('permission failures are reported before saving captures', async () => {
  const adapter = desktopAdapter('darwin', async () => { throw new Error('permission denied'); });
  const status = await adapter.available();
  assert.equal(status.available, false);
  assert.match(status.reason, /permissions/);
});
