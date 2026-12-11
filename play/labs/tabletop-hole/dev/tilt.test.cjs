const assert = require("node:assert/strict");
const { test } = require("node:test");
const load = () => import("../tilt.js");
const rad = Math.PI / 180, G = 9.80665;
// The phone held `pitch` degrees up from flat.
const hold = (pitch, side = 0) => [G*Math.sin(side*rad), G*Math.cos(side*rad)*Math.sin(pitch*rad), 90, -G*Math.cos(side*rad)*Math.cos(pitch*rad)];
function run(tilt, from, ms, sample) {
  for (let t = 0; t < ms; t += 16) tilt.read(from + t, ...sample);
  return from + ms;
}

test("up and down take the same lean however upright the phone rests", async () => {
  const { createTilt } = await load();
  for (const pitch of [0,20,45,70,90,110]) for (const way of [-1,1]) {
    const tilt = createTilt();
    let now = run(tilt, 0, 400, hold(pitch));
    assert.ok(tilt.centred);
    now = run(tilt, now, 600, hold(pitch + way * 19.5));
    assert.ok(tilt.stick.y * way > .95, `${pitch} ${way}: ${tilt.stick.y}`);
    run(tilt, now, 600, hold(pitch + way * 60));
    assert.ok(tilt.stick.y * way > 1, `${pitch} far ${way}`);
  }
});

test("left and right still work", async () => {
  const { createTilt } = await load();
  const tilt = createTilt();
  const now = run(tilt, 0, 400, hold(40));
  run(tilt, now, 600, hold(40,20));
  assert.ok(tilt.stick.x > .95 && Math.abs(tilt.stick.y) < .1, JSON.stringify(tilt.stick));
});

test("a pause in readings never moves the resting angle", async () => {
  const { createTilt } = await load();
  const tilt = createTilt();
  let now = run(tilt, 0, 400, hold(30));
  now = run(tilt, now, 400, hold(8));
  assert.ok(tilt.stick.y < -.9);
  assert.ok(!tilt.live(now + 600));
  run(tilt, now + 600, 200, hold(8));
  assert.ok(tilt.stick.y < -.9, `still heading up: ${tilt.stick.y}`);
});

test("moving the phone while tapping Start doesn't set the resting angle", async () => {
  const { createTilt } = await load();
  const tilt = createTilt();
  let now = run(tilt, 0, 60, hold(0));
  for (let p = 0; p < 40; p += 4, now += 16) tilt.read(now, ...hold(p));
  now = run(tilt, now, 400, hold(40));
  assert.ok(tilt.centred);
  run(tilt, now, 200, hold(40));
  assert.equal(tilt.stick.y, 0);
});

test("turning the phone round or recentring finds a new resting angle", async () => {
  const { createTilt } = await load();
  const tilt = createTilt();
  let now = run(tilt, 0, 400, hold(10));
  tilt.recentre();
  now = run(tilt, now, 500, hold(50));
  assert.equal(tilt.stick.y, 0);
  tilt.read(now, 0, -5, -90, -8);
  assert.ok(!tilt.centred);
});

test("older apps without the third reading still steer", async () => {
  const { createTilt } = await load();
  const tilt = createTilt();
  const now = run(tilt, 0, 400, hold(20).slice(0,3));
  run(tilt, now, 600, hold(-2).slice(0,3));
  assert.ok(tilt.stick.y < -.95);
});
