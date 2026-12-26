import { neuralVoices } from './speech.js';
const actions = new Set(['click', 'fill', 'select', 'press', 'wait', 'screenshot', 'image']);
export function validateWorkflow(input) {
  const w = structuredClone(input);
  if (!w || typeof w !== 'object' || Array.isArray(w)) throw new Error('Workflow must be an object');
  if (typeof w.title !== 'string' || !w.title.trim()) throw new Error('Workflow needs a title');
  if (w.draftReview !== undefined && (typeof w.draftReview !== 'object' ||
    typeof w.draftReview.approved !== 'boolean' || !Array.isArray(w.draftReview.unresolved))) {
    throw new Error('draftReview needs approved and unresolved fields');
  }
  w.source ??= 'browser';
  if (!['browser', 'images'].includes(w.source)) throw new Error('Invalid workflow source');
  if (w.source === 'browser') {
    let url;
    try { url = new URL(w.url); } catch { throw new Error('Workflow needs an absolute URL'); }
    if (!['http:', 'https:', 'file:'].includes(url.protocol)) throw new Error('Use an http, https, or file URL');
  }
  if (!Array.isArray(w.steps) || !w.steps.length || w.steps.length > 100) throw new Error('Provide 1–100 steps');
  w.viewport ??= { width: 1280, height: 720 };
  for (const key of ['width', 'height']) {
    if (!Number.isInteger(w.viewport[key]) || w.viewport[key] < 320 || w.viewport[key] > 3840 || w.viewport[key] % 2) throw new Error('Viewport dimensions must be even integers from 320 to 3840');
  }
  // Existing workflows with eSpeak voice names continue to work.
  if (!w.speechEngine && w.voice === 'en-us') w.voice = 'af_heart';
  if (!w.speechEngine && w.voice === 'en-gb') w.voice = 'bf_emma';
  w.speechEngine ??= w.voice && !neuralVoices.includes(w.voice) ? 'espeak' : 'kokoro';
  if (!['kokoro', 'espeak'].includes(w.speechEngine)) throw new Error('Invalid speechEngine');
  w.voice ??= w.speechEngine === 'kokoro' ? 'af_heart' : 'en-us';
  if (typeof w.voice !== 'string' || !/^[a-zA-Z0-9+_-]{1,40}$/.test(w.voice)) throw new Error('Invalid voice');
  if (w.speechEngine === 'kokoro' && !neuralVoices.includes(w.voice)) throw new Error('Unsupported Kokoro voice');
  w.speed ??= w.speechEngine === 'kokoro' ? 145 : 155;
  if (!Number.isInteger(w.speed) || w.speed < 80 || w.speed > 300) throw new Error('Speed must be 80–300 words per minute');
  w.mask ??= [];
  if (!Array.isArray(w.mask) || w.mask.some(s => typeof s !== 'string' || !s)) throw new Error('mask must be an array of selectors');
  if (w.source === 'images' && w.mask.length) throw new Error('Browser masks do not apply to images; redact screenshots before rendering');
  for (const [i, step] of w.steps.entries()) {
    const fail = message => { throw new Error(`Step ${i + 1}: ${message}`); };
    if (!step || !actions.has(step.action)) fail('unsupported action');
    if (w.source === 'images' && step.action !== 'image') fail('image workflows require image steps');
    if (w.source === 'browser' && step.action === 'image') fail('image steps require source images');
    if (step.action === 'image') {
      if (typeof step.file !== 'string' || !step.file.trim()) fail('image file is required');
      if (step.region) {
        const { x, y, width, height } = step.region;
        if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width <= 0 || height <= 0 ||
          x + width > w.viewport.width || y + height > w.viewport.height) fail('invalid image highlight region');
      }
    }
    if (step.chapter !== undefined && (typeof step.chapter !== 'string' || !step.chapter.trim() || step.chapter.length > 120)) fail('chapter must be 1–120 characters');
    if (typeof step.narration !== 'string' || !step.narration.trim() || step.narration.length > 2000) fail('provide narration of 1–2000 characters');
    if (!['wait', 'screenshot', 'image'].includes(step.action) && (typeof step.selector !== 'string' || !step.selector)) fail('selector is required');
    if (['fill', 'select', 'press'].includes(step.action) && typeof step.value !== 'string') fail('value is required');
    if (step.action === 'wait' && (!Number.isInteger(step.ms) || step.ms < 0 || step.ms > 30000)) fail('wait ms must be 0–30000');
    if (step.expect && (typeof step.expect !== 'string')) fail('expect must be a selector');
  }
  return w;
}

export function timestamp(seconds) {
  const n = Math.round(seconds * 1000);
  return `${String(Math.floor(n / 3600000)).padStart(2, '0')}:${String(Math.floor(n / 60000) % 60).padStart(2, '0')}:${String(Math.floor(n / 1000) % 60).padStart(2, '0')},${String(n % 1000).padStart(3, '0')}`;
}

// Split long captions at word boundaries. Timing follows the relative text length.
export function captionParts(text, width = 84) {
  const words = text.trim().split(/\s+/);
  const parts = [];
  let current = '';
  for (const word of words) {
    if (current && current.length + word.length + 1 > width) { parts.push(current); current = ''; }
    current += (current ? ' ' : '') + word;
  }
  if (current) parts.push(current);
  return parts;
}

function wrapCaption(text, width = 42) {
  if (text.length <= width) return text;
  const words = text.split(' ');
  let line = '', result = '';
  for (const word of words) {
    if (line && line.length + word.length + 1 > width) { result += line + '\n'; line = ''; }
    line += (line ? ' ' : '') + word;
  }
  return result + line;
}

export function subtitles(segments) {
  let time = 0, index = 0;
  const cues = [];
  for (const segment of segments) {
    const parts = captionParts(segment.narration);
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    let consumed = 0;
    for (const part of parts) {
      const start = time + segment.duration * consumed / total;
      consumed += part.length;
      const end = time + segment.duration * consumed / total;
      cues.push(`${++index}\n${timestamp(start)} --> ${timestamp(end)}\n${wrapCaption(part)}\n`);
    }
    time += segment.duration;
  }
  return cues.join('\n');
}
