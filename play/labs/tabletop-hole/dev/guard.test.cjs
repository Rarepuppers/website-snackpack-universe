const assert = require("node:assert/strict");
const { test } = require("node:test");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const TH = require("../engine.js");

test("the campaign guard passes: drifting loses, and each world is harder than the last", () => {
  const sim = spawnSync(process.execPath,[path.join(__dirname,"sim.js"),"6"],{encoding:"utf8"});
  assert.equal(sim.status,0,sim.stdout.split("\n").slice(-12).join("\n"));
});

test("every campaign table has a clock, and a par inside it", () => {
  for (const level of [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()]) {
    const total = level.time + (level.layers || []).reduce((sum,layer) => sum + (layer.addTime || 0),0);
    assert.ok(level.par > 0 && level.par < total * .75,`${level.id} par ${level.par} of ${total}`);
  }
});
