import { TRACK_IDS } from './data/cup.js';

const KEY = 'snackkarts_save_v1';

export function loadSave() {
  const base = { schema: 1, settings: {}, cup: null, best: null, tutorial: false };
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY));
    if (!parsed || parsed.schema !== 1) return base;
    const cup = parsed.cup;
    const validCup = cup && Number.isInteger(cup.seed) && [0, 1].includes(cup.racer) &&
      Array.isArray(cup.results) && cup.results.length <= TRACK_IDS.length &&
      cup.results.every(order => Array.isArray(order) && order.length === 6 &&
        new Set(order).size === 6 && order.every(id => Number.isInteger(id) && id >= 0 && id < 6));
    return { ...base, settings: parsed.settings ?? {}, cup: validCup ? cup : null,
      best: [0, 1, 2].includes(parsed.best) ? parsed.best : null, tutorial: parsed.tutorial === true };
  } catch {
    return base;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
