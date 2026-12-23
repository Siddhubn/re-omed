function assTime(value) {
  const [hours, minutes, seconds, millis] = value.split(/[:,]/).map(Number);
  const centiseconds = Math.round(((hours * 3600 + minutes * 60 + seconds) * 1000 + millis) / 10);
  const pad = n => String(n).padStart(2, '0');
  return `${Math.floor(centiseconds / 360000)}:${pad(Math.floor(centiseconds / 6000) % 60)}:${pad(Math.floor(centiseconds / 100) % 60)}.${pad(centiseconds % 100)}`;
}

export function makeAss(srt) {
  const events = srt.trim().split(/\r?\n\r?\n/).map(block => {
    const [, timing, ...lines] = block.split(/\r?\n/);
    const [start, end] = timing.split(' --> ');
    const text = lines.join('\\N').replace(/[{}]/g, '');
    return `Dialogue: 0,${assTime(start)},${assTime(end)},Caption,,0,0,0,,${text}`;
  });
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1600
PlayResY: 900
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Arial,30,&H00FFFFFF,&H00FFFFFF,&H003A2912,&H003A2912,0,0,0,0,100,100,0,0,3,8,0,2,100,100,42,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
` + events.join('\n') + '\n';
}

