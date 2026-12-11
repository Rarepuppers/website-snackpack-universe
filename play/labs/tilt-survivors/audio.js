import { assetBytes } from "./assets.js";

const EFFECTS = [
  "crumb_pop_1", "crumb_pop_2", "crumb_pop_3", "tray_pickup", "chili_blast", "soda_spray",
  "vortex_implode", "hit", "spawn_warn", "dash_warn", "dash", "biscuit_split", "jelly_ping",
  "flapjack_flip", "soda_start", "soda_stop", "freeze_burst", "ice_shatter", "popcorn_scatter",
  "shockwave", "shield", "graze_up", "graze_max", "chain_bonus", "level_up", "goal_earned",
  "run_end", "new_best", "card_open", "card_pick", "cube_collect", "level_bar_full",
  "champion_hit", "table_cleared", "boss_warn", "boss_hit", "boss_part_off", "boss_defeat",
  "graze_whoosh", "last_heart", "corgi_pop", "ted_boop", "waffle_chirp", "panda_flip", "pork_strum", "fox_yip",
  "order_up", "order_done", "jar_break", "course_clear"
];

export function recordedAudio(context, effectsGain) {
  const buffers = new Map();
  const voices = new Map();
  const sceneTracks = new Map();
  // A decoded track takes about 25 MB, so keep only the two used last.
  const recent = [];
  function keepTrack(name) {
    if (recent[0] === name) return;
    const at = recent.indexOf(name);
    if (at >= 0) recent.splice(at, 1);
    recent.unshift(name);
    for (const old of recent.splice(2)) { buffers.delete(old); sceneTracks.delete(old); }
  }
  const musicGain = context.createGain();
  musicGain.gain.value = 0.43;
  musicGain.connect(context.destination);
  const load = async (name, folder) => {
    for (const file of [`audio/${folder}/${name}.ogg`, `audio/compat/${folder}/${name}.m4a`]) {
      try {
        buffers.set(name, await context.decodeAudioData(await assetBytes(file)));
        if (folder === "music") keepTrack(name);
        return name;
      } catch { /* Older WebKit needs AAC. Missing audio falls back to the procedural cues. */ }
    }
    return null;
  };
  // Prioritize the two tracks and early cues, then decode the rest in
  // bounded batches so starting a run does not launch thirty decoders.
  const opening = ["tray_pickup", "hit", "graze_whoosh", "last_heart", "cube_collect", "level_bar_full", "card_pick", "order_up", "order_done", "jar_break", "course_clear"];
  const pending = [["menu", "music"], ["play", "music"],
    ...[...new Set([...opening, ...EFFECTS])].map((name) => [name, "sfx"])];
  const ready = Promise.all(Array.from({ length: 3 }, async () => {
    const loaded = [];
    while (pending.length) {
      const [name, folder] = pending.shift();
      if (folder === "music") warm(name);
      const result = await (folder === "music" ? sceneTracks.get(name) : load(name, folder));
      if (result) loaded.push(result);
    }
    return loaded;
  })).then((parts) => parts.flat());
  let music = null, spray = null;
  let activeEffects = 0;
  function warm(track) {
    if (sceneTracks.has(track)) return;
    sceneTracks.set(track, load(track, "music"));
  }

  function source(name, gain, loop = false, { rate = 1, volume = 1, delay = 0 } = {}) {
    const buffer = buffers.get(name);
    if (!buffer || context.state !== "running") return null;
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.playbackRate.value = rate;
    let end = node;
    if (volume !== 1) {
      end = context.createGain();
      end.gain.value = volume;
      node.connect(end);
    }
    end.connect(gain);
    node.start(context.currentTime + delay);
    return node;
  }

  const play = (name, group = name, limit = 2, options = {}) => {
    if (!buffers.has(name)) return false;
    const count = voices.get(group) || 0;
    const important = group === "hit" || group === "boss" || group === "bossPart";
    if (count >= limit || activeEffects >= (important ? 12 : 9)) return true;
    const node = source(name, effectsGain, false, options);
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
    warm,
    duck() {
      const now = context.currentTime, gain = musicGain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0.19, now + 0.06);
      gain.setValueAtTime(0.19, now + 0.5);
      gain.linearRampToValueAtTime(0.43, now + 0.95);
    },
    sync(track, soda) {
      if (track) warm(track);
      const best = track && !buffers.has(track) && track !== "menu" ? "play" : track;
      if (music && music.name !== best) { stop(music.node); music = null; }
      if (best && !music) {
        const node = source(best, musicGain, true);
        if (node) { music = { name: best, node }; keepTrack(best); }
      }
      if (!soda && spray) { stop(spray); spray = null; }
      if (soda && !spray) spray = source("soda_spray", effectsGain, true);
    }
  };
}
