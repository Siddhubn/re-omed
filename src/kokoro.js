// Kokoro inference follows the Apache-2.0 kokoro-js model interface.
// Voice pack attribution and license are in voices/NOTICE and voices/LICENSE.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { phonemize } from 'phonemizer';
import { Tokenizer } from '@huggingface/tokenizers';
import ESpeakNg from 'espeak-ng';
import { verifyVoice, voices } from './voice-packs.js';

const styles = new Map();

async function voiceStyle(voice) {
  if (!styles.has(voice)) {
    const bytes = await readFile(await verifyVoice(voice));
    if (bytes.length !== 510 * 256 * 4) throw new Error('Invalid voice pack');
    const style = new Float32Array(bytes.length / 4);
    for (let i = 0; i < style.length; i++) style[i] = bytes.readFloatLE(i * 4);
    styles.set(voice, style);
  }
  return styles.get(voice);
}

// Preserve punctuation for phrasing while converting English words to phonemes.
async function phonemes(text, language) {
  const normalized = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const parts = normalized.split(/([;:,.!?…“”"()])/);
  const output = [];
  for (const part of parts) {
    if (!part || /^[;:,.!?…“”"()]$/.test(part)) { output.push(part); continue; }
    if (!part.trim()) { output.push(' '); continue; }
    const raw = language === 'es' ? (await ESpeakNg({ arguments: ['--phonout', 'generated', '--sep=', '-q', '--ipa=3', '-v', 'es', part.trim()],
      print: () => {}, printErr: () => {} })).FS.readFile('generated', { encoding: 'utf8' }).trim().replace(/\s+/g, ' ')
      : (await phonemize(part.trim(), language)).join(' ');
    const words = raw
      .replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l');
    output.push((/^\s/.test(part) ? ' ' : '') + words + (/\s$/.test(part) ? ' ' : ''));
  }
  return output.join('').trim();
}

export async function loadKokoro(directory) {
  const backend = process.env.RE_OMED_SPEECH_BACKEND ||
    (process.platform === 'darwin' && process.arch === 'x64' ? 'wasm' : 'cpu');
  if (!['cpu', 'wasm'].includes(backend)) throw new Error('Invalid speech backend. Use cpu or wasm.');
  const tokenizer = new Tokenizer(
    JSON.parse(await readFile(join(directory, 'tokenizer.json'), 'utf8')),
    JSON.parse(await readFile(join(directory, 'tokenizer_config.json'), 'utf8')),
  );
  // Import only the selected runtime. Native ONNX has no Intel macOS binary.
  const ort = backend === 'wasm' ? await import('onnxruntime-web') : await import('onnxruntime-node');
  if (backend === 'wasm') ort.env.wasm.numThreads = 1;
  const model = join(directory, 'onnx', 'model_quantized.onnx');
  const session = await ort.InferenceSession.create(
    backend === 'wasm' ? await readFile(model) : model,
    backend === 'wasm' ? { executionProviders: ['wasm'] } :
      { executionProviders: ['cpu'], intraOpNumThreads: 2, interOpNumThreads: 1 },
  );
  return {
    async generate(text, { voice, speed }) {
      const language = voices[voice]?.language === 'es-ES' ? 'es' : voice.startsWith('b') ? 'en-gb' : 'en-us';
      const pronunciation = await phonemes(text, language);
      const ids = tokenizer.encode(pronunciation).ids;
      if (ids.length > 512) throw new Error('Narration exceeds the Kokoro token limit');
      const styles = await voiceStyle(voice);
      const offset = 256 * Math.min(Math.max(ids.length - 2, 0), 509);
      const output = await session.run({
        input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
        style: new ort.Tensor('float32', styles.slice(offset, offset + 256), [1, 256]),
        speed: new ort.Tensor('float32', new Float32Array([speed]), [1]),
      });
      return { audio: output.waveform.data, sampling_rate: 24000 };
    },
  };
}
