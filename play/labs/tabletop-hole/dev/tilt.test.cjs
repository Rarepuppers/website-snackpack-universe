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

test("a sideways lean during Start cannot bias the next table", async () => {
  const { createTilt } = await load();
  const TH = require("../engine.js");
  for (const level of [...TH.LEVELS, ...Object.values(TH.PAID_LEVELS).flat()]) {
    for (const way of [-1, 1]) {
      const tilt = createTilt(), game = TH.createGame({level});
      const sample = side => hold(45, side).map((v,i) => i === 2 ? 90 * way : v);
      let now = run(tilt, 0, 450, sample(12 * way));
      now = run(tilt, now, 600, sample(0));
      assert.equal(tilt.stick.x, 0, level.id);
      for (const sign of [-1, 1]) {
        now = run(tilt, now, 600, sample(20 * sign));
        assert.ok(tilt.stick.x * sign > .95, level.id);
        game.step({x: tilt.stick.y, y: -tilt.stick.x});
        assert.ok(-game.hole.vy * sign > .94 * game.speed(), level.id);
        now = run(tilt, now, 100, sample(0));
      }
    }
  }
});

test("manual centring honours a sideways grip and waits through gaps and movement", async () => {
  const {createTilt} = await load();
  const tilt = createTilt();
  tilt.read(0,...hold(40));
  tilt.read(800,...hold(40));
  assert.ok(!tilt.centred);
  for (let i=1;i<=40;i++) tilt.read(800+i*33,...hold(i%2 ? 50 : 40));
  assert.ok(!tilt.centred);
  run(tilt,2200,400,hold(40));
  tilt.recentre();
  run(tilt,2700,600,hold(40,12));
  assert.equal(tilt.stick.x,0);
});

test("a steady off-level grip stays neutral and later steering cannot change it", async () => {
  const {createTilt} = await load();
  const tilt = createTilt();
  let now = run(tilt,0,3000,hold(30,12));
  assert.equal(tilt.stick.x,0);
  now = run(tilt,now,500,hold(30));
  assert.ok(tilt.stick.x < -.5);
  run(tilt,now,500,hold(30,12));
  assert.equal(tilt.stick.x,0);
});

test("every table accepts immediate four-way steering after a tilted finish", async () => {
  const { createTilt, TILT } = await load();
  const TH = require("../engine.js");
  const campaign = [...TH.LEVELS, ...Object.values(TH.PAID_LEVELS).flat()];
  const daily = Array.from({length:7}, (_,i) => TH.dailyPlate(new Date(2026,11,17+i)));
  const levels = [...campaign, ...TH.REMIXES, ...Object.values(TH.BLITZ), ...daily, TH.CHRISTMAS, TH.EAT_IT_ALL];
  const runs = [...levels.map(level => ({level})), ...[...campaign,TH.CHRISTMAS].map(level => ({level,mode:"zen"}))];
  for (const orientation of [90,-90]) {
    const tilt = createTilt();
    const sample = (pitch,side) => hold(pitch,side).map((v,i) => i===2 ? orientation : v);
    let now = run(tilt,0,400,sample(55,0));
    for (const options of runs) {
      const game = TH.createGame(options);
      for (const [x,y] of [[0,-1],[1,0],[0,1],[-1,0]]) {
        tilt.suspend();
        assert.ok(tilt.centred && !tilt.live(now));
        assert.deepEqual(tilt.stick,{x:0,y:0});
        now = run(tilt,now+3000,500,sample(55+y*15,x*15));
        const label = [options.level.id,options.mode,orientation,x,y].join(" ");
        const len = Math.hypot(tilt.stick.x,tilt.stick.y);
        const scale = Math.min(1,(len-TILT.deadZone)/(1-TILT.deadZone)) ** 1.2 / len;
        const before = {...game.hole};
        game.step({x:tilt.stick.y*scale,y:-tilt.stick.x*scale});
        const dx = before.y-game.hole.y, dy = game.hole.x-before.x;
        assert.ok(dx*x+dy*y > .92*game.speed()*TH.STEP,label);
        assert.ok(Math.abs(dx*y-dy*x)<.001,label);
      }
    }
  }
});

test("a deliberate off-axis centre survives retries but a rotation learns a new one", async () => {
  const {createTilt} = await load();
  const tilt = createTilt();
  run(tilt,0,400,hold(35));
  tilt.recentre();
  run(tilt,500,400,hold(60,10));
  tilt.suspend();
  run(tilt,2000,500,hold(45,10));
  assert.ok(tilt.stick.y < -.95 && Math.abs(tilt.stick.x)<.01);
  run(tilt,2600,300,hold(60,10));
  assert.deepEqual(tilt.stick,{x:0,y:0});
  tilt.read(3100,0,5,-90,-8);
  assert.ok(!tilt.centred);
});
