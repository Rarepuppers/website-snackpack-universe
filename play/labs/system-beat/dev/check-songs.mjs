// Checks every song in songs/index.json: chart contract, pinned audio hash, size and length.
//   node play/labs/system-beat/dev/check-songs.mjs
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const E = require('../engine.js');
const MAX_BYTES = 2.2e6;
const TAIL = 2; // seconds of music after the Gate, so the hit can decay

const { songs } = JSON.parse(readFileSync(join(root, 'songs/index.json')));
let bad = 0;
const ids = new Set();
for (const s of songs) {
  const problems = [];
  if (ids.has(s.id)) problems.push('duplicate id');
  ids.add(s.id);
  if (!['live', 'draft'].includes(s.status)) problems.push(`status ${s.status} should be live or draft`);
  let chart = null;
  if (s.id === 'lab') chart = require('../chart.js');
  else if (!s.chart || !existsSync(join(root, s.chart))) problems.push(`chart file ${s.chart} not found`);
  else {
    chart = E.prepareChart(JSON.parse(readFileSync(join(root, s.chart))));
    if (chart.id !== s.id) problems.push(`chart id is ${chart.id}`);
    if (!chart.title || !chart.world) problems.push('chart needs a title and world');
  }
  if (chart) problems.push(...E.checkChart(chart));
  const audio = join(root, s.audio || '');
  if (!s.audio || !existsSync(audio)) problems.push(`audio file ${s.audio} not found`);
  else {
    const bytes = readFileSync(audio);
    if (bytes.length > MAX_BYTES) problems.push(`audio is ${(bytes.length / 1e6).toFixed(2)} MB, over ${MAX_BYTES / 1e6}`);
    const sha = createHash('sha256').update(bytes).digest('hex');
    if (s.id !== 'lab' && chart && chart.audioSha256 !== sha) problems.push(`audioSha256 should be ${sha}: re-check the chart by ear, then pin it`);
    const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio]);
    if (chart && p.status === 0) {
      const ev = E.buildEvents(chart), gate = ev[ev.length - 1].time, dur = Number(p.stdout);
      if (dur < gate + TAIL) problems.push(`audio ends ${(dur - gate).toFixed(2)} s after the Gate, needs ${TAIL}`);
    }
  }
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${s.id} (${s.status})`, chart && chart.notes ? JSON.stringify(E.chartStats(chart)) : '');
  for (const p of problems) console.log('     -', p);
  bad += problems.length ? 1 : 0;
}
process.exit(bad ? 1 : 0);
