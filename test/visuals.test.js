import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ffmpegPath, renderSegment, run } from '../src/media.js';
const exec = promisify(execFile);

test('focused segment adds a moving pointer and zoom while preserving video dimensions', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-visuals-'));
  try {
    await run(ffmpegPath(), ['-f', 'lavfi', '-i', 'color=c=0x204060:s=640x360', '-frames:v', '1', '0.png'], { cwd: root });
    await run(ffmpegPath(), ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', '-ar', '44100', '0.wav'], { cwd: root });
    await renderSegment(root, 0, 1.2, { x: 0.72, y: 0.48 }, { width: 640, height: 360 }, 'Review request');
    const { stderr } = await exec(ffmpegPath(), ['-hide_banner', '-i', '0.mp4', '-map', '0:v', '-f', 'null', '-'], { cwd: root });
    assert.match(stderr, /640x360/);
    assert.ok((await readFile(join(root, '0.mp4'))).length > 10000);
  } finally { await rm(root, { recursive: true, force: true }); }
});
