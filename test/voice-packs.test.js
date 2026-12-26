import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyVoice, voices } from '../src/voice-packs.js';

test('voice metadata includes languages, licenses and optional status', () => {
  assert.equal(voices.af_heart.language, 'en-US');
  assert.equal(voices.ef_dora.language, 'es-ES');
  assert.equal(voices.ef_dora.included, false);
  assert.equal(voices.ef_dora.license, 'Apache-2.0');
});

test('missing optional voice gives an explicit installation command', async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-voice-test-'));
  const original = process.env.RE_OMED_MODEL_DIR;
  try {
    process.env.RE_OMED_MODEL_DIR = root;
    await assert.rejects(verifyVoice('ef_dora'), /re-omed install-voice ef_dora/);
  } finally {
    if (original === undefined) delete process.env.RE_OMED_MODEL_DIR;
    else process.env.RE_OMED_MODEL_DIR = original;
    await rm(root, { recursive: true, force: true });
  }
});
