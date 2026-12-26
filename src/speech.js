import { writeFile } from 'node:fs/promises';
import { modelDirectory, verifySpeech } from './speech-model.js';
import { verifyVoice, voices } from './voice-packs.js';

export const neuralVoices = Object.keys(voices);
let modelPromise;

async function getModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await verifySpeech();
      const { loadKokoro } = await import('./kokoro.js');
      return loadKokoro(modelDirectory());
    })().catch(error => { modelPromise = undefined; throw error; });
  }
  return modelPromise;
}

// Bound input size to prevent the tokenizer from silently truncating long instructions.
export function speechChunks(text, limit = 220) {
  const sentences = text.trim().match(/[^.!?]+[.!?]+(?:["'’”]+)?|[^.!?]+$/g) || [text.trim()];
  const chunks = [];
  for (const sentence of sentences) {
    let current = '';
    for (const word of sentence.trim().split(/\s+/)) {
      if (word.length > limit) throw new Error('Narration contains a word longer than ' + limit + ' characters');
      if (current && current.length + word.length + 1 > limit) { chunks.push(current); current = ''; }
      current += (current ? ' ' : '') + word;
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

export function pcmWav(samples, sampleRate = 24000) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(sampleRate, 24); data.writeUInt32LE(sampleRate * 2, 28);
  data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(value * (value < 0 ? 32768 : 32767)), 44 + i * 2);
  }
  return data;
}

export async function neuralNarrate(text, destination, { voice, speed, signal }) {
  signal?.throwIfAborted();
  if (!neuralVoices.includes(voice)) throw new Error('Unsupported Kokoro voice: ' + voice);
  await verifyVoice(voice);
  const model = await getModel();
  const parts = [];
  for (const chunk of speechChunks(text)) {
    signal?.throwIfAborted();
    const audio = await model.generate(chunk, { voice, speed: speed / 155 });
    signal?.throwIfAborted();
    if (audio.sampling_rate !== 24000) throw new Error('Unexpected Kokoro sample rate');
    const samples = audio.audio;
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const gain = peak > 0.82 ? 0.82 / peak : 1;
    const fade = Math.min(240, Math.floor(samples.length / 2));
    for (let i = 0; i < samples.length; i++) {
      const edge = fade ? Math.min(1, i / fade, (samples.length - 1 - i) / fade) : 1;
      samples[i] *= gain * edge;
    }
    parts.push(samples, new Float32Array(2400));
  }
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  if (!length) throw new Error('Kokoro produced empty speech');
  const samples = new Float32Array(length);
  let offset = 0;
  for (const part of parts) { samples.set(part, offset); offset += part.length; }
  await writeFile(destination, pcmWav(samples));
  signal?.throwIfAborted();
  return length / 24000;
}
