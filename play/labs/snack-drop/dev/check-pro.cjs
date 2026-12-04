const assert = require("node:assert/strict");
const SD = require("../engine.js");

assert.deepEqual(SD.proResult(2000, { recovery: 1, previews: 0 }), { base: 2000, bonus: 620, total: 2620 });
assert.deepEqual(SD.proResult(207, { recovery: 3, previews: 2 }), { base: 207, bonus: 26, total: 233 });
assert.deepEqual(SD.proResult(2000, { recovery: 5, previews: 3 }), { base: 2000, bonus: 0, total: 2000 });
assert.deepEqual(SD.proResult(2000, null), { base: 2000, bonus: 0, total: 2000 });

for (const recovery of [1, 3, 5]) {
  const game = SD.createGame({ mode: "pro", seed: 19, proSetup: { recovery, previews: 0 } });
  assert.equal(game.line, SD.CONTAINERS.pantry.line - SD.MODES.pro.lineDrop);
  assert.equal(game.rules.tools, undefined);
  assert(game.drop(0));
  const snack = game.snacks[0];
  snack.landed = true;
  snack.body.setGravityScale(0);
  snack.body.setLinearVelocity({ x: 0, y: 0 });
  for (let tick = 1; tick < recovery * 60; tick++) {
    game.step();
    assert.equal(game.status, "playing");
  }
  game.step();
  assert.equal(game.status, "over");
}

const runs = [0, 1, 2, 3].map(previews => {
  const setup = { recovery: 5, previews };
  let game = SD.createGame({ mode: "pro", seed: 8014, proSetup: setup });
  setup.previews = -1;
  const held = [];
  for (let drop = 0; drop < 12; drop++) {
    while (!game.canDrop() && game.status === "playing") game.step();
    assert.equal(game.status, "playing");
    const future = game.peekUpcoming(previews);
    held.push(game.current);
    assert(game.drop(SD.botAim(game, "careful", SD.rng(drop + 321))));
    if (future.length) assert.equal(game.current, future[0]);
    if (drop === 5) {
      const checkpoint = game.snapshot();
      assert.equal(checkpoint.rules, SD.RULES_VERSION);
      assert.equal(checkpoint.proVersion, SD.PRO_VERSION);
      game = SD.createGame({ mode: "pro", seed: 8014, restore: checkpoint });
      assert.deepEqual(game.proSetup, { recovery: 5, previews });
    }
  }
  return held;
});
for (const run of runs) assert.deepEqual(run, runs[0]);

const legacy = SD.createGame({ mode: "pro", seed: 5 }).snapshot();
delete legacy.proVersion;
delete legacy.proSetup;
const oldRun = SD.createGame({ mode: "pro", seed: 5, restore: legacy });
assert.equal(oldRun.overLimit, 1);
assert.equal(oldRun.rules.hideNext, true);
assert.equal(oldRun.proSetup, null);
assert.equal(oldRun.snapshot().proVersion, undefined);
assert.equal(SD.createGame({ seed: 5 }).snapshot().rules, 2);
console.log("Configurable Pro scoring, one-tick countdown boundaries, matched previews and legacy restore passed");
