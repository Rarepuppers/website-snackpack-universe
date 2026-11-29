// The authored wall contract, legal spawn and merge fits, and replay on the tapered board.
const assert = require("node:assert/strict");
const SD = require("../engine.js");

const opts = { seed: 42, container: "hopper" };
const g = SD.createGame(opts);
const box = SD.CONTAINERS.hopper;
const slope = (3.3 - 2.1) / 10.4;
assert.equal(g.line, 8.6);
assert.equal(SD.createGame({ ...opts, mode: "pro" }).line, 8.6 - 0.7);
assert.equal(SD.createGame({ ...opts, mode: "rush" }).container, "pantry");
assert.equal(box.free, false);

for (const y of [0.5, 5, 10]) {
  for (const sign of [-1, 1]) {
    let wall;
    g.world.rayCast({ x: 0, y }, { x: sign * 5, y }, (fixture, point, normal, fraction) => {
      wall = point.x;
      return fraction;
    });
    assert(Math.abs(wall - sign * (2.1 + slope * y)) < 1e-6, `wall at ${y}, side ${sign}`);
  }
}

function inside(snack, margin = 0.015) {
  const shape = snack.fixture.getShape(), center = snack.body.getPosition();
  function check(x, y, r) {
    const half = 2.1 + slope * y;
    assert(Math.abs(x) + r * Math.hypot(1, slope) <= half + margin, "snack clears both angled walls");
    assert(y - r >= -margin, "snack clears the floor");
  }
  if (shape.getType() === "circle") check(center.x, center.y, shape.getRadius());
  else for (const point of shape.m_vertices) {
    const world = snack.body.getWorldPoint(point);
    check(world.x, world.y, 0);
  }
}

for (const t of SD.TIERS) {
  const left = g.clampAim(-Infinity, t.tier), right = g.clampAim(Infinity, t.tier);
  assert(left < 0 && right > 0);
  for (const x of [left, right]) {
    const test = SD.createGame(opts);
    test.current = t.tier;
    assert(test.drop(x));
    inside(test.snacks[0]);
    assert(test.sideContactHeight(x, t.tier) < SD.CRATE.dropY);
  }
}
assert.notEqual(-g.clampAim(-Infinity, 3), g.clampAim(Infinity, 3), "a wedge has different reach on each wall");

function restoreWith(snacks, mode, tray = []) {
  const initial = SD.createGame({ ...opts, mode }).snapshot();
  initial.snacks = snacks.map(([tier, x, y, angle], i) => [i + 1, tier, x, y, angle, 0, 0, 0, 0, 1, 0]);
  initial.nextId = snacks.length + 1;
  initial.tray = tray;
  return SD.createGame({ ...opts, mode, restore: JSON.parse(JSON.stringify(initial)) });
}

for (const sign of [-1, 1]) {
  const merge = restoreWith([[9, 1.15 * sign, 1.3, 0], [9, 1.15 * sign, 4.15, 0]], "classic");
  for (let i = 0; i < 4 && merge.merges === 0; i++) merge.step({});
  assert.equal(merge.merges, 1);
  assert.equal(merge.snacks[0].tier, SD.TOP, "Golden Hamper fits the narrow floor");
  inside(merge.snacks[0]);

  const upgrade = restoreWith([[4, 1.5 * sign, 0.74, 0.65]], "arcade", ["levelup"]);
  upgrade.step({ tool: { id: "levelup", target: 1 } });
  assert.equal(upgrade.snacks[0].tier, 5);
  assert(Math.abs(upgrade.snacks[0].body.getAngle() - 0.65) < 0.02, "the upgrade retains its rotated pose");
  inside(upgrade.snacks[0]);
}
const replay = SD.createGame(opts), inputs = [], rng = SD.rng(19);
while (replay.status === "playing" && inputs.length < 18000) {
  const drop = replay.canDrop() && replay.snacks.every((s) => s.landed) ? SD.botAim(replay, "careful", rng) : null;
  const input = { drop };
  replay.step(input);
  inputs.push(input);
  if (inputs.length === 1800) {
    const saved = JSON.parse(JSON.stringify(replay.snapshot()));
    const restored = SD.createGame({ ...opts, restore: saved }).snapshot();
    // Planck normalizes the angle on construction; compare the orientation.
    for (const [index, snack] of restored.snacks.entries()) {
      assert(Math.abs(Math.sin((snack[4] - saved.snacks[index][4]) / 2)) < 1e-12);
      snack[4] = saved.snacks[index][4];
    }
    assert.deepEqual(restored, saved, "Hopper snapshot preserves the pile, score and queue");
  }
}
assert.equal(replay.status, "over");
const second = SD.createGame(opts);
for (const input of inputs) second.step(input);
assert.deepEqual(second.snapshot(), replay.snapshot(), "the same inputs reach the same game over and snapshot");
console.log(`Hopper checks passed after a ${replay.drops}-drop deterministic replay.`);
