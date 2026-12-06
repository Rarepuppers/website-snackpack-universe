import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const contents = await readFile(new URL("../tilt.js", import.meta.url), "utf8");
const { TiltInput, orientationGravity, tiltSettings } = await import("data:text/javascript;base64," + Buffer.from(contents).toString("base64"));
const TS = createRequire(import.meta.url)("../engine.js");
const settings = tiltSettings({});
const feed = (tilt, beta, gamma, start, count = 16) => {
  const { x, y, z } = orientationGravity(beta, gamma);
  for (let i = 0; i < count; i++) tilt.sample(x, y, z, start + i * 30);
  return start + (count - 1) * 30;
};

for (const beta of [0, 35, 80, 91]) {
  const tilt = new TiltInput();
  let now = feed(tilt, beta, -4, 0);
  assert(tilt.calibrate(now));
  now = feed(tilt, beta, -4.12, now + 30);
  assert.deepEqual(tilt.read(now, settings), { x: 0, y: 0 });
  const saved = JSON.parse(JSON.stringify(tilt.neutral));
  const restarted = new TiltInput();
  assert(!restarted.restore(saved, restarted.stableNeutral(0), settings.dead));
  let restartAt = feed(restarted, beta, -7, 0);
  assert(!restarted.restore(saved, restarted.stableNeutral(restartAt), settings.dead));
  restartAt = feed(restarted, beta, -4.12, restartAt + 30, 18);
  for (const invalid of [null, { x: 0, y: 0, z: 0 }, { x: 0, y: "0", z: 1 }]) {
    assert(!restarted.restore(invalid, restarted.stableNeutral(restartAt), settings.dead));
  }
  assert(restarted.restore(saved, restarted.stableNeutral(restartAt), settings.dead));
  assert.deepEqual(restarted.read(restartAt, settings), { x: 0, y: 0 });
  now = feed(tilt, beta, 1, now + 30);
  const small = tilt.read(now, settings);
  assert(small.x > 0.03 && small.x < 0.22, JSON.stringify({ beta, small }));
  now = feed(tilt, beta - 27, 28, now + 30);
  const large = tilt.read(now, settings);
  assert(large.x > 0 && large.y > 0 && Math.abs(Math.hypot(large.x, large.y) - 1) < 1e-6);
  assert(tilt.read(now, { ...settings, invert: true }).y < 0);
  assert.deepEqual(tilt.read(now + 300, settings), { x: 0, y: 0 });
  tilt.resetSamples({ checkPose: true });
  feed(tilt, beta + 24, -4, now + 310);
  assert(tilt.needsCalibration);
}

const unstable = new TiltInput();
for (let i = 0; i < 15; i++) feed(unstable, 0, i % 2 ? 5 : -5, i * 30, 1);
assert(!unstable.calibrate(420));

const wake = new TiltInput();
let wakeAt = feed(wake, 30, 0, 0);
assert(wake.calibrate(wakeAt));
wake.resetSamples({ checkPose: true });
wakeAt = feed(wake, 60, 0, wakeAt + 30, 1);
assert(wake.checkPose && !wake.needsCalibration, "one wake sample cannot invalidate calibration");
assert.deepEqual(wake.read(wakeAt, settings), { x: 0, y: 0 });
wakeAt = feed(wake, 30, 0, wakeAt + 30, 20);
assert(!wake.checkPose && !wake.needsCalibration, "stable original posture resumes after wake");
assert.deepEqual(wake.read(wakeAt, settings), { x: 0, y: 0 });
assert.equal(tiltSettings({ tiltPreset: "calm" }).sensitivity, 0.75);
assert.equal(tiltSettings({ tiltPreset: "calm", sens: 1.4, tiltDead: 2 }).sensitivity, 1.4);
const presetCheck = new TiltInput();
let now = feed(presetCheck, 35, -4, 0);
assert(presetCheck.calibrate(now));
now = feed(presetCheck, 35, 2, now + 30);
const calm = presetCheck.read(now, tiltSettings({ tiltPreset: "calm" })).x;
const standard = presetCheck.read(now, settings).x;
const quick = presetCheck.read(now, tiltSettings({ tiltPreset: "quick" })).x;
assert(0 < calm && calm < standard && standard < quick);

const tiltClassic = TS.createGame({ seed: 42, mode: "classic", practice: true });
for (let i = 0; i < 90; i++) tiltClassic.step({ kind: "tilt", x: 0.4, y: 0 });
for (let i = 0; i < 75; i++) tiltClassic.step({ kind: "tilt", x: 0, y: 0 });
assert(Math.abs(tiltClassic.player.vx) < 0.025);
const movement = TS.createGame({ seed: 42, mode: "classic", practice: true });
movement.step({ kind: "tilt", x: 1, y: 0 });
assert.equal(movement.player.ax, TS.CLASSIC_HERO.accel * 0.88);
for (let i = 0; i < 24; i++) movement.step({ kind: "tilt", x: 1, y: 0 });
assert(Math.abs(movement.player.vx - TS.CLASSIC_HERO.maxSpeed * 0.94) < 1e-6);
assert(movement.player.x > 6, "full tilt can still move the hero 1.5 units in under half a second");
movement.step({ kind: "tilt", x: -1, y: 0 });
assert.equal(movement.player.ax, -TS.CLASSIC_HERO.accel);

for (const table of ["bistro", "freezer"]) {
  const run = TS.createGame({ seed: 42, mode: "survivors", table });
  run.player.vx = 3;
  const x = run.player.x;
  for (let i = 0; i < 30; i++) run.step({ kind: "tilt", x: 0, y: 0 });
  assert(run.player.vx < 0.6, `${table}: neutral brakes to below 0.6 units/s in half a second`);
  assert(run.player.x - x < 0.75, `${table}: neutral overshoot is below 0.75 units`);
}
for (const instant of [false, true]) {
  const run = TS.createGame({ seed: 42, mode: "survivors" });
  run.status = "cards";
  run.offer = ["grip"];
  const stats = { time: run.time, clock: run.clock, xp: run.xp, hearts: run.hearts };
  assert(run.pick("grip", instant));
  assert.equal(run.status, instant ? "playing" : "countdown");
  assert.equal(run.countdown, instant ? 0 : 1);
  assert.equal(run.cards.grip, 1);
  assert(!run.pick("grip", instant));
  assert.deepEqual({ time: run.time, clock: run.clock, xp: run.xp, hearts: run.hearts }, stats);
}
console.log("Tilt calibration, response, stale motion, neutral braking and upgrade resume passed.");
