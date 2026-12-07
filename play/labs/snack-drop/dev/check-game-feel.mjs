import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { ORDERS } from "../orders.js";

const SD = createRequire(import.meta.url)("../engine.js");
const classic = { seed: 410, mode: "classic", container: "pantry" };
const boards = [
  { name: "Empty floor", pile: [], aim: 0 },
  { name: "Crowded floor", pile: [[6, -1.2, 1.15], [5, 1.25, 1.05], [2, -2.6, 0.5]], aim: -0.65 },
  { name: "Near the line", pile: [[9, 0, 2.17], [8, 0, 5.62], [5, -0.2, 7.76]], aim: 0 },
];

function trial({ name, pile, aim }, feel = false, options = classic) {
  const restore = SD.createGame(options).snapshot();
  if (pile.length) {
    restore.snacks = pile.map(([tier, x, y], i) => [i + 1, tier, x, y, 0, 0, 0, 0, 0, 1, 0]);
    restore.nextId = pile.length + 1;
  }
  const game = SD.createGame({ ...options, feel, restore });
  const id = game.nextId;
  game.step({ aim, drop: aim });
  const [drop] = game.events.filter((event) => event.type === "drop");
  assert.equal(drop?.x, game.clampAim(aim, drop.tier), name);
  assert.equal(drop.y, SD.CRATE.dropY, name);
  game.events.length = 0;
  let landing, rebound = 0, drift = 0, landedAt = 0;
  for (let tick = 0; tick < 180; tick++) {
    game.step();
    for (const event of game.events) if (event.type === "land" && event.id === id) {
      assert(!landing, `${name} emits only one landing`);
      assert(Number.isFinite(event.x) && Number.isFinite(event.y) && event.speed > 0, name);
      landing = event;
      landedAt = tick;
    }
    game.events.length = 0;
    const body = game.snacks.find((snack) => snack.id === id)?.body;
    if (landing && body) {
      if (tick < landedAt + 15) rebound = Math.max(rebound, body.getLinearVelocity().y);
      drift = Math.max(drift, Math.abs(body.getPosition().x - drop.x));
    }
  }
  assert(landing, `${name} emits a landing after a drop`);
  return { landing, rebound, drift, feel: game.feel, status: game.status, snapshot: game.snapshot() };
}

for (const board of boards) {
  const baseline = trial(board), candidate = trial(board, true);
  assert.deepEqual(trial(board), baseline, board.name);
  assert.deepEqual(trial(board, true), candidate, board.name);
  assert(candidate.feel && !baseline.feel, board.name);
  assert.equal(candidate.snapshot.rules, baseline.snapshot.rules, board.name);
  assert.equal(candidate.status, baseline.status, board.name);
  console.log(`${board.name} | rebound ${baseline.rebound.toFixed(3)} → ${candidate.rebound.toFixed(3)} | drift ${baseline.drift.toFixed(3)} → ${candidate.drift.toFixed(3)} | ${candidate.status}`);
}

const [opening, crowded] = boards;
assert(trial(opening, true).rebound < trial(opening).rebound, "floor rebound should be lower");
assert(trial(crowded, true).drift < trial(crowded).drift, "side strikes should drift less");
for (const options of [
  { ...classic, mode: "arcade", guideOff: true }, { ...classic, mode: "daily" },
  { ...classic, mode: "pro" }, { ...classic, container: "toybox" },
  { ...classic, mode: "order", order: ORDERS[0] },
]) {
  assert.deepEqual(trial(opening, true, options), trial(opening, false, options), options.mode);
}
console.log("The trial replays exactly; Arcade, Daily, Pro, Orders and Toy Box ignore the trial profile.");
