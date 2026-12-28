// Controlled contacts exercise the same fixed-step physics as a delivery.
const assert = require("node:assert/strict");
const SH = require("../engine.js");

const base = SH.findDelivery("bakery-1");
const delivery = Object.assign({}, base, { load: ["crate"] });
const idle = { gas: false, brake: false };

function game(truck = "pickup", extra = {}) {
  const g = SH.createGame({ delivery, truck, ...extra });
  for (let i = 0; i < 48; i++) g.step(idle);
  g.events.length = 0;
  return g;
}

function pose(body, x, y, vx, vy) {
  body.setTransform({ x, y }, 0);
  body.setLinearVelocity({ x: vx, y: vy });
  body.setAngularVelocity(0);
}

function restage(g, speed) {
  const x = 8, y = SH.heightAt(g.terrain, x) + 1.5;
  pose(g.truck, x, y, 0, -speed);
  g.wheels.forEach((wheel, i) => pose(wheel, x + (i ? g.dim.frontX : g.dim.rearX), y + g.dim.axleY, 0, -speed));
  pose(g.cargo[0].body, x - .20, y + g.dim.bedHeight + g.cargo[0].h / 2, 0, -speed);
  return { x, y };
}

function impacts(g, speed) {
  const after = [];
  for (let hit = 1; hit <= 4; hit++) {
    assert.equal(g.status, "driving");
    restage(g, speed);
    for (let step = 0; step < 24; step++) g.step(idle);
    after.push(g.events.splice(0).map(event => event.type).filter(type => type.startsWith("tailgate")));
  }
  return after;
}

function blocksRearCargo(g) {
  const cargo = g.cargo[0].body;
  const { x, y } = restage(g, 0);
  pose(cargo, x - g.dim.bedHalf + .37, y + g.dim.bedHeight + g.cargo[0].h / 2, -3, 0);
  for (let step = 0; step < 17; step++) g.step(idle);
  return g.truck.getLocalPoint(cargo.getPosition()).x > -g.dim.bedHalf;
}

function deckBounce(speed, legacyCargoPhysics) {
  const g = game("pickup", { legacyCargoPhysics });
  const { x, y } = restage(g, 0);
  const cargo = g.cargo[0];
  pose(cargo.body, x - .20, y + g.dim.bedHeight + cargo.h / 2 + .20, 0, -speed);
  const seen = [];
  g.world.on("pre-solve", contact => {
    const bodies = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()];
    if (bodies.includes(g.truck) && bodies.includes(cargo.body)) seen.push(contact.getRestitution());
  });
  for (let step = 0; step < 12; step++) g.step(idle);
  assert(seen.length);
  return Math.max(...seen);
}

assert.equal(deckBounce(2, false), .04);
assert.equal(deckBounce(7, false), SH.BALANCE.cargoBedBounce);
assert.equal(deckBounce(7, true), .04);

const gentle = game();
assert.deepEqual(impacts(gentle, 3), [[], [], [], []]);
assert.equal(blocksRearCargo(gentle), true);

for (const truck of SH.TRUCKS) {
  const fresh = game(truck.id), mass = fresh.truck.getMass();
  assert.deepEqual(impacts(fresh, 14), [[], ["tailgateLoose"], ["tailgateLost"], []], truck.id);
  assert(fresh.tailgateFall, truck.id);
  assert.equal(fresh.truck.getMass(), mass, truck.id);
}
const harsh = game();
impacts(harsh, 14);
assert.equal(blocksRearCargo(harsh), false);
assert.equal(game().tailgateFall, null);

const legacy = game("pickup", { legacyCargoPhysics: true });
assert.deepEqual(impacts(legacy, 14), [[], [], [], []]);
assert.equal(blocksRearCargo(legacy), true);

// The level-one pickup flips here. Exercise both a crash and a completed ghost.
for (const level of [1, 2]) for (const legacyCargoPhysics of [false, true]) {
  const opts = { id: "bakery-5", truck: "pickup", upgrades: SH.rivalUpgrades(level), legacyCargoPhysics };
  const g = SH.createGame(opts);
  while (g.status === "driving" && g.clock < 180) g.step(SH.botInput(g, 6));
  assert.equal(g.status, level === 1 ? "failed" : "done");
  assert.deepEqual(SH.ghostPath(opts, g.rec).report, SH.report(g));
}
console.log("Deck bounce, tailgate wear, cargo escape, fresh gate, legacy mode and ghost replays passed.");

function stagedLoad(load, opts, delay = 0) {
  const g = game("pickup", { ...opts, delivery: { ...delivery, load } });
  for (let i = 0; i < delay; i++) g.step(idle);
  g.events.length = 0;
  return g;
}

function dropOnRoad(g, separation, speed) {
  g.cargo.forEach((cargo, i) => {
    const x = 15 + i * 2;
    pose(cargo.body, x, SH.heightAt(g.terrain, x) + cargo.h / 2 + separation, 0, -speed);
  });
  for (let i = 0; i < 17; i++) g.step(idle);
  return g.events.filter(e => e.type === "lost");
}

for (const type of ["crate", "eggs", "jelly"]) {
  const variants = new Set();
  for (let delay = 0; delay < 40; delay++) {
    const g = stagedLoad([type], {}, delay);
    const gentle = type !== "eggs" && delay < 25;
    const losses = dropOnRoad(g, 0.05, gentle ? 0.3 : 9);
    assert.equal(losses.length, 1, type);
    const hit = losses[0].impact;
    assert(hit && Number.isFinite(hit.speed) && Number.isFinite(hit.x) && Number.isFinite(hit.y), type);
    assert.equal(g.live(), 0);
    if (!gentle) assert.notEqual(hit.variant, "intact", type);
    variants.add(hit.variant);
  }
  assert.deepEqual([...variants].sort(), type === "eggs" ? ["compact", "spread"] : ["compact", "intact", "spread"]);
}

const saved = stagedLoad(["eggs"], { lasso: true });
assert.deepEqual(dropOnRoad(saved, 0.08, 29), []);
assert.deepEqual(saved.events.filter(e => ["lasso", "lost", "broken"].includes(e.type)).map(e => e.type), ["lasso"]);
assert.equal(saved.lassoUsed, true);
assert.equal(saved.live(), 1);
assert.equal(saved.cargo[0].roadImpact, undefined);

function landBackInBed(type, speed) {
  const g = stagedLoad([type], {});
  const cargo = g.cargo[0];
  const at = g.truck.getWorldPoint({ x: -0.2, y: g.dim.bedHeight + cargo.h / 2 + 0.3 });
  pose(cargo.body, at.x, at.y, 0, -speed);
  for (let step = 0; step < 32; step++) g.step(idle);
  assert(!g.events.some(event => event.type === "lost" || event.impact));
  assert.equal(cargo.roadImpact, undefined);
  return g;
}

const caught = landBackInBed("crate", 0);
assert.equal(caught.live(), 1);
assert(caught.truck.getLocalPoint(caught.cargo[0].body.getPosition()).y > caught.dim.bedHeight);
const cracked = landBackInBed("eggs", 30);
assert.equal(cracked.events.filter(e => e.type === "broken").length, 1);

const spill = stagedLoad(["crate", "eggs", "jelly"], {});
const losses = dropOnRoad(spill, 0.05, 9);
assert.deepEqual(losses.map(e => e.cargo).sort(), ["crate", "eggs", "jelly"]);
assert.equal(spill.live(), 0);

const opts = { id: "bakery-3", truck: "pickup" };
const original = SH.createGame(opts), impactsSeen = [];
const runStep = (g, inputs, impacts) => {
  g.step(inputs);
  impacts.push(...g.events.splice(0).filter(e => e.type === "lost" && e.impact));
};
while (original.status === "driving" && original.clock < 150) runStep(original, { gas: true, brake: false }, impactsSeen);
assert(impactsSeen.length, "the replay fixture must spill at least one pilot load");
const replay = SH.createGame(opts), replayImpacts = [];
for (let i = 0; i < original.rec.length && replay.status === "driving"; i += 2) {
  const input = { gas: !!(original.rec[i] & 1), brake: !!(original.rec[i] & 2) };
  for (let j = 0; j < original.rec[i + 1]; j++) runStep(replay, input, replayImpacts);
}
assert.deepEqual(replayImpacts, impactsSeen);
assert.deepEqual(SH.report(replay), SH.report(original));
console.log("Confirmed impact variants, intact losses, natural catch, hard egg lasso, in-bed crack, multi-load spill and replay passed.");
