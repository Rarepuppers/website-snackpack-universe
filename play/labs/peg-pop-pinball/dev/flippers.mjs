// Exercise the normal fixed step with no input, varying impact phase.
import assert from 'node:assert/strict';
import { createWorld, step, drainEvents, MAX_SPEED, DT, startRush, splitBall } from '../engine.js';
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

// Check the outside edge beside both guides at the cap. At lower speeds
// the guide itself can turn the ball away before it reaches the paddle.
for (const id of ['left', 'right']) {
  for (let i = 0; i < 16; i++) {
    const { w } = drop(id === 'left' ? 163 : 337, MAX_SPEED, i / 16);
    // At x=163 the inlane lip can send the ball across to the other
    // side first. Require a real contact, and the full lateral crossing.
    const side = contact(w);
    assert(side === 'left' || side === 'right');
    assert(side === 'left' ? w.balls[0].x < 250 : w.balls[0].x > 250);
    const adjacent = drop(id === 'left' ? 164 : 336, MAX_SPEED, i / 16);
    assert.equal(contact(adjacent.w), id);
  }
}

// Actual strikes during a split. The nearer extra arrives first. The main
// ball spends the shared save on the opposite side before the other extra.
{
  const { w, run } = drop(300, MAX_SPEED, 0);
  splitBall(w, w.balls[0]);
  w.balls.forEach((ball, i) => Object.assign(ball, {
    x: [300, 200, 210][i], y: [500, 740, 200][i], vx: 0, vy: MAX_SPEED,
  }));
  const trace = [];
  for (let i = 0; i < 110; i++) {
    step(w, { left: i >= 5, right: i >= 42 });
    const events = drainEvents(w);
    applyEvents(run, w, events);
    for (const e of events) {
      if (['flip', 'flipper-touch', 'drain'].includes(e.type)) {
        trace.push([e.type, e.id, e.extra, run.savesLeft, w.flippersDown]);
      }
    }
  }
  assert.deepEqual(trace, [
    ['flip', 'left', true, 1, false],
    ['flip', 'right', false, 0, true],
    ['drain', undefined, true, 0, true],
  ]);
}
console.log('64 guide-edge contacts and split-ball shared save sequence passed');
