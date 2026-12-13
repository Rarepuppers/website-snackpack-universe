import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const opts = { mode: "survivors", casual: true, difficulty: "cozy", seed: 101, ranks: { speed: 1, vortex: 3 } };
for (const outside of [{ casual: false }, { daily: true }, { stage: "bistro-1" }, { mode: "classic" }, { mode: "banquet" }]) {
  assert.equal(TS.createGame({ ...opts, ...outside }).checkpoint, undefined);
}
for (const table of TS.TABLE_IDS) {
  const g = TS.createGame({ ...opts, table });
  g.autoPick = true;
  assert.equal(g.checkpoint(), null);
  while (!g.wave && g.status === "playing") g.step(TS.botInput(g, 1));
  assert.equal(g.wave, 1);
  const saved = g.checkpoint();
  assert.equal(TS.restoreCourse({ ...saved, version: 100 }), null);
  assert.equal(TS.restoreCourse({ ...saved, data: saved.data.slice(1) }), null);
  const resumed = TS.restoreCourse(JSON.parse(JSON.stringify(saved))).game;
  for (let i = 0; i < 1200; i++) {
    const input = TS.botInput(g, 1);
    g.step(input); resumed.step(input);
    assert.deepEqual(resumed.events, g.events);
    if (i % 60 === 0) {
      for (const field of ["player", "cards", "track", "coins", "score", "hearts", "trayQueue", "clock"]) {
        assert.deepEqual(resumed[field], g[field], table + " " + field + " at tick " + i);
      }
    }
  }
  assert.equal(resumed.checkpoint().checksum, g.checkpoint().checksum);
  console.log(table, "replayed 1200 ticks after wave 1,", saved.data.length, "characters");
}
const g = TS.createGame(opts);
g.clock = 40;
g.step(null);
g.status = "cards"; g.offer = ["soda", "chili", "magnet"];
g.vortices.push({ activation: {} });
g.vortices.push({ activation: g.vortices[0].activation });
g.blasts.push({ t: 0 });
g.crumbs.push({ blastHit: g.blasts[0] });
const r = TS.restoreCourse(g.checkpoint()).game;
assert.equal(r.crumbs.at(-1).blastHit, r.blasts[0]);
assert.equal(r.vortices[0].activation, r.vortices[1].activation);
assert(r.pick("soda"));
assert(!r.pick("soda"));
assert.equal(r.cards.soda, 1);
console.log("Pending choice, shared effect references and version checks passed");
