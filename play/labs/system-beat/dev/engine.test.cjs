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
