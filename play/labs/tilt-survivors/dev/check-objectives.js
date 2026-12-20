const assert = require("node:assert/strict");
const TS = require("../engine.js");
const { GOALS, checkGoals, paintsUnlocked, tableStamps } = require("../meta.js");
function fresh(stage, seed = 8) {
  const g = TS.createGame({ mode: stage ? "survivors" : "classic", stage, seed, character: "panda" });
  g.autoPick = true;
  return g;
}
function crumb(g, id = 42000, x = g.player.x, y = g.player.y) {
  return { id, type: "roll", state: "live", x, y, vx: 0, vy: 0, r: .26, hp: 1, t: 1, mode: "",
    speedVar: 0, slow: 1, frozen: 0, cd: 0, foam: 0 };
}
function pickup(g, kind) {
  g.trays = [{ id: 50000, x: g.player.x, y: g.player.y, kind, t: 0, life: 8 }];
}
function volley(stage, seed) {
  const g = fresh(stage, seed);
  g.player.y = 4.5;
  for (let i = 0; i < 500 && !g.crumbs.some(c => c.type === "arrow"); i++) {
    g.crumbs = []; g.trays = []; g.step(null);
  }
  assert(g.crumbs.some(c => c.type === "arrow"));
  return g;
}
// The old deadline awarded a dodge even though this group hits after thaw.
for (const stage of ["bistro-3", "picnic-3", "freezer-8"]) {
  const g = volley(stage, stage === "freezer-8" ? 1 : 2);
  for (let i = 1; i <= 440; i++) {
    g.crumbs = g.crumbs.filter(c => c.type === "arrow");
    g.trays = [];
    if (i === 140) pickup(g, "freeze");
    g.step(null);
    if (i === 187) assert(g.crumbs.some(c => c.frozen > 0));
    assert.equal(g.track.arrowsEscaped, 0);
  }
  assert.equal(g.hits, 1);
}
{
  const g = volley("bistro-3", 2);
  g.crumbs.push(crumb(g));
  g.step(null);
  assert.equal(g.hits, 1);
  pickup(g, "shock");
  g.step(null);
  assert.equal(g.track.arrowsEscaped, 1);
}
// Force a second natural volley while the first is still frozen.
{
  const g = volley("bistro-3", 2);
  for (const c of g.crumbs) c.frozen = 20;
  for (let i=0; i<750; i++) {
    g.trays = []; g.crumbs = g.crumbs.filter(c => c.type === "arrow");
    g.step(null);
    if (g.crumbs.some(c => c.type === "arrow" && !c.frozen)) break;
  }
  assert.equal(g.track.arrowsEscaped, 0);
  assert.equal(g.crumbs.filter(c => c.type === "arrow").length, 10);
  const target = g.crumbs.find(c => c.type === "arrow" && !c.frozen);
  Object.assign(target,{state:"live",x:g.player.x,y:g.player.y});
  g.step(null);
  assert.equal(g.hits, 1);
  pickup(g,"shock"); g.step(null);
  assert.equal(g.track.arrowsEscaped,1);
}
// Scripted final frame of each boss, with one heart left and an overlapping enemy.
for (const st of TS.STAGES.filter(s => s.boss)) {
  const g = fresh(st.id);
  g.clock = st.seconds;
  for (let i=0; i<200 && g.bosses[0]?.state!=="live"; i++) {
    g.crumbs=[]; g.trays=[]; g.step(null);
  }
  const b = g.bosses[0];
  b.hp=1; g.invuln=0; g.hearts=1;
  g.blasts=[{ x:b.x, y:b.y, t:.29, life:.31, R:1.9, r:0, dmg:3, by:"blast" }];
  g.crumbs=[crumb(g)];
  g.step(null);
  assert.deepEqual([g.status,g.hearts,g.hits,g.bossesBeaten],["cleared",1,0,1]);
  if (st.skill.deadline) {
    const t = st.skill.deadline;
    for (const delta of [-1,0,1]) {
      assert.equal(st.skill.value({cleared:true,clearTime:(t*60+delta)/60}),Number(delta<0));
    }
  }
}
for (const offset of [.68,.76]) {
  const g = fresh("picnic-1");
  g.gap = {x:4.5,y:g.player.y+.004,dy:-1.7,wait:0};
  g.player.x = 4.5+offset;
  g.player.vx = offset < .72 ? 5 : -5;
  g.step(null);
  assert.equal(g.gaps || 0, Number(offset < .72));
}
for (const kind of ["vortex","chili"]) {
  const g = fresh();
  g.player.y=5; pickup(g,kind); g.step(null);
  for (let i=0; i<23; i++) g.step({kind:"steer",tx:4.5,ty:8});
  const e = g.embers[0];
  pickup(g,kind); g.step(null);
  const n = e ? 8 : 10;
  const pos = e ? [e.x+e.vx*TS.DT,e.y+e.vy*TS.DT] : [4.5,5];
  g.crumbs=Array.from({length:2*n},(_,i)=>i<n ? crumb(g,42000+i,...pos) : crumb(g,42000+i));
  g.invuln=10;
  for (let i=0;i<185;i++) {
    g.trays=[]; g.crumbs=g.crumbs.filter(c=>c.id>=42000); g.step(null);
  }
  assert.equal(g.track.killsBy[kind],2*n);
  assert.equal(g.track.bestUse[kind],n);
}
{
  const g=fresh();
  for (const n of [11,14]) {
    pickup(g,"soda");
    g.step(null);
    g.crumbs=Array.from({length:n},(_,i)=>crumb(g,42000+i,g.player.x,g.player.y+1));
    g.step(null);
  }
  assert.equal(g.track.killsBy.soda,25);
  assert.equal(g.track.bestUse.soda,14);
}
{
  const g=TS.createGame({mode:"survivors",casual:true,seed:8,character:"panda"});
  g.clock=40; g.wave=1;
  pickup(g,"chili"); g.step(null);
  const restored=TS.restoreCourse(g.checkpoint()).game;
  assert(restored.blasts[0].activation);
  assert(restored.embers.every(e=>e.activation===restored.blasts[0].activation));
}
for (const seconds of [60,150,240]) {
  const g=fresh();
  g.frame=seconds*60-2;
  const goal=GOALS.find(q=>q.id==="t"+seconds);
  g.step(null); assert(!goal.check(g));
  g.step(null); assert(goal.check(g));
}
// Only destruction of a non-projectile in ice counts.
for (const [type,hp,expected] of [["roll",1,1],["roll",3,0],["shot",1,0],["blob",1,0]]) {
  const g=fresh("freezer-1");
  g.crumbs=[{...crumb(g),type,hp,frozen:1}];
  g.step(null);
  assert.equal(g.track.shatters,expected);
}
for (const eligible of [false,true]) {
  const g=fresh();
  g.tiltEligible=eligible;
  g.frame=7200-1;
  g.step(null);
  g.tiltEligible=!eligible;
  assert.equal(g.track.tilt5,eligible);
}
{
  const g=fresh("bistro-8");
  g.invuln=0;
  g.graze=4.9;
  for (let i=1;i<=600;i++) {
    g.crumbs=[crumb(g,42000,g.player.x+.8)];
    g.step(null);
    assert.equal(g.skillDone,i>=480);
    assert.equal(g.track.x5Best>=10,i===600);
  }
}
assert(tableStamps({records:{"picnic:drag":{bestTime:300,midBeaten:true}},tableStamps:{}},"picnic").mid);
assert(!tableStamps({records:{"picnic:drag":{bestTime:300}},tableStamps:{}},"picnic").mid);
// Count offers, not kills. Clear unrelated waves between frames so even
// a player who clears targets immediately receives sufficient opportunities.
for (const [stage,type,minimum,by] of [
  ["freezer-4","jelly",7,75], ["picnic-2","flap",4,63], ["freezer-2","sprinkle",4,63]
]) {
  for (const seed of [1,3,5,7,8,12]) {
    const g=fresh(stage,seed);
    let offered=0;
    while (g.frame<by*60) {
      g.crumbs=[]; g.trays=[]; g.step(null);
      offered+=g.crumbs.filter(c=>c.type===type).length;
      if (type==="jelly" && [15,30,45,60,75].includes(g.time))
        assert(offered >= [1,2,4,5,7][g.time/15-1],stage+" seed "+seed);
    }
    assert(offered>=minimum,stage+" seed "+seed);
  }
}
// The real goal evaluator must reject the value below each threshold,
// unlock at the threshold and never re-award a saved goal or paint.
const thresholds = {
  lv3:["level",3], lv6:["level",6], lv9:["level",9],
  t60:["time",60], t150:["time",150], t240:["time",240],
  s2k:["score",2000], s10k:["score",10000], s30k:["score",30000],
  ch15:["bestChain",15], ch40:["bestChain",40], x3:["bestMult",3], x5hold:["track.x5Best",10],
  soda25:["track.bestUse.soda",25], chili15:["track.bestUse.chili",15], vortex20:["track.bestUse.vortex",20],
  shatter10:["track.shatters",10], pop50:["track.killsBy.popcorn",50], shock:["track.shockUsed",1],
  all6:["track.used.shock",1], jelly3:["track.kinds.jelly",3], mini20:["track.kinds.mini",20],
  flap5:["track.kinds.flap",5], rings3:["track.ringsEscaped",3], k200:["kills",200],
  daily1:["totals.dailyDays.length",1], daily3:["totals.dailyDays.length",3],
  k2000:["totals.kills",2000], runs25:["totals.runs",25], tilt5:["track.tilt5",1]
};
const run = { track:{kinds:{},killsBy:{},bestUse:{},used:{chili:1,soda:1,vortex:1,freeze:1,popcorn:1}} };
const save = { goals:[], mastery:{}, totals:{dailyDays:[]} };
for (const goal of GOALS) {
  const [path,need] = thresholds[goal.id];
  const keys = path.split("."), key=keys.pop();
  const target=keys.reduce((o,k)=>o[k],keys[0]==="totals" ? save : run);
  target[key]=need-1;
  assert(!goal.check(run,save),goal.id);
  target[key]=need;
  assert(goal.check(run,save),goal.id);
}
assert.equal(checkGoals(save,run).length,30);
assert.equal(checkGoals(save,run).length,0);
assert.equal(paintsUnlocked(save).length,10);

// The opening bonus belongs to Ice Break alone, including its practice mode.
for (const [stage, expected] of [["freezer-1", true], ["freezer-6", false]]) {
  const g = fresh(stage);
  g.player.x = g.arena.w / 2 + 3;
  const c = crumb(g, 42001, g.player.x, g.player.y + 3.9);
  g.crumbs.push(c);
  pickup(g, "freeze");
  g.step(null);
  assert.equal(c.frozen > 0, expected);
  assert.equal(g.events.find(e => e.type === "freeze").R, expected ? 4.2 : 3.6);
}
assert.equal(TS.createGame({mode:"survivors", training:"freezer-1"}).W.freeze.R, 4.2);
for (const options of [{ stage: "freezer-10" }, { training: "popper" }]) {
  const g = TS.createGame({ mode: "survivors", seed: 1, ...options });
  g.clock = g.stage.seconds;
  g.invuln = 20;
  for (let i = 0; i < 600 && g.bosses[0]?.mode !== "aim"; i++) g.step(null);
  const b = g.bosses[0];
  assert.equal(b.mode, "aim");
  assert.equal(b.lockTime, 0.55);
  assert.equal(b.mt, 0.7);
  while (b.mt > b.lockTime) g.step(null);
  const angle = b.a;
  g.player.x = 1;
  let frames = 0;
  while (b.mode === "aim" && frames < 60) {
    g.step(null);
    frames++;
    assert.equal(b.a, angle);
  }
  assert(Math.abs(frames - 33) <= 1);
  assert(g.events.some(e => e.type === "popper-fire"));
}
console.log("Stage objectives, target supply, weapon attribution and all 30 Classic goals passed");
