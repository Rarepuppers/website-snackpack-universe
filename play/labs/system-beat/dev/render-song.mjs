// Renders the placeholder track from music.js to assets/w1e1.m4a.
// Rendering live in the browser took about 20 s, so the page loads this file instead.
//   npm i --prefix <scratch> node-web-audio-api
//   WEB_AUDIO_MODULE=<scratch>/node_modules/node-web-audio-api/index.js node play/labs/system-beat/dev/render-song.mjs
// Needs ffmpeg on PATH.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const mod = process.env.WEB_AUDIO_MODULE;
const wa = await import(mod ? pathToFileURL(mod).href : 'node-web-audio-api');
globalThis.OfflineAudioContext = wa.OfflineAudioContext;

const chart = createRequire(import.meta.url)(join(root, 'chart.js'));
const { renderSong } = await import(pathToFileURL(join(root, 'music.js')).href);
const t0 = Date.now();
const buf = await renderSong(chart, 44100);
console.log(`rendered ${buf.duration.toFixed(1)} s in ${Date.now() - t0} ms`);

// 16-bit WAV, then AAC (plays in Chrome, Safari and Android WebView).
const ch = [buf.getChannelData(0), buf.getChannelData(1)];
const n = ch[0].length, data = Buffer.alloc(44 + n * 4);
data.write('RIFF', 0); data.writeUInt32LE(36 + n * 4, 4); data.write('WAVEfmt ', 8);
data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(44100, 24);
data.writeUInt32LE(44100 * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 4, 40);
let peak = 0;
for (let i = 0; i < n; i++) for (const c of ch) peak = Math.max(peak, Math.abs(c[i]));
const gain = peak > 0.98 ? 0.98 / peak : 1;
for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
  const v = Math.max(-1, Math.min(1, ch[k][i] * gain));
  data.writeInt16LE(Math.round(v * 32767), 44 + i * 4 + k * 2);
}
mkdirSync(join(root, 'assets'), { recursive: true });
const wav = join(root, 'assets', 'w1e1.wav'), out = join(root, 'assets', 'w1e1.m4a');
writeFileSync(wav, data);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '160k', out]);
rmSync(wav);
console.log(`peak ${peak.toFixed(3)}, wrote ${out}`);
