import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import ESpeakNg from 'espeak-ng';
import bundledFFmpeg from 'ffmpeg-static';

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ['ignore', 'ignore', 'pipe'] });
    let error = '';
    child.stderr.on('data', data => { error = (error + data).slice(-6000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}: ${error}`)));
  });
}

export function wavDuration(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Speech engine did not produce WAV audio');
  let byteRate, length;
  for (let offset = 12; offset + 8 <= buffer.length;) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === 'fmt ' && size >= 16) byteRate = buffer.readUInt32LE(offset + 16);
    if (id === 'data') { length = Math.min(size, buffer.length - offset - 8); break; }
    offset += 8 + size + (size % 2);
  }
  if (!byteRate || !length) throw new Error('Speech engine produced empty audio');
  return length / byteRate;
}

// Each invocation owns its virtual filesystem; no native speech installation needed.
export async function narrate(text, destination, { voice, speed }) {
  const engine = await ESpeakNg({
    arguments: ['-v', voice, '-s', String(speed), '-w', 'speech.wav', '--', text],
    print: () => {}, printErr: () => {},
  });
  const wav = Buffer.from(engine.FS.readFile('speech.wav'));
  await writeFile(destination, wav);
  return wavDuration(wav);
}

export function ffmpegPath() {
  const path = process.env.RE_OMED_FFMPEG || bundledFFmpeg;
  if (!path) throw new Error('No bundled FFmpeg for this platform. Set RE_OMED_FFMPEG to a compatible executable.');
  return path;
}

export async function renderSegment(directory, index, duration) {
  await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y',
    '-loop', '1', '-framerate', '25', '-i', `${index}.png`, '-i', `${index}.wav`,
    '-t', String(duration), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    '-af', 'apad', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '44100', '-ac', '1',
    `${index}.mp4`], { cwd: directory });
}

export async function stitch(directory, count, output) {
  await writeFile(`${directory}/clips.txt`, Array.from({ length: count }, (_, i) => `file '${i}.mp4'`).join('\n'));
  await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '1', '-i', 'clips.txt', '-i', 'captions.srt',
    '-map', '0:v', '-map', '0:a', '-map', '1:0', '-c:v', 'copy', '-c:a', 'copy',
    '-c:s', 'mov_text', '-disposition:s:0', 'default', '-metadata:s:s:0', 'title=Walkthrough captions',
    '-movflags', '+faststart', output], { cwd: directory });
}
