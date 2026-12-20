import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const make = opts => TS.createGame({ mode: "survivors", seed: 101, ...opts });
for (const transition of ["mid", "overtime"]) {
  const g = make({ glaze: true });
  g.trayQueue[1] = "glaze";
  g.trays.push({ kind: "glaze", x: 2, y: 2, t: 0, life: 10 });
  g.glazeFrames = 50;
  if (transition === "mid") { g.clock = TS.SURVIVORS.midAt; g.step(null); }
  else { g.status = "cleared"; g.overtimeStart(); }
  assert.equal(g.glazeFrames, 0);
  assert(!g.trays.some(t => t.kind === "glaze") && !g.trayQueue.includes("glaze"));
}
for (const r of TS.RECIPES) {
  const g = make({ recipes: true, autoPair: true, ranks: { [r.tray]: 1 } });
  g.offer = ["orbit", r.helper];
  assert.equal(TS.botPick(g), r.helper);
  g.offer.push("heart");
  assert.equal(TS.botPick(g), "heart");
}
for (const extra of [{ daily: true }, { practice: true }, { mode: "survivors" }, { mode: "banquet" }]) {
  assert.equal(make({ mode: "classic", rushLevel: 4, ...extra }).rushLevel, 0);
}
for (const rushLevel of [4, 5]) for (const tilt of [false, true]) {
  let pickups = 0, survived = 0;
  for (let seed = 1; seed <= 32; seed++) {
    const g = make({ mode: "classic", seed, rushLevel, sideWrap: true });
    assert.deepEqual([g.time, g.score, g.level, g.hearts, g.sideWrap], [0, 0, rushLevel, 1, false]);
    let first;
    for (let i = 0; i < 600 && g.status === "playing"; i++) {
      const q = TS.botInput(g, 1);
      g.step(tilt ? { kind: "tilt", x: (q.tx - g.player.x) / 2.2, y: (q.ty - g.player.y) / 2.2 } : q);
      if (g.trays.length) first ??= g.time;
      assert(!g.trays.some(t => t.kind === "shock"));
    }
    assert(first >= 2 && first < 2.05 && g.time > first);
    if (g.traysUsed) pickups++;
    if (g.status === "playing") survived++;
  }
  console.log({ rushLevel, tilt, pickups, survived });
}

// Force the course clock to its boundaries, leaving the real order, collision,
// boss and card loops in control of each transition.
for (const table of TS.TABLE_IDS) for (const difficulty of ["standard", "pro"]) {
  const rules = TS.BANQUETS[table];
  for (let seed = 1; seed <= 8; seed++) for (const tilt of [true, false]) {
    const g = make({ mode: "banquet", table, difficulty, seed, recipes: true, glaze: true });
    g.invuln = 1000;
    const step = () => g.step(tilt ? { kind: "tilt", x: 0, y: 0 } : null);
    for (let course = 1; course <= 5; course++) {
      assert.equal(g.course, course);
      g.invuln = 1000;
      for (let i = 0; i < 270 && !g.order; i++) step();
      const o = g.order;
      assert(o, [table, difficulty, seed, course].join("/"));
      if (rules.orders) assert.equal(o.kind, rules.orders[course - 1][0]);
      if (o.kind === "slide") {
        for (let n = 0; n < 300; n++) {
          step();
          for (const b of g.blocks) assert(Math.hypot(b.x - o.x, b.y - o.y) > b.r + 1);
        }
        assert.notEqual(o.x, o.centre);
      }
      if (o.kind === "stand" || o.kind === "slide" || o.brake) {
        Object.assign(g.player, { x: o.x, y: o.y, vx: 0, vy: 0 });
        step();
        if (o.brake) assert.equal(g.order, o);
        for (let i = 0; i < 20 && g.order; i++) step();
        assert.equal(g.order, null);
      }
      g.courseT = rules.courseTime;
      step();
      const boss = rules.bosses[course];
      if (boss) {
        assert.equal(g.bosses[0].kind, boss.kind);
        assert(!g.order);
        for (let i = 0; i < 300; i++) step();
        while (g.bosses.length && g.status === "playing") {
          const b = g.bosses[0];
          b.cd = 0;
          if (b.mode !== "air") g.trays.push({ x: g.player.x, y: g.player.y, kind: "shock", t: 0, life: 5 });
          step();
          assert(g.courseT <= 60 && g.time < 400);
        }
        if (course === 3) step();
      }
      if (course < 5) {
        assert.equal(g.status, "cards");
        while (g.status === "cards") g.pick(TS.botPick(g), true);
      }
    }
    assert(g.cleared && g.bossesBeaten === 2);
  }
  console.log(table, difficulty, "five course transitions, orders and both bosses passed");
}
