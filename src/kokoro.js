// Kokoro inference follows the Apache-2.0 kokoro-js model interface.
// Voice pack attribution and license are in voices/NOTICE and voices/LICENSE.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { phonemize } from 'phonemizer';
import { AutoTokenizer, StyleTextToSpeech2Model, Tensor } from '@huggingface/transformers';

const styles = new Map();

async function voiceStyle(voice) {
  if (!styles.has(voice)) {
    const bytes = await readFile(new URL('../voices/' + voice + '.bin', import.meta.url));
    if (bytes.length !== 510 * 256 * 4) throw new Error('Invalid voice pack');
    const style = new Float32Array(bytes.length / 4);
    for (let i = 0; i < style.length; i++) style[i] = bytes.readFloatLE(i * 4);
    styles.set(voice, style);
  }
  return styles.get(voice);
}

// Preserve punctuation for phrasing while converting English words to phonemes.
async function phonemes(text, british) {
  const normalized = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const parts = normalized.split(/([;:,.!?…“”"()])/);
  const output = [];
  for (const part of parts) {
    if (!part || /^[;:,.!?…“”"()]$/.test(part)) { output.push(part); continue; }
    if (!part.trim()) { output.push(' '); continue; }
    const words = (await phonemize(part.trim(), british ? 'en-gb' : 'en-us')).join(' ')
      .replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l');
    output.push((/^\s/.test(part) ? ' ' : '') + words + (/\s$/.test(part) ? ' ' : ''));
  }
  return output.join('').trim();
}

export async function loadKokoro(directory) {
  const backend = process.env.RE_OMED_SPEECH_BACKEND ||
    (process.platform === 'darwin' && process.arch === 'x64' ? 'wasm' : 'cpu');
  if (!['cpu', 'wasm'].includes(backend)) throw new Error('Invalid speech backend. Use cpu or wasm.');
  const tokenizer = await AutoTokenizer.from_pretrained(directory, { local_files_only: true });
  let infer;
  if (backend === 'wasm') {
    // The native ONNX Runtime no longer ships Intel macOS binaries.
    const ort = await import('onnxruntime-web');
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(
      await readFile(join(directory, 'onnx', 'model_quantized.onnx')),
      { executionProviders: ['wasm'] },
    );
    infer = async (ids, style, speed) => {
      const output = await session.run({
        input_ids: new ort.Tensor('int64', ids.data, ids.dims),
        style: new ort.Tensor('float32', style, [1, 256]),
        speed: new ort.Tensor('float32', new Float32Array([speed]), [1]),
      });
      return output.waveform.data;
    };
  } else {
    const model = await StyleTextToSpeech2Model.from_pretrained(directory, {
      local_files_only: true, dtype: 'q8', device: 'cpu',
      session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
    });
    infer = async (ids, style, speed) => {
      const { waveform } = await model({
        input_ids: ids, style: new Tensor('float32', style, [1, 256]),
        speed: new Tensor('float32', [speed], [1]),
      });
      return waveform.data;
    };
  }
  return {
    async generate(text, { voice, speed }) {
      const pronunciation = await phonemes(text, voice.startsWith('b'));
      const { input_ids } = tokenizer(pronunciation, { truncation: true });
      const styles = await voiceStyle(voice);
      const offset = 256 * Math.min(Math.max(input_ids.dims.at(-1) - 2, 0), 509);
      const audio = await infer(input_ids, styles.slice(offset, offset + 256), speed);
      return { audio, sampling_rate: 24000 };
    },
  };
}
