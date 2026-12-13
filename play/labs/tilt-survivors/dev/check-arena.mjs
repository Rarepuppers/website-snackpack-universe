import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const fresh = opts => TS.createGame({ seed: 101, mode: "survivors", ...opts });
const tilt = x => ({ kind: "tilt", x, y: 0 });

function coast(mode, brake) {
  const g = fresh({ mode, tuning: { brake } });
  for (let i = 0; i < 24; i++) g.step(tilt(1));
  const start = g.player.x;
  for (let i = 0; i < 60; i++) g.step(tilt(0));
  return g.player.x - start;
}
const baseline = coast("survivors", 3), firm = coast("survivors", 3.75);
assert(firm < baseline * 0.85);
assert.equal(coast("classic", 3), coast("classic", 3.75));
console.log("Corgi neutral distance after 1s", { baseline, firm });
for (const seconds of [0, 1, 3]) {
  const g = fresh({ resumeSeconds: seconds });
  g.status = "cards"; g.offer = ["soda"];
  assert(g.pick("soda", seconds === 0));
  assert.equal(g.countdown, seconds);
  assert.equal(g.status, seconds ? "countdown" : "playing");
  for (let n = 0; n < seconds * 60; n++) g.step(tilt(1));
  assert.equal(g.time, 0);
  g.step(tilt(1));
  assert.equal(g.status, "playing");
}
for (const enabled of [true, false]) {
  const g = fresh({ recipes: enabled, ranks: { vortex: 3, magnet: 1 } });
  g.vortices.push({ x: 4, y: 11, R: 4, core: 2, life: 1, t: 0.999 });
  g.cubes.push({ x: 4, y: 11, t: 0 });
  g.step(null);
  assert.equal(!!g.cubes[0].magnet, enabled);
  const soda = fresh({ recipes: enabled, ranks: { soda: 3, syrup: 1 } });
  soda.soda = { life: 3, len: 4, w: 0.5, t: 0 };
  soda.step(null);
  assert.equal(soda.events.some(e => e.type === "recipe"), enabled);
  soda.step(null);
  assert(!soda.events.some(e => e.type === "recipe"));
  const wave = fresh({ grazeBonus: enabled });
  wave.invuln = 0; wave.xpNeed = 100;
  for (const time of [1, 2, 41]) {
    wave.clock = time; wave.graze = 1.2; wave.mult = 1;
    wave.step(null);
    assert.equal(wave.xp, enabled ? (time === 41 ? 2 : 1) : 0);
  }
}
assert.equal(new Set(TS.STAGES.map(s => s.id)).size, TS.STAGES.length);
assert.deepEqual(TS.TABLE_IDS.map(id => TS.STAGES.filter(s => s.table === id).length), [10, 10, 10]);
const ice = fresh({ stage: "freezer-1" });
assert(ice.trayQueue.every(k => k === "freeze"));
console.log("Arena movement, countdown, recipes, graze cap and stage data passed");
