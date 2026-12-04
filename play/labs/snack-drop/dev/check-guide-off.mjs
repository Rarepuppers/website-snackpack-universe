import assert from "node:assert/strict";
import { createRequire } from "node:module";

const SD = createRequire(import.meta.url)("../engine.js");
for (const container of ["pantry", "hopper"]) {
  const seed = 2450;
  const on = SD.createGame({ seed, mode: "arcade", container });
  let off = SD.createGame({ seed, mode: "arcade", container, guideOff: true });
  for (let tick = 0; tick < 3600; tick++) {
    const aim = 3 * Math.sin(tick / 210);
    const drop = tick % 82 === 0 ? aim : null;
    for (const game of [on, off]) game.step({ aim, drop });
    const { guideOff, ...snapshot } = off.snapshot();
    assert.equal(guideOff, true);
    assert.deepEqual(snapshot, on.snapshot());
  }
  off = SD.createGame({ seed, mode: "arcade", container, restore: off.snapshot() });
  assert.equal(off.guideOff, true);
  const legacy = SD.createGame({ seed, mode: "arcade", container, guideOff: true, restore: on.snapshot() });
  assert.equal(legacy.guideOff, false);
  assert.equal(SD.createGame({ seed, mode: "classic", container, guideOff: true }).guideOff, false);
}
console.log("Guide On and Off have identical matched-seed physics in Pantry Box and Vending Hopper.");
