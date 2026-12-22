const assert = require('node:assert/strict');
const { test } = require('node:test');
const P = require('../progress.js');
const clear = (song, more = {}) => ({ song, mode: 'story', rate: 1, rank: 'B', acc: 0.85, score: 5000, perfects: 100, access: 'owned', ...more });
const play = (save, ...runs) => runs.reduce((s, r) => P.record(s, r).save, save);

test('there are 21 songs and six are free', () => {
  assert.equal(P.ORDER.length, 21);
  assert.equal(P.ORDER.filter(P.isFree).length, 6);
});

test('a B clear of the Trial raises Hunter Rank once, and replays do not', () => {
  const s = play(P.fresh(), ...['w0e0', 'w1e1', 'w1e2', 'w1e3', 'w1e4'].map(id => clear(id)));
  assert.equal(P.hunterRank(s), 'F');
  const first = P.record(s, clear('w1t'));
  assert.equal(first.out.hunterRank, 'E');
  const again = P.record(first.save, clear('w1t', { rank: 'S' }));
  assert.equal(again.out.hunterRank, null);
  assert.equal(again.out.storyClear, false);
});

test('the story opens songs in reading order whatever the grade', () => {
  let s = P.fresh();
  assert.equal(P.access('w0e0', s), 'owned');
  assert.equal(P.access('w1e1', s), 'next');
  s = play(s, clear('w0e0', { rank: 'F' }));
  assert.equal(P.access('w1e1', s), 'owned');
  assert.equal(P.access('w2e1', s), 'locked');
  assert.equal(P.access('w2e1', s, { full: true }), 'next');
});

test('practice earns no grade, Stones or story, and only whole songs count', () => {
  const s = play(P.fresh(), clear('w0e0', { mode: 'practice' }), clear('w0e0', { mode: 'practice', from: 32 }));
  assert.deepEqual([s.story, s.stones, s.perfects, s.songs.w0e0.best, s.songs.w0e0.practice], [[], 0, 0, {}, 1]);
  assert.deepEqual(P.record(s, clear('w0e0', { rank: 'S' })).out.titles, ['Emerged from Closed-Door Training']);
});

test('a failed run changes nothing', () => {
  const s = play(P.fresh(), clear('w0e0', { failed: true }));
  assert.deepEqual([s.story, s.stones, s.perfects, s.songs.w0e0.clears], [[], 0, 0, 0]);
});

test('a daily preview keeps its score but never moves the story, even for a Trial', () => {
  const r = P.record(P.fresh(), clear('w2t', { access: 'daily', rank: 'S' }));
  assert.equal(r.save.songs.w2t.best.story_1.rank, 'S');
  assert.deepEqual([r.save.story, r.out.hunterRank], [[], null]);
});

test('the daily song is paid, stable for a date and cycles through all fifteen', () => {
  const seen = new Set();
  for (let d = 0; d < 15; d++) seen.add(P.dailySong(P.dayKey(new Date(2027, 0, 1 + d))));
  assert.equal(seen.size, 15);
  assert.ok([...seen].every(id => !P.isFree(id)));
  assert.equal(P.dayKey(new Date(2027, 0, 1, 23, 59)), '2027-01-01');
  assert.equal(P.dailySong('2027-01-01', ['w0e0', 'w1e1']), null);
});

test('Stones pay for improvement, not for repeating a grade', () => {
  let r = P.record(P.fresh(), clear('w0e0', { rank: 'B' }));
  assert.equal(r.out.stones, 80);
  r = P.record(r.save, clear('w0e0', { rank: 'B' }));
  assert.equal(r.out.stones, 5);
  r = P.record(r.save, clear('w0e0', { rank: 'S', score: 9000 }));
  assert.equal(r.out.stones, 25);
  r = P.record(r.save, clear('w0e0', { rank: 'C', score: 10 }));
  assert.deepEqual(r.save.songs.w0e0.best.story_1, { rank: 'S', acc: 0.85, score: 9000 }, 'a worse run never lowers a best');
});

test('saves survive a round trip, damage and a newer app', () => {
  const s = play(P.fresh(), clear('w0e0'), clear('w1e1', { fullCombo: true }));
  assert.deepEqual(P.load(JSON.parse(JSON.stringify(s))).save, s);
  for (const bad of [null, 7, 'x', [], { v: 1, songs: 4, story: 'no', stones: -3, titles: [1] }, { v: 1, songs: { a: null } }]) {
    assert.deepEqual(P.load(bad).save, P.fresh());
  }
  assert.equal(P.load({ v: 2 }).newer, true);
  assert.equal(P.fromLab({ story_1: { rank: 'A', acc: 0.9, score: 10 } }).songs.lab.best.story_1.rank, 'A');
});
