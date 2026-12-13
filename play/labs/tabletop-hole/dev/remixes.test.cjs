const {test}=require("node:test");
const assert=require("node:assert/strict");
const TH=require("../engine.js");
const levels=[...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()];
const create=level=>TH.createGame({level});
function run(level,style) {
  const game=create(level), rand=TH.rng(3), mem={}, events=[];
  while(game.status==="playing") {
    game.step(TH.botInput(game,style,rand,mem));
    for (const event of game.drain()) events.push(event.type);
  }
  assert.ok(game.targetAt>0 && game.targetAt<=level.time,level.name+" "+style);
  return {game,events};
}
test("six bonus routes belong to cleared campaign tables and have separate records",async()=>{
  const {bankRoute,routeBest}=await import("../progress.js");
  const save={stars:{},zen:{}};
  assert.equal(new Set(TH.REMIXES.map(l=>l.id)).size,6);
  for(const level of TH.REMIXES) {
    const parent=levels.find(l=>l.id===level.parent);
    assert.ok(parent);
    assert.equal(parent.world,level.world);
    assert.ok(!level.campaign && !levels.some(l=>l.id===level.id));
    assert.equal(routeBest(save,level),null);
    for(const time of [25,18,22,null]) bankRoute(save,level,time,time===18);
    assert.equal(routeBest(JSON.parse(JSON.stringify(save)),level),18);
  }
  assert.deepEqual(save.stars,{});
  assert.deepEqual(save.zen,{});
  assert.equal(save.tray.routes,3);
  assert.equal(Object.keys(save.remixes).length,5);
});
test("recipe cards follow actual orders and credit old goal stars, never Zen alone",async()=>{
  const {migrateStars,recipeCards}=await import("../progress.js");
  const save=migrateStars({stars:{"bakery-first-order":1,"harbour-honey-tea":2},zen:{"ridge-popcorn-order":true}});
  const cards=recipeCards(save,levels);
  assert.deepEqual(cards.map(c=>c.earned),[true,true,false]);
  assert.deepEqual(cards.map(c=>c.level.order),[{strawberry:3,sugar:2,muffin:1},{honeypot:2,pretzel:7,teapot:1},{popcorn:28,lime:6}]);
});
for(const l of TH.REMIXES.slice(1)) test(l.name+" is winnable, with a repeatable layout",()=>{
  const {game,events}=run(l,"expert");
  assert.deepEqual(create(l).fingerprint(),create(l).fingerprint());
  if(l.bridge) assert.equal(events.filter(e=>e==="bridge").length,1);
  if(l.ferry) assert.equal(game.goal.collected.float_crate,3);
  if(l.linked) {
    assert.equal(game.sodas,2);
    assert.equal(events.filter(e=>e==="linked_pop").length,1);
    assert.equal(game.goal.progress,6);
  }
  if(l.cart) assert.equal(game.cart.alive,false);
  if(l.crates) assert.equal(game.crates,3);
});
test("both carts park for late arrivals and reset with a fresh run",()=>{
  for(const level of TH.REMIXES.filter(l=>l.cart)){
    const g=create(level);
    const start=g.cart.body.getPosition().x;
    for(let i=0;i<level.cart.period/2/TH.STEP;i++)g.step();
    assert.ok(g.cart.body.getPosition().x < 0);
    g.time=level.time-11;
    g.left=11;
    for(let i=0;i<2/TH.STEP;i++)g.step();
    const park={...g.cart.body.getPosition()};
    assert.equal(g.left < 10,true);
    for(let i=0;i<3/TH.STEP;i++)g.step();
    assert.deepEqual({...g.cart.body.getPosition()},park);
    assert.equal(create(level).cart.body.getPosition().x,start);
  }
});
test("the bridge shortcut only works after the planks land",()=>{
  const g=create(TH.REMIXES.find(l=>l.bridge));
  g.hole.x=g.hole.y=0;
  g.step();
  assert.equal(g.slowed,true);
  g.bridgeAt=g.time;
  g.step();
  assert.equal(g.slowed,true);
  for(let i=0;i<.5/TH.STEP;i++)g.step();
  assert.equal(g.slowed,false);
  g.hole.x=1;
  g.step();
  assert.equal(g.slowed,true);
});

test("an off-target pop leaves a pushable stack instead of a dead end",()=>{
  const level=TH.REMIXES.find(l=>l.crates);
  const g=create(level);
  const soda=g.props.find(p=>p.type==="soda");
  soda.body.setPosition({x:0,y:4});
  g.hole.x=0; g.hole.y=4; g.hole.tier=2; g.hole.r=.36;
  g.step();
  g.step();
  assert.ok(g.manualClear);
  assert.equal(g.props.filter(p=>p.stacked).length,3);
  g.hole.y=-.45;
  g.step();
  assert.equal(g.props.filter(p=>p.stacked).length,0);
  assert.equal(g.fits(g.cart),false);
});

test("bonus results compare personal bests at the displayed precision",async()=>{
  const {routePace}=await import("../progress.js");
  assert.equal(routePace(null,12),"First clear");
  assert.equal(routePace(13.22,12.02),"Best by 1.2 s");
  assert.equal(routePace(13.22,13.21),"Matched best pace");
  assert.equal(routePace(13.22,14.5),"Beat 13.2 s · 1.3 s to go");
});

test("pickups report replacements and refreshes without changing durations",()=>{
  const g=create(TH.REMIXES.find(l=>l.id==="closing-v1"));
  const collect=(type)=>{
    const item=g.props.find(p=>p.type===type && p.alive);
    Object.assign(g.hole,item.body.getPosition());
    g.step();
    return g.drain().find(e=>e.type==="power" || e.type==="chilli");
  };
  g.power={type:"syrup",left:2};
  assert.equal(collect("chilli").previousPickup,"syrup");
  assert.equal(g.power,null);
  assert.equal(collect("chilli").previousPickup,"chilli");
  assert.ok(g.boostLeft>=TH.BALANCE.chilliTime-TH.STEP);
});
