import { writeFile } from 'node:fs/promises';
import { composeWorkflow } from './compose.js';

// Local, deterministic planning from supplied UI actions. No selectors are guessed.
export async function plan({ url, event, context, output, model }) {
  if (model) throw new Error('Hosted models are no longer supported. Use a local brief.');
  if (!url || !event || !context) throw new Error('plan requires --url, --event and --context brief.json');
  let brief;
  try { brief = JSON.parse(context); } catch { throw new Error('Context must be a JSON brief with UI steps'); }
  const workflow = composeWorkflow({ ...brief, title: brief.title || event, url, goal: brief.goal || event });
  await writeFile(output, JSON.stringify(workflow, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return output;
}
