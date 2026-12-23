import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const exec = promisify(execFile);
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
test('CLI reports its version and initializes a generic, non-overwriting workflow', async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-cli-test-'));
  try {
    assert.equal((await exec(process.execPath, [cli, '--version'])).stdout.trim(), '0.2.1');
    const output = join(root, 'workflow.json');
    await exec(process.execPath, [cli, 'init', '-o', output]);
    const text = await readFile(output, 'utf8');
    assert.ok(!text.includes('ticket'));
    await exec(process.execPath, [cli, 'validate', output]);
    await assert.rejects(exec(process.execPath, [cli, 'init', '-o', output]), /EEXIST/);
    await assert.rejects(exec(process.execPath, [cli, 'demo', '--example', 'unknown']), /Choose --example/);
    const brief = join(root, 'brief.json'), images = join(root, 'images.json');
    await exec(process.execPath, [cli, 'init', '--brief', '-o', brief]);
    await exec(process.execPath, [cli, 'init', '--images', '-o', images]);
    assert.equal(JSON.parse(await readFile(brief, 'utf8')).steps[0].action, 'click');
    assert.equal(JSON.parse(await readFile(images, 'utf8')).source, 'images');
    await assert.rejects(exec(process.execPath, [cli, 'init', '--brief', '--images']), /Choose either/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
