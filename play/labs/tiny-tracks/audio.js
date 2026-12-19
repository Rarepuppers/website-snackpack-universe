// Original Tiny Tracks sample bank with gesture-gated Web Audio fallback.
let ctx = null, master = null, enabled = true, noiseBuf = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch { return null; }
  master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  return ctx;
}
// The app injects only this region's music, keyed by the same names as the lab.
// Keep the sample bank silent until a gesture. A failed decode is local to a cue.
const buffers = new Map(), wheels = new Map(), counts = new Map(), last = new Map();
const effects = ['lever','whistle','chuff','bridge','roll','creak','spill','crack','splash','bump','win','fail','star',
  ...['place','turn','lift'].flatMap(k => [0,1,2].map(n => k+n))];
let effectsRequested = false, scoreRequested = false, musicOn = true, running = false, held = false;
let score = null, gesture = false, background = false;
const active = () => enabled && !background && !document.hidden;

async function decode(name) {
  const path = 'assets/audio/'+name+'.ogg';
  try {
    const response = await fetch(window.resources?.[path] || path);
    if (!response.ok) return;
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    buffers.set(name,buffer);
    return buffer;
  } catch { /* Missing or unsupported sample. Retain the local synth. */ }
}
function voice(buffer, gain, rate=1, start=ctx.currentTime, length=0) {
  const node = ctx.createBufferSource(), level = ctx.createGain();
  node.buffer = buffer;
  node.playbackRate.value = rate;
  level.gain.value = gain;
  if (length) {
    node.loop = true;
    node.loopEnd = Math.min(length,buffer.duration);
  }
  node.connect(level); level.connect(master); node.start(start);
  return {node,level};
}
function fade(track, gain, time=.05) {
  if (!track || track.target===gain) return;
  track.target=gain;
  track.level.gain.setTargetAtTime(gain,ctx.currentTime,time);
}
function mix() {
  if (!ctx) return;
  master.gain.setTargetAtTime(active() ? .55 : 0,ctx.currentTime,.012);
  const run = running && !held;
  if (score) {
    fade(score[0],musicOn && (!run || !score[1]) ? .34 : 0,.095);
    fade(score[1],musicOn && run ? .34 : 0,.095);
  }
  if (!run || !active()) stopWheels();
}
async function music() {
  if (scoreRequested || !musicOn || !active()) return;
  scoreRequested=true;
  const region=window.TT_LEVELS[0].id.split('-')[0];
  const [base,run]=await Promise.all(['build','run'].map(k=>decode(region+'-'+k)));
  if (!base && !run) return;
  // Both arrangements start on the same sample, even if the train is standing.
  const when=ctx.currentTime+.05;
  const seconds=Math.min(base?.duration ?? Infinity,run?.duration ?? Infinity);
  const loop=b=>voice(b,0,1,when,seconds);
  score=[loop(base || run),base && run ? loop(run) : null];
  mix();
}
function wake() {
  if (!gesture || !active() || !ensure()) return;
  if (ctx.state!=='running') ctx.resume().catch(()=>{});
  if (!effectsRequested) {
    effectsRequested=true;
    for (const name of effects) void decode(name);
  }
  void music();
  mix();
}
export function unlock() { gesture=true; wake(); }
export function setEnabled(on) {
  enabled=!!on;
  mix();
  if (enabled) wake();
}
export function setMusic(on) { musicOn=on; mix(); if (on) wake(); }
export function setRunning(on) { running=on; mix(); }
export function hold(on) { held=on; mix(); }
export function suspend(on) {
  background=on;
  visibility();
}
function visibility() {
  mix();
  if (background || document.hidden) {
    if (ctx) ctx.suspend().catch(()=>{});
  } else wake();
}
document.addEventListener('visibilitychange',visibility);
window.addEventListener('pagehide',()=>suspend(true));
window.addEventListener('pageshow',()=>suspend(false));

function hit(name, gain=.75, rate=1, cooldown=.04) {
  const buffer=buffers.get(name);
  if (!buffer || !ok()) return false;
  const now=ctx.currentTime;
  if (now-(last.get(name) ?? -1)<cooldown) return true;
  last.set(name,now);
  voice(buffer,gain,rate);
  return true;
}
function wood(kind) {
  const n=counts.get(kind) || 0;
  counts.set(kind,(n+1)%3);
  return hit(kind+n);
}
function stopWheels() {
  for (const track of wheels.values()) {
    fade(track,0,.018);
    track.node.stop(ctx.currentTime+.095);
  }
  wheels.clear();
}
export function motion(speed, bridge, airborne, stressed) {
  if (!running || held || !ok()) return;
  if (stressed && !hit('creak',.57,1,.82) && ctx.currentTime-(last.get('strain') ?? -1)>.82) {
    last.set('strain',ctx.currentTime);
    tone(325,ctx.currentTime,.13,.08,'triangle');
  }
  const rate=Math.min(2.15,Math.max(.43,speed/1.5));
  for (const name of ['chuff','roll','bridge']) {
    if (!buffers.has(name)) continue;
    if (!wheels.has(name)) wheels.set(name,voice(buffers.get(name),0,rate,ctx.currentTime,1.12));
    const track=wheels.get(name);
    if (Math.abs((track.rate ?? 0)-rate)>.015) {
      track.rate=rate;
      track.node.playbackRate.setTargetAtTime(rate,ctx.currentTime,.04);
    }
    const surface=bridge && buffers.has('bridge') ? 'bridge' : 'roll';
    const audible=name==='chuff' || (!airborne && name===surface);
    fade(track,audible && speed>.05 ? (name==='chuff' ? .43 : .61) : 0,.027);
  }
}
export function spill(brittle) {
  if (!ok() || hit(brittle?'crack':'spill',.74,1,.16)) return;
  noise(ctx.currentTime,.17,.27,brittle?2200:1150,1);
}
export function stamp(index) {
  if (!ok() || hit('star',.68,1+index*.065)) return;
  marimba(695+index*72,ctx.currentTime,.14);
}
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
function ok() { return active() && ctx && ctx.state === 'running'; }

// Wooden clack when a piece snaps in.
export function clack(pitch) {
  if (!ok() || (pitch===1 ? wood('place') : hit('place0',.6,pitch || 1))) return; const t = ctx.currentTime, p = pitch || 1;
  tone(620 * p, t, 0.07, 0.35, 'triangle'); tone(1240 * p, t, 0.03, 0.12, 'sine');
  noise(t, 0.04, 0.4, 2400 * p, 3);
}
export function turn() { if (ok() && !wood('turn')) clack(.85); }
export function lift() { if (!ok() || wood('lift')) return; const t = ctx.currentTime; tone(520, t, 0.06, 0.2, 'triangle'); noise(t, 0.03, 0.2, 1800, 2); }
export function tick() { if (!ok()) return; tone(1500, ctx.currentTime, 0.03, 0.08, 'sine'); }
// Ship's bell for the Go lever.
export function bell() {
  if (!ok() || hit('lever')) return; const t = ctx.currentTime;
  [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(660 * m, t, 1.6 / (i + 1), 0.22 / (i + 1), 'sine'));
}
// One steam chuff; the app calls this at a rate tied to speed.
export function chuff(speed) {
  if (!ok() || buffers.has('chuff')) return; const t = ctx.currentTime;
  noise(t, 0.09, 0.16 + speed * 0.04, 700 + speed * 260, 0.8, 'bandpass');
}
export function splash() {
  if (!ok() || hit('splash',.75,1,.15)) return; const t = ctx.currentTime;
  const f = noise(t, 0.45, 0.35, 1800, 0.7, 'lowpass');
  f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.4);
  tone(240, t, 0.15, 0.12, 'sine');
}
export function bump() { if (!ok() || hit('bump',.61,1,.1)) return; const t = ctx.currentTime; tone(180, t, 0.08, 0.2, 'triangle'); noise(t, 0.05, 0.15, 900, 2); }
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
function marimba(f, t, peak) { tone(f, t, 0.5, peak, 'sine'); tone(f * 4, t, 0.08, peak * 0.25, 'sine'); }
export function win() {
  if (!ok() || hit('win')) return; const t = ctx.currentTime;
  [0, 2, 4, 5].forEach((n, i) => marimba(SCALE[n], t + i * 0.11, 0.3));
  tone(1320, t + 0.05, 0.4, 0.06, 'sine');
}
export function fail() {
  if (!ok() || hit('fail')) return; const t = ctx.currentTime;
  [4, 2, 0].forEach((n, i) => marimba(SCALE[n] / 2, t + i * 0.14, 0.25));
}
export function whistle() {
  if (!ok() || hit('whistle',.58)) return; const t = ctx.currentTime;
  const o = tone(580, t, 0.5, 0.12, 'sine'); o.frequency.linearRampToValueAtTime(620, t + 0.3);
  noise(t, 0.4, 0.08, 3000, 4);
}
