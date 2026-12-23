import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const modelRevision = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const base = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/' + modelRevision + '/';
const files = {
  'config.json': 'df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f',
  'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  'tokenizer_config.json': 'be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20',
  'onnx/model_quantized.onnx': 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
};

export function modelDirectory() {
  if (process.env.RE_OMED_MODEL_DIR) return resolve(process.env.RE_OMED_MODEL_DIR);
  const cache = process.platform === 'win32'
    ? process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
    : process.platform === 'darwin' ? join(homedir(), 'Library', 'Caches')
      : process.env.XDG_CACHE_HOME || join(homedir(), '.cache');
  return join(cache, 're-omed', 'kokoro-' + modelRevision.slice(0, 12));
}

async function checksum(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

export async function modelReady() {
  const root = modelDirectory();
  return (await Promise.all(Object.keys(files).map(async name => {
    try { return (await stat(join(root, name))).isFile(); } catch { return false; }
  }))).every(Boolean);
}

export async function verifySpeech() {
  const root = modelDirectory();
  try {
    for (const [name, expected] of Object.entries(files)) {
      if (await checksum(join(root, name)) !== expected) throw new Error('Checksum mismatch: ' + name);
    }
  } catch (error) {
    throw new Error('Kokoro model is missing or invalid. Run re-omed setup --speech-only. ' + error.message);
  }
}

/** Download static, pinned model files. Rendering never downloads anything. */
export async function setupSpeech() {
  const root = modelDirectory();
  for (const [name, expected] of Object.entries(files)) {
    const destination = join(root, name);
    try { if (await checksum(destination) === expected) continue; } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    await mkdir(dirname(destination), { recursive: true });
    const temporary = destination + '.' + randomUUID() + '.tmp';
    try {
      const response = await fetch(base + name);
      if (!response.ok || !response.body) throw new Error('Model download failed: ' + name + ' (HTTP ' + response.status + ')');
      const hash = createHash('sha256');
      const verify = new Transform({ transform(chunk, encoding, callback) { hash.update(chunk); callback(null, chunk); } });
      await pipeline(Readable.fromWeb(response.body), verify, createWriteStream(temporary, { flags: 'wx' }));
      if (hash.digest('hex') !== expected) throw new Error('Model checksum mismatch: ' + name);
      await rename(temporary, destination);
    } finally { await rm(temporary, { force: true }); }
  }
  return root;
}
