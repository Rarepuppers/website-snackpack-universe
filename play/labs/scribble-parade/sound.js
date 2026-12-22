// Web Audio mixes original AAC samples with short procedural UI tones.
// Keep generated tones available if a browser lacks an AAC decoder.
import { bytes } from "./assets.js";
const clips = new Map(), loading = new Map();
function prepare(name) {
  if (!ac || clips.has(name)) return;
  if (!loading.has(name)) loading.set(name, bytes("audio", name + ".m4a")
    .then(buffer => ac.decodeAudioData(buffer))
    .then(decoded => clips.set(name, decoded))
    .catch(() => null));
  return loading.get(name);
}
function sample(name, loop=false, level=1) {
  if (!ac || !clips.has(name)) { prepare(name); return null; }
  const source = ac.createBufferSource(), gain = ac.createGain();
  source.buffer = clips.get(name); source.loop = loop; gain.gain.value = level;
  source.connect(gain).connect(out); source.start();
  return { source, gain };
}
let track, requested, pen;
export async function score(name) {
  requested = name;
  track?.source.stop(); track = null;
  if (!name) return;
  await prepare(name);
  if (requested === name && !track) track = sample(name, true, .72);
}
export function voice(id, action) {
  if (!sample(id + "-" + action)) sfx[action]();
}
export function warmVoice(id) {
  if (id) for (const action of ["giggle","yip"]) prepare(id + "-" + action);
}
let ac, out, hiss, scratch, on = true;
try { on = localStorage.getItem("scribble-parade-sound") !== "0"; } catch {}
export const enabled = () => on;
export function toggle() { on = !on; try { localStorage.setItem("scribble-parade-sound", on ? "1" : "0"); } catch {} if (out) out.gain.value = on ? .55 : 0; return on; }
export function wake() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = on ? .55 : 0; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination);
    for (const id of ["fill","stick","tear","tada","camera","munch","marker","crayon","rubber"]) prepare(id);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== "running") ac.resume().catch(() => {});
}
function tone(f0, f1, len, { type = "sine", vol = .3, at = 0 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
function puff(len, freq, { vol = .3, at = 0, q = 1, type = "bandpass" } = {}) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + len);
}
const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
export const sfx = {
  tap: () => tone(620, 820, .07, { vol: .16 }),
  colour: i => tone(PENTA[i % 10], PENTA[i % 10] * 1.01, .22, { type: "triangle", vol: .22 }),
  fill: () => { tone(260, 760, .16, { vol: .34 }); puff(.1, 1800, { vol: .1, at: .05 }); },
  undo: () => tone(640, 300, .15, { vol: .22 }),
  sparkle: () => tone(1400 + Math.random() * 1500, 2600 + Math.random() * 900, .2, { vol: .05 }),
  tear: () => { puff(.45, 2600, { vol: .3, q: .6 }); puff(.2, 900, { vol: .25 }); },
  rustle: () => { for (let i = 0; i < 5; i++) puff(.07, 2400 + i * 300, { vol: .16, at: i * .09 }); },
  pop: () => { const f = 480 + Math.random() * 500; tone(f, f * 1.9, .06, { vol: .26 }); puff(.035, 2200, { vol: .16 }); },
  land: () => { tone(170, 70, .16, { vol: .5 }); puff(.1, 500, { vol: .2 }); },
  boing: () => { tone(180, 620, .14, { type: "triangle", vol: .3 }); tone(560, 240, .25, { type: "triangle", vol: .22, at: .12 }); },
  yip: (k = 1) => { tone(520 * k, 980 * k, .08, { type: "sawtooth", vol: .1 }); tone(900 * k, 620 * k, .1, { type: "triangle", vol: .26, at: .07 }); },
  giggle: () => [0, .11, .22, .32].forEach((t, i) => tone(760 - i * 40, 1010 - i * 50, .09, { type: "triangle", vol: .22, at: t })),
  munch: () => [0, .17, .34, .51].forEach(t => { puff(.07, 1300, { vol: .4, at: t, q: 2 }); tone(210, 130, .06, { vol: .2, at: t }); }),
  leaves: () => { puff(.4, 3800, { vol: .2, q: .5 }); }, knock: () => { tone(230, 150, .07, { vol: .4 }); tone(230, 150, .07, { vol: .4, at: .13 }); },
  stick: () => { puff(.05, 1500, { vol: .2 }); tone(420, 640, .09, { vol: .22 }); },
  snore: () => { puff(.55, 420, { vol: .16, q: 3 }); tone(150, 110, .5, { vol: .1 }); },
  lullaby: i => { const m = [659, 523, 587, 392, 440, 523, 392, 330][i % 8] / 2; tone(m * 2, m * 2, 1.3, { vol: .09 }); tone(m, m, 1.5, { type: "triangle", vol: .06 }); },
  twinkle: () => [0, 2, 4, 7].forEach((n, i) => tone(PENTA[n] * 1.5, PENTA[n] * 1.52, .22, { vol: .1, at: i * .07 })),
  bubbles: () => [0, .1, .19, .31, .4].forEach((t, i) => tone(380 + i * 90, 900 + i * 120, .09, { vol: .16, at: t })),
  drips: () => [0, .13, .22, .38].forEach((t, i) => tone(1250 - i * 130, 520, .08, { vol: .18, at: t })),
  dream: () => { tone(784, 784, .3, { vol: .12 }); tone(1047, 1047, .45, { vol: .12, at: .16 }); },
  tada: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .34, { type: "triangle", vol: .22, at: i * .085 })),
  camera: () => { puff(.04, 3200, { vol: .35 }); puff(.06, 2100, { vol: .3, at: .09 }); tone(1175, 1568, .16, { type: "triangle", vol: .14, at: .2 }); },
  beat: i => { tone(i % 4 ? 160 : 110, 55, .13, { vol: i % 4 ? .28 : .5 }); if (i % 2) puff(.06, 5200, { vol: .13 }); const m = [0, 2, 4, 2, 5, 4, 2, 1][i % 8]; tone(PENTA[m], PENTA[m], .17, { type: "triangle", vol: .13 }); },
};
for (const name of ["fill","stick","tear","tada","camera","munch"]) {
  const synth = sfx[name];
  sfx[name] = () => { if (!sample(name)) synth(); };
}
export function scribble(speed, tool = "crayon") {
  if (pen && (pen.tool !== tool || !speed)) {
    pen.gain.gain.setTargetAtTime(0, ac.currentTime, .012);
    pen.source.stop(ac.currentTime + .06);
    pen = null;
  }
  if (speed && clips.has(tool)) {
    if (scratch) scratch.g.gain.setTargetAtTime(0, ac.currentTime, .02);
    pen ||= { ...sample(tool, true, 0), tool };
    pen.gain.gain.setTargetAtTime(Math.min(.62, speed * .35), ac.currentTime, .03);
    return;
  }
  if (!speed && !scratch) return;                 // continuous crayon rub; 0 stops it
  if (!ac) return; if (!scratch) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; f.type = "bandpass"; f.frequency.value = 2100; f.Q.value = .9; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); scratch = { f, g }; }
  scratch.g.gain.setTargetAtTime(Math.min(.2, speed * .13), ac.currentTime, .03); scratch.f.frequency.setTargetAtTime(1500 + Math.min(1, speed) * 1300, ac.currentTime, .05);
}

export const rest = away => { if (ac) (away ? ac.suspend() : ac.resume()).catch(() => {}); };
