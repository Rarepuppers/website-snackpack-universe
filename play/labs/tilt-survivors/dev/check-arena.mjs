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

// Actual dual-core pickups must apply both pulls but count once per tray.
function collect(g, kind) {
  g.trays.push({ id: 987, t: 0, life: 5, kind, x: g.player.x, y: g.player.y });
  g.step(null);
}
for (const recipes of [true, "cyclone", "float", false]) {
  const g = fresh({ recipes, ranks: { vortex: 3, soda: 3, magnet: 1, syrup: 1 } });
  collect(g, "vortex");
  assert.equal(g.vortices.length, 2);
  g.vortices.forEach((v, i) => {
    v.t = v.life - 0.001;
    v.x = i ? 1 : 9;
    v.y = 1;
    g.cubes.push({ x: v.x, y: v.y, t: 0 });
  });
  g.step(null);
  const cyclone = recipes === true || recipes === "cyclone";
  assert.equal(g.events.filter(e => e.type === "recipe").length, Number(cyclone));
  assert.deepEqual(g.cubes.map(c => !!c.magnet), [cyclone, cyclone]);
  collect(g, "soda");
  g.step(null);
  assert.equal(g.events.some(e => e.type === "recipe"), recipes === true || recipes === "float");
}
for (const opts of [{ stage: "bistro-2" }, { mode: "banquet" }, { mode: "classic" }]) {
  const g = fresh({ ...opts, recipes: true, ranks: { soda: 3, syrup: 1 } });
  collect(g, "soda");
  g.step(null);
  assert(!g.events.some(e => e.type === "recipe"));
}
const auto = fresh({ recipes: true, ranks: { soda: 2, syrup: 1 } });
auto.autoPick = true;
auto.status = "cards"; auto.offer = ["soda"];
auto.step(null);
assert.equal(auto.cards.soda, 3);
collect(auto, "soda");
auto.step(null);
assert(auto.events.some(e => e.name === "Root Beer Float"));

const fight = fresh({ stage: "bistro-5" });
fight.clock = 45;
fight.step(null);
const boss = fight.bosses[0];
boss.state = "live"; boss.hp = 1;
collect(fight, "shock");
assert.equal(fight.track.bossDamage.shock, 1);
assert.equal(fight.events.find(e => e.type === "boss-hit").damage, 1);
console.log("Isolated recipes, starter ranks, automatic picks and boss overkill passed");

const foam = fresh({ recipes: "float", ranks: { soda: 3, syrup: 1 } });
foam.player.hx = 1; foam.player.hy = 0;
collect(foam, "soda");
const jelly = { type: "jelly", state: "live", x: foam.player.x + 2, y: foam.player.y,
  vx: 0, vy: 0, t: 0, cd: 0, speedVar: 1, hp: 2, r: 0.42 };
foam.crumbs.push(jelly);
foam.step(null);
assert.equal(jelly.foam, 1.2);
foam.soda = null;
foam.trail.push({ x: jelly.x, y: jelly.y, t: 0 });
foam.step(null);
assert.equal(jelly.slow, 0.55);
foam.trail.length = 0;
for (let i = 0; i < 73; i++) foam.step(null);
assert.equal(jelly.slow, 1);
console.log("Float refreshes one slow and expires after the spray stops");

// Compare identical deals. No extra draw, slot, automatic pick or repeated nudge.
function deal(g) {
  g.cubes.push({ x: g.player.x, y: g.player.y, t: 0 });
  g.step(null);
  assert.equal(g.status, "cards");
  return g.offer.slice();
}
for (const recipe of TS.RECIPES) {
  let added = 0, natural = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const opts = { seed, recipes: recipe.id, ranks: { [recipe.tray]: 1 }, perks: { reroll: 1 } };
    const plain = fresh(opts), assisted = fresh({ ...opts, partnerOffer: true });
    const before = deal(plain), after = deal(assisted);
    assert.deepEqual(after.slice(0, 2), before.slice(0, 2));
    assert.equal(new Set(after).size, 3);
    if (before.includes(recipe.helper)) natural++;
    if (assisted.track.partnerOffers[recipe.id]) {
      assert(!before.includes(recipe.helper));
      assert(!["heart", "lucky"].includes(before[2]));
      assert.equal(after[2], recipe.helper);
      added++;
    } else assert.deepEqual(after, before);
    if (after.includes(recipe.helper)) {
      assert(plain.reroll() && assisted.reroll());
      assert.deepEqual(assisted.offer, plain.offer);
    }
    const full = fresh({ ...opts, partnerOffer: true, ranks: { ...opts.ranks, grip: 1, speed: 1, heart: 1 } });
    assert(!deal(full).includes(recipe.helper));
    assert.deepEqual(deal(fresh({ ...opts, recipes: false, partnerOffer: true })), before);
  }
  assert(added > 0 && natural > 0);
}
const tiers = fresh({ grazeBonus: true });
tiers.invuln = 0; tiers.xpNeed = 100;
for (const mult of [2, 3, 4, 5, 2, 3, 4, 5]) {
  tiers.mult = mult - 1; tiers.graze = mult - 0.8;
  tiers.step(null);
}
assert.equal(tiers.xp, 4);
for (const opts of [{ stage: "picnic-2" }, { mode: "banquet" }, { mode: "classic" }, { clock: 300 }, { invuln: 1 }, { overtime: true }]) {
  const g = fresh({ ...opts, grazeBonus: true });
  Object.assign(g, { invuln: opts.invuln || 0, graze: 1.2, mult: 1, xpNeed: 100,
    clock: opts.clock || 0, overtime: !!opts.overtime });
  g.step(null);
  assert(!g.events.some(e => e.type === "graze-bonus"));
}
console.log("Partner deals, rerolls, support caps and graze exclusions passed");

function pullDistance(rampVortex, age, stage) {
  const g = fresh({ rampVortex, stage });
  const c = { type: "roll", state: "live", x: 3, y: 2, vx: 0, vy: 0, speedVar: 0,
    r: 0.26, t: 0, cd: 0, hp: 1 };
  g.crumbs.push(c);
  g.vortices.push({ x: 1, y: 2, t: age, R: 4.5, core: 2.1, life: 3 });
  g.step(null);
  return 3 - c.x;
}
assert(pullDistance(true, 0) > 0 && pullDistance(true, 0) < pullDistance(false, 0));
assert.equal(pullDistance(true, 0.45), pullDistance(false, 0.45));
assert.equal(pullDistance(true, 0, "bistro-1"), pullDistance(false, 0, "bistro-1"));
