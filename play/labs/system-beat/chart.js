/* Phase 0 chart: Episode 1, Awakening Signal. 120 BPM, 38 bars.
   The placeholder song is synthesised from this same chart (music.js), so every corner
   has a lead note on it and the timing is exact. Numbers are taps, [beat, length] are holds. */
(function (root, factory) {
  const chart = factory();
  if (typeof module === 'object' && module.exports) module.exports = chart;
  else root.SB_CHART = chart;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const BARS = [
    // intro 0-3: two bars of count-in, then half notes
    [], [], [0, 2], [0, 2],
    // verse 4-11
    [0, 2, 3], [0, 1, 2], [0, 2, 3], [0, 1, 2, 3],
    [0, 2, 3], [0, 1, 2], [0, 1.5, 2, 3], [0, 1, 2, 3],
    // build 12-15
    [0, 1, 2, 3], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 2, 2.5, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
    // drop 16-23
    [0, 1, 1.5, 2.5, 3], [0, 1, 2, 3], [0, 1, 1.5, 2.5, 3], [0, 0.5, 1, 2, 3],
    [0, 1, 1.5, 2.5, 3], [0, 1, 2, 2.5, 3], [0, 1, 1.5, 2.5, 3, 3.5], [0, 1, 2, 3],
    // breakdown 24-27: aura holds on the pads
    [[0, 1.5], [2, 1.5]], [[0, 3]], [[0, 1.5], [2, 1.5]], [[0, 1.5], 2, 2.5, 3, 3.5],
    // second drop 28-35
    [0, 1, 1.5, 2.5, 3, 3.5], [0, 1, 2, 3], [0, 0.5, 1, 2, 2.5, 3], [[0, 1.5], 2, 3],
    [0, 1, 1.5, 2.5, 3, 3.5], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 1.5, 2, 3], [0, 1, 2, 3],
    // outro 36-37: one long aura, then the Gate Break on the last downbeat
    [[0, 3]], [0],
  ];
  const SECTIONS = [
    { name: 'intro', from: 0, to: 4, energy: 0.35 },
    { name: 'verse', from: 4, to: 12, energy: 0.6 },
    { name: 'build', from: 12, to: 16, energy: 0.8 },
    { name: 'drop', from: 16, to: 24, energy: 1 },
    { name: 'break', from: 24, to: 28, energy: 0.15 },
    { name: 'drop2', from: 28, to: 36, energy: 1 },
    { name: 'outro', from: 36, to: 39, energy: 0.3 },
  ];
  const PROGRESSION = ['Am', 'F', 'C', 'G'];
  const notes = [];
  BARS.forEach((bar, i) => bar.forEach(n => {
    if (Array.isArray(n)) notes.push({ beat: i * 4 + n[0], len: n[1] });
    else notes.push({ beat: i * 4 + n });
  }));
  return {
    id: 'lab', // the timing fixture, not a season song
    world: 'E-Rank Awakening',
    title: 'Episode 1: Awakening Signal',
    bpm: 120,
    offsetMs: 0,
    beatsPerBar: 4,
    bars: BARS.length,
    speed: 3, // path units per beat
    sections: SECTIONS,
    chordAt: bar => PROGRESSION[((bar % 4) + 4) % 4],
    sectionAt: bar => SECTIONS.find(s => bar >= s.from && bar < s.to) || SECTIONS[SECTIONS.length - 1],
    notes,
    events: [{ beat: 64, fx: 'drop' }, { beat: 112, fx: 'drop' }, { beat: 148, fx: 'gateBreak' }],
  };
});
