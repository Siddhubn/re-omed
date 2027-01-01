import { chromium } from 'playwright';
import { mkdtemp, rm, mkdir, writeFile, copyFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { validateWorkflow, subtitles } from './workflow.js';
import { captureStep } from './capture.js';
import { narrate, prepareImage, renderSegment, stitch } from './media.js';
import { renderIdentity, readRenderState, saveRenderState } from './render-state.js';
import { redactError } from './diagnostics.js';
export { validateWorkflow } from './workflow.js';
export { composeWorkflow } from './compose.js';
export { inspectPage, draftFromInspection, inspectWorkflow } from './inspect.js';
export { desktopAdapter, saveDesktopWorkflow } from './desktop.js';

/** Create an MP4 and SRT. Actions run against the real application. */
export async function createVideo(input, options = {}) {
  if (options.resume && !options.workDir) throw new Error('Resume requires workDir');
  options.signal?.throwIfAborted();
  if (input?.draftReview && (input.draftReview.approved !== true || input.draftReview.unresolved?.length)) {
    throw new Error('Review the inspected draft, resolve its flagged controls, then set draftReview.approved to true before rendering.');
  }
  const workflow = validateWorkflow(input);
  const output = resolve(options.output || 'walkthrough.mp4');
  if (!output.endsWith('.mp4')) throw new Error('Output must end with .mp4');
  const captionOutput = output.slice(0, -4) + '.srt';
  await mkdir(dirname(output), { recursive: true });
  // Exclusive reservations protect existing files and concurrent runs.
  await writeFile(output, '', { flag: 'wx', mode: 0o600 });
  try { await writeFile(captionOutput, '', { flag: 'wx', mode: 0o600 }); }
  catch (error) { await unlink(output); throw error; }
  let temporary, browser, complete = false, state;
  const stopBrowser = () => { void browser?.close().catch(() => {}); };
  options.signal?.addEventListener('abort', stopBrowser, { once: true });
  try {
    if (options.workDir) {
      temporary = resolve(options.workDir);
      const identity = await renderIdentity(workflow);
      if (options.resume) state = await readRenderState(temporary, identity, workflow);
      else {
        await mkdir(dirname(temporary), { recursive: true });
        await mkdir(temporary);
        state = { version: 1, identity, completed: [] };
        await writeFile(`${temporary}/progress.json`, JSON.stringify(state, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
      }
    } else temporary = await mkdtemp(resolve(options.tempRoot || tmpdir(), 're-omed-'));
    options.signal?.throwIfAborted();
    let page;
    if (workflow.source === 'browser') {
      browser = await chromium.launch({ headless: !options.headed });
      const context = await browser.newContext({ viewport: workflow.viewport,
        ...(options.storageState ? { storageState: options.storageState } : {}) });
      page = await context.newPage();
      page.setDefaultTimeout(options.timeout ?? 15000);
      await page.goto(workflow.url, { waitUntil: 'domcontentloaded' });
    }
    const segments = state?.completed.map(({ duration, narration }) => ({ duration, narration })) || [];
    for (const [index, step] of workflow.steps.entries()) {
      options.signal?.throwIfAborted();
      options.onProgress?.({ step: index + 1, total: workflow.steps.length });
      try {
        if (index < segments.length) {
          if (page) await captureStep(page, step, workflow, undefined, { replay: true, signal: options.signal });
          continue;
        }
        let focus;
        if (workflow.source === 'images') {
          await prepareImage(step.file, `${temporary}/${index}.png`, workflow.viewport, step.region, options.signal);
          if (step.region) focus = {
            x: (step.region.x + step.region.width / 2) / workflow.viewport.width,
            y: (step.region.y + step.region.height / 2) / workflow.viewport.height,
          };
        } else {
          const point = await captureStep(page, step, workflow, `${temporary}/${index}.png`, { signal: options.signal });
          if (point) focus = { x: point.x / workflow.viewport.width, y: point.y / workflow.viewport.height };
        }
        const seconds = await narrate(step.narration, `${temporary}/${index}.wav`, { ...workflow, signal: options.signal });
        // Quantize to the video frame rate so subtitle boundaries match clips.
        const duration = Math.ceil((seconds + 0.6) * 25) / 25;
        const segment = { duration, narration: step.narration };
        await renderSegment(temporary, index, duration, focus, workflow.viewport, step.chapter, options.signal);
        options.signal?.throwIfAborted();
        if (state) await saveRenderState(temporary, state, index, segment);
        segments.push(segment);
        await rm(`${temporary}/${index}.png`);
        await rm(`${temporary}/${index}.wav`);
      } catch (error) {
        if (options.signal?.aborted) throw options.signal.reason;
        throw redactError(new Error(`Step ${index + 1} (${step.action}) failed: ${error.message}`, { cause: error }));
      }
    }
    options.signal?.throwIfAborted();
    await writeFile(`${temporary}/captions.srt`, subtitles(segments));
    await stitch(temporary, segments.length, `${temporary}/result.mp4`, options.signal);
    options.signal?.throwIfAborted();
    await copyFile(`${temporary}/result.mp4`, output);
    await copyFile(`${temporary}/captions.srt`, captionOutput);
    options.signal?.throwIfAborted();
    complete = true;
    return { video: output, subtitles: captionOutput, steps: segments.length,
      duration: segments.reduce((sum, s) => sum + s.duration, 0) };
  } catch (error) {
    throw redactError(error);
  } finally {
    options.signal?.removeEventListener('abort', stopBrowser);
    try { await browser?.close(); }
    finally {
      if (temporary && (complete || !options.workDir)) await rm(temporary, { recursive: true, force: true });
      if (!complete) await Promise.all([rm(output, { force: true }), rm(captionOutput, { force: true })]);
    }
  }
}

/** Compose a filled brief and render it with the same local engine. */
export async function createVideoFromBrief(brief, options = {}) {
  const { composeWorkflow } = await import('./compose.js');
  return createVideo(composeWorkflow(brief), options);
}
