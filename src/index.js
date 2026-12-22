import { chromium } from 'playwright';
import { mkdtemp, rm, mkdir, writeFile, copyFile, link, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { validateWorkflow, subtitles } from './workflow.js';
import { narrate, renderSegment, stitch } from './media.js';
export { validateWorkflow } from './workflow.js';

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
    browser = await chromium.launch({ headless: !options.headed });
    const context = await browser.newContext({ viewport: workflow.viewport,
      ...(options.storageState ? { storageState: options.storageState } : {}) });
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeout ?? 15000);
    await page.goto(workflow.url, { waitUntil: 'domcontentloaded' });
    const segments = [];
    for (const [index, step] of workflow.steps.entries()) {
      options.onProgress?.({ step: index + 1, total: workflow.steps.length });
      try {
        const target = step.selector ? page.locator(step.selector) : null;
        if (target) {
          await target.waitFor({ state: 'visible' });
          await target.scrollIntoViewIfNeeded();
          // Test actionability without performing the click before capture.
          if (step.action === 'click') await target.click({ trial: true });
        }
        if (step.action === 'wait') await page.waitForTimeout(step.ms);
        const box = target ? await target.boundingBox() : null;
        await page.evaluate(({ box }) => {
          const overlay = document.createElement('div');
          overlay.id = '__re_omed_highlight';
          if (box) {
            Object.assign(overlay.style, { position: 'fixed', left: `${box.x - 4}px`, top: `${box.y - 4}px`,
              width: `${box.width + 8}px`, height: `${box.height + 8}px`, border: '4px solid #f43f5e',
              borderRadius: '8px', boxSizing: 'border-box', zIndex: '2147483647', pointerEvents: 'none' });
            document.documentElement.append(overlay);
          }
        }, { box });
        await page.screenshot({ path: `${temporary}/${index}.png`, animations: 'disabled',
          mask: ['input[type=password]', ...workflow.mask].map(selector => page.locator(selector)) });
        await page.evaluate(() => document.getElementById('__re_omed_highlight')?.remove());
        if (step.action === 'click') await target.click();
        if (step.action === 'fill') {
          const value = step.value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name) => {
            if (process.env[name] === undefined) throw new Error(`Missing environment variable ${name}`);
            return process.env[name];
          });
          await target.fill(value);
        }
        if (step.action === 'select') await target.selectOption(step.value);
        if (step.action === 'press') await target.press(step.value);
        if (step.expect) await page.locator(step.expect).waitFor({ state: 'visible' });
        const seconds = await narrate(step.narration, `${temporary}/${index}.wav`, workflow);
        // Quantize to the video frame rate so subtitle boundaries match clips.
        const duration = Math.ceil((seconds + 0.6) * 25) / 25;
        segments.push({ duration, narration: step.narration });
        await renderSegment(temporary, index, duration);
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
