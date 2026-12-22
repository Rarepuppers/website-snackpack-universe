/* System Beat phase 0 engine: chart events, path geometry, judging and calibration.
   Pure functions, no DOM, so node tests and the browser share it. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SBEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Seconds either side of the beat. Release windows are wider: letting go is less precise.
  const STORY = { perfect: 0.045, great: 0.090, ok: 0.140, release: 0.180, hp: 3 };
  const HUNTER = { perfect: 0.045, great: 0.070, ok: 0.140, release: 0.180, hp: 1 };
  const DIRS = [[0, -1], [1, 0]]; // 0 = north (-z), 1 = east (+x); every turn swaps them
  const SCORE = { perfect: 300, great: 200, early: 100, late: 100, miss: 0 };
  const WEIGHT = { perfect: 1, great: 0.7, early: 0.4, late: 0.4, miss: 0 };
  const RANKS = [[0.95, 'S'], [0.9, 'A'], [0.8, 'B'], [0.7, 'C'], [0.6, 'D'], [0.5, 'E']];

  function beatTime(chart, beat) { return chart.offsetMs / 1000 + beat * 60 / chart.bpm; }

  // Every corner of the path is an event: a tap is one press, a hold is a press and a release.
  function buildEvents(chart) {
    const ev = [];
    chart.notes.forEach((n, i) => {
      ev.push({ beat: n.beat, kind: 'press', note: i, hold: !!n.len });
      if (n.len) ev.push({ beat: n.beat + n.len, kind: 'release', note: i, hold: true });
    });
    ev.sort((a, b) => a.beat - b.beat);
    ev.forEach((e, i) => { e.i = i; e.time = beatTime(chart, e.beat); });
    return ev;
  }

  const MIN_GAP = 0.5; // beats between any two events, in every mode
  const CORNER = 1;    // path units a corner tile covers, half either side of its point

  function validateChart(chart) {
    const problems = [];
    const ev = buildEvents(chart);
    for (let i = 1; i < ev.length; i++) {
      const gap = ev[i].beat - ev[i - 1].beat;
      if (gap < MIN_GAP - 1e-9) problems.push(`gap ${gap} before beat ${ev[i].beat}`);
      if (gap * chart.speed < CORNER - 1e-9) problems.push(`corners overlap before beat ${ev[i].beat}`);
    }
    let open = null;
    for (const e of ev) {
      if (open !== null && !(e.kind === 'release' && e.note === open)) problems.push(`event inside hold at beat ${e.beat}`);
      if (e.kind === 'press' && e.hold) open = e.note;
      if (e.kind === 'release') open = null;
    }
    if (ev.length && ev[0].beat < 1) problems.push('first note needs a run-up');
    return problems;
  }

  function buildPath(events, speed, tail = 8) {
    const segs = [];
    let x = 0, z = 0, d = 0, b = 0, hold = false;
    for (const e of events) {
      const len = (e.beat - b) * speed;
      segs.push({ b0: b, b1: e.beat, x0: x, z0: z, dir: d, len, hold });
      x += DIRS[d][0] * len; z += DIRS[d][1] * len;
      e.x = x; e.z = z; e.dirIn = d; e.dirOut = d ^ 1;
      b = e.beat; d ^= 1;
      if (e.kind === 'press' && e.hold) hold = true;
      if (e.kind === 'release') hold = false;
    }
    segs.push({ b0: b, b1: b + tail, x0: x, z0: z, dir: d, len: tail * speed, hold: false, tail: true });
    return segs;
  }

  function posAt(segs, speed, beat) {
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].b0 <= beat) lo = m; else hi = m - 1; }
    const s = segs[lo];
    const t = (beat - s.b0) * speed;
    return { x: s.x0 + DIRS[s.dir][0] * t, z: s.z0 + DIRS[s.dir][1] * t, dir: s.dir, seg: lo, hold: s.hold, tail: !!s.tail };
  }

  // Straight tiles between corners. Corners (and the start pad) cover 0.5 either side of their point.
  function buildTiles(segs, speed) {
    const tiles = [];
    for (const s of segs) {
      if (s.tail) continue;
      const R = s.len - 1;
      if (R <= 1e-6) continue;
      const n = Math.ceil(R - 1e-6), step = R / n;
      for (let k = 0; k < n; k++) {
        const dist = 0.5 + (k + 0.5) * step;
        tiles.push({ x: s.x0 + DIRS[s.dir][0] * dist, z: s.z0 + DIRS[s.dir][1] * dist, dir: s.dir, len: step, beat: s.b0 + dist / speed, hold: s.hold });
      }
    }
    return tiles;
  }

  function grade(dt, w) {
    const a = Math.abs(dt);
    if (a <= w.perfect) return 'perfect';
    if (a <= w.great) return 'great';
    return dt < 0 ? 'early' : 'late';
  }

  function createRun(chart, opts = {}) {
    const win = opts.hunter ? HUNTER : STORY;
    const events = buildEvents(chart);
    const res = new Array(events.length).fill(null);
    const feed = [];
    const s = { hp: win.hp, maxHp: win.hp, combo: 0, maxCombo: 0, score: 0, offsets: [],
      counts: { perfect: 0, great: 0, early: 0, late: 0, miss: 0 }, failed: false };
    let cursor = 0, holding = null;

    const partner = e => { for (let j = e.i + 1; j < events.length; j++) if (events[j].note === e.note) return events[j]; return null; };
    function apply(e, g, dt, silent) {
      res[e.i] = { grade: g, dt, silent: !!silent };
      if (!silent) {
        s.counts[g]++;
        if (g === 'miss') { s.combo = 0; s.hp = Math.max(0, s.hp - 1); if (s.hp === 0) s.failed = true; }
        else {
          s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
          s.score += SCORE[g] * (s.combo >= 30 ? 2 : s.combo >= 10 ? 1.5 : 1);
          if (e.kind === 'press') s.offsets.push(dt);
        }
      }
      feed.push({ e, grade: g, dt, silent: !!silent });
      while (cursor < events.length && res[cursor]) cursor++;
    }
    function miss(e) {
      if (holding === e) holding = null;
      apply(e, 'miss', null);
      // A missed hold start drops its release too, without a second penalty.
      if (e.kind === 'press' && e.hold) { const r = partner(e); if (r && !res[r.i]) apply(r, 'miss', null, true); }
    }
    function update(t) {
      while (!s.failed && cursor < events.length) {
        const e = events[cursor];
        if (t - e.time <= (e.kind === 'release' ? win.release : win.ok)) break;
        miss(e);
      }
    }
    // The open press nearest to t. A tie goes to the earlier note.
    function nearestPress(t) {
      let best = null;
      for (let i = cursor; i < events.length && events[i].time - t <= win.ok; i++) {
        const e = events[i];
        if (e.kind === 'press' && (!best || Math.abs(t - e.time) < Math.abs(t - best.time))) best = e;
      }
      return best;
    }
    function press(t) {
      update(t);
      if (s.failed) return null; // update may have just counted the miss that ended the run
      if (holding) return { ignored: true };
      if (cursor >= events.length) return { ignored: true };
      const e = nearestPress(t);
      if (!e) return { stray: true, dt: t - events[cursor].time }; // far too early: ignored, never punished
      // Notes the player skipped are missed first, and those misses can end the run.
      while (events[cursor] !== e) { miss(events[cursor]); if (s.failed) return null; }
      const dt = t - e.time;
      const g = grade(dt, win);
      if (e.hold) holding = partner(e);
      apply(e, g, dt);
      return { e, grade: g, dt };
    }
    function release(t) {
      update(t);
      if (s.failed || !holding) return null;
      const r = holding; holding = null;
      const dt = t - r.time;
      if (dt < -win.release) { apply(r, 'miss', dt); return { e: r, grade: 'miss', dt, broke: true }; }
      const g = grade(dt, { perfect: win.perfect * 1.5, great: win.great * 1.5 });
      apply(r, g, dt);
      return { e: r, grade: g, dt };
    }
    function accuracy() {
      let sum = 0, n = 0;
      for (const r of res) if (r && !r.silent) { sum += WEIGHT[r.grade]; n++; }
      return n ? sum / n : 1;
    }
    return {
      events, results: res, state: s, press, release, update,
      drain: () => feed.splice(0),
      done: () => cursor >= events.length,
      holding: () => !!holding,
      accuracy,
      rank: () => rankFor(accuracy(), s.failed),
    };
  }

  function rankFor(acc, failed) {
    if (failed) return 'F';
    for (const [min, r] of RANKS) if (acc >= min) return r;
    return 'F';
  }

  function stats(values) {
    const v = values.filter(x => typeof x === 'number');
    if (!v.length) return { n: 0, mean: 0, sd: 0, median: 0 };
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
    const sorted = [...v].sort((a, b) => a - b);
    const m = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
    return { n: v.length, mean, sd, median };
  }

  // Taps against metronome clicks, both in heard-audio seconds. Returns the player's offset.
  function calibrate(taps, clicks) {
    const d = [];
    for (const t of taps) {
      let best = null;
      for (const c of clicks) { const v = t - c; if (best === null || Math.abs(v) < Math.abs(best)) best = v; }
      if (best !== null && Math.abs(best) < 0.35) d.push(best);
    }
    if (d.length < 4) return null;
    const st = stats(d);
    return { offset: st.median, sd: st.sd, n: st.n };
  }

  return { STORY, HUNTER, DIRS, beatTime, buildEvents, validateChart, buildPath, posAt, buildTiles, createRun, rankFor, stats, calibrate };
});
