import { loadAsset } from './assets.js';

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
  let scrapeLevel;
  let loading;
  let extension;
  const pending = new Map();
  let muted = false;
  let musicMuted = false;
  let playing = false;
  const buffers = {};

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
      scrapeLevel = context.createGain();
      scrapeLevel.gain.value = 0;
      const scrapeFilter = context.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 700;
      scrapeFilter.connect(scrapeLevel).connect(gain);
      source('drift_squeal', scrapeFilter, true).playbackRate.value = 0.65;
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
      scrapeLevel.gain.setTargetAtTime(Math.max(kart.wallScrape * 0.17, kart.kartScrape * 0.10),
        context.currentTime, 0.055);
      squealLevel.gain.setTargetAtTime(kart.drift > 0.12 ? 0.26 : 0, context.currentTime, 0.075);
    },
    cue(event) {
      if (!engine || muted || (!playing && event.type !== 'podium')) return;
      if (event.type === 'tier') source(`drift_tier_${event.tier}`, cueLevel);
      if (event.type === 'boost' || event.type === 'pad') {
        source(`drift_tier_${event.tier}`, cueLevel).playbackRate.value = 1.19;
      }
      if (event.type === 'bump' || event.type === 'wall') {
        const level = context.createGain();
        level.gain.value = 0.22 + event.strength * 0.23;
        level.connect(cueLevel);
        const bump = source('item-hit', level);
        bump.playbackRate.value = event.type === 'wall' ? 0.90 : 1.26;
        bump.addEventListener('ended', () => level.disconnect(), { once: true });
      }
      const track = { item: 'item-ready', fire: 'item-fire', hit: 'item-hit', podium: 'podium' }[event.type];
      if (track) source(track, cueLevel);
    },
  };
}
