import { validateWorkflow } from './workflow.js';

function sentence(value, field, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' must be a nonempty string');
  const text = value.trim().replace(/\s+/g, ' ');
  return /[.!?]$/.test(text) ? text : text + '.';
}

/** Turn a filled, application-neutral brief into a reviewable workflow. */
export function composeWorkflow(brief) {
  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) throw new Error('Brief must be an object');
  if (!Array.isArray(brief.steps) || !brief.steps.length) throw new Error('Brief needs at least one step');
  const intro = [
    brief.goal ? sentence('In this walkthrough, you will learn how to ' + brief.goal, 'goal') : '',
    brief.audience ? sentence('This walkthrough is for ' + brief.audience, 'audience') : '',
  ].filter(Boolean).join(' ');
  const images = brief.source === 'images';
  const steps = intro && !images ? [{ action: 'screenshot', narration: intro }] : [];
  for (const [i, step] of brief.steps.entries()) {
    if (!step || typeof step !== 'object') throw new Error('Invalid brief step ' + (i + 1));
    const { instruction, detail, outcome, ...action } = step;
    if (Object.hasOwn(action, 'narration')) throw new Error('Use instruction, detail and outcome in brief steps');
    const narration = [
      sentence(instruction, 'Step ' + (i + 1) + ' instruction', true),
      sentence(detail, 'Step ' + (i + 1) + ' detail'),
      sentence(outcome, 'Step ' + (i + 1) + ' outcome'),
    ].filter(Boolean).join(' ');
    steps.push({ ...action, narration: images && i === 0 && intro ? intro + ' ' + narration : narration });
  }
  if (brief.summary) {
    const summary = sentence(brief.summary, 'summary');
    if (images) steps[steps.length - 1].narration += ' ' + summary;
    else steps.push({ action: 'screenshot', narration: summary });
  }
  const { title, url, source, voice, speed, speechEngine, viewport, mask } = brief;
  return validateWorkflow({ title, url, source, voice, speed, speechEngine, viewport, mask, steps });
}
