// Exercise the normal fixed step with no input, varying impact phase.
import assert from 'node:assert/strict';
import { createWorld, step, drainEvents, MAX_SPEED, DT, startRush } from '../engine.js';
import { createRun, takeShot, applyEvents } from '../rules.js';

const stage = { pegs: [], saves: 1, balls: 2 };
function drop(x, vy, phase) {
  const w = createWorld(stage);
  const run = createRun(stage);
  assert(takeShot(run, w, 0));
  Object.assign(w.balls[0], { x, y: 740 + phase * vy * DT, vy });
  return { w, run };
}
function contact(w) {
  for (let i = 0; i < 120 && w.phase === 'shot'; i++) {
    step(w, {});
    const touch = drainEvents(w).find(e => e.type === 'flipper-touch');
    if (touch) return touch.id;
  }
}
let count = 0;
for (const speed of [900, 1800, 2400, MAX_SPEED]) {
  for (let i = 0; i < 16; i++) {
    for (let x = 172; x <= 234; x++) {
      for (const side of ['left', 'right']) {
        const { w } = drop(side === 'left' ? x : 500 - x, speed, i / 16);
        assert.equal(contact(w), side, JSON.stringify({ speed, i, x, side }));
        count++;
      }
    }
  }
}
assert.equal(contact(drop(250, MAX_SPEED, 0).w), undefined);
const { w, run } = drop(200, MAX_SPEED, 0);
applyEvents(run, w, [{ type: 'flip', id: 'right', extra: false }]);
assert(w.flippersDown);
assert.equal(contact(w), undefined);
assert.equal(w.phase, 'aim');
assert(takeShot(run, w, 0));
assert(!w.flippersDown);
startRush(w);
assert(w.flippersDown);
console.log(count, 'resting contacts passed, plus centre drain, shared last save, rearm and Rush');
