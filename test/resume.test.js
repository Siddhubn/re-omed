import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVideo } from '../src/index.js';
import { run } from '../src/media.js';

function workflow(image) {
  return { title: 'Desktop example', source: 'images', speechEngine: 'espeak', voice: 'en-us',
    viewport: { width: 640, height: 480 }, steps: [
      { action: 'image', file: image, narration: 'Open the settings.' },
      { action: 'image', file: image, narration: 'Save the changes.' },
    ] };
}

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 're-omed-resume-'));
  const image = join(root, 'screen.ppm');
  await writeFile(image, Buffer.concat([Buffer.from('P6\n640 480\n255\n'), Buffer.alloc(640 * 480 * 3, 80)]));
  return { root, image, workDir: join(root, 'work'), output: join(root, 'video.mp4') };
}

test('cancelled render resumes without recapturing or resynthesizing completed steps', { timeout: 120000 }, async () => {
  const f = await fixture();
  try {
    const controller = new AbortController();
    const options = { output: f.output, workDir: f.workDir, signal: controller.signal,
      onProgress: ({ step }) => { if (step === 2) controller.abort(); } };
    await assert.rejects(createVideo(workflow(f.image), options), /abort/i);
    assert.deepEqual((await readdir(f.root)).sort(), ['screen.ppm', 'work']);
    assert.ok((await stat(join(f.workDir, '0.mp4'))).size > 1000);
    const original = await readFile(join(f.workDir, '0.mp4'));
    const progress = JSON.parse(await readFile(join(f.workDir, 'progress.json'), 'utf8'));
    assert.equal(progress.completed.length, 1);
    const result = await createVideo(workflow(f.image), { output: f.output, workDir: f.workDir, resume: true });
    assert.equal(result.steps, 2);
    assert.ok((await stat(result.video)).size > 1000);
    assert.deepEqual((await readdir(f.root)).sort(), ['screen.ppm', 'video.mp4', 'video.srt']);
    assert.ok(original.length > 1000);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('resume rejects changed input and corrupted completed clips', { timeout: 120000 }, async () => {
  const f = await fixture();
  try {
    const controller = new AbortController();
    await assert.rejects(createVideo(workflow(f.image), { output: f.output, workDir: f.workDir,
      signal: controller.signal, onProgress: ({ step }) => { if (step === 2) controller.abort(); } }), /abort/i);
    await writeFile(join(f.workDir, '0.mp4'), 'corrupt');
    await assert.rejects(createVideo(workflow(f.image), { output: f.output, workDir: f.workDir, resume: true }), /corrupt/);
    await writeFile(f.image, 'changed screenshot');
    await assert.rejects(createVideo(workflow(f.image), { output: f.output, workDir: f.workDir, resume: true }), /differ/);
    assert.deepEqual((await readdir(f.root)).sort(), ['screen.ppm', 'work']);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('aborting a child renderer terminates it', { timeout: 10000 }, async () => {
  const controller = new AbortController();
  const running = run(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { signal: controller.signal });
  setTimeout(() => controller.abort(), 100);
  await assert.rejects(running, /abort/i);
});

test('browser resume replays prior actions without recapturing them', { timeout: 120000 }, async () => {
  const f = await fixture();
  try {
    const browserWorkflow = { title: 'Create ticket',
      url: new URL('../examples/tickets.html', import.meta.url).href,
      speechEngine: 'espeak', voice: 'en-us', viewport: { width: 640, height: 480 },
      steps: [
        { action: 'click', selector: '#new-ticket', narration: 'Open a new ticket.', expect: '#ticket-title' },
        { action: 'fill', selector: '#ticket-title', value: 'Resumed ticket', narration: 'Enter a title.' },
      ] };
    const controller = new AbortController();
    await assert.rejects(createVideo(browserWorkflow, { output: f.output, workDir: f.workDir,
      signal: controller.signal, onProgress: ({ step }) => { if (step === 2) controller.abort(); } }), /abort/i);
    const original = await readFile(join(f.workDir, '0.mp4'));
    const { link } = await import('node:fs/promises');
    const retained = join(f.root, 'first-clip.mp4');
    await link(join(f.workDir, '0.mp4'), retained);
    const result = await createVideo(browserWorkflow, { output: f.output, workDir: f.workDir, resume: true });
    assert.equal(result.steps, 2);
    assert.deepEqual(await readFile(retained), original);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});
