// Procedural foley, weather and original music. Start only on a player gesture.
let fx, ambience, melody;
let mix = {};
export function natureLevel(state) {
  return state.noAmbience ? "Off" : state.nature === "Soft" ? "Soft" : "Normal";
}
export function settings(state) {
  mix = {fx: !state.noEffects, ambience: {Off:0,Soft:.25,Normal:1}[natureLevel(state)], music: !state.noMusic};
  if(!ctx) return;
  for(const [bus,enabled] of [[fx,mix.fx],[ambience,mix.ambience],[melody,mix.music]])
    bus.gain.setTargetAtTime(Number(enabled),ctx.currentTime,bus===ambience ? .045 : .018);
}
let ctx = null, master = null, noise = null, pourGain = null, pourFilter = null, rainGain = null;
export let muted = false;

function boot() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
  function channel(enabled) {
    const bus=ctx.createGain();
    bus.gain.value=Number(enabled ?? true);
    bus.connect(master);
    return bus;
  }
  fx=channel(mix.fx); ambience=channel(mix.ambience); melody=channel(mix.music);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2; }
  // pour loop
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  pourFilter = ctx.createBiquadFilter(); pourFilter.type = "bandpass"; pourFilter.Q.value = 0.8;
  pourGain = ctx.createGain(); pourGain.gain.value = 0;
  src.connect(pourFilter).connect(pourGain).connect(fx); src.start();
  // rain loop
  const rs = ctx.createBufferSource(); rs.buffer = noise; rs.loop = true; rs.playbackRate.value = 0.7;
  const rf = ctx.createBiquadFilter(); rf.type = "lowpass"; rf.frequency.value = 1400;
  rainGain = ctx.createGain(); rainGain.gain.value = 0;
  rs.connect(rf).connect(rainGain).connect(ambience); rs.start();
  return true;
}
export function unlock() { if (boot() && ctx.state === "suspended") ctx.resume(); }
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.7; }

export function snip(){if(ctx){tick(4200,.055,.23);tick(1820,.085,.14);}}
export function inspect(){if(ctx)tone(1450,.17,.052,"sine",.76);}
const POUR = { gravel:[2100,.29],charcoal:[870,.26],duff:[1600,.13],volcanic:[940,.32],peat:[420,.24],compost:[740,.27], mud:[350,.41], clay:[1180,.28], sand: [3200, 0.22], pebbles: [1800, 0.3], soil: [700, 0.32], moss: [1400, 0.12], smooth: [900, 0.1], scoop: [600, 0.2] };
export function pour(m, on) {
  if (!ctx) return;
  const [f, g] = POUR[m] || POUR.sand, t = ctx.currentTime;
  pourFilter.frequency.setTargetAtTime(f, t, 0.03);
  pourGain.gain.setTargetAtTime(on ? g : 0, t, on ? 0.05 : 0.12);
  if (on && (m === "pebbles"||m==="gravel") && Math.random() < 0.5) tick(2200 + Math.random() * 1800, 0.05, 0.03);
}
export function rain(level) { if (ctx) rainGain.gain.setTargetAtTime(level * 0.18, ctx.currentTime, 0.4); }

function tone(freq, dur, gain, type = "sine", slide = 1, bus = fx) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function tick(freq, dur, gain) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 2;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(fx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
export function place(kind) {
  if (!ctx) return;
  switch (kind) {
    case "wood": tone(170, 0.12, 0.35, "sine", 0.7); tick(900, 0.05, 0.2); break;
    case "ceramic": tone(1900, 0.18, 0.08); tone(2870, 0.12, 0.05); break;
    case "glass": tone(2600, 0.3, 0.06); tone(3900, 0.2, 0.03); break;
    case "stone": tone(120, 0.1, 0.3, "triangle", 0.6); tick(1500, 0.05, 0.2); break;
    case "leaf": tick(4200, 0.12, 0.18); tick(2500, 0.08, 0.1); break;
    case "frog": tone(260, 0.09, 0.15, "square", 1.4); setTimeout(() => ctx && tone(220, 0.12, 0.12, "square", 1.5), 110); break;
    default: tick(800, 0.08, 0.2); tone(200, 0.08, 0.12, "sine", 0.8);
  }
}
export function click() { if (ctx) { tick(3000, 0.03, 0.25); tone(1200, 0.04, 0.05); } }
export function chime() { if (ctx) { tone(880, 0.6, 0.06); setTimeout(() => ctx && tone(1320, 0.7, 0.05), 90); } }
export function pop() { if (ctx) tone(600, 0.08, 0.1, "sine", 1.8); }

// A hand-sequenced music box. Only schedule the next note while visible.
let beat = 0, until = 0;
const tunes = [
  [0,4,7,12,11,7,4,2,0,4,9,12,16,12,9,4],
  [0,7,14,16,12,9,7,4,2,9,14,11,9,7,4,2],
  [0,3,7,10,14,12,10,7,5,8,12,15,12,10,7,3],
  [0,7,4,9,7,12,11,7,5,9,7,14,12,9,7,4],
  [0,7,12,14,15,14,10,7,3,10,14,19,15,12,7,5],
  [0,2,7,9,14,12,9,7,4,7,14,16,12,7,4,2],
  [0,3,7,8,12,8,7,3,5,7,10,15,12,10,7,3],
  [0,7,11,14,16,19,16,14,9,12,16,14,11,7,4,7],
];
let nextCall=4;
export function nature(dt,night,wet){
  if(!ctx || !mix.ambience || muted || document.hidden || (nextCall-=dt)>0) return;
  nextCall=6+Math.random()*10;
  if(wet) tone(590+Math.random()*80,.20,.026,"sine",1.55,ambience);
  else if(night) tone(2630,.12,.009,"sine",.91,ambience);
  else tone(1360,.26,.013,"sine",1.33,ambience);
}

export function record(dt, playing, mood, home=0) {
  if (!ctx || !mix.music || !playing || muted || document.hidden) { until=0; return; }
  if ((until-=dt)>0) return;
  until=[.46,.54,.66,.61][mood];
  const tune=tunes[home]||tunes[1];
  const root=[294,262,220,247][mood];
  if (!(beat%4)) tone(root/2,1.35,.058,"sine",1,melody);
  tone(root*2**(tune[beat]/12),1.1,.06,"sine",1,melody);
  beat=(beat+1)%tune.length;
}
