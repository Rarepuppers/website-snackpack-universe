import { createGame, drop, lift, movePlaced, unpack } from './engine.js';

export const SAVE_KEY = 'neatpack_save_v1';
const keepsakes = ['secret_pick','secret_feather','secret_button'];
const shelfItems = [...keepsakes,'milestone_picnic','milestone_pantry','milestone_dispatch'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const defaults = { sound: false, music: false, haptics: false, leftHanded: false,
  reducedMotion: false, largeText: false, lining: false };
const matchingStoryLevel = (levels,id) => levels.some((level) => level.n && !level.date && level.id===id);
const record = (value) => value && typeof value === 'object' && !Array.isArray(value);

export function readSave(storage, levels) {
  let raw;
  try { raw = JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null'); } catch { /* Private browsing or invalid data. */ }
  const ids = new Set(levels.map(({id}) => id));
  const isDaily = (id) => /^daily-\d{4}-\d{2}-\d{2}$/.test(id);
  const best = (entry) => Number.isInteger(entry) && entry>=1 && entry<=3;
  const settings = Object.fromEntries(Object.entries(defaults).map(([name, fallback]) =>
    [name, typeof raw?.settings?.[name] === 'boolean' ? raw.settings[name] : fallback]));
  const valid = raw?.v === 1;
  return {
    v: 1,
    previewSeen: valid && raw.previewSeen===true,
    previewOrigin: valid && raw.active==='w2-01' && /^w1-\d\d$/.test(raw.previewOrigin) &&
      ids.has(raw.previewOrigin) ? raw.previewOrigin : null,
    stars: Object.fromEntries(valid && record(raw.stars) ? Object.entries(raw.stars)
      .filter(([id,n]) => ids.has(id) && Number.isInteger(n) && n>=1 && n<=3) : []),
    daily: Object.fromEntries(valid && record(raw.daily) ? Object.entries(raw.daily)
      .filter(([key,n]) => isDaily(`daily-${key}`) && best(n)) : []),
    dailyRecipeStart: valid && datePattern.test(raw.dailyRecipeStart) ? raw.dailyRecipeStart : null,
    requests: Object.fromEntries(valid && record(raw.requests) ? Object.entries(raw.requests)
      .filter(([id,flags]) => ids.has(id) && Number.isInteger(flags) && flags > 0 && flags <= 3) : []),
    favorites: valid && Array.isArray(raw.favorites) ?
      [...new Set(raw.favorites.filter((id) => ids.has(id)))]: [],
    secret: valid && Array.isArray(raw.secret) ? [...new Set(raw.secret.filter((id) =>
      keepsakes.includes(id)))] : [],
    shelf: Object.fromEntries(valid && record(raw.shelf) ? Object.entries(raw.shelf)
      .filter(([id,slot]) => shelfItems.includes(id) && Number.isInteger(slot) &&
        slot >= 0 && slot < 3) : []),
    shelfNew: valid && typeof raw.shelfNew === 'string' && (shelfItems.includes(raw.shelfNew) ||
      /^(?:trophy_(?:0[1-9]|1[0-2])|corgi_on_the_cob|belgian_waffle|bark_b_q|booklava)$/.test(raw.shelfNew))
      ? raw.shelfNew : null,
    theme: valid && typeof raw.theme==='string' ? raw.theme : '',
    boards: Object.fromEntries(valid && record(raw.boards) ? Object.entries(raw.boards)
      .filter(([id,moves]) => (ids.has(id) || isDaily(id)) && Array.isArray(moves)) : []),
    active: valid && (ids.has(raw.active) || isDaily(raw.active)) ? raw.active : levels[0].id,
    deferred: valid && matchingStoryLevel(levels,raw.deferred) ? raw.deferred : null,
    settings,
    savedAt: valid && Number.isFinite(raw.savedAt) ? raw.savedAt : 0,
  };
}

export function restoreBoard(level, catalogue, moves) {
  const state = createGame(level,catalogue);
  if (!Array.isArray(moves)) return state;
  for (const move of moves) {
    if (!Array.isArray(move)) return createGame(level,catalogue);
    const [action,id,x,z,rotation,tipped = false] = move;
    if (!Number.isInteger(id) || id < 0) return createGame(level,catalogue);
    let ok;
    if (action === 'unpack') ok = unpack(state,id);
    else if (action === 'lift') ok = lift(state,id);
    else if (typeof tipped === 'boolean' && Number.isInteger(rotation) && rotation >= 0 && rotation < 4) {
      if (action === 'drop') ok = drop(state,id,x,z,rotation,tipped);
      if (action === 'move') ok = movePlaced(state,id,x,z,rotation,tipped);
    }
    if (!ok) return createGame(level,catalogue);
  }
  return state;
}

export function saveBoard(save, state) {
  const id = state.level.id;
  save.active = id;
  const moves = state.history.map(({ type, id: item, placement }) => type==='drop' || type==='move'
    ? [type,item,placement.x,placement.z,placement.rotation,placement.tipped] :
    [type==='unpack' ? 'unpack' : 'lift',item]);
  if (moves.length) save.boards[id] = moves;
  else delete save.boards[id];
}

export function writeSave(storage, save, levels, { board = false, setting, theme = false, deferred = false, shelf, shelfNotice = false, favorite } = {}) {
  // The host rejects out-of-order snapshots. If the device clock moves
  // backwards while travelling, the next legitimate move still needs saving.
  save.savedAt = Math.max(Date.now(),(save.savedAt ?? 0)+1);
  if (!storage) return;
  try {
    const latest = readSave(storage,levels);
    latest.active = save.active;
    latest.previewSeen ||= save.previewSeen;
    latest.previewOrigin = save.previewOrigin;
    save.savedAt = latest.savedAt = Math.max(save.savedAt,latest.savedAt+1);
    // Tabs may be playing different boxes. Merge scores and write only
    // the board or preference changed by this action.
    for (const [id, stars] of Object.entries(save.stars)) {
      latest.stars[id] = Math.max(stars,latest.stars[id] ?? 0);
    }
    for (const [date,stars] of Object.entries(save.daily)) {
      latest.daily[date] = Math.max(stars,latest.daily[date] ?? 0);
    }
    latest.dailyRecipeStart ??= save.dailyRecipeStart;
    for (const [id,flags] of Object.entries(save.requests)) {
      latest.requests[id] = (latest.requests[id] ?? 0) | flags;
    }
    latest.secret = [...new Set([...latest.secret,...save.secret])];
    if (theme) latest.theme = save.theme;
    if (deferred) latest.deferred = save.deferred;
    for (const id of shelf ?? []) {
      if (Object.hasOwn(save.shelf,id)) latest.shelf[id] = save.shelf[id];
      else delete latest.shelf[id];
    }
    if (shelfNotice) latest.shelfNew = save.shelfNew;
    if (favorite) {
      const saved = new Set(latest.favorites);
      if (save.favorites.includes(favorite)) saved.add(favorite);
      else saved.delete(favorite);
      latest.favorites = [...saved];
    }
    if (board) {
      if (save.boards[save.active]) latest.boards[save.active] = save.boards[save.active];
      else delete latest.boards[save.active];
    }
    if (setting) latest.settings[setting] = save.settings[setting];
    storage.setItem(SAVE_KEY,JSON.stringify(latest));
    save.boards = latest.boards;
    save.stars = latest.stars;
    save.daily = latest.daily;
    save.dailyRecipeStart = latest.dailyRecipeStart;
    save.requests = latest.requests;
    save.favorites = latest.favorites;
    save.secret = latest.secret;
    save.deferred = latest.deferred;
    save.shelf = latest.shelf;
    save.shelfNew = latest.shelfNew;
  } catch { /* Keep the in-memory board playable. */ }
}
