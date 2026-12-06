import { assetBytes } from "./assets.js";

const EFFECTS = [
  "crumb_pop_1", "crumb_pop_2", "crumb_pop_3", "tray_pickup", "chili_blast", "soda_spray",
  "vortex_implode", "hit", "spawn_warn", "dash_warn", "dash", "biscuit_split", "jelly_ping",
  "flapjack_flip", "soda_start", "soda_stop", "freeze_burst", "ice_shatter", "popcorn_scatter",
  "shockwave", "shield", "graze_up", "graze_max", "chain_bonus", "level_up", "goal_earned",
  "run_end", "new_best"
];

export function recordedAudio(context, effectsGain) {
  const buffers = new Map();
  const voices = new Map();
  const musicGain = context.createGain();
  musicGain.gain.value = 0.43;
  musicGain.connect(context.destination);
  const load = async (name, folder) => {
    for (const file of [`audio/${folder}/${name}.ogg`, `audio/compat/${folder}/${name}.m4a`]) {
      try {
        buffers.set(name, await context.decodeAudioData(await assetBytes(file)));
        return name;
      } catch { /* Older WebKit needs AAC. Missing audio falls back to the procedural cues. */ }
    }
    return null;
  };
  // Prioritize the two tracks and early cues, then decode the rest in
  // bounded batches so starting a run does not launch thirty decoders.
  const pending = [["menu", "music"], ["play", "music"], ...EFFECTS.map((name) => [name, "sfx"])];
  const ready = Promise.all(Array.from({ length: 3 }, async () => {
    const loaded = [];
    while (pending.length) {
      const [name, folder] = pending.shift();
      const result = await load(name, folder);
      if (result) loaded.push(result);
    }
    return loaded;
  })).then((parts) => parts.flat());
  let music = null, spray = null;
  let activeEffects = 0;

  function source(name, gain, loop = false) {
    const buffer = buffers.get(name);
    if (!buffer || context.state !== "running") return null;
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.connect(gain);
    node.start();
    return node;
  }

  const play = (name, group = name, limit = 2) => {
    if (!buffers.has(name)) return false;
    const count = voices.get(group) || 0;
    const important = group === "hit" || group === "boss";
    if (count >= limit || activeEffects >= (important ? 12 : 9)) return true;
    const node = source(name, effectsGain);
    if (!node) return false;
    voices.set(group, count + 1);
    activeEffects++;
    node.onended = () => {
      voices.set(group, Math.max(0, (voices.get(group) || 0) - 1));
      activeEffects--;
      node.disconnect();
    };
    return true;
  };

  const stop = (node) => { if (node) { node.stop(); node.disconnect(); } };
  return {
    ready,
    play,
    duck() {
      const now = context.currentTime, gain = musicGain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0.19, now + 0.06);
      gain.setValueAtTime(0.19, now + 0.5);
      gain.linearRampToValueAtTime(0.43, now + 0.95);
    },
    sync(track, soda) {
      if (music && music.name !== track) { stop(music.node); music = null; }
      if (track && !music) {
        const node = source(track, musicGain, true);
        if (node) music = { name: track, node };
      }
      if (!soda && spray) { stop(spray); spray = null; }
      if (soda && !spray) spray = source("soda_spray", effectsGain, true);
    }
  };
}
