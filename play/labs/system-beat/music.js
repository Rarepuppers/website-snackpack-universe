// Placeholder synthwave track, rendered offline from the chart so the tempo is exact
// and every corner has a lead note. No samples, no third-party audio: phase 0 only.

const CHORDS = { Am: [57, 60, 64], F: [53, 57, 60], C: [48, 52, 55], G: [55, 59, 62] };
const BASS = { Am: 45, F: 41, C: 36, G: 43 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export async function renderSong(chart, sampleRate = 44100) {
  const spb = 60 / chart.bpm;
  const T = beat => chart.offsetMs / 1000 + beat * spb;
  const seconds = T((chart.bars + 1.5) * 4);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);

  const noise = ctx.createBuffer(1, sampleRate, sampleRate);
  const nd = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < nd.length; i++) { seed = (seed * 16807) % 2147483647; nd[i] = seed / 1073741823.5 - 1; }

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const master = ctx.createGain(); master.gain.value = 0.85;
  comp.connect(master).connect(ctx.destination);
  const delay = ctx.createDelay(1); delay.delayTime.value = spb * 0.75;
  const fb = ctx.createGain(); fb.gain.value = 0.3;
  const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2800;
  const wet = ctx.createGain(); wet.gain.value = 0.22;
  delay.connect(dlp).connect(fb).connect(delay); dlp.connect(wet).connect(comp);

  const gainEnv = (t, peak, attack, decay) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  };
  const noiseSrc = (t, dur) => {
    const s = ctx.createBufferSource(); s.buffer = noise;
    s.start(t, (t * 0.37) % 0.5); s.stop(t + dur); return s;
  };
  const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };

  const kick = (t, v = 1) => {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(gainEnv(t, v, 0.003, 0.36)).connect(comp); o.start(t); o.stop(t + 0.42);
  };
  const snare = (t, v = 0.5) => {
    noiseSrc(t, 0.25).connect(filter('bandpass', 1900, 0.9)).connect(gainEnv(t, v, 0.002, 0.17)).connect(comp);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    o.connect(gainEnv(t, v * 0.5, 0.002, 0.09)).connect(comp); o.start(t); o.stop(t + 0.12);
  };
  const hat = (t, v = 0.12, open = false) => {
    noiseSrc(t, open ? 0.3 : 0.06).connect(filter('highpass', 7500)).connect(gainEnv(t, v, 0.001, open ? 0.25 : 0.04)).connect(comp);
  };
  const crash = (t, v = 0.28) => {
    noiseSrc(t, 2).connect(filter('highpass', 3500)).connect(gainEnv(t, v, 0.003, 1.7)).connect(comp);
  };
  const bass = (t, m, dur, v = 0.32) => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m);
    const f = filter('lowpass', 900, 5); f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(260, t + dur);
    o.connect(f).connect(gainEnv(t, v, 0.005, dur)).connect(comp); o.start(t); o.stop(t + dur + 0.05);
  };
  const arp = (t, m, v = 0.05, cutoff = 2400) => {
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = mtof(m);
    const g = gainEnv(t, v, 0.003, 0.13);
    o.connect(filter('lowpass', cutoff)).connect(g); g.connect(comp); g.connect(delay);
    o.start(t); o.stop(t + 0.18);
  };
  const pad = (t, chord, dur, v = 0.026) => {
    const f = filter('lowpass', 1100, 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.35);
    g.gain.setValueAtTime(v, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    f.connect(g).connect(comp);
    for (const m of chord) for (const det of [-9, 9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.45);
    }
  };
  const lead = (t, m, dur, v = 0.12) => {
    const f = filter('lowpass', 1400, 3);
    f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(1300, t + Math.min(dur, 0.25));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006);
    if (dur > 0.3) { g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.2); g.gain.setValueAtTime(v * 0.6, t + dur); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    f.connect(g); g.connect(comp); g.connect(delay);
    for (const [type, det] of [['sawtooth', -6], ['square', 7]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det;
      if (dur > 0.3) { // aura shimmer on holds
        const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = 14;
        lfo.connect(lg).connect(o.detune); lfo.start(t + 0.15); lfo.stop(t + dur + 0.15);
      }
      o.connect(f); o.start(t); o.stop(t + dur + 0.15);
    }
  };
  const riser = (t, dur) => {
    const f = filter('bandpass', 300, 2.5);
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    noiseSrc(t, dur + 0.1).connect(f).connect(g).connect(comp);
  };
  const impact = t => {
    kick(t, 1.2); crash(t, 0.4);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.4);
    o.connect(gainEnv(t, 0.6, 0.01, 1.6)).connect(comp); o.start(t); o.stop(t + 1.7);
  };

  // Lead melody: one note per chart note, picked from the bar's chord an octave up.
  const notesByBar = new Map();
  chart.notes.forEach(n => { const bar = Math.floor(n.beat / 4); if (!notesByBar.has(bar)) notesByBar.set(bar, []); notesByBar.get(bar).push(n); });

  for (let bar = 0; bar < chart.bars; bar++) {
    const sec = chart.sectionAt(bar).name;
    const ch = chart.chordAt(bar);
    const tones = CHORDS[ch];
    const b0 = bar * 4;
    const drop = sec === 'drop' || sec === 'drop2';

    if (sec !== 'outro' || bar === 36) pad(T(b0), tones, 4 * spb, sec === 'break' ? 0.034 : 0.024);
    if (bar === 16 || bar === 28) crash(T(b0));
    if (bar === 12) riser(T(b0), 16 * spb);
    if (bar === 37) impact(T(b0));

    for (let q = 0; q < 4; q++) {
      const b = b0 + q;
      if (sec === 'intro' && bar < 2) { hat(T(b), q === 0 ? 0.22 : 0.13); continue; }
      if (sec === 'intro') { kick(T(b), 0.75); hat(T(b + 0.5), 0.08); }
      if (sec === 'verse' || drop || (sec === 'build' && bar < 15)) kick(T(b));
      if (sec === 'build' && bar === 15) { kick(T(b)); kick(T(b + 0.5), 0.8); }
      if ((sec === 'verse' || drop) && (q === 1 || q === 3)) snare(T(b));
      if (sec === 'build') {
        const per = bar === 12 ? 2 : bar === 13 ? 1 : bar === 14 ? 0.5 : 0.25;
        for (let s = 0; s < 1; s += per) if (bar > 12 || q % 2 === 1) snare(T(b + s), 0.25 + (bar - 12) * 0.08);
      }
      if (sec === 'verse') { hat(T(b + 0.5), 0.1); hat(T(b), 0.05); }
      if (drop) for (let s = 0; s < 1; s += 0.25) hat(T(b + s), s === 0.5 ? 0.12 : 0.06, s === 0.5 && q === 3);
      if (sec === 'break') hat(T(b + 0.5), 0.05);
      if (sec === 'verse' || drop || (sec === 'build' && bar < 15)) {
        bass(T(b), BASS[ch], spb * 0.45); bass(T(b + 0.5), BASS[ch] + (q % 2 ? 12 : 0), spb * 0.45);
      }
      const arpStep = drop || sec === 'build' ? 0.25 : 0.5;
      if (sec !== 'outro' && !(sec === 'intro' && bar < 2)) {
        for (let s = 0; s < 1; s += arpStep) {
          const k = Math.round((q + s) / arpStep);
          arp(T(b + s), tones[k % 3] + 12 * (k % 4 === 3 ? 1 : 0), sec === 'break' ? 0.03 : 0.045, sec === 'intro' ? 1200 : 2600);
        }
      }
    }

    (notesByBar.get(bar) || []).forEach((n, k) => {
      const climb = bar === 15;
      const m = climb ? tones[k % 3] + 12 + 12 * Math.floor(k / 3) : (n.beat % 4 === 0 ? tones[0] + 12 : tones[(k + bar) % 3] + 12);
      lead(T(n.beat), m, n.len ? n.len * spb : 0.2, bar === 37 ? 0.16 : 0.11);
    });
  }

  return ctx.startRendering();
}
