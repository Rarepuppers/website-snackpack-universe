// Independent first launches. No powers, nudges, Assist or altered collisions.
import assert from 'node:assert/strict';
import { createWorld, step, fire, drainEvents, LAUNCH, DT } from '../engine.js';
import { encoreFor } from '../stages.js';

function launch(board, angle, time, flipAt, check) {
  const w = createWorld(board, 17);
  w.time = time;
  fire(w, angle);
  const b = w.balls[0];
  let flips = 0;
  for (let i = 0; i < 15 / DT && w.phase === 'shot'; i++) {
    const low = b.y >= flipAt && b.y < 850;
    step(w, {left: low && b.x < 250, right: low && b.x >= 250});
    for (const e of drainEvents(w)) {
      if (e.type === 'flip' && ++flips >= 3) w.flippersDown = true;
      if (check(e,w)) return true;
    }
  }
  return false;
}

const angles = Array.from({length: 81}, (_, i) => (i - 40) * LAUNCH.maxAngle / 40);
const harbour = encoreFor('harbour');
let phases = 0, crossings = 0;
for (let i=0; i<12; i++) {
  let gold = false, crossing = false;
  for (const angle of angles) {
    let bell = false;
    launch(harbour, angle, harbour.movers[0].period*i/12, Infinity, e => {
      if (e.type === 'bell') bell = true;
      if (bell && e.type === 'honey') crossing = true;
      if (e.type === 'peg' && e.kind === 'gold') gold = true;
      return crossing && gold;
    });
    if (crossing && gold) break;
  }
  if (gold) phases++;
  if (crossing) crossings++;
}
console.log('Harbour phases with reachable gold', phases, 'bell then honey', crossings);
assert.equal(phases,12);
assert.equal(crossings,12);

for (const world of ['bakery','ridge','cellar']) {
  const board = encoreFor(world);
  const seen = new Set();
  for (const y of [790,805,815,825]) {
    for (const angle of angles) {
      let side, route;
      launch(board, angle, 0, y, (e,w) => {
        if (world==='bakery') {
          if (e.type==='flip') side=e.id;
          if (side && e.type==='peg' && e.kind==='gold' && e.y===144) seen.add(side);
        } else if (world==='ridge') {
          if (e.type==='vent' || (e.type==='warp' && e.ax>250)) route=e.type;
          if (route && e.type==='flip') seen.add(route);
        } else {
          if (e.type==='crack') seen.add('lid');
          if (e.type==='peg' && e.kind==='gold' && w.pegs[e.id].move) seen.add('wheel');
        }
        return seen.size===2;
      });
      if (seen.size===2) break;
    }
    if (seen.size===2) break;
  }
  console.log(world,[...seen]);
  assert.equal(seen.size,2,world);
}
