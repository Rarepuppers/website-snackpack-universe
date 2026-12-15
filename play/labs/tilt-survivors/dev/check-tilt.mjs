import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const contents = await readFile(new URL("../tilt.js", import.meta.url), "utf8");
const { HeldReading, TiltInput, heldSideways, orientationGravity, tiltSettings } = await import("data:text/javascript;base64," + Buffer.from(contents).toString("base64"));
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
  // Gamma barely tilts an upright phone, so there the same 3 degrees still fits the saved pose.
  const upright = beta >= 80;
  assert.equal(restarted.restore(saved, restarted.stableNeutral(restartAt), settings.dead), upright);
  restartAt = feed(restarted, beta, -4.12, restartAt + 30, 18);
  for (const invalid of [null, { x: 0, y: 0, z: 0 }, { x: 0, y: "0", z: 1 }]) {
    assert(!restarted.restore(invalid, restarted.stableNeutral(restartAt), settings.dead));
  }
  assert(restarted.restore(saved, restarted.stableNeutral(restartAt), settings.dead));
  assert.deepEqual(restarted.read(restartAt, settings), { x: 0, y: 0 });
  now = feed(tilt, beta, 1, now + 30);
  const small = tilt.read(now, settings);
  if (upright) assert.deepEqual(small, { x: 0, y: 0 });
  else assert(small.x > 0.03 && small.x < 0.22, JSON.stringify({ beta, small }));
  now = feed(tilt, beta - 27, 28, now + 30);
  const large = tilt.read(now, settings);
  assert(large.x > 0 && large.y > 0 && Math.abs(Math.hypot(large.x, large.y) - 1) < 1e-6);
  assert(tilt.read(now, { ...settings, invert: true }).y < 0);
  assert.deepEqual(tilt.read(now + 300, settings), { x: 0, y: 0 });
  tilt.resetSamples({ checkPose: true });
  feed(tilt, beta + 24, -4, now + 310);
  assert(tilt.needsCalibration);
}

// A real Android WebView reading: this accelerometer pose reported beta 14.7, gamma -46.9.
const measured = orientationGravity(14.7, -46.9), g = Math.hypot(6.9, 2.5, 6.5);
for (const [axis, value] of [["x", -6.9], ["y", -2.5], ["z", 6.5]]) {
  assert(Math.abs(measured[axis] * g - value) < 0.15, JSON.stringify({ axis, measured }));
}

// Equal physical tilts steer equally, whatever angle the phone is held at.
const toAngles = ({ x, y, z }) => [Math.asin(-y) * 180 / Math.PI, Math.atan2(x, z) * 180 / Math.PI];
for (const hold of [15, 30, 45, 60, 70]) {
  const h = hold * Math.PI / 180;
  const n = { x: 0, y: -Math.sin(h), z: Math.cos(h) };
  const forward = { x: 0, y: Math.cos(h), z: Math.sin(h) };
  for (const degrees of [4, 8, 16]) {
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
    const steer = (axis, sign) => {
      const tilt = new TiltInput();
      const start = feed(tilt, hold, 0, 0);
      assert(tilt.calibrate(start));
      const pose = {};
      for (const k of ["x", "y", "z"]) pose[k] = n[k] * c + axis[k] * s * sign;
      return tilt.read(feed(tilt, ...toAngles(pose), start + 30), settings);
    };
    const right = steer({ x: 1, y: 0, z: 0 }, 1), left = steer({ x: 1, y: 0, z: 0 }, -1);
    const up = steer(forward, 1), down = steer(forward, -1);
    const label = JSON.stringify({ hold, degrees, right, left, up, down });
    assert(right.x > 0.01, label);
    for (const [got, x, y] of [[right, 1, 0], [left, -1, 0], [up, 0, 1], [down, 0, -1]]) {
      assert(Math.abs(got.x - x * right.x) < 1e-6 && Math.abs(got.y - y * right.x) < 1e-6, label);
    }
  }
}

// A calibration saved under the old formula is refused, then a fresh one works.
const oldNeutral = { x: Math.sin(-0.26), y: -Math.sin(0.79) * Math.cos(-0.26), z: Math.cos(0.79) * Math.cos(-0.26) };
const migrated = new TiltInput();
const migratedAt = feed(migrated, 0.79 * 180 / Math.PI, -0.26 * 180 / Math.PI, 0);
assert(!migrated.restore(oldNeutral, migrated.stableNeutral(migratedAt), settings.dead));
assert(migrated.needsCalibration && migrated.calibrate(migratedAt));

// Run the game's own wiring on a fake clock: the browser goes quiet while the phone is still.
const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");
const section = (from, to) => {
  const start = appSource.indexOf(from), end = appSource.indexOf(to, start);
  assert(start >= 0 && end > start, `app.js no longer has: ${from}`);
  return appSource.slice(start, end);
};
const wiring = [
  section("const tilt = new TiltInput();", "let motionSettings"),
  section("function receiveTilt(", "function requestTilt("),
  section("function setMotionActive(", "const keyMap"),
  section('window.addEventListener("orientationchange"', "function resumeRun("),
].join("\n");
const frameSource = section("function frame(now) {", "const measure");
assert(/^\s*repeatTilt\(\);/m.test(frameSource), "each frame repeats a quiet reading");
function phone(motionSource) {
  const listeners = {}, clock = { now: 0 }, doc = { hidden: false };
  const window = { TiltSurvivorsNative: motionSource && { motionSource }, addEventListener: (type, run) => { listeners[type] = run; } };
  const run = new Function("TiltInput", "HeldReading", "orientationGravity", "window", "document", "performance",
    `let motionActive = true, state = "menu"; const BOT = false, Sound = { sync() {} };
     function resetInputs() {} function pause() {}
     ${wiring}
     return { tilt, receiveTilt, repeatTilt, setMotionActive };`);
  const wired = run(TiltInput, HeldReading, orientationGravity, window, doc, { now: () => clock.now });
  return {
    ...wired, clock, doc, rotate: () => listeners.orientationchange(),
    turn: (beta, gamma) => listeners.deviceorientation({ beta, gamma }),
    wait(ms, check = () => {}) {
      for (const end = clock.now + ms; clock.now < end;) { clock.now += 1000 / 60; wired.repeatTilt(); check(); }
    },
    read: () => wired.tilt.read(clock.now, settings),
  };
}
const steering = () => {
  const p = phone();
  p.turn(45, 0);
  p.wait(500);
  assert(p.tilt.calibrate(p.clock.now), "a still phone calibrates from one event");
  p.turn(45, 20);
  p.wait(300);
  return p;
};
const still = steering();
const settled = still.read().x;
assert(settled > 0.1);
still.wait(2500, () => assert(Math.abs(still.read().x - settled) < 0.01, "a held tilt keeps steering"));
assert(still.clock.now - still.tilt.lastSample < 50);
still.wait(1000, () => assert(still.tilt.samples.length <= 16, "about 30 readings a second"));

const missing = phone();
missing.wait(1000);
missing.turn(null, null);
missing.wait(1000);
assert(missing.tilt.raw === null, "missing sensors stay missing");

for (const [name, stop, resume] of [
  ["inactive", (p) => p.setMotionActive(false), (p) => p.setMotionActive(true)],
  ["hidden", (p) => { p.doc.hidden = true; p.setMotionActive(false); }, (p) => { p.doc.hidden = false; p.setMotionActive(true); }],
  ["rotated", (p) => p.rotate(), () => {}],
]) {
  const p = steering();
  stop(p);
  if (name !== "rotated") p.turn(45, 25);   // a late event must not be remembered
  p.wait(500);
  assert.deepEqual(p.read(), { x: 0, y: 0 }, name);
  resume(p);
  p.wait(500);
  assert(p.tilt.raw === null, `${name}: nothing repeats until a new event`);
  p.turn(45, 0);
  p.wait(500);
  assert(p.tilt.raw !== null, `${name}: a new event starts again`);
}

const iphone = phone("native");
iphone.turn(45, 20);
const { x: ix, y: iy, z: iz } = orientationGravity(45, 0);
iphone.receiveTilt(ix, iy, iz);
iphone.wait(500);
assert.equal(iphone.tilt.samples.length, 1, "native readings are never repeated");

// The game is portrait only: calibrating sideways warns, and turning sideways mid-run pauses.
assert([[45, 0], [0, 0], [80, 10], [45, 30]].every(([b, g]) => !heldSideways(orientationGravity(b, g))));
assert([[0, 45], [0, -60], [10, 80]].every(([b, g]) => heldSideways(orientationGravity(b, g))));
const turned = phone();
turned.turn(50, 0);
turned.wait(500);
assert(turned.tilt.calibrate(turned.clock.now));
for (const gamma of [40, -40, 40]) {   // hard steering is never mistaken for turning the phone
  turned.turn(50, gamma);
  turned.wait(1500, () => assert(!turned.tilt.turnedAway(turned.clock.now)));
}
turned.turn(0, 70);
turned.wait(300);
assert(!turned.tilt.turnedAway(turned.clock.now), "a quick swing does not pause");
turned.wait(900);
assert(turned.tilt.turnedAway(turned.clock.now), "staying sideways does");
turned.tilt.checkPose = true;
turned.turn(50, 2);
turned.wait(1200);
assert(!turned.tilt.turnedAway(turned.clock.now) && !turned.tilt.checkPose && !turned.tilt.needsCalibration, "portrait again keeps the calibration");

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
assert(Math.abs(movement.player.ax + TS.CLASSIC_HERO.accel * 1.6) < 1e-9, "tilting against the motion brakes harder");

// A hard turn stops drifting wide, without adding speed. Frosty Freezer stays the slipperiest.
const turn = (table) => {
  const run = TS.createGame({ seed: 42, mode: "survivors", table });
  Object.assign(run.player, { x: 2, y: 2, vx: 5.8, vy: 0 });
  run.invuln = 99;
  for (let i = 0; i < 30; i++) {
    run.step({ kind: "tilt", x: 0, y: 1 });
    assert(Math.hypot(run.player.vx, run.player.vy) < 6.2 * 0.94 + 1e-6);
  }
  return run.player.x - 2;
};
const bistroDrift = turn("bistro"), freezerDrift = turn("freezer");
assert(bistroDrift < 1.1, `bistro drift ${bistroDrift}`);
assert(freezerDrift > bistroDrift * 1.1, `freezer drift ${freezerDrift}`);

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
// Steering trial must leave other modes, deliberate nudges and top speed untouched.
function travel(opts, precision, vx, input) {
  const run = TS.createGame({ seed: 101, mode: "survivors", ...opts, tuning: { precision } });
  run.player.vx = vx;
  const start = run.player.x;
  for (let i = 0; i < 24; i++) run.step(input);
  return Math.abs(run.player.x - start);
}
for (const sign of [-1, 1]) {
  const light = { kind: "tilt", x: sign * 0.02, y: 0 };
  const fast = sign * 5;
  const unchanged = (opts, v, input) =>
    assert.equal(travel(opts, true, v, input), travel(opts, false, v, input));
  for (const opts of [{ mode: "classic" }, { mode: "banquet" }, { stage: "bistro-1" }])
    unchanged(opts, fast, light);
  unchanged({}, fast, { kind: "steer", tx: 4, ty: 8 });
  for (const character of Object.keys(TS.CHARACTERS)) {
    for (const table of TS.TABLE_IDS) for (const grip of [0, 1, 2, 3]) {
      const opts = { table, character, ranks: { grip } };
      unchanged(opts, 0, light);
      assert(travel(opts, true, 0, light) > 0);
      unchanged(opts, 0, { kind: "tilt", x: sign, y: 0 });
      unchanged(opts, fast, { kind: "tilt", x: 0, y: 0 });
      assert(travel(opts, true, fast, light) < travel(opts, false, fast, light));
    }
  }
}
console.log("Tilt calibration, response, hold angles, still-phone steering, stale motion, neutral braking and upgrade resume passed.");
