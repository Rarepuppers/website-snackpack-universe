/**
 * audio.js -- synthesised placeholder sound. No files: Codex replaces these
 * with recorded foley later; the call sites stay the same.
 *
 * Consecutive peg hits in one shot climb a major pentatonic scale, so a long
 * chain literally sounds like it is going somewhere.
 */

const PENTA = [0, 2, 4, 7, 9];

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = localStorage.getItem('pp_muted') === '1';

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    return ctx;
  }

  function tone(freq, { type = 'triangle', dur = 0.18, vol = 0.3, attack = 0.004, slide = 0, delay = 0 } = {}) {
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
    o.connect(g).connect(master);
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
    src.connect(f).connect(g).connect(master);
    src.start(t);
  }

  const noteHz = (step) => {
    const oct = Math.floor(step / 5);
    const semis = PENTA[step % 5] + oct * 12;
    return 392 * 2 ** (semis / 12); // from G4
  };

  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem('pp_muted', muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    peg(chain, kind) {
      const f = noteHz(Math.min(chain - 1, 17));
      tone(f, { type: 'triangle', dur: 0.22, vol: kind === 'gold' ? 0.32 : 0.22 });
      tone(f * 2, { type: 'sine', dur: 0.12, vol: 0.08 });
      if (kind === 'gold') tone(f * 1.5, { type: 'sine', dur: 0.3, vol: 0.1, delay: 0.02 });
    },
    crack() { noise({ dur: 0.07, vol: 0.35, freq: 3200, q: 3 }); tone(700, { dur: 0.06, vol: 0.12, type: 'square' }); },
    bumper() { tone(180, { type: 'sine', dur: 0.2, vol: 0.45, slide: 0.5 }); noise({ dur: 0.04, vol: 0.2, freq: 900 }); },
    flip() { noise({ dur: 0.035, vol: 0.4, freq: 1800, q: 2 }); tone(120, { type: 'square', dur: 0.05, vol: 0.08 }); },
    pop(i) { tone(noteHz(10 + (i % 8)), { type: 'sine', dur: 0.08, vol: 0.12, delay: i * 0.035 }); },
    fire() { noise({ dur: 0.08, vol: 0.25, freq: 600 }); tone(300, { type: 'sine', dur: 0.15, vol: 0.15, slide: 1.8 }); },
    nudge() { tone(70, { type: 'sine', dur: 0.25, vol: 0.5, slide: 0.7 }); noise({ dur: 0.1, vol: 0.2, freq: 300 }); },
    drain() { tone(330, { type: 'triangle', dur: 0.35, vol: 0.18, slide: 0.5 }); },
    mult(m) { [0, 4, 7].forEach((s, i) => tone(523 * 2 ** ((s + m) / 12), { dur: 0.25, vol: 0.14, delay: i * 0.06 })); },
    power() { [0, 7, 12, 19].forEach((s, i) => tone(392 * 2 ** (s / 12), { type: 'square', dur: 0.12, vol: 0.07, delay: i * 0.05 })); },
    freeBall() { [0, 4, 7, 12].forEach((s, i) => tone(659 * 2 ** (s / 12), { dur: 0.2, vol: 0.14, delay: i * 0.07 })); },
    lastGold() {
      tone(98, { type: 'sine', dur: 1.4, vol: 0.4, attack: 0.3 });
      for (let i = 0; i < 10; i += 1) noise({ dur: 0.05, vol: 0.12 + i * 0.02, freq: 200, delay: i * 0.11 });
    },
    rush() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(392 * 2 ** (s / 12), { dur: 0.3, vol: 0.16, delay: i * 0.06 })); },
    basket(v) { [0, 4, 7, 12].forEach((s, i) => tone(392 * 2 ** ((s + v * 2) / 12), { dur: 0.6, vol: 0.18, delay: i * 0.03 })); },
    lose() { [7, 4, 0].forEach((s, i) => tone(330 * 2 ** (s / 12), { dur: 0.35, vol: 0.14, delay: i * 0.15 })); },
  };
}

/** Haptics: Android web supports vibrate; the app shell will bridge to native. */
export function haptic(kind) {
  const patterns = { peg: 6, gold: 12, bumper: 22, flip: 14, nudge: [30, 30, 30], rush: [20, 40, 30, 40, 40, 40, 60], basket: [40, 60, 80] };
  const p = patterns[kind];
  if (!p) return;
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'haptic', kind }));
  } else if (navigator.vibrate && localStorage.getItem('pp_haptics') !== '0') {
    try { navigator.vibrate(p); } catch { /* ignore */ }
  }
}
