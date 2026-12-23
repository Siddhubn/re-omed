import test from 'node:test';
import assert from 'node:assert/strict';
import { validateWorkflow, subtitles, timestamp } from '../src/workflow.js';
import { narrate, wavDuration } from '../src/media.js';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workflow = () => ({ title: 'Test', url: 'http://localhost:3000', steps: [{ action: 'click', selector: '#create', narration: 'Create a ticket.' }] });
test('validation supplies defaults without mutating caller data', () => {
  const w = workflow();
  assert.equal(validateWorkflow(w).speed, 145);
  assert.equal(w.speed, undefined);
});
for (const [name, mutate] of [
  ['protocol', w => w.url = 'javascript:alert(1)'],
  ['empty steps', w => w.steps = []],
  ['arbitrary action', w => w.steps[0].action = 'evaluate'],
  ['missing selector', w => delete w.steps[0].selector],
  ['empty narration', w => w.steps[0].narration = ''],
  ['missing fill value', w => w.steps[0].action = 'fill'],
  ['odd viewport', w => w.viewport = { width: 321, height: 720 }],
  ['excessive wait', w => w.steps[0] = { action: 'wait', ms: 30001, narration: 'Wait' }],
  ['invalid speed', w => w.speed = 0],
  ['invalid masks', w => w.mask = 'input'],
]) test(`rejects ${name}`, () => { const w = workflow(); mutate(w); assert.throws(() => validateWorkflow(w)); });

test('subtitles use exact cumulative millisecond timestamps', () => {
  assert.equal(timestamp(3661.005), '01:01:01,005');
  assert.equal(subtitles([{ duration: 1.24, narration: 'One\nline' }, { duration: 2, narration: 'Next' }]),
    '1\n00:00:00,000 --> 00:00:01,240\nOne line\n\n2\n00:00:01,240 --> 00:00:03,240\nNext\n');
});

test('bundled speech produces real non-silent PCM offline', async () => {
  const dir = await mkdtemp(join(tmpdir(), 're-omed-speech-test-'));
  try {
    const duration = await narrate('Create your first ticket.', join(dir, 'speech.wav'), { voice: 'en-us', speed: 155, speechEngine: 'espeak' });
    const audio = await readFile(join(dir, 'speech.wav'));
    assert.ok(duration > 0.5 && duration < 10);
    assert.equal(duration, wavDuration(audio));
    assert.ok(audio.subarray(44).some(byte => byte !== 0));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
