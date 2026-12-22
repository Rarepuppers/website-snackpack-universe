// node --test play/labs/system-beat/dev/
const assert = require('node:assert/strict');
const { test } = require('node:test');
const E = require('../engine.js');
const CHART = require('../chart.js');

const mini = { bpm: 120, offsetMs: 0, notes: [{ beat: 2 }, { beat: 4, len: 2 }, { beat: 7 }] };
// beat times at 120 BPM: 2 -> 1.0 s, 4 -> 2.0 s, 6 (release) -> 3.0 s, 7 -> 3.5 s

test('the episode chart is playable: gaps, holds and run-up', () => {
  assert.deepEqual(E.validateChart(CHART), []);
  assert.equal(CHART.bars, 38);
  const ev = E.buildEvents(CHART);
  assert.equal(ev[ev.length - 1].beat, 148, 'Gate Break lands on bar 37 beat 0');
});

test('the path turns at every event and alternates north and east', () => {
  const ev = E.buildEvents(mini);
  const segs = E.buildPath(ev, 3);
  assert.deepEqual([ev[0].x, ev[0].z], [0, -6]);
  assert.deepEqual([ev[1].x, ev[1].z], [6, -6]);
  assert.equal(segs[2].hold, true, 'segment between hold press and release is an aura beam');
  const p = E.posAt(segs, 3, 5);
  assert.deepEqual([p.x, p.z], [6, -9]);
  assert.equal(p.hold, true);
});

test('tiles fill each straight without covering corners', () => {
  const ev = E.buildEvents(CHART);
  const segs = E.buildPath(ev, CHART.speed);
  const tiles = E.buildTiles(segs, CHART.speed);
  for (let i = 1; i < tiles.length; i++) assert.ok(tiles[i].beat >= tiles[i - 1].beat);
  for (const t of tiles) assert.ok(t.len > 0 && t.len <= 1 + 1e-9);
});

test('grades follow the story windows', () => {
  const run = E.createRun(mini);
  assert.equal(run.press(1.03).grade, 'perfect');
  run.update(1.9);
  assert.equal(run.press(2 - 0.08).grade, 'great');
  assert.equal(run.release(3 + 0.15).grade, "late"); // release windows are 1.5x wider
  assert.equal(run.press(3.5 - 0.12).grade, 'early');
  assert.ok(run.done());
  assert.equal(run.state.combo, 4);
});

test('a far-too-early tap is ignored, not punished', () => {
  const run = E.createRun(mini);
  assert.equal(run.press(0.5).stray, true);
  assert.equal(run.state.counts.miss, 0);
  assert.equal(run.press(1).grade, 'perfect');
});

test('a missed hold start drops its release without a second penalty', () => {
  const run = E.createRun(mini);
  run.press(1);
  run.update(2.2);
  assert.equal(run.state.counts.miss, 1);
  assert.equal(run.state.hp, 2);
  assert.equal(run.results[2].silent, true);
  assert.equal(run.press(3.5).grade, 'perfect');
  assert.equal(run.accuracy(), (1 + 0 + 1) / 3);
});

test('letting go of a hold too early breaks it', () => {
  const run = E.createRun(mini);
  run.press(1); run.press(2);
  const r = run.release(2.5);
  assert.equal(r.broke, true);
  assert.equal(run.state.counts.miss, 1);
});

test('hunter mode fails on the first miss', () => {
  const run = E.createRun(mini, { hunter: true });
  run.update(1.5);
  assert.equal(run.state.failed, true);
  assert.equal(run.rank(), 'F');
  assert.equal(run.press(2), null);
});

// 174 BPM: beats 4 and 4.25 are 86 ms apart, so their windows overlap.
const close = { bpm: 174, offsetMs: 0, speed: 3, notes: [{ beat: 2 }, { beat: 4 }, { beat: 4.25 }, { beat: 6 }] };
const at = (chart, beat) => E.beatTime(chart, beat);

test('a tap is matched to the nearest note, and the skipped one is missed first', () => {
  const run = E.createRun(close);
  run.press(at(close, 2));
  run.drain();
  const r = run.press(at(close, 4.25));
  assert.equal(r.e.beat, 4.25);
  assert.equal(r.grade, 'perfect');
  assert.deepEqual(run.drain().map(f => [f.e.beat, f.grade]), [[4, 'miss'], [4.25, 'perfect']]);
  assert.equal(run.state.combo, 1);
  assert.equal(run.state.hp, 2);
  assert.equal(run.press(at(close, 6)).grade, 'perfect');
  assert.ok(run.done());
});

test('close notes tapped in turn, slightly early or late, each get their own tap', () => {
  for (const off of [-0.04, 0, 0.04]) {
    const run = E.createRun(close);
    for (const e of run.events) assert.equal(run.press(e.time + off).e, e);
    assert.equal(run.state.counts.miss, 0);
  }
});

test('a tap exactly between two notes goes to the earlier one', () => {
  const chart = { bpm: 60, offsetMs: 0, notes: [{ beat: 2 }, { beat: 2.25 }] };
  const run = E.createRun(chart);
  assert.equal(run.press(2.125).e.beat, 2);
  assert.equal(run.state.counts.miss, 0);
});

test('skipping a hold start for a nearer tap drops its release without a second penalty', () => {
  const chart = { bpm: 60, offsetMs: 0, notes: [{ beat: 2, len: 0.05 }, { beat: 2.1 }] };
  const run = E.createRun(chart);
  assert.equal(run.press(2.1).e.beat, 2.1);
  assert.equal(run.state.counts.miss, 1);
  assert.equal(run.holding(), false);
  assert.ok(run.done());
});

test('extra presses during a hold are ignored', () => {
  const run = E.createRun(mini);
  run.press(1); run.press(2);
  assert.equal(run.press(2.95).ignored, true);
  assert.equal(run.release(3).grade, 'perfect');
  assert.equal(run.state.counts.miss, 0);
});

test('a tap that arrives before the frame registering a fatal miss scores nothing', () => {
  const chart = { bpm: 120, offsetMs: 0, notes: [{ beat: 4 }, { beat: 6 }] };
  const run = E.createRun(chart, { hunter: true });
  assert.equal(run.press(3), null); // no update() since beat 4 went by
  assert.equal(run.state.failed, true);
  assert.equal(run.state.score, 0);
  assert.equal(run.state.combo, 0);
  assert.equal(run.state.counts.perfect, 0);
  assert.deepEqual(run.drain().map(f => f.grade), ['miss']);
});

test('skipping to a nearer note also ends a Hunter run without scoring', () => {
  const run = E.createRun(close, { hunter: true });
  run.press(at(close, 2));
  const before = run.state.score;
  assert.equal(run.press(at(close, 4.25)), null);
  assert.equal(run.state.failed, true);
  assert.equal(run.state.score, before);
  assert.equal(run.results[2], null);
});

test('story mode stops scoring when overdue misses use the last HP', () => {
  const chart = { bpm: 120, offsetMs: 0, notes: [2, 3, 4, 6].map(beat => ({ beat })) };
  const run = E.createRun(chart);
  assert.equal(run.press(3), null);
  assert.equal(run.state.hp, 0);
  assert.equal(run.state.score, 0);
});

test('a late release that ends the run scores nothing', () => {
  const run = E.createRun(mini, { hunter: true });
  run.press(1); run.press(2);
  const before = run.state.score;
  assert.equal(run.release(3.3), null);
  assert.equal(run.state.failed, true);
  assert.equal(run.state.score, before);
});

test('charts with notes under half a beat apart or overlapping corners are rejected', () => {
  assert.ok(E.validateChart(close).some(p => p.startsWith('gap 0.25')));
  assert.ok(E.validateChart(close).some(p => p.startsWith('corners overlap')));
  const slow = { bpm: 120, offsetMs: 0, speed: 1.5, notes: [{ beat: 2 }, { beat: 2.5 }] };
  assert.deepEqual(E.validateChart(slow), ['corners overlap before beat 2.5']);
});

test('a perfect bot clears the episode at 100% and 125% with rank S', () => {
  for (const rate of [1, 1.25]) {
    const run = E.createRun(CHART);
    for (const e of run.events) e.kind === 'press' ? run.press(e.time) : run.release(e.time);
    assert.ok(run.done(), `rate ${rate}`);
    assert.equal(run.accuracy(), 1);
    assert.equal(run.rank(), 'S');
    assert.equal(run.state.maxCombo, run.events.length);
  }
});

test('calibration takes the median offset and drops outliers', () => {
  const clicks = [0, 0.6, 1.2, 1.8, 2.4, 3.0];
  const taps = [0.05, 0.64, 1.25, 1.86, 2.44, 3.3]; // last is 0.3 late but nearest click is 3.0 -> kept at 0.3
  const r = E.calibrate(taps.slice(0, 5), clicks);
  assert.ok(Math.abs(r.offset - 0.05) < 1e-9);
  assert.equal(E.calibrate([0.01], clicks), null);
});

test('practice starts at a checkpoint, leaves earlier notes out and never fails', () => {
  assert.deepEqual(E.checkpoints(CHART), [0, 32, 64, 96, 128]);
  const run = E.createRun(CHART, { practice: true, from: 64 });
  run.update(E.beatTime(CHART, 64) - 1);
  assert.equal(run.state.counts.miss, 0);
  assert.equal(run.press(E.beatTime(CHART, 64)).grade, 'perfect');
  assert.equal(run.accuracy(), 1);
  run.update(Infinity);
  assert.ok(run.done() && run.state.counts.miss > 3);
  assert.equal(run.state.failed, false);
});

test('a hold already under way at the checkpoint is left out whole', () => {
  const run = E.createRun(mini, { practice: true, from: 5 });
  assert.equal(run.results[2].grade, 'skip');
  assert.equal(run.press(3.5).grade, 'perfect');
  assert.ok(run.done());
});

test('after a pause inside a hold, letting go in the rewind is free and gripping again finishes it', () => {
  const run = E.createRun(mini);
  run.press(1); run.press(2);
  run.rewind(2.5); // paused at 2.5 s, the song backs up a second
  assert.equal(run.release(1.8).regrip, true);
  assert.equal(run.press(2.2).ignored, true);
  assert.equal(run.release(3).grade, 'perfect');
  assert.equal(run.state.counts.perfect, 3, 'nothing is judged twice');
  const lazy = E.createRun(mini);
  lazy.press(1); lazy.press(2); lazy.rewind(2.5); lazy.release(1.8); lazy.update(3.3);
  assert.equal(lazy.state.counts.miss, 1, 'never gripping again still misses the release');
});

test('badges need a finished run', () => {
  const run = E.createRun(mini);
  run.press(1); run.press(2); run.release(3);
  assert.deepEqual(run.badges(), { fullCombo: false, allPerfect: false });
  run.press(3.57);
  assert.deepEqual(run.badges(), { fullCombo: true, allPerfect: false });
});

test('checkChart accepts the fixture and names what is wrong', () => {
  assert.deepEqual(E.checkChart(CHART), []);
  const has = (change, text) => assert.ok(E.checkChart({ ...CHART, ...change }).some(p => p.includes(text)), text);
  has({ events: [{ beat: 140, fx: 'gateBreak' }] }, 'gateBreak must land on the last note');
  has({ events: [{ beat: 8, fx: 'boom' }, ...CHART.events] }, 'unknown fx boom');
  has({ sections: CHART.sections.filter(s => s.name !== 'build') }, 'does not follow');
  has({ notes: [{ beat: 4 }, ...CHART.notes] }, 'leave 2 bars of pulse');
  has({ bars: 30 }, 'outside 30 bars');
  has({ notes: [{ beat: 8, len: 0 }] }, 'positive len');
});

test('the phone test tracks each route and needs Bluetooth plus one other', () => {
  const P = require('../phone-test.js');
  const cals = [], runs = [];
  for (const [route, base] of [['speaker', 40], ['bluetooth', 190]]) {
    for (const d of [-10, 0, 12]) cals.push({ route, offsetMs: base + d });
    for (let i = 0; i < 3; i++) runs.push({ route, mode: 'story', rate: 1 });
    runs.push({ route, mode: 'hunter', rate: 1 });
  }
  assert.equal(P.summary(cals, runs).done, false, 'Overdrive is still to do');
  runs.push({ route: 'speaker', mode: 'story', rate: 1.25 }, { route: 'bluetooth', mode: 'story', rate: 1.25 });
  assert.equal(P.summary(cals, runs).done, true);
  cals.push({ route: 'speaker', offsetMs: 80 });
  assert.equal(P.summary(cals, runs).routes[0].steady, false, 'the last three count');
});

// ---------- world rules ----------
const beats = (...b) => b.map(beat => ({ beat }));
const world = (notes, events) => E.prepareChart({ bpm: 120, bars: 8, notes,
  sections: [{ name: 'a', from: 0, to: 8, energy: 1 }], events: [...events, { beat: 28, fx: 'gateBreak' }] });
const pathOf = c => { const ev = E.buildEvents(c); return { ev, segs: E.buildPath(ev, c.speed, { motion: c.events }) }; };

test('a shadow tile carries the Core 2 m straight on, then the path turns as usual', () => {
  const c = world(beats(8, 10, 12, 28), [{ beat: 10, fx: 'shift' }]);
  assert.deepEqual(E.checkChart(c), []);
  const { ev, segs } = pathOf(c);
  const plain = pathOf(world(beats(8, 10, 12, 28), []));
  assert.deepEqual([ev[1].x, ev[1].z], [plain.ev[1].x, plain.ev[1].z], 'the tap itself does not move');
  assert.deepEqual([ev[2].x - plain.ev[2].x, ev[2].z - plain.ev[2].z], [2, 0]);
  assert.deepEqual(E.buildLandings(segs).map(l => [l.x, l.y, l.z, l.beat]), [[ev[1].x + 2, 0, ev[1].z, 10]]);
  const a = E.posAt(segs, 3, 10), mid = E.posAt(segs, 3, 10.125);
  assert.deepEqual([a.x, a.z], [ev[1].x, ev[1].z], 'the hop starts from the corner');
  assert.ok(mid.y > 0.7);
});

test('a rewind runs backwards above the road for 4 beats, then snaps to where it began', () => {
  const c = world(beats(8, 10, 12, 14, 16, 18, 28), [{ beat: 12, fx: 'rewind' }]);
  assert.deepEqual(E.checkChart(c), []);
  const { ev, segs } = pathOf(c);
  assert.equal(ev[3].y, 0.6);
  assert.ok(ev[3].x + -ev[3].z < ev[2].x + -ev[2].z, 'beat 14 is behind beat 12');
  const [, back] = E.buildLandings(segs);
  assert.deepEqual([back.x, back.y, back.z, back.beat], [ev[2].x, 0, ev[2].z, 16]);
  assert.ok(ev[5].x + -ev[5].z > ev[2].x + -ev[2].z, 'and it goes on forward');
});

test('world rules never change when a tap is due', () => {
  const notes = beats(8, 10, 12, 14, 16, 18, 28);
  const run = E.createRun(world(notes, [{ beat: 8, fx: 'shift' }, { beat: 12, fx: 'rewind' }])), plain = E.createRun(world(notes, []));
  assert.deepEqual(run.events.map(e => e.time), plain.events.map(e => e.time));
});

test('world rules in the wrong place are named', () => {
  const says = (notes, events, text) => assert.ok(E.checkChart(world(notes, events)).some(p => p.includes(text)), text);
  says(beats(8, 28), [{ beat: 10, fx: 'shift' }], 'shift at beat 10 needs a tap note');
  says(beats(8, 10, 28), [{ beat: 10, fx: 'rewind' }], 'needs a tap at beat 14');
  says(beats(8, 10, 12, 14, 28), [{ beat: 10, fx: 'rewind' }, { beat: 12, fx: 'shift' }], 'starts inside');
  says([{ beat: 8, len: 2 }, { beat: 28 }], [{ beat: 8, fx: 'shift' }], 'needs a tap note');
  says(beats(8, 10, 14, 14.5, 28), [{ beat: 10, fx: 'rewind' }], 'leave a full beat after the snap back');
  says(beats(8, 24, 28), [{ beat: 24, fx: 'rewind' }], 'runs into the Gate');
});
