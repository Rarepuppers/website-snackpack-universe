// Hunt rules. No DOM, no Three.js, no clock: the caller passes time in ms of play.
export const TRAY = 5, COMPASS_MS = 20000;
const SPAM = { taps: 5, within: 4000, rest: 3000 };
export function createHunt(made, saved) {
  const s = { targets: made.targets.slice(), golden: made.golden, found: [], goldenFound: false, gags: [],
    wrong: 0, hints: 0, compassAt: -COMPASS_MS, compassOn: {}, recent: [], restUntil: 0, lastBubble: -9999, doneAt: null };
  if (saved) {
    const unique = (list, valid) => Array.isArray(list) ? [...new Set(list.filter(valid))] : [];
    s.found = unique(saved.found, id => s.targets.includes(id));
    s.gags = unique(saved.gags, id => typeof id === 'string');
    s.goldenFound = saved.goldenFound === true;
    for (const key of ['wrong','hints']) if (Number.isSafeInteger(saved[key]) && saved[key] >= 0) s[key] = saved[key];
    for (const id of s.targets) {
      const value = saved.compassOn?.[id];
      if (Number.isSafeInteger(value) && value >= 0) s.compassOn[id] = value;
    }
    if (s.targets.length && s.found.length === s.targets.length)
      s.doneAt = Number.isFinite(saved.doneAt) ? saved.doneAt : 0;
  }
  return s;
}
export const saveHunt = s => structuredClone({ found: s.found, goldenFound: s.goldenFound, gags: s.gags, wrong: s.wrong, hints: s.hints, compassOn: s.compassOn, doneAt: s.doneAt });
export const tray = s => s.targets.filter(id => !s.found.includes(id)).slice(0, TRAY);
// `what` is a figure id, 'gag:<id>' or null for empty ground.
export function tap(s, what, now, allowBonusAfterClear=false) {
  const bonus = typeof what === 'string' || what === s.golden;
  if (what === null || (s.doneAt !== null && !(allowBonusAfterClear && bonus))) return { type: 'none' };
  if (now < s.restUntil) return { type: 'resting' };
  if (typeof what === 'string') {
    const id = what.slice(4), fresh = !s.gags.includes(id);
    if (fresh) s.gags.push(id);
    return { type: 'gag', id, fresh };
  }
  if (what === s.golden) { if (s.goldenFound) return { type: 'again', id: what }; s.goldenFound = true; return { type: 'golden', id: what }; }
  if (s.found.includes(what)) return { type: 'again', id: what };
  // Any target counts, even one still waiting to reach the tray.
  if (s.targets.includes(what)) {
    s.found.push(what); s.recent = [];
    if (s.found.length === s.targets.length) s.doneAt = now;
    return { type: 'found', id: what, done: s.doneAt !== null };
  }
  s.wrong++;
  s.recent = [...s.recent.filter(t => now - t < SPAM.within), now];
  if (s.recent.length >= SPAM.taps) { s.restUntil = now + SPAM.rest; s.recent = []; return { type: 'wrong', id: what, bubble: true, rest: true }; }
  const bubble = now - s.lastBubble >= 4000;
  if (bubble) s.lastBubble = now;
  return { type: 'wrong', id: what, bubble };
}
export const compassReady = (s, now) => s.doneAt === null && now - s.compassAt >= COMPASS_MS;
export function compass(s, now, selected) {
  if (!compassReady(s, now)) return null;
  const cards = tray(s);
  const id = cards.includes(selected) ? selected : cards[0];
  s.compassAt = now; s.hints++;
  s.compassOn[id] = (s.compassOn[id] || 0) + 1;
  return { id, narrow: s.compassOn[id] > 1 };
}
export const stars = s => ({ clear: s.doneAt !== null, sharp: s.doneAt !== null && s.hints <= 1, golden: s.doneAt !== null && s.goldenFound });
