import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { ORDERS, orderOutcome } from "../orders.js";

const SD = createRequire(import.meta.url)("../engine.js");
const [donut, chain] = ORDERS;
const donutTier = SD.TIERS.findIndex((tier) => tier.id === "donut");
const gameFor = (order, restore) => SD.createGame({
  mode: "order", seed: order.seed, container: order.container, order, restore,
});
const step = (game, ticks) => {
  for (let tick = 0; tick < ticks; tick++) game.step();
};

let game = gameFor(donut);
assert.equal(game.current, donut.sequence[0]);
assert.deepEqual(game.peekUpcoming(4), donut.sequence.slice(1, 5));
for (const aim of [-0.7, 0.7, 0]) {
  assert(game.drop(aim));
  step(game, 120);
  game = gameFor(donut, game.snapshot());
}
assert.equal(orderOutcome(donut, game, donutTier), "complete");
assert.equal(game.drops, 3);

const finalDrop = gameFor(donut).snapshot();
finalDrop.drops = 19;
finalDrop.current = donut.sequence[19];
game = gameFor(donut, finalDrop);
assert(game.drop(0));
assert.equal(game.drops, 20);
assert.equal(orderOutcome(donut, game, donutTier), null);
step(game, 190);
assert.equal(game.drop(0), false);
assert.equal(orderOutcome(donut, game, donutTier), "limit");

game = gameFor(donut);
assert(game.drop(0));
step(game, 120);
const finalMatch = game.snapshot();
finalMatch.drops = 19;
finalMatch.current = donut.sequence[19];
game = gameFor(donut, finalMatch);
assert(game.drop(0));
step(game, 160);
assert.equal(game.drops, 20);
assert.equal(orderOutcome(donut, game, donutTier), "complete");

for (const wait of [0, 120, 600]) {
  game = gameFor(chain);
  step(game, wait);
  assert.equal(game.merges, 0);
  game = gameFor(chain, game.snapshot());
  assert(game.drop(0));
  step(game, 160);
  assert.equal(game.drops, 1);
  assert.equal(game.maxChain, 3);
  assert.equal(orderOutcome(chain, game, donutTier), "complete");
}
console.log("Both authored Orders solve with real physics; the preset survives waiting and resume; drop 21 is blocked.");

const { lessonFor, LESSONS, goldEarned, unlocked } = await import("../orders.js");
const solutions = { counters: [-2.4,2.4], lunch: [0,0,0], bank: [1.98], closing: [-1.42,0,1.42] };
const completed = {};
for (const order of ORDERS) {
  assert(unlocked(order, completed));
  assert(order.requires.every(id => completed[id]), "Unreachable or cyclic prerequisite");
  completed[order.id] = { drops: 1 };
  if (!(order.id in solutions)) continue;
  for (const wait of [0,120,600]) {
    let run = gameFor(order);
    step(run, wait);
    assert.equal(run.merges, 0);
    for (const aim of solutions[order.id]) {
      assert(run.drop(aim));
      step(run, 220);
      run = gameFor(order, run.snapshot());
      step(run, 2);
    }
    assert.equal(orderOutcome(order, run, donutTier), "complete", order.id);
    assert(goldEarned(order, run.drops, run.ticket.banked));
  }
  const miss = gameFor(order);
  for (let n=0;n<order.maxDrops;n++) {
    miss.drop(order.id === "lunch" ? 0.6 : order.id === "closing" ? -3 : -2.4);
    step(miss, 220);
  }
  assert(!miss.canDrop());
  assert.notEqual(orderOutcome(order, miss, donutTier), "complete", order.id);
}
const counters = ORDERS.find(o => o.id === "counters");
for (const gap of [60,120,220]) for (let i=-30;i<=30;i++) {
  const run = gameFor(counters);
  for (let n=0;n<counters.maxDrops;n++) {
    run.drop(i/10);
    step(run,gap);
  }
  step(run,220);
  assert.notEqual(orderOutcome(counters,run,donutTier),"complete",String(i));
}
for (const id of Object.keys(LESSONS)) {
  const run = gameFor(lessonFor(id));
  assert.deepEqual(run.tray, [id]);
  run.step({tool:{id,target:id === "bump" ? "l" : 1}});
  step(run,180);
  assert.equal(run.toolsUsed,1);
  assert(!run.shake);
}
console.log("Four new Orders, gold solutions, misses, stable presets, 183 fixed-aim trials and six tools passed.");
