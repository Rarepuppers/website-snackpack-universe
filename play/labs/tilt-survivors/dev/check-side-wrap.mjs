import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const fresh = options => TS.createGame({ mode: "classic", seed: 42, practice: true, sideWrap: true, ...options });
const { w, h } = TS.ARENA, r = TS.CLASSIC_HERO.r;
const tilt = x => ({ kind: "tilt", x, y: 0 });
const crossed = g => g.events.filter(e => e.type === "side-wrap");
function nearLeft(g) {
  Object.assign(g.player, { x: r + 0.001, vx: -5 });
  g.invuln = 0;
  return g;
}
function enemy(g, x, vx = 0) {
  g.crumbs.push({ x, y: g.player.y, vx, vy: 0, state: "live", t: 0, cd: 0,
    type: "roll", r: 0.26, speedVar: 0, hp: 1 });
}
for (const options of [{ sideWrap: undefined }, { sideWrap: "true" }, { sideWrap: false },
  { practice: false }, { daily: true }, { mode: "survivors" }, { mode: "survivors", training: "weave" },
  { mode: "survivors", stage: "bistro-1" }, { mode: "banquet" }]) {
  const g = nearLeft(fresh(options));
  assert.equal(g.sideWrap, false);
  g.step(tilt(-1));
  assert.equal(g.player.x, g.player.r);
  assert(g.player.vx > 0);
}
for (const dir of [-1, 1]) {
  const rail = dir === -1 ? r : w - r, exit = w - rail;
  for (const speed of [0.3, 8]) {
    const g = fresh(), p = g.player;
    p.x = rail;
    g.step(null);
    assert(!crossed(g).length);
    p.vx = speed * dir;
    const y = p.y;
    g.step(tilt(dir));
    assert.equal(crossed(g).length, 1);
    assert.equal(p.y, y);
    assert.equal(p.px, exit);
    assert(dir * p.vx > 0);
    assert(Math.abs(p.x - exit - p.vx * TS.DT) < 1e-9);
    let returned = false;
    for (let i = 0; i < 60 && !returned; i++) {
      g.step(tilt(-dir));
      returned = crossed(g).length === 1;
    }
    assert(returned);
  }
  const g = fresh();
  Object.assign(g.player, { x: rail, y: h - r, vx: dir * 4, vy: 4 });
  g.step(tilt(dir));
  assert.equal(crossed(g).length, 1);
  assert.equal(g.player.y, h - r);
  assert(g.player.vy < 0);
  const drag = fresh();
  for (let i = 0; i < 90 && !crossed(drag).length; i++)
    drag.step({ kind: "steer", tx: rail + dir * r, ty: drag.player.y });
  assert.equal(crossed(drag).length, 1);
}
for (const at of ["entry", "exit", "moving", "centre", "frozen"]) {
  const g = nearLeft(fresh());
  enemy(g, at === "centre" ? w / 2 : at === "entry" ? r : at === "moving" ? w - r - 0.7 : w - r,
    at === "moving" ? 9 : 0);
  if (at === "frozen") g.crumbs[0].frozen = 1;
  assert.equal(g.exitBlocked(w - r, g.player.y), at === "exit");
  g.step(tilt(-1));
  assert.equal(g.hits, Number(at === "entry"));
  assert.equal(crossed(g).length, Number(at === "centre" || at === "frozen"));
  if (!crossed(g).length) assert(g.player.vx > 0);
}
for (const x of [r, w / 2, w - r]) {
  const g = nearLeft(fresh());
  g.trays.push({ kind: "freeze", x, y: g.player.y, t: 0, life: 5 });
  g.step(tilt(-1));
  assert.equal(g.traysUsed, Number(x !== w / 2));
}
function replay(hz) {
  const g = fresh();
  let ticks = 0, wraps = 0;
  for (let frame = 1; frame <= hz * 6; frame++) {
    while (ticks < Math.floor(frame * 60 / hz)) {
      g.step(tilt(1));
      wraps += crossed(g).length;
      ticks++;
    }
  }
  assert(wraps > 1);
  return [g.player, wraps, g.hits, g.score];
}
assert.deepEqual(replay(30), replay(60));
assert.deepEqual(replay(120), replay(60));
console.log("Side wrap passed for Classic Practice, solid controls, reversals, drag, corners, hazards, trays and frame grouping.");
