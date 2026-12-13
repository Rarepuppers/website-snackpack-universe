import { loadAsset } from './assets.js';

// Short, original transients are synthesised once at the device sample rate.
const TRANSIENTS = {
  wall: { duration: 0.15, frequency: 96, fall: 0.72, tone: 0.67, noise: 0.22 },
  bump: { duration: 0.095, frequency: 242, fall: 0.60, tone: 0.48, noise: 0.49 },
  pickup: { duration: 0.065, frequency: 780, fall: 1.22, tone: 0.42, noise: 0.10 },
  shield: { duration: 0.18, frequency: 520, fall: 0.65, tone: 0.55, noise: 0.13 },
  pad: { duration: 0.16, frequency: 1040, fall: 0.98, tone: 0.28, noise: 0.03, overtone: 0.08 },
  boost: { duration: 0.24, frequency: 390, fall: 2.5, tone: 0.33, noise: 0.04, attack: 0.02 },
  espresso: { duration: 0.26, frequency: 250, fall: 0.62, tone: 0.10, noise: 0.47, attack: 0.015 },
};

function transient(context, { duration, frequency, fall, tone, noise, attack = 0.003, overtone = 0 }) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  let phase = 0;
  let seed = 0x94c5e1;
  let filtered = 0;
  for (let i = 0; i < samples.length; i++) {
    const progress = i / samples.length;
    phase += 2 * Math.PI * frequency * (1 + (fall - 1) * progress) / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    filtered += ((seed / 0x80000000 - 1) - filtered) * 0.32;
    const envelope = Math.min(1, i / (rate * attack)) * (1 - progress) ** 3;
    samples[i] = envelope * (tone * Math.sin(phase) + overtone * Math.sin(2 * phase) + noise * filtered);
  }
  return buffer;
}

const NAMES = ['engine_loop', 'drift_squeal', 'drift_tier_1', 'drift_tier_2', 'drift_tier_3',
  'item-ready', 'item-fire', 'item-hit', 'podium'];

export function createSound() {
  let context;
  let selected = 'kitchen-counter-loop';
  let musicSource;
  let gain;
  let engine;
  let cueLevel;
  let musicLevel;
  let squeal;
  let squealLevel;
  let wallScrapeLevel;
  let kartScrapeLevel;
  let loading;
  let extension;
  const pending = new Map();
  let muted = false;
  let musicMuted = false;
  let playing = false;
  const buffers = {};
  let lastImpact = -Infinity;

  function source(name, output, loop = false) {
    const node = context.createBufferSource();
    node.buffer = buffers[name];
    node.loop = loop;
    node.connect(output);
    node.start();
    return node;
  }

  function applyVolume() {
    if (!gain) return;
    gain.gain.setTargetAtTime(playing && !muted ? 0.41 : 0, context.currentTime, 0.045);
    cueLevel.gain.setTargetAtTime(muted ? 0 : 0.51, context.currentTime, 0.03);
    musicLevel.gain.setTargetAtTime(playing && !musicMuted ? 0.32 : 0, context.currentTime, 0.11);
  }

  function startMusic() {
    if (!buffers[selected]) return;
    musicSource?.stop();
    musicSource?.disconnect();
    musicSource = source(selected,musicLevel,true);
  }

  function loadBuffer(name) {
    if (buffers[name]) return Promise.resolve();
    if (!pending.has(name)) {
      const request = loadAsset(`assets/audio/${name}.${extension}`)
        .then(data => context.decodeAudioData(data))
        .then(buffer => { buffers[name] = buffer; })
        .finally(() => pending.delete(name));
      pending.set(name, request);
    }
    return pending.get(name);
  }

  function loadMusic() {
    const request = selected;
    return loadBuffer(request).then(() => {
      if (engine && request === selected) startMusic();
    });
  }

  function prepare() {
    if (loading) {
      if (context.state !== 'running') void context.resume().catch(() => {});
      return loading;
    }
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return undefined;
    context = new Audio();
    gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);
    cueLevel = context.createGain();
    cueLevel.gain.value = 0;
    cueLevel.connect(context.destination);
    musicLevel = context.createGain();
    musicLevel.gain.value = 0;
    musicLevel.connect(context.destination);
    void context.resume().catch(() => {});
    const supportsOgg = !!document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"');
    extension = supportsOgg ? 'ogg' : 'm4a';
    loading = Promise.all([...NAMES.map(loadBuffer), loadMusic()]).then(() => {
      const engineLevel = context.createGain();
      engineLevel.gain.value = 0.43;
      engineLevel.connect(gain);
      engine = source('engine_loop', engineLevel, true);
      squealLevel = context.createGain();
      squealLevel.gain.value = 0;
      squealLevel.connect(gain);
      squeal = source('drift_squeal', squealLevel, true);
      function scrape(frequency, rate) {
        const level = context.createGain();
        level.gain.value = 0;
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = frequency;
        filter.connect(level).connect(gain);
        source('drift_squeal', filter, true).playbackRate.value = rate;
        return level;
      }
      wallScrapeLevel = scrape(550, 0.58);
      kartScrapeLevel = scrape(1450, 0.86);
      for (const [name, recipe] of Object.entries(TRANSIENTS)) buffers[name] = transient(context, recipe);
      startMusic();
      applyVolume();
    }).catch(() => {});
    return loading;
  }

  return {
    prepare,
    setTrack(theme) {
      const next = ['picnic','melon','ant','fountain'].includes(theme) ? 'picnic-cup-loop'
        : ['market','freezer','shelf','checkout'].includes(theme) ? 'midnight-cup-loop' : 'kitchen-counter-loop';
      if (next === selected) return;
      selected = next;
      if (context) void loadMusic().catch(() => {});
    },
    mute(effects, music) { muted = effects; musicMuted = music; applyVolume(); },
    play(value) { playing = value; applyVolume(); },
    tick(kart) {
      if (!engine) return;
      engine.playbackRate.setTargetAtTime(0.77 + kart.speed * 0.046, context.currentTime, 0.065);
      squeal.playbackRate.setTargetAtTime(0.88 + Math.abs(kart.slip) * 0.45, context.currentTime, 0.1);
      wallScrapeLevel.gain.setTargetAtTime(kart.wallScrape * 0.13, context.currentTime, 0.065);
      kartScrapeLevel.gain.setTargetAtTime(kart.kartScrape * 0.07, context.currentTime, 0.065);
      squealLevel.gain.setTargetAtTime(kart.drift > 0.12 ? 0.26 : 0, context.currentTime, 0.075);
    },
    cue(event) {
      if (!engine || muted || (!playing && event.type !== 'podium')) return;
      if (event.type === 'tier') source(`drift_tier_${event.tier}`, cueLevel);
      if (event.type === 'launch') source('pad', cueLevel).playbackRate.value = 1.24;
      if (event.type === 'landing') source('drift_tier_1', cueLevel).playbackRate.value = .8;
      if (event.type === 'draft') source('boost', cueLevel).playbackRate.value = 1.15;
      if (event.type === 'pad') source('pad', cueLevel);
      if (event.type === 'boost') source('boost', cueLevel).playbackRate.value = 0.88 + event.tier * 0.08;
      if (event.type === 'bump' || event.type === 'wall') {
        if (context.currentTime - lastImpact < 0.085) return;
        lastImpact = context.currentTime;
        const level = context.createGain();
        level.gain.value = 0.30 + event.strength * 0.37;
        level.connect(cueLevel);
        const bump = source(event.type, level);
        bump.playbackRate.value = 0.97 + event.strength * 0.11;
        bump.addEventListener('ended', () => level.disconnect(), { once: true });
      }
      if (event.type === 'fire' && event.item === 'espresso') {
        source('espresso', cueLevel);
        return;
      }
      const track = { item: 'pickup', 'item-ready': 'item-ready', fire: 'item-fire',
        shield: 'shield', hit: 'item-hit', podium: 'podium' }[event.type];
      if (track) {
        const cue = source(track, cueLevel);
        if (event.type === 'fire') {
          cue.playbackRate.value = { shield: 0.83, peel: 0.94, sugar: 1.20, rocket: 1.32 }[event.item] ?? 1;
        }
      }
    },
  };
}
