import { chromium } from 'playwright';
import { mkdtemp, rm, mkdir, writeFile, copyFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { validateWorkflow, subtitles } from './workflow.js';
import { captureStep } from './capture.js';
import { narrate, prepareImage, renderSegment, stitch } from './media.js';
export { validateWorkflow } from './workflow.js';
export { composeWorkflow } from './compose.js';

/** Create an MP4 and SRT. Actions run against the real application. */
export async function createVideo(input, options = {}) {
  const workflow = validateWorkflow(input);
  const output = resolve(options.output || 'walkthrough.mp4');
  if (!output.endsWith('.mp4')) throw new Error('Output must end with .mp4');
  const captionOutput = output.slice(0, -4) + '.srt';
  await mkdir(dirname(output), { recursive: true });
  // Exclusive reservations protect existing files and concurrent runs.
  await writeFile(output, '', { flag: 'wx', mode: 0o600 });
  try { await writeFile(captionOutput, '', { flag: 'wx', mode: 0o600 }); }
  catch (error) { await unlink(output); throw error; }
  let temporary, browser, complete = false;
  try {
    temporary = await mkdtemp(resolve(options.tempRoot || tmpdir(), 're-omed-'));
    let page;
    if (workflow.source === 'browser') {
      browser = await chromium.launch({ headless: !options.headed });
      const context = await browser.newContext({ viewport: workflow.viewport,
        ...(options.storageState ? { storageState: options.storageState } : {}) });
      page = await context.newPage();
      page.setDefaultTimeout(options.timeout ?? 15000);
      await page.goto(workflow.url, { waitUntil: 'domcontentloaded' });
    }
    const segments = [];
    for (const [index, step] of workflow.steps.entries()) {
      options.onProgress?.({ step: index + 1, total: workflow.steps.length });
      try {
        let focus;
        if (workflow.source === 'images') {
          await prepareImage(step.file, `${temporary}/${index}.png`, workflow.viewport, step.region);
          if (step.region) focus = {
            x: (step.region.x + step.region.width / 2) / workflow.viewport.width,
            y: (step.region.y + step.region.height / 2) / workflow.viewport.height,
          };
        } else {
          const point = await captureStep(page, step, workflow, `${temporary}/${index}.png`);
          if (point) focus = { x: point.x / workflow.viewport.width, y: point.y / workflow.viewport.height };
        }
        const seconds = await narrate(step.narration, `${temporary}/${index}.wav`, workflow);
        // Quantize to the video frame rate so subtitle boundaries match clips.
        const duration = Math.ceil((seconds + 0.6) * 25) / 25;
        segments.push({ duration, narration: step.narration });
        await renderSegment(temporary, index, duration, focus, workflow.viewport, step.chapter);
        await rm(`${temporary}/${index}.png`);
        await rm(`${temporary}/${index}.wav`);
      } catch (error) { throw new Error(`Step ${index + 1} (${step.action}) failed: ${error.message}`, { cause: error }); }
    }
    await writeFile(`${temporary}/captions.srt`, subtitles(segments));
    await stitch(temporary, segments.length, `${temporary}/result.mp4`);
    await copyFile(`${temporary}/result.mp4`, output);
    await copyFile(`${temporary}/captions.srt`, captionOutput);
    complete = true;
    return { video: output, subtitles: captionOutput, steps: segments.length,
      duration: segments.reduce((sum, s) => sum + s.duration, 0) };
  } finally {
    try { await browser?.close(); }
    finally {
      if (temporary) await rm(temporary, { recursive: true, force: true });
      if (!complete) await Promise.all([rm(output, { force: true }), rm(captionOutput, { force: true })]);
    }
  }
}

/** Compose a filled brief and render it with the same local engine. */
export async function createVideoFromBrief(brief, options = {}) {
  const { composeWorkflow } = await import('./compose.js');
  return createVideo(composeWorkflow(brief), options);
}
