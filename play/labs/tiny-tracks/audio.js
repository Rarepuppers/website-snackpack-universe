// Tiny Tracks sound: everything synthesised with Web Audio for phase 0.
// Recorded wooden knocks, bells and a marimba score replace these later.
let ctx = null, master = null, enabled = true, noiseBuf = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(on) { enabled = on; }
export function isEnabled() { return enabled; }

function env(g, t, a, peak, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
}
function tone(freq, t, dur, peak, type, dest) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  env(g, t, 0.004, peak, dur);
  o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function noise(t, dur, peak, freq, q, type) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
  const g = ctx.createGain(); env(g, t, 0.003, peak, dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  return f;
}
function ok() { return enabled && ensure() && ctx.state === 'running'; }

// Wooden clack when a piece snaps in.
export function clack(pitch) {
  if (!ok()) return; const t = ctx.currentTime, p = pitch || 1;
  tone(620 * p, t, 0.07, 0.35, 'triangle'); tone(1240 * p, t, 0.03, 0.12, 'sine');
  noise(t, 0.04, 0.4, 2400 * p, 3);
}
export function lift() { if (!ok()) return; const t = ctx.currentTime; tone(520, t, 0.06, 0.2, 'triangle'); noise(t, 0.03, 0.2, 1800, 2); }
export function tick() { if (!ok()) return; tone(1500, ctx.currentTime, 0.03, 0.08, 'sine'); }
// Ship's bell for the Go lever.
export function bell() {
  if (!ok()) return; const t = ctx.currentTime;
  [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(660 * m, t, 1.6 / (i + 1), 0.22 / (i + 1), 'sine'));
}
// One steam chuff; the app calls this at a rate tied to speed.
export function chuff(speed) {
  if (!ok()) return; const t = ctx.currentTime;
  noise(t, 0.09, 0.16 + speed * 0.04, 700 + speed * 260, 0.8, 'bandpass');
}
export function splash() {
  if (!ok()) return; const t = ctx.currentTime;
  const f = noise(t, 0.45, 0.35, 1800, 0.7, 'lowpass');
  f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.4);
  tone(240, t, 0.15, 0.12, 'sine');
}
export function bump() { if (!ok()) return; const t = ctx.currentTime; tone(180, t, 0.08, 0.2, 'triangle'); noise(t, 0.05, 0.15, 900, 2); }
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
function marimba(f, t, peak) { tone(f, t, 0.5, peak, 'sine'); tone(f * 4, t, 0.08, peak * 0.25, 'sine'); }
export function win(stars) {
  if (!ok()) return; const t = ctx.currentTime;
  [0, 2, 4, 5].forEach((n, i) => marimba(SCALE[n], t + i * 0.11, 0.3));
  for (let s = 0; s < stars; s++) marimba(SCALE[5] * (1 + s * 0.12), t + 0.6 + s * 0.22, 0.25);
  tone(1320, t + 0.05, 0.4, 0.06, 'sine');
}
export function fail() {
  if (!ok()) return; const t = ctx.currentTime;
  [4, 2, 0].forEach((n, i) => marimba(SCALE[n] / 2, t + i * 0.14, 0.25));
}
export function whistle() {
  if (!ok()) return; const t = ctx.currentTime;
  const o = tone(1180, t, 0.5, 0.12, 'square'); o.frequency.linearRampToValueAtTime(1240, t + 0.3);
  noise(t, 0.4, 0.08, 3000, 4);
}
