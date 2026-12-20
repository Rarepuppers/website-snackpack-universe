import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
assert.equal(TS.STAGES.length, 30);
for (const tilt of [false, true]) {
  const g = TS.createGame({ mode: "survivors", training: "weave", seed: 101 });
  for (let i = 0; i < 1900 && g.status === "playing"; i++) {
    const t = g.gap || g.trays[0];
    const dx = t ? t.x - g.player.x : 0;
    const dy = t ? t.y + (g.gap ? (g.drillBeat ? -0.5 : 0.5) : 0) - g.player.y : 0;
    const length = Math.max(1, Math.hypot(dx, dy));
    g.step(tilt ? { kind: "tilt", x: dx / length, y: dy / length } :
      t ? { kind: "steer", tx: g.player.x + dx, ty: g.player.y + dy } : null);
  }
  assert.deepEqual([g.status, g.gaps, g.traysUsed, g.hits, g.threaded], ["cleared", 2, 4, 0, true]);
}
const idle = TS.createGame({ mode: "survivors", training: "weave", seed: 101 });
for (let i = 0; i < 1810; i++) idle.step(null);
assert(!idle.threaded && !idle.gaps);
const boss = TS.createGame({ mode: "survivors", training: "donut", seed: 101 });
for (let i = 0; i < 5400 && boss.status === "playing"; i++) {
  boss.step(TS.botInput(boss, 1));
  if (i === 120) assert.equal(boss.bosses.length, 0);
  if (i === 190) assert.equal(boss.bosses[0].kind, "donut");
}
assert(boss.cleared && boss.bossesBeaten === 1 && boss.cardsTaken === 0);
assert.equal(TS.createGame({ mode: "survivors", stage: "bistro-5" }).stage.seconds, 45);
console.log("Bistro drill passed with Tilt and Drag, idle earns no trick, Donut rematch cleared.");

for (const stage of TS.STAGES) {
  const drill = TS.createGame({ mode: "survivors", training: stage.boss?.kind || stage.id, seed: 101 });
  assert.equal(drill.stage.id, stage.id);
  assert.equal(drill.table, stage.table);
  assert.equal(drill.stage.seconds, stage.boss ? 3 : 30);
  for (let tick = 0; tick < 195; tick++) drill.step(null);
  if (stage.boss) assert.equal(drill.bosses[0].kind, stage.boss.kind);
  else assert(drill.crumbs.length > 0, stage.id);
  assert.equal(TS.createGame({ mode: "survivors", stage: stage.id }).stage, stage);
}
console.log("All 30 practice routes use the right table and leave campaign rules intact.");
