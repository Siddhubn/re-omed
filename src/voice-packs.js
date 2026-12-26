import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { modelDirectory, modelRevision } from './speech-model.js';

export const voices = Object.freeze({
  af_heart: { language: 'en-US', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  af_bella: { language: 'en-US', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  af_nicole: { language: 'en-US', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  bf_emma: { language: 'en-GB', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  am_michael: { language: 'en-US', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  bm_george: { language: 'en-GB', engine: 'kokoro', included: true, license: 'Apache-2.0' },
  ef_dora: { language: 'es-ES', engine: 'kokoro', included: false, license: 'Apache-2.0',
    sha256: 'f66ec66bd295acb18372e37008533a9a3228483ccd294e7538d5d9294ac9a532' },
});

export function optionalVoicePath(name) { return join(modelDirectory(), 'voices', `${name}.bin`); }

export async function verifyVoice(name) {
  const voice = voices[name];
  if (!voice) throw new Error(`Unknown voice: ${name}`);
  if (voice.included) return new URL(`../voices/${name}.bin`, import.meta.url);
  const path = optionalVoicePath(name);
  const data = await readFile(path).catch(() => null);
  if (!data || createHash('sha256').update(data).digest('hex') !== voice.sha256) {
    throw new Error(`Voice pack ${name} is missing or invalid. Run re-omed install-voice ${name} before rendering.`);
  }
  return path;
}

export async function installVoice(name) {
  const voice = voices[name];
  if (!voice) throw new Error(`Unknown voice: ${name}`);
  if (voice.included) return new URL(`../voices/${name}.bin`, import.meta.url).pathname;
  try { return await verifyVoice(name); } catch { /* Fetch only after explicit installation. */ }
  const response = await fetch(`https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/${modelRevision}/voices/${name}.bin`);
  if (!response.ok) throw new Error(`Voice pack download failed: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(data).digest('hex') !== voice.sha256) throw new Error('Voice pack checksum mismatch');
  const destination = optionalVoicePath(name);
  await mkdir(join(modelDirectory(), 'voices'), { recursive: true });
  const staging = destination + '.' + randomUUID() + '.tmp';
  try { await writeFile(staging, data, { flag: 'wx', mode: 0o600 }); await rename(staging, destination); }
  finally { await rm(staging, { force: true }); }
  return destination;
}
