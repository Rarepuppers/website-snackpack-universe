// Exercise real ring spawns and contacts, isolating them from other waves.
const assert = require("node:assert/strict");
const TS = require(process.env.ENGINE || "../engine.js");
const steer = (w, dy) => ({ kind:"steer", tx:w.x, ty:w.y+dy });
function step(g, input=null, freeze=false) {
  const p = g.player;
  g.trays = freeze ? [{kind:"freeze", id:90000, x:p.x, y:p.y, t:0, life:5}] : [];
  g.step(input);
  g.crumbs = g.crumbs.filter(c => c.mode === "ring");
}
function run(g, n, input) {
  for (let i=0; i<n; i++) step(g, input);
}
function spawn(opts={}, edge=false) {
  const g = TS.createGame({mode:"survivors", stage:"bistro-9", seed:8, character:"panda", ...opts});
  g.autoPick = true;
  if (edge) g.player.x = g.player.y = .6;
  for (let i=0; !g.ringWatch && i<9000; i++) step(g);
  assert(g.ringWatch);
  return g;
}
function freezeRing(g) {
  run(g,89);
  step(g,null,true);
  assert(g.crumbs.length && g.crumbs.every(c => c.frozen>0));
}
function collide(g, shield) {
  g.shield = shield;
  g.crumbs.push({type:"roll", id:91000, state:"live", mode:"", x:g.player.x, y:g.player.y,
    r:.26, speedVar:1, hp:1, vx:0, vy:0, t:0, slow:1, foam:0, cd:0, frozen:0});
  step(g);
  assert.equal(g.hits, shield ? 0 : 1);
}
for (const opts of [{}, {stage:"freezer-9"}, {mode:"classic",stage:null}]) {
  const idle = spawn(opts);
  run(idle,225);
  assert.equal(idle.track.ringsEscaped,0);
  assert(!idle.ringWatch);

  const g = spawn(opts), w = g.ringWatch;
  freezeRing(g);
  run(g,110,steer(w,1.7));
  assert.equal(g.track.ringsEscaped,0);
  step(g,null,true);
  run(g,30,steer(w,1.7));
  assert.equal(g.track.ringsEscaped,0);
  run(g,50,steer(w,5));
  assert.equal(g.track.ringsEscaped,1);
  run(g,70,steer(w,0));
  assert(Math.abs(g.player.y-w.y)<.1);
  run(g,55,steer(w,5));
  assert.equal(g.track.ringsEscaped,1);
  if (g.stage) assert.equal(g.cleanRings,1);
}
for (const shield of [false,true]) {
  const g = spawn(), w = g.ringWatch;
  freezeRing(g);
  collide(g,shield);
  run(g,60,steer(w,5));
  assert.equal(g.track.ringsEscaped,1);
  assert.equal(g.cleanRings || 0,shield ? 1 : 0);
}
{
  const g = spawn(), w = g.ringWatch;
  g.cleanRings=2;
  run(g,60,steer(w,6));
  assert(g.skillDone);
  collide(g,false);
  assert.equal(g.cleanRings,3);
}
// An exit through the warning before activation is still a real crossing.
{
  const g=spawn({mode:"classic",stage:null}), w=g.ringWatch;
  run(g,42,steer(w,6));
  assert(g.crumbs.every(c => c.state==="spawn"));
  assert.equal(g.track.ringsEscaped,1);
}
// Pulling a frozen ring inward across a stationary player is not an exit.
{
  const g=spawn(), w=g.ringWatch;
  freezeRing(g);
  run(g,80,{kind:"steer",tx:w.x+2,ty:w.y});
  g.player.vx=g.player.vy=0;
  g.vortices=[{x:w.x,y:w.y,t:0,R:6,life:2,core:.6}];
  run(g,45);
  assert(w.boundary<2);
  assert.equal(g.track.ringsEscaped,0);
}
// Start steering during the warning, including near clipped table edges.
for (const edge of [false,true]) {
  const g = spawn({},edge);
  run(g,80,{kind:"tilt",x:0,y:1});
  assert.equal(g.track.ringsEscaped,1);
}
// Partial freeze. A frozen slot stays at its actual radius while others close.
{
  const g = spawn(), w = g.ringWatch, c = g.crumbs[0];
  run(g,55);
  c.frozen=4;
  const dx=c.x-w.x, dy=c.y-w.y, r=Math.hypot(dx,dy);
  const along = d => ({kind:"steer",tx:w.x+dx*d/r,ty:w.y+dy*d/r});
  run(g,140,along(2));
  assert.equal(g.track.ringsEscaped,0);
  run(g,60,along(r+.3));
  assert(g.track.shatters>0);
  assert.equal(g.track.ringsEscaped,1);
}
// Clearing the whole ring leaves one second to actually cross the opening.
for (const move of [false,true]) {
  const g=spawn(), w=g.ringWatch;
  freezeRing(g);
  step(g);
  g.crumbs=[];
  run(g,65,move ? steer(w,5) : null);
  assert.equal(g.track.ringsEscaped,move ? 1 : 0);
  assert(!g.ringWatch);
}
// Checkpoint a frozen Full Course ring, then compare the same inputs.
{
  const g=spawn({stage:null,casual:true,table:"bistro"}), w=g.ringWatch;
  freezeRing(g);
  const resumed=TS.restoreCourse(g.checkpoint()).game;
  assert.deepEqual(resumed.ringWatch,g.ringWatch);
  for (const game of [g,resumed]) {
    run(game,60,steer(w,5));
    assert.equal(game.track.ringsEscaped,1);
    assert(!game.ringWatch);
  }
  assert.equal(TS.restoreCourse(resumed.checkpoint()).game.track.ringsEscaped,1);
}
console.log("Ring exits, returns, freeze, shield, clear, tilt, drag and recovery passed");
