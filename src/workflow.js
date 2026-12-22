const actions = new Set(['click', 'fill', 'select', 'press', 'wait', 'screenshot']);
export function validateWorkflow(input) {
  const w = structuredClone(input);
  if (!w || typeof w !== 'object' || Array.isArray(w)) throw new Error('Workflow must be an object');
  if (typeof w.title !== 'string' || !w.title.trim()) throw new Error('Workflow needs a title');
  let url;
  try { url = new URL(w.url); } catch { throw new Error('Workflow needs an absolute URL'); }
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) throw new Error('Use an http, https, or file URL');
  if (!Array.isArray(w.steps) || !w.steps.length || w.steps.length > 100) throw new Error('Provide 1–100 steps');
  w.viewport ??= { width: 1280, height: 720 };
  for (const key of ['width', 'height']) {
    if (!Number.isInteger(w.viewport[key]) || w.viewport[key] < 320 || w.viewport[key] > 3840 || w.viewport[key] % 2) throw new Error('Viewport dimensions must be even integers from 320 to 3840');
  }
  w.voice ??= 'en-us';
  if (!/^[a-zA-Z0-9+_-]{1,40}$/.test(w.voice)) throw new Error('Invalid voice');
  w.speed ??= 155;
  if (!Number.isInteger(w.speed) || w.speed < 80 || w.speed > 300) throw new Error('Speed must be 80–300 words per minute');
  w.mask ??= [];
  if (!Array.isArray(w.mask) || w.mask.some(s => typeof s !== 'string' || !s)) throw new Error('mask must be an array of selectors');
  for (const [i, step] of w.steps.entries()) {
    const fail = message => { throw new Error(`Step ${i + 1}: ${message}`); };
    if (!step || !actions.has(step.action)) fail('unsupported action');
    if (typeof step.narration !== 'string' || !step.narration.trim() || step.narration.length > 2000) fail('provide narration of 1–2000 characters');
    if (!['wait', 'screenshot'].includes(step.action) && (typeof step.selector !== 'string' || !step.selector)) fail('selector is required');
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

export function subtitles(segments) {
  let time = 0;
  return segments.map((s, i) => {
    const start = time;
    time += s.duration;
    return `${i + 1}\n${timestamp(start)} --> ${timestamp(time)}\n${s.narration.replace(/[\r\n]+/g, ' ')}\n`;
  }).join('\n');
}
