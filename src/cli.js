#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { constants } from 'node:fs';
import { createVideo, validateWorkflow } from './index.js';
import { run, ffmpegPath, narrate } from './media.js';
import { record } from './record.js';
import { plan } from './plan.js';

const help = `re-omed — local narrated browser walkthroughs

  re-omed setup                        Download Chromium (once)
  re-omed demo [-o demo.mp4]            Render the bundled ticket demo
  re-omed init [-o workflow.json]       Write an editable workflow template
  re-omed record --url URL [-o task.json]  Record a task in a visible browser
  re-omed validate workflow.json       Check a workflow without running it
  re-omed run workflow.json [-o tutorial.mp4] [--headed] [--auth auth.json]
  re-omed plan --url URL --event TEXT --context selectors.txt [-o draft.json]
              [--model MODEL]         Optional Gemini draft; requires GEMINI_API_KEY

Existing output files are never overwritten. Record and run perform real actions.
Review workflows and use a demo account. Subtitles are embedded and saved as SRT.
No API key or service is needed for setup, record, init, demo, validate, or run.
`;

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    output: { type: 'string', short: 'o' }, url: { type: 'string' }, event: { type: 'string' },
    context: { type: 'string' }, model: { type: 'string' }, auth: { type: 'string' },
    headed: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } });
  const [command, file] = positionals;
  if (values.help || !command || command === 'help') console.log(help);
  else if (command === 'setup') {
    await run(process.execPath, [fileURLToPath(import.meta.resolve('playwright/cli')), 'install', 'chromium']);
    console.log('Chromium is ready. Try re-omed demo.');
  } else if (command === 'init') {
    await copyFile(new URL('../examples/ticket.json', import.meta.url), values.output || 'workflow.json', constants.COPYFILE_EXCL);
    console.log('Template written. Set url and selectors for your application.');
  } else if (command === 'validate') {
    validateWorkflow(JSON.parse(await readFile(file, 'utf8')));
    console.log('Workflow is valid. Selectors are checked during execution.');
  } else if (command === 'run' || command === 'demo') {
    const workflow = JSON.parse(await readFile(command === 'demo' ? new URL('../examples/ticket.json', import.meta.url) : file, 'utf8'));
    if (command === 'demo') workflow.url = new URL('../examples/tickets.html', import.meta.url).href;
    const result = await createVideo(workflow, { output: values.output || (command === 'demo' ? 'demo.mp4' : 'walkthrough.mp4'),
      headed: values.headed, storageState: values.auth,
      onProgress: ({ step, total }) => console.log(`Rendering step ${step}/${total}…`) });
    console.log(JSON.stringify(result, null, 2));
  } else if (command === 'record') {
    if (!values.url) throw new Error('record requires --url');
    console.log(await record(values.url, values.output || 'task.json', { storageState: values.auth }));
    console.log('Review selectors, values, and narration before running the saved workflow.');
  } else if (command === 'plan') {
    console.log(await plan({ ...values, output: values.output || 'draft.json', context: values.context ? await readFile(values.context, 'utf8') : '' }));
    console.log('Draft saved. Review every selector and action before running it.');
  } else throw new Error(`Unknown command: ${command}. Use re-omed --help.`);
} catch (error) {
  console.error(`re-omed: ${error.message}`);
  process.exitCode = 1;
}
