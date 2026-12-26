import { readFile, writeFile, mkdtemp, rm, mkdir, copyFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createVideo, validateWorkflow } from '../../src/index.js';
import { ffmpegPath, run } from '../../src/media.js';
import { makeAss } from './captions.mjs';

/** Recreate the featured demo, including captions visible in the picture. */
export async function renderExpenseDemo(output, options = {}) {
  const workflow = JSON.parse(await readFile(new URL('workflow.json', import.meta.url), 'utf8'));
  workflow.url = new URL('index.html', import.meta.url).href;
  output = resolve(output);
  if (!output.endsWith('.mp4')) throw new Error('Output must end in .mp4');
  const captions = output.slice(0, -4) + '.srt';
  validateWorkflow(workflow);
  for (const file of [output, captions]) {
    try { await access(file); throw new Error('Output already exists: ' + file); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  await mkdir(dirname(output), { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), 'ledgerflow-video-'));
  let videoCreated = false;
  try {
    const result = await createVideo(workflow, {
      output: join(temporary, 'raw.mp4'),
      headed: options.headed,
      onProgress: options.onProgress,
      signal: options.signal,
    });
    await writeFile(join(temporary, 'captions.ass'), makeAss(await readFile(result.subtitles, 'utf8')));
    await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y',
      '-i', 'raw.mp4', '-vf', 'ass=captions.ass', '-map', '0:v:0', '-map', '0:a:0',
      '-map', '0:s:0', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-c:s', 'copy', '-disposition:s:0', '0',
      '-movflags', '+faststart', 'finished.mp4'], { cwd: temporary, signal: options.signal });
    await copyFile(join(temporary, 'finished.mp4'), output, constants.COPYFILE_EXCL);
    videoCreated = true;
    await copyFile(result.subtitles, captions, constants.COPYFILE_EXCL);
    return { video: output, subtitles: captions, steps: result.steps, duration: result.duration };
  } catch (error) {
    if (videoCreated) await rm(output, { force: true });
    throw error;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const result = await renderExpenseDemo(process.argv[2] || 'artifacts/expense-approval.mp4', {
      onProgress: ({ step, total }) => console.log(`Rendering ${step}/${total}`),
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
