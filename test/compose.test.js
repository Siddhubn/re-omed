import test from 'node:test';
import assert from 'node:assert/strict';
import { composeWorkflow, validateWorkflow } from '../src/index.js';
import { speechChunks, pcmWav } from '../src/speech.js';
import { subtitles } from '../src/workflow.js';
import { wavDuration } from '../src/media.js';

test('filled browser brief produces detailed, reviewable steps', () => {
  const brief = { title: 'Settings', url: 'https://example.com', goal: 'open settings', audience: 'new users',
    steps: [{ action: 'click', selector: '#settings', instruction: 'Select Settings', detail: 'This opens preferences',
      outcome: 'The options appear', expect: '#options' }], summary: 'Review the options' };
  const workflow = composeWorkflow(brief);
  assert.equal(workflow.steps.length, 3);
  assert.equal(workflow.steps[1].narration, 'Select Settings. This opens preferences. The options appear.');
  assert.equal(workflow.steps[1].expect, '#options');
  assert.equal(brief.steps[0].narration, undefined);
  assert.equal(workflow.voice, 'af_heart');
});

test('image briefs retain image sources and reject invalid regions', () => {
  const brief = { title: 'Desktop', source: 'images', goal: 'change settings',
    steps: [{ action: 'image', file: 'screen.png', instruction: 'Open Settings',
      region: { x: 1, y: 2, width: 30, height: 40 } }], summary: 'Done' };
  const workflow = composeWorkflow(brief);
  assert.equal(workflow.steps.length, 1);
  assert.match(workflow.steps[0].narration, /change settings.*Open Settings.*Done/);
  brief.steps[0].region.width = 2000;
  assert.throws(() => composeWorkflow(brief), /region/);
  assert.throws(() => validateWorkflow({ title: 'Bad', source: 'images', steps: [{ action: 'screenshot', narration: 'No.' }] }), /image steps/);
});

test('legacy voices and explicit speech engines remain available', () => {
  const w = { title: 'Test', url: 'https://example.com', steps: [{ action: 'screenshot', narration: 'Hello.' }] };
  assert.equal(validateWorkflow({ ...w, voice: 'en-us' }).voice, 'af_heart');
  assert.equal(validateWorkflow({ ...w, voice: 'hi' }).speechEngine, 'espeak');
  assert.equal(validateWorkflow({ ...w, speechEngine: 'espeak', voice: 'en-us' }).voice, 'en-us');
  assert.throws(() => validateWorkflow({ ...w, speechEngine: 'kokoro', voice: 'unknown' }), /Kokoro/);
});

test('speech chunks preserve long text and PCM is valid', () => {
  const text = ('A clear instruction with useful details. ').repeat(15).trim();
  const chunks = speechChunks(text, 100);
  assert.equal(chunks.join(' '), text);
  assert.ok(chunks.every(chunk => chunk.length <= 100));
  assert.equal(wavDuration(pcmWav(new Float32Array(24000).fill(0.2))), 1);
});

test('long captions are split into timed readable cues', () => {
  const text = 'Select the settings button to open your preferences. ' +
    'Review the available options before saving your changes.';
  const result = subtitles([{ narration: text, duration: 8 }]);
  assert.ok((result.match(/-->/g) || []).length > 1);
  assert.match(result, /00:00:08,000/);
});
