import assert from 'node:assert/strict';
import { createGame, step } from '../engine.js';
import { createBot } from './bot.js';

export function run(mode, seed = 12) {
  const state = createGame(seed);
  const control = createBot(mode);
  for (let i = 0; i < 600 * 30 && state.paid < 8; i += 1) step(state, control(state));
  return {
    mode, seed, firstPickup: state.firstPickup, paid: state.paid,
    unlocks: state.completed.map(at => Number(at.toFixed(2))),
    sold: state.sold,
  };
}

const runs = [run('focused'), run('casual'), run('focused', 71), run('casual', 71)];
for (const report of runs) {
  assert.deepEqual(report, run(report.mode, report.seed), 'Identical seeds and bot inputs must replay identically');
  assert.equal(report.paid, 8, JSON.stringify(report));
  if (report.mode === 'focused') {
    assert.ok(report.firstPickup <= 3 && report.unlocks[0] <= 20 && report.unlocks[2] <= 360 &&
      report.unlocks[7] <= 600, JSON.stringify(report));
  }
}
console.table(runs.map(({ mode, seed, firstPickup, unlocks, sold }) => ({
  mode, seed, firstPickup, pads: unlocks.join(' / '), sold,
})));
console.log('Two seeds per bot passed, including identical replay and focused opening targets.');
