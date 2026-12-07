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
