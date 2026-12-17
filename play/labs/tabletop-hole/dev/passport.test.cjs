const {test}=require("node:test");
const assert=require("node:assert/strict");
const TH=require("../engine.js");
const {journeyHistory,recordEntrance}=require("../journey-rewards.js");
const {progress}=require("../passport.js");

test("sample replay never rewrites the paid cursor or its replay points",()=>{
  const paid={stage:3}, first={stage:1}, second={stage:2};
  const save={journey:paid,journeyPlaces:[paid,null,paid],sampleEntrance:second};
  const valid=(g,c)=>c && c.stage<=(g.level.sample ? 2 : 17);
  const free={level:{sample:true}}, full={level:{}};
  assert.deepEqual([...journeyHistory(save,free,valid).places.keys()],[2]);
  recordEntrance(save,first,true);
  recordEntrance(save,second,true);
  assert.deepEqual(save.journeyPlaces,[paid,null,paid]);
  assert.equal(journeyHistory(save,full,valid).resume,paid);
  assert.deepEqual([...journeyHistory(save,full,valid).places.keys()].sort(),[1,2,3]);
  delete save.journey;
  save.coffeeReturned=true;
  assert.equal(journeyHistory(save,full,valid).resume,undefined);
  assert.equal(journeyHistory(save,free,valid).resume,second);
});

test("Passport excludes seasonal and bonus progress and counts each mastery separately",()=>{
  const worlds={bakery:TH.LEVELS,...TH.PAID_LEVELS};
  const save={earned:{},stars:{christmas:3},zen:{christmas:true},journeyBest:19};
  for (const {id} of Object.values(worlds).flat()) {
    save.earned[id]=7; save.stars[id]=3; save.zen[id]=true;
  }
  const p=progress(save,worlds,()=>true);
  assert.deepEqual([p.tables,p.total,p.areas,p.rims.length],[36,36,18,4]);
  assert.deepEqual(p.mastery.map(row=>row.slice(1)),[[108,108],[36,36],[3,3],[36,36],[3,3]]);
});
