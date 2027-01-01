import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { createVideo, inspectWorkflow } from '../src/index.js';
import { ffmpegPath, narrate, wavDuration } from '../src/media.js';
import { record } from '../src/record.js';
import { installVoice } from '../src/voice-packs.js';
const exec = promisify(execFile);
const load = async () => {
  const w = JSON.parse(await readFile(new URL('../examples/ticket.json', import.meta.url), 'utf8'));
  w.url = new URL('../examples/tickets.html', import.meta.url).href;
  return w;
};

test('recorder captures real interactions and replaces passwords with placeholders', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-record-test-'));
  try {
    const output = join(root, 'recording.json');
    await record((await load()).url, output, { headless: true, onReady: async ({ page, browser }) => {
      await page.locator('#new-ticket').click();
      await page.locator('#ticket-title').fill('Recorded ticket');
      await page.locator('#description').fill('Recorded description');
      await page.locator('#create-ticket').click();
      await page.locator('#status').selectOption('In progress');
      await page.locator('#save-status').click();
      await page.evaluate(() => {
        const input = document.createElement('input');
        input.type = 'password'; input.id = 'test-password'; document.body.append(input);
      });
      await page.locator('#test-password').fill('never-store-this-secret');
      // Round trip through the binding so all prior input events are delivered.
      await page.evaluate(() => window.__reOmedRecord({ action: 'screenshot', narration: 'Finished.' }));
      await browser.close();
    } });
    const text = await readFile(output, 'utf8');
    const workflow = JSON.parse(text);
    assert.ok(!text.includes('never-store-this-secret'));
    assert.deepEqual(workflow.mask, ['#test-password']);
    assert.ok(workflow.steps.some(s => s.value === '${RE_OMED_PASSWORD}'));
    assert.deepEqual(workflow.steps.slice(0, 6).map(s => s.action), ['click', 'fill', 'fill', 'click', 'select', 'click']);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('neural voices synthesize offline and produce distinct audio', { timeout: 120000 }, async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Network access is forbidden during synthesis'); });
  const root = await mkdtemp(join(tmpdir(), 're-omed-neural-'));
  try {
    const a = join(root, 'heart.wav'), b = join(root, 'emma.wav');
    await narrate('Welcome to your settings.', a, { voice: 'af_heart', speed: 145, speechEngine: 'kokoro' });
    await narrate('Welcome to your settings.', b, { voice: 'bf_emma', speed: 145, speechEngine: 'kokoro' });
    const first = await readFile(a), second = await readFile(b);
    assert.ok(wavDuration(first) > 0.5);
    assert.ok(wavDuration(second) > 0.5);
    assert.notDeepEqual(first, second);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('optional Spanish voice installs explicitly and renders offline', { timeout: 180000 }, async t => {
  await installVoice('ef_dora');
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Network access is forbidden during rendering'); });
  const root = await mkdtemp(join(tmpdir(), 're-omed-spanish-'));
  try {
    const image = join(root, 'screen.ppm');
    await writeFile(image, Buffer.concat([Buffer.from('P6\n320 320\n255\n'), Buffer.alloc(320 * 320 * 3, 80)]));
    const result = await createVideo({ title: 'Solicitud', source: 'images', voice: 'ef_dora',
      viewport: { width: 320, height: 320 }, steps: [
        { action: 'image', file: image, narration: 'Vamos a revisar la solicitud y actualizar su estado.' },
      ] }, { output: join(root, 'spanish.mp4') });
    assert.ok((await stat(result.video)).size > 1000);
    assert.match(await readFile(result.subtitles, 'utf8'), /solicitud/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('ticket workflow renders decodable video, narration and all subtitle cues; cleans intermediates', { timeout: 300000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-e2e-'));
  try {
    const workflow = await load();
    const result = await createVideo(workflow, { output: join(root, 'demo.mp4'), tempRoot: root });
    assert.equal(result.steps, 7);
    assert.ok(result.duration > 15);
    assert.ok((await stat(result.video)).size > 50000);
    assert.deepEqual((await readdir(root)).sort(), ['demo.mp4', 'demo.srt']);
    const { stderr } = await exec(ffmpegPath(), ['-hide_banner', '-i', result.video, '-map', '0:v', '-map', '0:a', '-f', 'null', '-']);
    assert.match(stderr, /Video: h264/);
    assert.match(stderr, /Audio: aac/);
    assert.match(stderr, /Subtitle: mov_text/);
    const { stdout } = await exec(ffmpegPath(), ['-v', 'error', '-i', result.video, '-map', '0:s:0', '-f', 'srt', '-']);
    const captionText = stdout.split('\n').filter(line => line && !/^\d+$/.test(line) && !line.includes('-->')).join(' ').replace(/\s+/g, ' ');
    assert.equal(captionText, workflow.steps.map(step => step.narration).join(' ').replace(/\s+/g, ' '));
    assert.ok((await readFile(result.subtitles, 'utf8')).match(/-->/g).length >= 7);
    await assert.rejects(createVideo(workflow, { output: result.video }), /EEXIST/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('selector failure removes screenshots, audio and partial deliverables', { timeout: 180000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-failure-'));
  try {
    const workflow = await load();
    workflow.steps = [workflow.steps[0], { action: 'click', selector: '#missing', narration: 'Missing.' }];
    await assert.rejects(createVideo(workflow, { output: join(root, 'failed.mp4'), tempRoot: root, timeout: 500 }), /Step 2/);
    assert.deepEqual(await readdir(root), []);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('failed browser navigation redacts credentials in API, CLI, and JSON bridge errors', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-diagnostic-'));
  const workflow = { title: 'Private URL', url: 'http://viewer:passphrase@127.0.0.1:1/private?access_token=secret-value',
    speechEngine: 'espeak', voice: 'en-us', steps: [{ action: 'screenshot', narration: 'Show the page.' }] };
  const assertSafe = message => {
    for (const secret of ['viewer', 'passphrase', 'private', 'secret-value']) assert.ok(!message.includes(secret), message);
    assert.match(message, /URL redacted/);
  };
  try {
    await assert.rejects(createVideo(workflow, { output: join(root, 'api.mp4') }), error => {
      assertSafe(String(error.stack)); return true;
    });
    const input = join(root, 'workflow.json');
    await writeFile(input, JSON.stringify(workflow));
    await assert.rejects(exec(process.execPath, ['src/cli.js', 'run', input, '-o', join(root, 'cli.mp4')]), error => {
      assertSafe(error.stderr); return true;
    });
    const request = JSON.stringify({ protocol: 1, operation: 'render', workflow,
      options: { output: join(root, 'bridge.mp4') } });
    const bridge = spawnSync(process.execPath, ['python/re_omed/bridge.mjs', 'src/cli.js'],
      { input: request, encoding: 'utf8', timeout: 30000 });
    assert.equal(bridge.status, 1);
    assertSafe(bridge.stdout);
    await assert.rejects(inspectWorkflow({ url: workflow.url, goal: 'click Save' }), error => {
      assertSafe(String(error.stack)); return true;
    });
    await assert.rejects(record(workflow.url, join(root, 'record.json'), { headless: true }), error => {
      assertSafe(String(error.stack)); return true;
    });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('existing captions are preserved and video reservation is rolled back', async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-existing-'));
  try {
    await writeFile(join(root, 'demo.srt'), 'existing captions');
    await assert.rejects(createVideo(await load(), { output: join(root, 'demo.mp4') }), /EEXIST/);
    assert.deepEqual(await readdir(root), ['demo.srt']);
    assert.equal(await readFile(join(root, 'demo.srt'), 'utf8'), 'existing captions');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('same engine renders an unrelated profile UI with attribute and role selectors', { timeout: 300000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-profile-'));
  try {
    const workflow = JSON.parse(await readFile(new URL('../examples/profile.json', import.meta.url), 'utf8'));
    workflow.url = new URL('../examples/profile.html', import.meta.url).href;
    const result = await createVideo(workflow, { output: join(root, 'profile.mp4'), tempRoot: root });
    assert.equal(result.steps, 5);
    const { stdout } = await exec(ffmpegPath(), ['-v', 'error', '-i', result.video, '-map', '0:s:0', '-f', 'srt', '-']);
    assert.ok(stdout.includes('Your preferences have been updated.'));
    assert.deepEqual((await readdir(root)).sort(), ['profile.mp4', 'profile.srt']);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('image briefs render independently and preserve source screenshots', { timeout: 300000 }, async () => {
  const { chromium } = await import('playwright');
  const { createVideoFromBrief } = await import('../src/index.js');
  const root = await mkdtemp(join(tmpdir(), 're-omed-images-'));
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
    await page.setContent('<h1>Desktop settings</h1><button>Save</button>');
    const image = join(root, 'screen.png');
    await page.screenshot({ path: image });
    await browser.close(); browser = undefined;
    const original = await readFile(image);
    const result = await createVideoFromBrief({
      title: 'Desktop preferences', source: 'images', goal: 'save preferences',
      viewport: { width: 640, height: 480 },
      steps: [{ action: 'image', file: image, instruction: 'Select Save',
        region: { x: 10, y: 10, width: 180, height: 80 } }],
    }, { output: join(root, 'desktop.mp4'), tempRoot: root });
    assert.equal(result.steps, 1);
    assert.ok((await stat(result.video)).size > 1000);
    assert.deepEqual(await readFile(image), original);
    assert.deepEqual((await readdir(root)).sort(), ['desktop.mp4', 'desktop.srt', 'screen.png']);
    await assert.rejects(createVideoFromBrief({
      title: 'Missing', source: 'images',
      steps: [{ action: 'image', file: join(root, 'missing.png'), instruction: 'Open settings' }],
    }, { output: join(root, 'failed.mp4'), tempRoot: root }), /Step 1/);
    assert.deepEqual((await readdir(root)).sort(), ['desktop.mp4', 'desktop.srt', 'screen.png']);
  } finally { await browser?.close(); await rm(root, { recursive: true, force: true }); }
});

test('featured expense demo completes requester and reviewer interactions', { timeout: 30000 }, async () => {
  const { chromium } = await import('playwright');
  const workflow = JSON.parse(await readFile(new URL('../examples/expense-approval/workflow.json', import.meta.url), 'utf8'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: workflow.viewport });
    await page.goto(new URL('../examples/expense-approval/index.html', import.meta.url).href);
    for (const step of workflow.steps) {
      if (step.action === 'click') await page.locator(step.selector).click();
      if (step.action === 'fill') await page.locator(step.selector).fill(step.value);
      if (step.action === 'select') await page.locator(step.selector).selectOption(step.value);
      if (step.expect) await page.locator(step.expect).waitFor({ state: 'visible' });
    }
    assert.match(await page.locator('#audit').innerText(), /Approved[\s\S]*Policy checks passed[\s\S]*Submitted/);
  } finally { await browser.close(); }
});
