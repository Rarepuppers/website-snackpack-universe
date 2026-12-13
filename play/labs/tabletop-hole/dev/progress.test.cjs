const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");
const load = () => import("../progress.js");
const blank = stars => ({ stars, zen: {} });

test("old star counts become the stars they stood for", async () => {
  const { migrateStars, GOAL, PAR, ALL } = await load();
  const save = migrateStars(blank({ a:0,b:1,c:2,d:3 }));
  assert.deepEqual(save.earned,{ a:0,b:GOAL,c:GOAL | PAR,d:ALL });
  assert.deepEqual(save.stars,{ a:0,b:1,c:2,d:3 });
});

test("going back a version and returning loses nothing", async () => {
  const { migrateStars, bankRun, starCount, GOAL, GOLD, ALL } = await load();
  const save = migrateStars(blank({}));
  bankRun(save,"a",GOAL | GOLD,30);
  assert.equal(save.stars.a,2);
  migrateStars(save);
  assert.equal(save.earned.a,GOAL | GOLD);
  save.stars.a = 3; // the older version won all three
  migrateStars(save);
  assert.equal(save.earned.a,ALL);
  assert.equal(starCount(save.earned.a),3);
});

test("stars add up across runs and only a faster time replaces the best", async () => {
  const { migrateStars, bankRun, GOAL, PAR, GOLD, ALL, hasPlate } = await load();
  const save = migrateStars(blank({}));
  bankRun(save,"a",GOAL | GOLD,40);
  bankRun(save,"a",GOAL | PAR,20);
  bankRun(save,"a",GOAL,25);
  bankRun(save,"a",GOAL,null);
  assert.equal(save.earned.a,ALL);
  assert.equal(save.times.a,20);
  assert.equal(hasPlate(save,"a"),false);
  save.zen.a = true;
  assert.equal(hasPlate(save,"a"),true);
});

test("a world reaches 100% only when everything is done", async () => {
  const { worldPercent, ALL } = await load();
  const levels = TH.LEVELS, save = { stars:{}, earned:{}, zen:{} };
  assert.equal(worldPercent(save,levels,false),0);
  for (const { id } of levels) { save.earned[id] = ALL; save.zen[id] = true; }
  assert.equal(worldPercent(save,levels,false),97);
  assert.equal(worldPercent(save,levels,true),100);
});

test("Continue opens the next table, then the one with most left to win", async () => {
  const { continueIndex, ALL, GOAL } = await load();
  const levels = [{id:"a"},{id:"b"},{id:"c"}], save = { stars:{a:1}, earned:{a:GOAL} };
  assert.equal(continueIndex(save,levels,i => i < 2),1);
  Object.assign(save,{ stars:{a:3,b:1,c:2}, earned:{a:ALL,b:GOAL,c:3} });
  assert.equal(continueIndex(save,levels,() => true),1);
  save.earned.b = save.earned.c = ALL;
  assert.equal(continueIndex(save,levels,() => true),-1);
});

test("the taster names real tables and opens after the finale", async () => {
  const { TASTER, tasterOpen } = await load();
  assert.equal(TH.PAID_LEVELS[TASTER.world][0].id,TASTER.id);
  assert.equal(TH.LEVELS.at(-1).id,TASTER.after);
  assert.ok(!tasterOpen(blank({})));
  assert.ok(tasterOpen(blank({ [TASTER.after]:1 })));
});

test("each star is its own rule, and extra time rules out par", () => {
  for (const [level, expected] of [[TH.LEVELS[0],7],[{ ...TH.LEVELS[0], par:0 },5],[{ ...TH.LEVELS[0], helped:true },5]]) {
    const game = TH.createGame({ level }), rand = TH.rng(50), mem = {};
    while (game.status === "playing") game.step(TH.botInput(game,"expert",rand,mem));
    assert.equal(game.result.earned,expected);
  }
});

test("the action follows campaign, plate, Blitz and mastered states without bypassing locks", async () => {
  const {migrateStars,nextAction,worldPercent,replayGoal,bankRun,GOAL,GOLD} = await load();
  for (const levels of [TH.LEVELS,...Object.values(TH.PAID_LEVELS)]) {
    const save = migrateStars(blank({}));
    const next = gold => nextAction(save,levels,()=>true,gold);
    assert.equal(next().index,0);
    const first = levels[0];
    bankRun(save,first.id,GOAL,null);
    assert.match(replayGoal(save,first).label,/Croissant/);
    bankRun(save,first.id,GOAL|GOLD,first.par+2.2);
    assert.match(replayGoal(save,first).label,/2.2 s/);
    assert.equal(next().index,1);
    for (const l of levels) save.stars[l.id] = 3;
    migrateStars(save);
    assert.equal(worldPercent(save,levels,false),73);
    assert.equal(next().mode,"zen");
    assert.equal(nextAction(save,levels,()=>false,false),null);
    for (const l of levels) save.zen[l.id] = true;
    assert.equal(worldPercent(save,levels,false),97);
    assert.equal(next().index,"blitz");
    assert.equal(next(true).label,"World mastered");
    assert.equal(worldPercent(save,levels,true),100);
  }
});

test("a near miss matches the displayed time without granting par",async()=>{
  const {replayGoal,GOAL,GOLD,PAR}=await load();
  const level={id:"counter-2",par:41};
  const save={earned:{[level.id]:GOAL|GOLD},times:{},zen:{}};
  const hint=time=>{save.times[level.id]=time;return replayGoal(save,level).label};
  assert.equal(hint(null),"Beat 41 s");
  assert.match(hint(41+TH.STEP),/Just missed/);
  assert.match(hint(41.083),/0.1 s to go/);
  save.earned[level.id]|=PAR;
  assert.match(hint(41),/Zen/);
});

test("honey count survives either order and a new game resets it",async()=>{
  const {honeyCue}=await load();
  const level=TH.PAID_LEVELS.harbour.find(l=>l.id==="harbour-neap");
  const fresh=()=>TH.createGame({level}).goal;
  const goal=fresh();
  assert.match(honeyCue(level,goal),/Honey 0\/1/);
  goal.spills=1;
  assert.match(honeyCue(level,goal),/Honey 1\/1/);
  goal.collected={...level.order};
  assert.equal(honeyCue({...level,clearHoney:2},goal),"Clear the honey · 1/2");
  goal.spills=0;
  assert.equal(honeyCue(level,goal),"Clear the honey · 0/1");
  assert.match(honeyCue(level,fresh()),/Honey 0\/1/);
});

test("either stall can go first and there is no request for a spent soda",async()=>{
  const {stackCue}=await load();
  for(const first of [0,1]){
    const game=TH.createGame({level:TH.PAID_LEVELS.ridge.find(l=>l.id==="ridge-two-stalls")});
    const cans=game.props.filter(p=>p.type==="soda");
    assert.equal(stackCue(game),"Swallow the soda");
    cans[first].alive=false;
    game.goal.toppled=true;
    game.goal.progress=1;
    assert.equal(stackCue(game),"Pop the other soda · 1/6 stack crates");
    cans[1-first].spent=true;
    assert.equal(stackCue(game),"1/6 stack crates");
    game.manualClear=true;
    assert.match(stackCue(game),/Bump/);
    for(const p of game.props)p.stacked=false;
    game.goal.progress=6;
    assert.equal(stackCue(game),"6/6 stack crates");
  }
});
