const fs = require('fs');

function resolveFfmpegPath() {
  const candidates = [];
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  try {
    candidates.push(require('@ffmpeg-installer/ffmpeg').path);
  } catch {}
  try {
    candidates.push(require('ffmpeg-static'));
  } catch {}

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate && fs.existsSync(candidate)) return candidate;
  }
  return 'ffmpeg';
}

module.exports = { resolveFfmpegPath };
