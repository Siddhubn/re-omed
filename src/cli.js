#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { constants } from 'node:fs';
import { createVideo, validateWorkflow, composeWorkflow, inspectWorkflow } from './index.js';
import { setupSpeech } from './speech-model.js';
import { neuralVoices } from './speech.js';
import { voices, installVoice, verifyVoice } from './voice-packs.js';
import { writeFile } from 'node:fs/promises';
import { narrate } from './media.js';
import { run } from './media.js';
import { record } from './record.js';
import { plan } from './plan.js';
import { redactDiagnostic } from './diagnostics.js';

const help = `re-omed — local narrated browser walkthroughs

  re-omed setup [--speech-only|--browser-only]  Install local engines once
  re-omed bundle -o DIRECTORY             Create a portable local bundle after setup
  re-omed desktop windows|controls|capture [--window ID] [-o screen.png]
  re-omed desktop workflow captures.json [-o workflow.json]
  re-omed voices                       List available neural voices
  re-omed install-voice NAME          Install an optional local voice pack
  re-omed preview-voice [--voice NAME] [--text TEXT] [-o voice.wav]
  re-omed generate brief.json [-o video.mp4]  Render a filled brief
  re-omed compose brief.json [-o workflow.json]  Create a reviewable workflow
  re-omed demo [--example expense|ticket|profile] [-o demo.mp4]  Render a bundled demo
  re-omed init [--brief|--images] [-o workflow.json]       Write a generic editable workflow template
  re-omed record --url URL [-o task.json]  Record a task in a visible browser
  re-omed validate workflow.json       Check a workflow without running it
  re-omed --version                    Show the installed package version
  re-omed run workflow.json [-o tutorial.mp4] [--headed] [--auth auth.json]
      [--work-dir DIRECTORY] [--resume]
  re-omed plan --url URL --event TEXT --context brief.json [-o draft.json]
  re-omed inspect --url URL --goal "click Settings then click Save" [-o draft.json]

Existing output files are never overwritten. Record and run perform real actions.
Review workflows and use a demo account. Subtitles are embedded and saved as SRT.
No API key or hosted service is needed. Setup downloads public local models and Chromium.
`;

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    output: { type: 'string', short: 'o' }, url: { type: 'string' }, event: { type: 'string' },
    context: { type: 'string' }, model: { type: 'string' }, auth: { type: 'string' }, goal: { type: 'string' },
    window: { type: 'string' },
    'work-dir': { type: 'string' }, resume: { type: 'boolean' },
    'speech-only': { type: 'boolean' }, 'browser-only': { type: 'boolean' }, brief: { type: 'boolean' }, images: { type: 'boolean' },
    voice: { type: 'string' }, text: { type: 'string' },
    headed: { type: 'boolean' }, example: { type: 'string' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
  } });
  const [command, file] = positionals;
  const controller = new AbortController();
  if (['run', 'generate', 'demo'].includes(command)) process.once('SIGINT', () => {
    controller.abort(new Error('Cancelled. Resume with --work-dir DIRECTORY --resume.'));
    process.exitCode = 130;
  });
  const renderOptions = { signal: controller.signal, workDir: values['work-dir'], resume: values.resume };
  if (values.version) console.log(JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')).version);
  else if (values.help || !command || command === 'help') console.log(help);
  else if (command === 'desktop') {
    const { desktopAdapter, saveDesktopWorkflow } = await import('./desktop.js');
    if (file === 'workflow') {
      const captures = positionals[2];
      if (!captures) throw new Error('desktop workflow requires captures.json');
      await saveDesktopWorkflow(JSON.parse(await readFile(captures, 'utf8')), values.output || 'workflow.json');
      console.log('Image workflow saved. Review screenshots and narration before rendering.');
    } else {
      const adapter = desktopAdapter();
      if (file === 'windows') console.log(JSON.stringify(await adapter.listWindows(), null, 2));
      else if (file === 'controls' && values.window) console.log(JSON.stringify(await adapter.listControls(values.window), null, 2));
      else if (file === 'capture' && values.window) console.log('Capture saved:', await adapter.captureWindow(values.window, values.output || 'screen.png'));
      else throw new Error('Use desktop windows, desktop controls --window ID, or desktop capture --window ID -o screen.png');
    }
  }
  else if (command === 'setup') {
    if (values['speech-only'] && values['browser-only']) throw new Error('Choose only one setup option');
    if (!values['speech-only']) {
      await run(process.execPath, [fileURLToPath(new URL('./cli.js', import.meta.resolve('playwright/package.json'))), 'install', 'chromium']);
      console.log('Chromium is ready.');
    }
    if (!values['browser-only']) console.log('Local speech model ready:', await setupSpeech());
  } else if (command === 'bundle') {
    const { createPortableBundle } = await import('./bundle.js');
    console.log('Portable bundle ready:', await createPortableBundle(values.output || 're-omed-portable'));
  } else if (command === 'voices') {
    for (const name of neuralVoices) {
      const status = await verifyVoice(name).then(() => 'ready', () => 'install with re-omed install-voice ' + name);
      console.log(`${name}\t${voices[name].language}\t${status}`);
    }
  } else if (command === 'install-voice') {
    if (!file) throw new Error('install-voice requires a voice name');
    console.log('Voice pack ready:', await installVoice(file));
  } else if (command === 'preview-voice') {
    const output = values.output || 'voice.wav';
    await writeFile(output, '', { flag: 'wx' });
    try {
      await narrate(values.text || 'Welcome. This is a preview of your walkthrough narration.', output,
        { voice: values.voice || 'af_heart', speed: 145, speechEngine: 'kokoro' });
    } catch (error) { const { rm } = await import('node:fs/promises'); await rm(output, { force: true }); throw error; }
    console.log('Voice preview saved:', output);
  } else if (command === 'compose' || command === 'generate') {
    const workflow = composeWorkflow(JSON.parse(await readFile(file, 'utf8')));
    if (command === 'compose') {
      const output = values.output || 'workflow.json';
      await writeFile(output, JSON.stringify(workflow, null, 2) + '\n', { flag: 'wx' });
      console.log('Workflow saved:', output);
    } else {
      console.log(JSON.stringify(await createVideo(workflow, { output: values.output || 'walkthrough.mp4',
        headed: values.headed, storageState: values.auth, ...renderOptions }), null, 2));
    }
  } else if (command === 'init') {
    if (values.brief && values.images) throw new Error('Choose either --brief or --images');
    const template = values.images ? 'image-brief' : values.brief ? 'brief' : 'workflow';
    await copyFile(new URL('../examples/' + template + '.json', import.meta.url),
      values.output || (template === 'workflow' ? 'workflow.json' : 'brief.json'), constants.COPYFILE_EXCL);
    console.log('Template written. Set url and selectors for your application.');
  } else if (command === 'validate') {
    const workflow = validateWorkflow(JSON.parse(await readFile(file, 'utf8')));
    console.log(workflow.draftReview && (!workflow.draftReview.approved || workflow.draftReview.unresolved.length)
      ? 'Workflow structure is valid. Review and resolve the draft before rendering.'
      : 'Workflow is valid. Selectors are checked during execution.');
  } else if (command === 'demo' && (!values.example || values.example === 'expense')) {
    if (values['work-dir'] || values.resume) throw new Error('The featured demo does not support resume. Use run or generate for resumable rendering.');
    const { renderExpenseDemo } = await import('../examples/expense-approval/render.mjs');
    const result = await renderExpenseDemo(values.output || 'demo.mp4', {
      headed: values.headed,
      signal: controller.signal,
      onProgress: ({ step, total }) => console.log(`Rendering step ${step}/${total}…`),
    });
    console.log(JSON.stringify(result, null, 2));
  } else if (command === 'run' || command === 'demo') {
    const example = values.example || 'expense';
    const examples = { ticket: 'tickets.html', profile: 'profile.html' };
    if (command === 'demo' && !Object.hasOwn(examples, example)) throw new Error('Choose --example expense, ticket or profile');
    const workflow = JSON.parse(await readFile(command === 'demo' ? new URL(`../examples/${example}.json`, import.meta.url) : file, 'utf8'));
    if (command === 'demo') workflow.url = new URL(`../examples/${examples[example]}`, import.meta.url).href;
    const result = await createVideo(workflow, { output: values.output || (command === 'demo' ? 'demo.mp4' : 'walkthrough.mp4'),
      headed: values.headed, storageState: values.auth, ...renderOptions,
      onProgress: ({ step, total }) => console.log(`Rendering step ${step}/${total}…`) });
    console.log(JSON.stringify(result, null, 2));
  } else if (command === 'record') {
    if (!values.url) throw new Error('record requires --url');
    console.log(await record(values.url, values.output || 'task.json', { storageState: values.auth }));
    console.log('Review selectors, values, and narration before running the saved workflow.');
  } else if (command === 'plan') {
    console.log(await plan({ ...values, output: values.output || 'draft.json', context: values.context ? await readFile(values.context, 'utf8') : '' }));
    console.log('Draft saved. Review every selector and action before running it.');
  } else if (command === 'inspect') {
    if (!values.url || !values.goal) throw new Error('inspect requires --url and --goal');
    const draft = await inspectWorkflow({ url: values.url, goal: values.goal, headed: values.headed, storageState: values.auth });
    const output = values.output || 'draft.json';
    await writeFile(output, JSON.stringify(draft, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log(`Draft saved: ${output}. Review selectors and unresolved controls before setting draftReview.approved to true.`);
  } else throw new Error(`Unknown command: ${command}. Use re-omed --help.`);
} catch (error) {
  console.error(`re-omed: ${redactDiagnostic(error.message)}`);
  if (process.exitCode !== 130) process.exitCode = 1;
}
