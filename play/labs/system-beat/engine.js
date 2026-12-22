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

  // Fills in what a song's JSON leaves to defaults, so the page can treat every chart alike.
  function prepareChart(json) {
    const c = { beatsPerBar: 4, speed: 3, offsetMs: 0, events: [], ...json };
    c.sectionAt = bar => c.sections.find(s => bar >= s.from && bar < s.to) || c.sections[c.sections.length - 1];
    return c;
  }

  // Practice checkpoints: every 8 bars that still have something to play, as beats.
  function checkpoints(chart, every = 8) {
    const ev = buildEvents(chart), out = [];
    for (let b = 0; b < ev[ev.length - 1].beat; b += every * chart.beatsPerBar) out.push(b);
    return out;
  }

  const FX = ['drop', 'accent', 'shift', 'rewind', 'gateBreak'];
  const MIN_LEAD_IN = 2; // bars of audible pulse before the first input

  // The full contract for a shipped song: everything validateChart covers, plus structure and play-throughs.
  function checkChart(chart) {
    const problems = [];
    const beats = chart.notes || [];
    if (!beats.length) return ['no notes'];
    if (!(chart.bpm >= 60 && chart.bpm <= 200)) problems.push(`bpm ${chart.bpm} is outside 60-200`);
    if (!Number.isFinite(chart.offsetMs)) problems.push('offsetMs is missing');
    if (chart.beatsPerBar !== 4) problems.push('launch charts are 4/4 only');
    for (const n of beats) {
      if (!Number.isFinite(n.beat)) problems.push('a note has no beat');
      if ('len' in n && !(n.len > 0)) problems.push(`hold at beat ${n.beat} needs a positive len`);
    }
    if (problems.length) return problems;
    problems.push(...validateChart(chart));
    const ev = buildEvents(chart), last = ev[ev.length - 1].beat;
    if (ev[0].beat < MIN_LEAD_IN * chart.beatsPerBar) problems.push(`first note at beat ${ev[0].beat}: leave ${MIN_LEAD_IN} bars of pulse`);
    if (!(last < chart.bars * chart.beatsPerBar)) problems.push(`last note at beat ${last} is outside ${chart.bars} bars`);
    const sections = chart.sections || [];
    if (!sections.length || sections[0].from !== 0) problems.push('sections must start at bar 0');
    sections.forEach((s, i) => {
      if (!(s.to > s.from)) problems.push(`section ${s.name} is empty`);
      if (i && s.from !== sections[i - 1].to) problems.push(`section ${s.name} does not follow ${sections[i - 1].name}`);
      if (!(s.energy >= 0 && s.energy <= 1)) problems.push(`section ${s.name} needs energy 0-1`);
    });
    if (sections.length && sections[sections.length - 1].to < chart.bars) problems.push('sections stop before the last bar');
    const fx = chart.events || [];
    fx.forEach((e, i) => {
      if (!FX.includes(e.fx)) problems.push(`unknown fx ${e.fx} at beat ${e.beat}`);
      if (i && e.beat < fx[i - 1].beat) problems.push(`fx at beat ${e.beat} is out of order`);
    });
    const gates = fx.filter(e => e.fx === 'gateBreak');
    if (gates.length !== 1 || gates[0].beat !== last) problems.push(`one gateBreak must land on the last note, beat ${last}`);
    problems.push(...checkMotion(chart, ev));
    if (problems.length) return problems;
    // A perfect player, then one who is 40 ms out either way in real time, at both speeds.
    for (const rate of [1, 1.25]) for (const err of [0, 0.04]) {
      const run = createRun(chart);
      run.events.forEach((e, i) => run[e.kind](e.time + (i % 2 ? err : -err) * rate));
      if (!run.done() || run.state.counts.miss) problems.push(`${err * 1000} ms player misses at ${rate * 100}%`);
    }
    // Leaving out any one note must cost that note only.
    for (const skip of beats.keys()) {
      const run = createRun(chart);
      for (const e of run.events) if (e.note !== skip) run[e.kind](e.time);
      run.update(Infinity);
      const c = run.state.counts, lost = beats[skip].len ? 2 : 1;
      if (c.miss !== 1 || c.perfect !== run.events.length - lost) problems.push(`skipping the note at beat ${beats[skip].beat} spoils others`);
    }
    return problems;
  }

  // Shadow and rewind tiles: each starts and lands on a plain tap, and the new road never covers a corner.
  function checkMotion(chart, ev) {
    const problems = [], last = ev[ev.length - 1].beat;
    const tap = beat => ev.some(e => e.beat === beat && e.kind === 'press' && !e.hold);
    const inHold = beat => ev.some((e, i) => e.kind === 'press' && e.hold && e.beat <= beat && beat <= ev[i + 1].beat);
    let busy = -Infinity;
    for (const m of (chart.events || []).filter(e => e.fx === 'shift' || e.fx === 'rewind')) {
      const end = m.fx === 'rewind' ? m.beat + REWIND : m.beat;
      if (!tap(m.beat)) problems.push(`${m.fx} at beat ${m.beat} needs a tap note`);
      if (m.fx === 'rewind' && !tap(end)) problems.push(`rewind from beat ${m.beat} needs a tap at beat ${end} to snap back`);
      if (m.beat <= busy) problems.push(`${m.fx} at beat ${m.beat} starts inside the last one`);
      if (inHold(m.beat) || inHold(end)) problems.push(`${m.fx} at beat ${m.beat} touches a hold`);
      if (m.fx === 'rewind' && ev.some(e => e.beat > end && e.beat < end + 1)) problems.push(`leave a full beat after the snap back at beat ${end}`);
      if (end >= last) problems.push(`${m.fx} at beat ${m.beat} runs into the Gate`);
      busy = end;
    }
    if (problems.length) return problems;
    const segs = buildPath(ev, chart.speed, { motion: chart.events });
    const pads = [...ev, ...buildLandings(segs)];
    for (let i = 0; i < pads.length; i++) for (let j = i + 1; j < pads.length; j++) {
      const a = pads[i], b = pads[j], dx = Math.abs(a.x - b.x), dz = Math.abs(a.z - b.z);
      if (dx + dz > 1e-6 && dx < CORNER - 1e-6 && dz < CORNER - 1e-6 && Math.abs(a.y - b.y) < 0.35) problems.push(`corners at beats ${a.beat} and ${b.beat} overlap`);
    }
    return problems;
  }

  // Numbers a charter compares between songs.
  function chartStats(chart) {
    const ev = buildEvents(chart), secs = beatTime(chart, ev[ev.length - 1].beat);
    let peak = 0;
    for (const a of ev) peak = Math.max(peak, ev.filter(b => b.beat >= a.beat && b.beat < a.beat + chart.beatsPerBar).length);
    return { inputs: ev.length, holds: chart.notes.filter(n => n.len).length, perSecond: +(ev.length / secs).toFixed(2), peakPerBar: peak,
      halfBeatGaps: ev.filter((e, i) => i && e.beat - ev[i - 1].beat < 1).length };
  }

  // World rules change where the path goes, never when a tap is due.
  const SHIFT = 2;   // units a shadow tile throws the Core across to the next lane
  const LIFT = 0.6;  // height of the rewind path over the road it retraces
  const REWIND = 4;  // beats
  const HOP = 0.25;  // beats the Core spends in the air between lanes

  function buildPath(events, speed, { tail = 8, motion = [] } = {}) {
    const segs = [];
    let x = 0, y = 0, z = 0, d = 0, b = 0, sign = 1, hold = false, jump = null, home = null;
    for (const e of events) {
      const len = (e.beat - b) * speed;
      segs.push({ b0: b, b1: e.beat, x0: x, y0: y, z0: z, dir: d, sign, len, hold, jump });
      x += DIRS[d][0] * len * sign; z += DIRS[d][1] * len * sign;
      e.x = x; e.y = y; e.z = z; e.dirIn = d; e.dirOut = d ^ 1; e.sign = sign;
      b = e.beat; jump = null;
      if (e.kind === 'press' && e.hold) hold = true;
      if (e.kind === 'release') hold = false;
      const here = { x, y, z }, rule = motion.find(m => m.beat === e.beat && (m.fx === 'shift' || m.fx === 'rewind'));
      if (home && e.beat >= home.until - 1e-9) {
        jump = here; ({ x, y, z } = home); sign = 1; home = null; // snap back to where the rewind began
      } else if (rule && rule.fx === 'shift') {
        jump = here; x += DIRS[d][0] * SHIFT * sign; z += DIRS[d][1] * SHIFT * sign;
        e.rule = 'shift';
      } else if (rule) {
        jump = here; home = { x, y, z, until: e.beat + REWIND }; y += LIFT; sign = -1;
        e.rule = 'rewind';
      }
      e.outSign = sign;
      d ^= 1;
    }
    segs.push({ b0: b, b1: b + tail, x0: x, y0: y, z0: z, dir: d, sign, len: tail * speed, hold: false, tail: true, jump });
    return segs;
  }

  function posAt(segs, speed, beat) {
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].b0 <= beat) lo = m; else hi = m - 1; }
    const s = segs[lo];
    const t = (beat - s.b0) * speed * s.sign;
    const p = { x: s.x0 + DIRS[s.dir][0] * t, y: s.y0, z: s.z0 + DIRS[s.dir][1] * t, dir: s.dir, sign: s.sign, seg: lo, hold: s.hold, tail: !!s.tail };
    const k = (beat - s.b0) / HOP;
    if (s.jump && k < 1) {
      for (const a of ['x', 'y', 'z']) p[a] = s.jump[a] + (p[a] - s.jump[a]) * k;
      p.y += Math.sin(Math.PI * k) * 0.8;
    }
    return p;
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
        const dist = 0.5 + (k + 0.5) * step, t = dist * s.sign;
        tiles.push({ x: s.x0 + DIRS[s.dir][0] * t, y: s.y0, z: s.z0 + DIRS[s.dir][1] * t, dir: s.dir, sign: s.sign, len: step, beat: s.b0 + dist / speed, hold: s.hold });
      }
    }
    return tiles;
  }

  // Where the Core comes down after a jump.
  function buildLandings(segs) {
    return segs.filter(s => s.jump).map(s => ({ x: s.x0, y: s.y0, z: s.z0, dir: s.dir, sign: s.sign, beat: s.b0 }));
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
      counts: { perfect: 0, great: 0, early: 0, late: 0, miss: 0 }, skips: 0, failed: false };
    let cursor = 0, holding = null, rewoundFrom = -Infinity;
    // Practice can start at a checkpoint: earlier notes, and holds already under way, are left out.
    if (opts.from) {
      for (const e of events) if (chart.notes[e.note].beat < opts.from) res[e.i] = { grade: 'skip', dt: null, silent: true };
      while (cursor < events.length && res[cursor]) cursor++;
    }

    const partner = e => { for (let j = e.i + 1; j < events.length; j++) if (events[j].note === e.note) return events[j]; return null; };
    function apply(e, g, dt, silent) {
      res[e.i] = { grade: g, dt, silent: !!silent };
      if (!silent) {
        s.counts[g]++;
        if (g === 'miss') { s.combo = 0; if (!opts.practice) { s.hp = Math.max(0, s.hp - 1); if (s.hp === 0) s.failed = true; } }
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
      while (events[cursor] !== e) { s.skips++; miss(events[cursor]); if (s.failed) return null; }
      const dt = t - e.time;
      const g = grade(dt, win);
      if (e.hold) holding = partner(e);
      apply(e, g, dt);
      return { e, grade: g, dt };
    }
    function release(t) {
      update(t);
      if (s.failed || !holding) return null;
      if (t < rewoundFrom) return { regrip: true }; // replaying music already judged: letting go costs nothing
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
      // After a pause the song backs up; t is the judged time it had reached.
      rewind: t => { rewoundFrom = t; },
      badges: () => ({ fullCombo: cursor >= events.length && !s.failed && s.counts.miss === 0,
        allPerfect: cursor >= events.length && !s.failed && s.counts.perfect > 0 && ['great', 'early', 'late', 'miss'].every(g => !s.counts[g]) }),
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

  return { STORY, HUNTER, DIRS, beatTime, buildEvents, prepareChart, checkpoints, validateChart, checkChart, chartStats, buildPath, posAt, buildTiles, buildLandings, createRun, rankFor, stats, calibrate };
});
