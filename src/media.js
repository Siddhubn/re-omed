import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import ESpeakNg from 'espeak-ng';
import bundledFFmpeg from 'ffmpeg-static';
import { neuralNarrate } from './speech.js';

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    options.signal?.throwIfAborted();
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
export async function narrate(text, destination, { voice, speed, speechEngine = 'kokoro', signal }) {
  signal?.throwIfAborted();
  if (speechEngine === 'kokoro') return neuralNarrate(text, destination, { voice, speed, signal });
  if (speechEngine !== 'espeak') throw new Error('Unknown speech engine: ' + speechEngine);
  const engine = await ESpeakNg({
    arguments: ['-v', voice, '-s', String(speed), '-w', 'speech.wav', '--', text],
    print: () => {}, printErr: () => {},
  });
  const wav = Buffer.from(engine.FS.readFile('speech.wav'));
  signal?.throwIfAborted();
  await writeFile(destination, wav);
  return wavDuration(wav);
}

export function ffmpegPath() {
  const path = process.env.RE_OMED_FFMPEG || bundledFFmpeg;
  if (!path) throw new Error('No bundled FFmpeg for this platform. Set RE_OMED_FFMPEG to a compatible executable.');
  return path;
}

export async function renderSegment(directory, index, duration, focus, viewport = { width: 1280, height: 720 }, chapter, signal) {
  const videoFilter = focus
    ? `zoompan=z='min(zoom+0.0008,1.10)':x='(iw-iw/zoom)*${focus.x}':y='(ih-ih/zoom)*${focus.y}':d=1:s=${viewport.width}x${viewport.height}:fps=25,drawbox=x='(iw-18)/2+(${focus.x}*iw-(iw-18)/2)*min(t/0.45\\,1)':y='(ih-18)/2+(${focus.y}*ih-(ih-18)/2)*min(t/0.45\\,1)':w=18:h=18:color=white@0.95:t=fill,drawbox=x='(iw-26)/2+(${focus.x}*iw-(iw-26)/2)*min(t/0.45\\,1)':y='(ih-26)/2+(${focus.y}*ih-(ih-26)/2)*min(t/0.45\\,1)':w=26:h=26:color=0xf43f5e@0.95:t=3`
    : 'null';
  if (chapter) {
    const safe = chapter.replace(/[{}\\]/g, '').replace(/[\r\n]/g, ' ');
    await writeFile(`${directory}/${index}-chapter.ass`, `[Script Info]\nScriptType: v4.00+\nPlayResX: ${viewport.width}\nPlayResY: ${viewport.height}\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Title,Arial,${Math.max(28, Math.round(viewport.height / 16))},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,32,32,0,1\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:00.00,0:00:02.00,Title,,0,0,0,,${safe}\n`);
  }
  const chapterFilter = chapter ? `,drawbox=x=0:y=0:w=iw:h=ih:color=0x101820:t=fill:enable='lt(t\\,2)',ass=${index}-chapter.ass` : '';
  await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y',
    '-loop', '1', '-framerate', '25', '-i', `${index}.png`, '-i', `${index}.wav`,
    '-t', String(duration), '-vf', `${videoFilter}${chapterFilter},pad=ceil(iw/2)*2:ceil(ih/2)*2`,
    '-af', 'apad', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '44100', '-ac', '1',
    `${index}.mp4`], { cwd: directory, signal });
}

export async function stitch(directory, count, output, signal) {
  await writeFile(`${directory}/clips.txt`, Array.from({ length: count }, (_, i) => `file '${i}.mp4'`).join('\n'));
  await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '1', '-i', 'clips.txt', '-i', 'captions.srt',
    '-map', '0:v', '-map', '0:a', '-map', '1:0', '-c:v', 'copy', '-c:a', 'copy',
    '-c:s', 'mov_text', '-disposition:s:0', 'default', '-metadata:s:s:0', 'title=Walkthrough captions',
    '-movflags', '+faststart', output], { cwd: directory, signal });
}

// Normalize user-provided screenshots without changing the original files.
export async function prepareImage(file, destination, viewport, region, signal) {
  const { resolve } = await import('node:path');
  const filters = [
    `scale=${viewport.width}:${viewport.height}:force_original_aspect_ratio=decrease`,
    `pad=${viewport.width}:${viewport.height}:(ow-iw)/2:(oh-ih)/2:color=black`,
    'setsar=1',
  ];
  if (region) filters.push(`drawbox=x=${region.x}:y=${region.y}:w=${region.width}:h=${region.height}:color=0xf43f5e:t=4`);
  await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', resolve(file),
    '-vf', filters.join(','), '-frames:v', '1', destination], { signal });
}
