import { createGame, drop, lift } from './engine.js';

export const SAVE_KEY = 'neatpack_save_v1';
const defaults = { sound: false, music: false, haptics: false, leftHanded: false,
  reducedMotion: false, largeText: false };
const record = (value) => value && typeof value === 'object' && !Array.isArray(value);

export function readSave(storage, levels) {
  let raw;
  try { raw = JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null'); } catch { /* Private browsing or invalid data. */ }
  const ids = new Set(levels.map(({id}) => id));
  const settings = Object.fromEntries(Object.entries(defaults).map(([name, fallback]) =>
    [name, typeof raw?.settings?.[name] === 'boolean' ? raw.settings[name] : fallback]));
  const valid = raw?.v === 1;
  return {
    v: 1,
    stars: Object.fromEntries(valid && record(raw.stars) ? Object.entries(raw.stars)
      .filter(([id,n]) => ids.has(id) && Number.isInteger(n) && n>=1 && n<=3) : []),
    boards: Object.fromEntries(valid && record(raw.boards) ? Object.entries(raw.boards)
      .filter(([id,moves]) => ids.has(id) && Array.isArray(moves)) : []),
    active: valid && ids.has(raw.active) ? raw.active : levels[0].id,
    settings,
    savedAt: valid && Number.isFinite(raw.savedAt) ? raw.savedAt : 0,
  };
}

export function restoreBoard(level, catalogue, moves) {
  const state = createGame(level,catalogue);
  if (!Array.isArray(moves)) return state;
  for (const move of moves) {
    if (!Array.isArray(move)) return createGame(level,catalogue);
    const [action,id,x,z,rotation] = move;
    const ok = Number.isInteger(id) && id>=0 && (action==='lift' ? lift(state,id) :
      action==='drop' && Number.isInteger(rotation) && rotation>=0 && rotation<4 &&
      drop(state,id,x,z,rotation));
    if (!ok) return createGame(level,catalogue);
  }
  return state;
}

export function saveBoard(save, state) {
  const id = state.level.id;
  save.active = id;
  const moves = state.history.map(({ type, id: item, placement }) => type==='drop'
    ? ['drop',item,placement.x,placement.z,placement.rotation] : ['lift',item]);
  if (moves.length) save.boards[id] = moves;
  else delete save.boards[id];
}

export function writeSave(storage, save, levels, { board = false, setting } = {}) {
  save.savedAt = Date.now();
  if (!storage) return;
  try {
    const latest = readSave(storage,levels);
    latest.active = save.active;
    latest.savedAt = save.savedAt;
    // Tabs may be playing different boxes. Merge scores and write only
    // the board or preference changed by this action.
    for (const [id, stars] of Object.entries(save.stars)) {
      latest.stars[id] = Math.max(stars,latest.stars[id] ?? 0);
    }
    if (board) {
      if (save.boards[save.active]) latest.boards[save.active] = save.boards[save.active];
      else delete latest.boards[save.active];
    }
    if (setting) latest.settings[setting] = save.settings[setting];
    storage.setItem(SAVE_KEY,JSON.stringify(latest));
    save.boards = latest.boards;
    save.stars = latest.stars;
  } catch { /* Keep the in-memory board playable. */ }
}
