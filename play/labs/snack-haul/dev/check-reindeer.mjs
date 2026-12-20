// Run with node dev/check-reindeer.mjs. Exercise the actual indexed GLB, including
// a second independent instance as used for the ghost. No browser or GPU needed.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { parseGlb } from "../assets.js";
import { rigTeam, paceTeam } from "../reindeer.js";
import { Group, Vector3 } from "../vendor/three.module.min.js";

const SH = createRequire(import.meta.url)("../engine.js");
globalThis.window = { SnackHaul: SH };
const data = await readFile(new URL("../assets/models/trucks/reindeer_team.glb", import.meta.url));
const original = parseGlb(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
function makeTeam() {
  const team = original.clone(true), root = new Group(), spec = SH.truckSpec("sleigh");
  team.position.set(spec.hitchX, spec.hitchY, 0);
  root.add(team);
  return { root, team, harness: rigTeam(team) };
}

const a = makeTeam(), b = makeTeam();
assert.equal(a.harness.rigs.length, 2);
for (const rig of a.harness.rigs) {
  assert.equal(rig.legs.length, 4);
  assert.ok(rig.ears.length && rig.head.length && rig.traces.length);
}
const ghost = b.harness.rigs[0], rest = ghost.live.array.slice();
const v = new Vector3();
let min = Infinity, count = 0;
for (const delivery of SH.WINTER_ROUTES.concat(SH.WINTER_BONUS)) {
  const game = SH.createGame({ delivery, truck: "sleigh", upgrades: SH.rivalUpgrades(4) });
  for (let tick = 0; tick < 12000 && game.status === "driving"; tick++) {
    game.step(SH.botInput(game, 11));
    const { x, y } = game.truck.getPosition(), angle = game.truck.getAngle();
    a.root.position.set(x,y,0);
    a.root.rotation.z = angle;
    paceTeam(a, game, { x, y, a: angle }, 1 / 60, false, null);
    a.root.updateMatrixWorld(true);
    for (const rig of a.harness.rigs) {
      for (const leg of rig.legs) for (const i of leg.ids) {
        if (rig.rest.getY(i) > -.57) continue;
        v.fromBufferAttribute(rig.live, i).applyMatrix4(rig.node.matrixWorld);
        min = Math.min(min, v.y - SH.heightAt(game.terrain, v.x));
        count++;
      }
    }
  }
  assert.equal(game.status, "done", delivery.name);
}
assert.ok(count > 10000 && min >= 0, 'Minimum hoof clearance ' + min);
assert.deepEqual(ghost.live.array, rest);
assert.deepEqual(ghost.rest.array, rest);
assert.notDeepEqual(a.harness.rigs[0].live.array, rest);
console.log("Nine sleigh routes,", count, "hoof samples. Minimum clearance:", min);

// Reduced motion keeps the terrain correction and stills the gait. No idle
// or ear movement should accumulate across frames with the same pose.
const flat = { pts: [{x:0,y:0},{x:SH.SAMPLE,y:0}] };
const drive = { terrain: flat, speed: () => 8, grounded: () => true };
const pose = { x: 0, y: .8, a: 0 };
paceTeam(b, drive, pose, .016, true, null);
const still = ghost.live.array.slice();
paceTeam(b, drive, pose, .3, true, null);
assert.deepEqual(ghost.live.array, still);
paceTeam(b, drive, pose, .016, false, null);
assert.notDeepEqual(ghost.live.array, still);
assert.deepEqual(ghost.rest.array, rest);

// On flat snow the pose must change even without a slope or camera shake.
// Track the body, head and each hoof independently so a frozen mesh fails.
for (const rig of b.harness.rigs) {
  const markers = rig.legs.map(leg => leg.ids.find(i => rig.rest.getY(i) < -.56));
  const frames = [];
  for (let tick = 0; tick < 60; tick++) {
    paceTeam(b, drive, pose, 1 / 60, false, null);
    frames.push([rig.node.position.y, rig.node.rotation.z, rig.live.getY(rig.head[0]),
      ...markers.map(i => rig.live.getX(i))]);
  }
  const range = col => {
    const values = frames.map(row => row[col]);
    return Math.max(...values) - Math.min(...values);
  };
  assert.ok(range(0) > .1 && range(1) > .08, "shoulders move through the stride");
  assert.ok(range(2) > .01, "head follows the stride");
  for (let i = 0; i < 4; i++) assert.ok(range(3 + i) > .45, "hoof swings " + i);
}
