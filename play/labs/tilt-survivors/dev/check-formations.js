const assert = require("node:assert/strict");
const TS = require(process.env.ENGINE || "../engine.js");
function fresh(opts = {}) {
  const g = TS.createGame({mode:"survivors", character:"panda", seed:8, ...opts});
  g.autoPick = true;
  return g;
}
// Keep the formation under test isolated from unrelated spawns and trays.
function tick(g, group, freeze = false) {
  g.crumbs = group.slice();
  g.trays = freeze ? [{kind:"freeze", id:50000, x:g.player.x, y:g.player.y, t:0, life:5}] : [];
  g.step(null);
}
function until(done, step) {
  for (let i=0; i<900 && !done(); i++) step();
  assert(done(), "Timed out waiting for formation transition");
}

// Freeze part of a real Blanket Fold row. Its stitched opening must keep moving.
for (const up of [false,true]) {
  const g = fresh({stage:"picnic-1"});
  g.player.y = up ? 9 : 6;
  until(() => g.gap, () => tick(g, []));
  const row = g.crumbs.filter(c => c.mode === "line");
  assert.equal(row.length, 11);
  const gate = g.gap;
  g.player.x = gate.x;
  until(() => Math.abs(gate.y - g.player.y) < 2.5, () => tick(g, row));
  tick(g, row, true);
  const ice = row.filter(c => c.frozen > 0);
  const moving = row.filter(c => !c.frozen);
  assert(ice.length && moving.length);
  assert(!g.gaps);
  assert(ice.every(c => !c.mode && !c.mt && !c.vy));
  assert(moving.every(c => c.mode === "line" && c.vy === gate.dy));
  const y = ice[0].y;
  until(() => !g.gap, () => tick(g, row));
  assert.equal(g.gaps, 1);
  assert.equal(ice[0].y, y);
  assert(Math.abs(moving[0].y - gate.y) < .05);
  until(() => ice[0].frozen <= 0, () => tick(g, row));
  tick(g, row);
  assert(ice.every(c => c.vy * gate.dy > 0 && Math.abs(c.vy) < .2));
  assert.equal(g.gaps, 1);
}

// Missing the opening still gives no credit, even if Freeze breaks the row.
{
  const g = fresh({stage:"picnic-1"});
  until(() => g.gap, () => tick(g, []));
  const row = g.crumbs.filter(c => c.mode === "line");
  g.player.x = g.gap.x + 1.3;
  until(() => Math.abs(g.gap.y-g.player.y)<2.5, () => tick(g, row));
  tick(g,row,true);
  assert(row.some(c => c.frozen>0));
  until(() => g.gap.y < g.player.y-.1, () => tick(g, row));
  assert(!g.gaps);
}

// Generate each formation through its campaign director, then isolate a member.
for (const [stage, mode] of [["freezer-7","burst"], ["freezer-9","ring"], ["freezer-3","spiral"]]) {
  const g = fresh({stage});
  until(() => g.crumbs.some(c => c.mode === mode), () => tick(g, []));
  const c = g.crumbs.find(c => c.mode === mode);
  until(() => c.state === "live", () => tick(g, [c]));
  for (let i=0; i<15; i++) tick(g, [c]);
  g.player.x = c.x < 4.5 ? c.x+2 : c.x-2;
  g.player.y = c.y > 7.5 ? c.y-1 : c.y+1;
  tick(g, [c], true);
  assert(c.frozen > 0);
  const {x,y,mt,rad,ang} = c;
  until(() => c.frozen <= 0, () => tick(g, [c]));
  assert.deepEqual([c.x,c.y,c.mt,c.rad,c.ang], [x,y,mt,rad,ang]);
  tick(g, [c]);
  assert(Math.hypot(c.x-x,c.y-y)>0);
  if (mode === "burst") {
    assert.equal(c.mode, "");
    assert(Math.hypot(c.vx,c.vy)<.2);
  } else {
    assert.equal(c.mode, mode);
    assert.equal(c.mt, mt-TS.DT);
    if (mode === "spiral") assert(c.rad < rad && c.ang !== ang);
    else assert(Math.hypot(c.x-c.cx,c.y-c.cy) < Math.hypot(x-c.cx,y-c.cy));
  }
}

// A full row inside upgraded Freeze. Use the same launch state for Classic.
function rowAt(g, y, state = "live") {
  return Array.from({length:11}, (_,i) => ({
    type:"roll", id:40000+i, state, mode:"line", t:0, mt:10,
    x:.5+i*.8, y, vx:0, vy:-1.7, r:TS.CRUMBS.roll.r, hp:1, cd:0,
    speedVar:1, slow:1, foam:0, frozen:0
  }));
}
{
  const g = fresh({ranks:{freeze:3}});
  const row = rowAt(g, g.player.y+2);
  tick(g, row, true);
  assert(row.every(c => c.frozen===4.6 && !c.mode));
  for (let i=0; i<60; i++) tick(g,row);
  tick(g,row,true);
  assert(row.every(c => c.frozen===4.6 && c.vy===0));
  g.player.y = row[5].y;
  tick(g,row);
  assert.equal(g.track.shatters, row.length);
  assert.equal(g.kills, row.length);
  assert.equal(g.hits, 0);
  assert.equal(g.score, row.length*TS.CRUMBS.roll.points*1.5);
}
for (const mode of ["classic","survivors"]) {
  let g = fresh({mode, casual:true});
  let c = rowAt(g, g.player.y+2, "spawn")[5];
  tick(g,[c],true);
  assert.equal(c.state,"spawn");
  assert.equal(c.mode,"");
  const life = c.frozen;
  until(() => c.state==="live", () => tick(g,[c]));
  assert.equal(c.frozen,life);
  if (mode==="survivors") {
    g.wave=1;
    g.clock=TS.SURVIVORS.waveTime;
    g=TS.restoreCourse(g.checkpoint()).game;
    const id=c.id;
    c=g.crumbs.find(q=>q.id===id);
    assert.equal(c.mode,"");
    assert.equal(c.frozen,life);
  }
  until(() => c.frozen<=0, () => tick(g,[c]));
  tick(g,[c]);
  assert(c.vy<0 && c.vy>-.2);
}

// A Vortex can move frozen crumbs. No old launch speed should reappear.
{
  const g=fresh();
  const c=rowAt(g,g.player.y+2)[5];
  tick(g,[c],true);
  const x=c.x;
  g.vortices=[{x:x+1,y:c.y,t:0,R:2,life:1,core:.6}];
  tick(g,[c]);
  assert(c.x>x && c.frozen>0);
  g.vortices=[];
  until(() => c.frozen<=0, () => tick(g,[c]));
  tick(g,[c]);
  assert(c.vx<0 && c.vy<0 && Math.hypot(c.vx,c.vy)<.2);
}
console.log("Brain Freeze formation recovery, gates, paths, shatters and checkpoints passed");
