import { GHOST_HZ, GHOST_POSE_LIMIT } from './ghost.js';
import { CUPS, bonusUnlocked } from './data/content.js';
import { RACERS } from './data/racers.js';

const KEY = 'snackkarts_save_v1';
const cupValid = cup => cup && Number.isInteger(cup.seed) && Number.isInteger(cup.racer) &&
  !!RACERS[cup.racer] && Number.isInteger(cup.cupIndex ?? 0) && !!CUPS[cup.cupIndex ?? 0] &&
  Array.isArray(cup.results) && cup.results.length <= CUPS[cup.cupIndex ?? 0].tracks.length &&
  cup.results.every(order => Array.isArray(order) && order.length === 6 && new Set(order).size === 6 &&
    order.every(id => Number.isInteger(id) && id >= 0 && id < 6));
const entries = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const validGhost = ghost => ghost?.revision === 2 && Array.isArray(ghost.poses) &&
  (ghost.framesPerSecond === undefined || [GHOST_HZ, GHOST_HZ / 2].includes(ghost.framesPerSecond)) &&
  ghost.poses.length > 0 && ghost.poses.length <= GHOST_POSE_LIMIT && ghost.poses.every(pose =>
    Array.isArray(pose) && pose.length === 4 && pose.every(Number.isFinite));
const filtered = (value, predicate) => Object.fromEntries(Object.entries(entries(value)).filter(([, entry]) => predicate(entry)));

function parsedSave(raw) {
  try {
    const value = JSON.parse(raw);
    if (value?.schema === 1 || value?.schema === 2) return value;
  } catch {}
  return null;
}
export function loadSave() {
  let cached;
  try { cached = parsedSave(localStorage.getItem(KEY)); } catch {}
  const native = parsedSave(globalThis.snackKartsNativeSave);
  const value = (native && (native.savedAt ?? 0) >= (cached?.savedAt ?? 0) ? native : cached) ?? {};
  const cup = cupValid(value.cup) ? { ...value.cup, cupIndex: value.cup.cupIndex ?? 0,
    raceClass: ['100','150','mirror'].includes(value.cup.raceClass) ? value.cup.raceClass : '100' } : null;
  const trophies = filtered(value.trophies, item => Number.isInteger(item) && item >= 0 && item <= 2);
  if (Number.isInteger(value.best) && value.best >= 0 && value.best < 3 && trophies['0:100'] === undefined)
    trophies['0:100'] = value.best;
  return {
    schema: 2, savedAt: Number.isFinite(value.savedAt) ? value.savedAt : 0, settings: entries(value.settings),
    cup, trophies, kitchenComplete: bonusUnlocked({ ...value, cup, trophies }),
    ridgeStamp: value.ridgeStamp === true,
    breakfastRibbon: value.breakfastRibbon === true,
    tutorial: value.tutorial === true, coins: Number.isSafeInteger(value.coins) && value.coins >= 0 ? value.coins : 0,
    stars: filtered(value.stars, marks => Array.isArray(marks) && marks.length === 3 && marks.every(mark => typeof mark === 'boolean')),
    times: filtered(value.times, time => Number.isFinite(time) && time > 0),
    ghosts: filtered(value.ghosts, validGhost),
    daily: value.daily && Number.isInteger(value.daily.day) && Number.isFinite(value.daily.tick) ? value.daily : null,
    owned: Array.isArray(value.owned) ? value.owned.filter(id => typeof id === 'string') : [], equipped: entries(value.equipped),
  };
}

export function writeSave(save) {
  save.savedAt = Math.max(Date.now(), save.savedAt + 1);
  // Keep records and progress when optional replay poses exceed the native envelope.
  let value = JSON.stringify(save);
  if (window.ReactNativeWebView && value.length > 720000) {
    const ghosts = { ...save.ghosts };
    for (const key of Object.keys(ghosts)) {
      delete ghosts[key];
      value = JSON.stringify({ ...save, ghosts });
      if (value.length <= 720000) break;
    }
    if (value.length > 720000) return false;
  }
  try {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'save', data: value }));
  } catch { return false; }
  try { localStorage.setItem(KEY, value); }
  catch { return !!window.ReactNativeWebView; }
  return true;
}
