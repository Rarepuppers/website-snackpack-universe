import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const fresh = opts => TS.createGame({ mode: "survivors", seed: 4, ...opts });
function touch(g, kind, champion = false) {
  g.invuln = 0;
  const { x, y } = g.player;
  const c = { x, y, vx: 0, vy: 0, state: "live", t: 0, cd: 0, type: "roll", r: 0.26, speedVar: 0,
    hp: champion ? 3 : 1, champ: champion };
  g.crumbs.push(c);
  g.trays.push({ kind, x, y, t: 0, life: 5 });
  g.step(null);
  return c;
}
for (const opts of [{}, { mode: "classic", pickupGrace: true }, { mode: "banquet", pickupGrace: true },
  { stage: "picnic-2", pickupGrace: true }]) {
  const g = fresh(opts);
  touch(g, "vortex");
  assert.equal(g.graceFrames, 0);
  assert.equal(g.hits, 1);
}
const grace = fresh({ pickupGrace: true, mastery: { backpack: true } });
touch(grace, "soda");
assert.equal(grace.backpack, "soda");
for (let i = 0; i < 5; i++) grace.step(null);
assert.equal(grace.hits, 0);
assert.equal(grace.track.graceContacts, 1);
grace.step(null);
assert.equal(grace.hits, 1);
grace.step({ kind: "tilt", x: 0, y: 0, tap: true });
assert.equal(grace.graceFrames, 0);
assert(grace.invuln > 1);

const gold = fresh({ glaze: true, mastery: { backpack: true, shield: true } });
gold.xpNeed = 100;
touch(gold, "glaze");
assert.equal(gold.track.killsBy.glaze, 1);
assert.equal(gold.backpack, null);
assert(gold.shield);
assert.equal(gold.glazeFrames, 150);
const champ = touch(gold, "glaze", true);
assert.equal(gold.glazeFrames, 149);
assert.equal(gold.glazeId, 1);
for (let i = 0; i < 148; i++) gold.step(null);
assert.equal(champ.hp, 2);
assert(gold.shield);
assert.equal(gold.grazeTime, 0);
gold.step(null);
assert.equal(gold.glazeFrames, 0);
assert(!gold.shield);
assert.equal(gold.hits, 0);
assert.equal(TS.TRAY_KINDS.length, 6);
for (const opts of [{ mode: "classic" }, { mode: "banquet" }, { stage: "bistro-2" }, { daily: true }, { casual: true }, {}]) {
  const g = fresh({ glaze: true, ...opts });
  g.clock = 46;
  for (let n = 0; n < 180; n++) g.step(null);
  assert.equal(g.trayQueue.includes("glaze"), !Object.keys(opts).length);
}
console.log("Six-frame grace, Backpack, Glaze duration, champion, shield and mode boundaries passed");

const short = fresh({ glaze: true, shortGlaze: true });
short.xpNeed = 100;
touch(short, "glaze");
assert.equal(short.glazeFrames, 120);
for (let i = 0; i < 119; i++) short.step(null);
assert.equal(short.glazeFrames, 1);
short.step(null);
assert.equal(short.glazeFrames, 0);
