/**
 * audio.js -- sound. Every cue has a synthesised placeholder; when the art
 * manifest names a sample for it (audio.sfx.<cue>), the sample plays instead.
 * Codex replaces the placeholders cue by cue; the call sites stay the same.
 * Peg samples are re-pitched up the chain, so one recorded "tock" still climbs.
 *
 * Consecutive peg hits in one shot climb a major pentatonic scale, so a long
 * chain literally sounds like it is going somewhere.
 */

const PENTA = [0, 2, 4, 7, 9];

import { manifest, assetURL } from './art.js';

export function createAudio(settings = {}) {
  let ctx = null;
  let effects = null;
  let musicGain = null;
  let bus;
  let paused = false;
  let hidden = document.hidden;
  let ducked = false;
  let pending = null;
  let lastAttack = -1;
  let density = 0;
  let muted = !!settings.muted;
  let musicOn = settings.music !== false;
  const samples = new Map();   // cue -> AudioBuffer
  let sampleMap = {};
  let musicMap = {};
  let musicNode = null;
  let musicWant = null;
  manifest.then((m) => { sampleMap = m.audio.sfx || {}; musicMap = m.audio.music || {}; if (ctx) { loadSamples(); syncMusic(); } });

  function loadSamples() {
    for (const [cue, file] of Object.entries(sampleMap)) {
      if (samples.has(cue)) continue;
      samples.set(cue, null);
      fetch(assetURL(file)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((buf) => samples.set(cue, buf)).catch(() => samples.delete(cue));
    }
  }

  /** Play a sample if Codex supplied one for this cue. Returns false to fall back to synth. */
  function sample(cue, { rate = 1, vol = 1, delay = 0 } = {}) {
    const buf = samples.get(cue);
    if (!buf || !ctx || muted) return !!buf;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(effects);
    src.start(ctx.currentTime + delay);
    return true;
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    bus = ctx.createGain();
    bus.gain.value = paused || hidden ? 0 : 0.55;
    effects = ctx.createGain();
    effects.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 5;
    comp.release.value = 0.16;
    effects.connect(bus);
    bus.connect(comp).connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = ducked ? 0.115 : 0.34;
    musicGain.connect(bus);
    loadSamples();
    return ctx;
  }

  function tone(freq, { type = 'triangle', dur = 0.18, vol = 0.3, attack = 0.004, slide = 0, delay = 0, accent = false } = {}) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(effects);
    if (accent) {
      accents.add(o);
      o.onended = () => accents.delete(o);
    }
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise({ dur = 0.05, vol = 0.2, freq = 2500, q = 1, delay = 0 } = {}) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + delay;
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(effects);
    src.start(t);
  }

  const noteHz = (step) => {
    const oct = Math.floor(step / 5);
    const semis = PENTA[step % 5] + oct * 12;
    return 523.251 * 2 ** (semis / 12); // C5, matching the sample
  };

  // Keep a single decoded track. A stale fetch must never start after a
  // settings change, fast restart, or return to the same world.
  async function syncMusic() {
    const id = musicOn ? musicWant : null;
    if (!ctx || musicNode?.id === id || pending?.id === id) return;
    if (pending) { pending.abort(); pending = null; }
    if (musicNode) {
      const old = musicNode;
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
      old.src.stop(ctx.currentTime + 0.14);
      musicNode = null;
    }
    if (!id || !musicMap[id]) return;
    const request = new AbortController();
    request.id = id;
    pending = request;
    try {
      const response = await fetch(assetURL(musicMap[id]), { signal: request.signal });
      const bytes = await response.arrayBuffer();
      if (pending !== request) return;
      const buf = await ctx.decodeAudioData(bytes);
      if (pending !== request) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, ctx.currentTime, 0.06);
      src.connect(gain).connect(musicGain);
      src.start();
      musicNode = { id, src, gain };
    } catch { /* Optional track. Keep effects available. */ }
    finally { if (pending === request) pending = null; }
  }

  function duck(on) {
    ducked = on;
    if (!musicGain) return;
    const g = musicGain.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setTargetAtTime(on ? 0.115 : 0.34, ctx.currentTime, on ? 0.055 : 0.24);
  }
  // Short original cadences. Stop their scheduled voices before suspending
  // the context so the next board never inherits a half-finished fanfare.
  const accents = new Set();
  let releaseBed;
  function cancelAccent() {
    clearTimeout(releaseBed);
    for (const voice of accents) voice.stop();
    accents.clear();
  }
  function phrase(notes, root, harmonic, decay, spacing) {
    if (muted || paused || hidden || !ensure()) return;
    cancelAccent();
    notes.forEach((step, i) => {
      const freq = root * 2 ** (step / 12);
      const delay = i * spacing;
      const dur = i === notes.length - 1 ? decay : decay * 0.65;
      tone(freq, { type: 'sine', vol: 0.19, dur, delay, accent: true });
      tone(freq * harmonic, { type: 'sine', vol: 0.065, dur: dur * 0.48, delay, accent: true });
      tone(freq * 0.5, { vol: 0.06, dur: dur * 0.8, slide: 0.98, delay, accent: true });
    });
  }
  function activity() {
    if (!ctx) return;
    const quiet = paused || hidden;
    if (quiet) { cancelAccent(); duck(false); }
    bus.gain.value = quiet ? 0 : 0.55;
    if (quiet) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  }
  return {
    cancelAccent,
    pickup() { phrase([7, 12], 392, 2, 0.14, 0.085); },
    rescue() { phrase([0, 4, 9], 523.25, 2.04, 0.24, 0.09); },
    finale(world, special) {
      // Wood, glass, struck pan and low cellar chimes.
      const [root, partial, tail] = {
        bakery: [392, 3.01, 0.25], harbour: [523.25, 2.74, 0.5],
        ridge: [329.63, 2.36, 0.34], cellar: [196, 2.01, 0.54],
      }[world] || [392, 3.01, 0.25];
      if (muted || paused || hidden) return;
      phrase(special ? [0, 7, 12, 16, 19] : [7, 12], root, partial, tail, 0.125);
      duck(true);
      releaseBed = setTimeout(() => duck(false), special ? 750 : 350);
    },
    unlock() { if (ensure()) { if (ctx.state !== 'running') activity(); syncMusic(); } },
    pause(value) { if (paused !== value) { paused = value; activity(); } },
    background(value) { hidden = value; activity(); },
    get muted() { return muted; },
    get music() { return musicOn; },
    setMuted(v) { muted = !!v; if (muted) { cancelAccent(); duck(false); } if (effects) effects.gain.value = muted ? 0 : 1; },
    setMusic(v) { musicOn = !!v; syncMusic(); },
    playMusic(id) { cancelAccent(); duck(false); musicWant = id; syncMusic(); },
    restoreMusic() { duck(false); },
    peg(chain, kind) {
      // Keep the pentatonic climb within the two-octave recording range.
      const step = Math.min(chain - 1, 10);
      const now = ctx?.currentTime || 0;
      density = now - lastAttack < 0.035 ? Math.min(6, density + 1) : 0;
      lastAttack = now;
      const gain = 1 / Math.sqrt(1 + density);
      if (sample(kind === 'gold' ? 'peg_gold' : 'peg', { rate: 2 ** ((PENTA[step % 5] + Math.floor(step / 5) * 12) / 12), vol: 0.9 * gain })) return;
      const f = noteHz(step);
      tone(f, { type: 'triangle', dur: 0.22, vol: gain * (kind === 'gold' ? 0.32 : 0.22) });
      tone(f * 2, { type: 'sine', dur: 0.12, vol: 0.08 * gain });
      if (kind === 'gold') tone(f * 1.5, { type: 'sine', dur: 0.3, vol: 0.1 * gain, delay: 0.02 });
    },
    bell() { if (!sample('bell')) { tone(660, { type: 'sine', dur: 0.9, vol: 0.25 }); tone(990, { type: 'sine', dur: 0.6, vol: 0.1 }); } },
    cart() { if (!sample('cart')) { noise({ dur: 0.08, vol: 0.3, freq: 500 }); tone(150, { type: 'square', dur: 0.08, vol: 0.08 }); } },
    tip() { if (!sample('tip')) tone(240, { type: 'triangle', dur: 0.2, vol: 0.2, slide: 1.6 }); },
    warp() { if (!sample('warp')) { tone(200, { type: 'sine', dur: 0.25, vol: 0.25, slide: 4 }); noise({ dur: 0.15, vol: 0.15, freq: 1800, q: 4 }); } },
    vent() { if (!sample('vent')) { noise({ dur: 0.18, vol: 0.35, freq: 700, q: 0.8 }); tone(110, { type: 'sine', dur: 0.2, vol: 0.3, slide: 2.2 }); } },
    honey() { if (!sample('honey')) tone(180, { type: 'sine', dur: 0.3, vol: 0.15, slide: 0.7 }); },
    bale() { if (!sample('bale')) { noise({ dur: 0.12, vol: 0.3, freq: 400 }); tone(150, { type: 'sine', dur: 0.25, vol: 0.3, slide: 2 }); } },
    powerOf(kind) {
      if (sample(`power_${kind}`)) return;
      const shapes = { split: [0, 7, 12, 19], magnet: [0, 3, 7, 10], iron: [0, -5, -12], bale: [0, 4, 7], guide: [0, 5, 9, 12, 17], frost: [12, 19, 24, 31] };
      (shapes[kind] || shapes.split).forEach((st, i) => tone(392 * 2 ** (st / 12), { type: kind === 'iron' ? 'square' : 'triangle', dur: 0.14, vol: 0.09, delay: i * 0.05 }));
    },
    crack() { if (sample('crack')) return; noise({ dur: 0.07, vol: 0.35, freq: 3200, q: 3 }); tone(700, { dur: 0.06, vol: 0.12, type: 'square' }); },
    bumper() { if (sample('bumper')) return; tone(180, { type: 'sine', dur: 0.2, vol: 0.45, slide: 0.5 }); noise({ dur: 0.04, vol: 0.2, freq: 900 }); },
    flip() { if (sample('flip')) return; noise({ dur: 0.035, vol: 0.4, freq: 1800, q: 2 }); tone(120, { type: 'square', dur: 0.05, vol: 0.08 }); },
    pop(i, delay) {
      if (sample('pop', { rate: 1 + Math.min(i, 12) * 0.04, vol: i < 12 ? 0.7 : 0.4, delay })) return;
      tone(noteHz(4 + i % 7), { type: 'sine', dur: 0.08, vol: 0.12, delay });
    },
    fire() { if (sample('fire')) return; noise({ dur: 0.08, vol: 0.25, freq: 600 }); tone(300, { type: 'sine', dur: 0.15, vol: 0.15, slide: 1.8 }); },
    nudge() { if (sample('nudge')) return; tone(70, { type: 'sine', dur: 0.25, vol: 0.5, slide: 0.7 }); noise({ dur: 0.1, vol: 0.2, freq: 300 }); },
    drain() { if (sample('drain')) return; tone(330, { type: 'triangle', dur: 0.35, vol: 0.18, slide: 0.5 }); },
    mult(m) { if (sample('mult', { rate: 2 ** (m / 12) })) return; [0, 4, 7].forEach((s, i) => tone(523 * 2 ** ((s + m) / 12), { dur: 0.25, vol: 0.14, delay: i * 0.06 })); },
    power() { [0, 7, 12, 19].forEach((s, i) => tone(392 * 2 ** (s / 12), { type: 'square', dur: 0.12, vol: 0.07, delay: i * 0.05 })); },
    freeBall() { if (sample('free_ball')) return; [0, 4, 7, 12].forEach((s, i) => tone(659 * 2 ** (s / 12), { dur: 0.2, vol: 0.14, delay: i * 0.07 })); },
    lastGold() {
      duck(true);
      if (sample('last_gold')) return;
      tone(98, { type: 'sine', dur: 1.4, vol: 0.4, attack: 0.3 });
      for (let i = 0; i < 10; i += 1) noise({ dur: 0.05, vol: 0.12 + i * 0.02, freq: 200, delay: i * 0.11 });
    },
    rush() { if (sample('rush')) return; [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(392 * 2 ** (s / 12), { dur: 0.3, vol: 0.16, delay: i * 0.06 })); },
    basket(v) { duck(false); if (sample(`basket_${v}`) || sample('basket', { rate: 1 + v * 0.06 })) return; [0, 4, 7, 12].forEach((s, i) => tone(392 * 2 ** ((s + v * 2) / 12), { dur: 0.6, vol: 0.18, delay: i * 0.03 })); },
    lose() { if (sample('lose')) return; [7, 4, 0].forEach((s, i) => tone(330 * 2 ** (s / 12), { dur: 0.35, vol: 0.14, delay: i * 0.15 })); },
  };
}

let hapticsOn = true;
export function setHaptics(on) { hapticsOn = !!on; }

/**
 * Haptics: in the app the native shell plays them (expo-haptics: light tick
 * for a peg, medium for a bumper, rigid for a flipper, a rising pattern for
 * the Snack Rush). On the web, Android browsers support vibrate.
 */
export function haptic(kind) {
  if (!hapticsOn) return;
  const patterns = { peg: 6, gold: 12, bumper: 22, flip: 14, nudge: [30, 30, 30], rush: [20, 40, 30, 40, 40, 40, 60], basket: [40, 60, 80], power: [10, 30, 20] };
  const p = patterns[kind];
  if (!p) return;
  if (window.PegPopHost) window.PegPopHost.send('haptic', kind);
  else if (navigator.vibrate) {
    try { navigator.vibrate(p); } catch { /* ignore */ }
  }
}
