import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile, rename, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { modelRevision, verifySpeech } from './speech-model.js';
import { verifyVoice } from './voice-packs.js';

async function fileHash(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export async function renderIdentity(workflow) {
  const images = workflow.source === 'images'
    ? await Promise.all(workflow.steps.map(async step => ({ file: resolve(step.file), hash: await fileHash(step.file) })))
    : [];
  if (workflow.speechEngine === 'kokoro') await verifySpeech();
  return createHash('sha256').update(JSON.stringify({ workflow, images,
    model: workflow.speechEngine === 'kokoro' ? modelRevision : null,
    voice: workflow.speechEngine === 'kokoro' ? await fileHash(await verifyVoice(workflow.voice)) : null })).digest('hex');
}

export async function readRenderState(directory, identity, workflow) {
  let state;
  try { state = JSON.parse(await readFile(join(directory, 'progress.json'), 'utf8')); }
  catch { throw new Error('Resume data is missing or invalid. Start with a new work directory.'); }
  if (state.version !== 1 || state.identity !== identity || !Array.isArray(state.completed) ||
    state.completed.length > workflow.steps.length) {
    throw new Error('Workflow, source images, or speech model differ from the saved render. Start with a new work directory.');
  }
  for (const [index, step] of state.completed.entries()) {
    const clip = join(directory, `${index}.mp4`);
    if (!step || !Number.isFinite(step.duration) || step.duration <= 0 ||
      step.narration !== workflow.steps[index].narration || typeof step.hash !== 'string' ||
      !(await stat(clip).catch(() => null))?.isFile() || await fileHash(clip) !== step.hash) {
      throw new Error(`Saved clip ${index + 1} is missing or corrupt. Start with a new work directory.`);
    }
  }
  return state;
}

export async function saveRenderState(directory, state, index, segment) {
  state.completed.push({ ...segment, hash: await fileHash(join(directory, `${index}.mp4`)) });
  const path = join(directory, 'progress.json');
  await writeFile(path + '.tmp', JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });
  await rename(path + '.tmp', path);
}
