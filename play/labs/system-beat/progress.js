/* What a player has earned. One versioned save, pure functions, no DOM.
   Song grades, story clears and Hunter Rank are separate: a B clear can still raise the rank. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SBProgress = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSION = 1;
  const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  // Reading order. Trials raise the Hunter Rank.
  const ORDER = ['w0e0', ...[1, 2, 3, 4].flatMap(w => [1, 2, 3, 4, 't'].map(e => `w${w}${e === 't' ? 't' : 'e' + e}`))];
  const TRIAL_RANK = { w1t: 'E', w2t: 'D', w3t: 'C', w4t: 'B' };
  const worldOf = id => Number(id[1]);
  const isFree = id => ORDER.includes(id) && worldOf(id) <= 1;
  // Placeholder economy: tune once there is something to spend Stones on.
  const STONES = { firstClear: 50, replay: 5, rank: { S: 50, A: 40, B: 30, C: 20, D: 10, E: 5, F: 0 } };
  const TITLES = {
    pitch: 'EX-Rank Absolute Pitch', training: 'Emerged from Closed-Door Training',
    cafe: 'I Just Want to Open a Café', echo: 'Echo Conductor',
  };

  const fresh = () => ({ v: VERSION, songs: {}, story: [], stones: 0, perfects: 0, titles: [] });
  const num = v => (Number.isFinite(v) && v >= 0 ? v : 0);

  // Reads any save, old or damaged, and returns a usable one. `newer` means a later app wrote it: don't overwrite.
  function load(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { save: fresh(), newer: false };
    if (raw.v > VERSION) return { save: fresh(), newer: true };
    const s = fresh();
    s.stones = num(raw.stones); s.perfects = num(raw.perfects);
    if (Array.isArray(raw.story)) s.story = ORDER.filter(id => raw.story.includes(id));
    if (Array.isArray(raw.titles)) s.titles = Object.keys(TITLES).filter(t => raw.titles.includes(t));
    for (const [id, r] of Object.entries(raw.songs && typeof raw.songs === 'object' ? raw.songs : {})) {
      if (!r || typeof r !== 'object') continue;
      const best = {};
      for (const [k, b] of Object.entries(r.best && typeof r.best === 'object' ? r.best : {})) {
        if (b && RANKS.includes(b.rank) && Number.isFinite(b.score)) best[k] = { rank: b.rank, acc: num(b.acc), score: b.score };
      }
      s.songs[id] = { best, clears: num(r.clears), practice: num(r.practice), fullCombo: !!r.fullCombo, allPerfect: !!r.allPerfect };
    }
    return { save: s, newer: false };
  }

  // Phase 0 kept bests for the timing song under "story_1", "hunter_1.25" and so on.
  function fromLab(best) { return load({ v: 1, songs: { lab: { best } } }).save; }

  const hunterRank = save => ORDER.reduce((r, id) => (TRIAL_RANK[id] && save.story.includes(id) ? TRIAL_RANK[id] : r), 'F');

  // One locked song a day, the same for everyone on that local date.
  function dayKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  function dailySong(day, ids = ORDER) {
    const pool = ids.filter(id => ORDER.includes(id) && !isFree(id));
    if (!pool.length) return null;
    const [y, m, d] = day.split('-').map(Number);
    return pool[(Math.round(Date.UTC(y, m - 1, d) / 864e5) * 7) % pool.length];
  }

  // owned: free play. next: owned, but the story has not reached it. daily: today's preview. locked: needs the Full Game.
  // Ask when a run starts and keep the answer, so a run that crosses midnight still counts.
  function access(id, save, { full = false, day, ids = ORDER } = {}) {
    if (!ORDER.includes(id)) return 'owned'; // the timing song
    if (!full && !isFree(id)) return day && dailySong(day, ids) === id ? 'daily' : 'locked';
    const before = ids.filter(o => ORDER.indexOf(o) < ORDER.indexOf(id) && ORDER.includes(o));
    return before.every(o => save.story.includes(o)) ? 'owned' : 'next';
  }

  // Returns a new save and what changed. Practice never earns grades, Stones or story.
  function record(save, run) {
    const s = structuredClone(save), out = { stones: 0, titles: [], hunterRank: null, storyClear: false, newBest: false };
    const song = s.songs[run.song] = s.songs[run.song] || { best: {}, clears: 0, practice: 0, fullCombo: false, allPerfect: false };
    const title = t => { if (!s.titles.includes(t)) { s.titles.push(t); out.titles.push(TITLES[t]); } };
    if (run.failed) return { save: s, out };
    if (run.mode === 'practice') {
      if (!run.from) { song.practice++; if (song.practice >= 10) title('cafe'); }
      return { save: s, out };
    }
    const key = `${run.mode}_${run.rate}`, old = song.best[key];
    out.stones = song.clears ? STONES.replay : STONES.firstClear;
    out.stones += Math.max(0, STONES.rank[run.rank] - (old ? STONES.rank[old.rank] : 0));
    if (!old || run.score > old.score) out.newBest = true;
    song.best[key] = {
      rank: old && RANKS.indexOf(old.rank) > RANKS.indexOf(run.rank) ? old.rank : run.rank,
      acc: Math.max(run.acc, old ? old.acc : 0), score: Math.max(run.score, old ? old.score : 0),
    };
    song.clears++;
    song.fullCombo = song.fullCombo || !!run.fullCombo; song.allPerfect = song.allPerfect || !!run.allPerfect;
    s.perfects += run.perfects; s.stones += out.stones;
    if (s.perfects >= 1000) title('pitch');
    if (run.rank === 'S' && song.practice > 0) title('training');
    if (run.access === 'owned' && ORDER.includes(run.song) && !s.story.includes(run.song)) {
      const was = hunterRank(s);
      s.story = ORDER.filter(id => s.story.includes(id) || id === run.song);
      out.storyClear = true;
      if (hunterRank(s) !== was) out.hunterRank = hunterRank(s);
      if (run.song === 'w3e3') title('echo'); // reaching 3.4
    }
    return { save: s, out };
  }

  function bestRank(save, id) {
    const r = Object.values((save.songs[id] || { best: {} }).best).map(b => RANKS.indexOf(b.rank));
    return r.length ? RANKS[Math.max(...r)] : null;
  }

  return { VERSION, ORDER, TITLES, STONES, fresh, load, fromLab, isFree, hunterRank, dayKey, dailySong, access, record, bestRank };
});
