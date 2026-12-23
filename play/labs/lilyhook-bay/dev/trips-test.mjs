import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {visits,offer,resolveTrip,watchPuffer,requests} from "../visits.mjs";
const B=createRequire(import.meta.url)("../engine.js");
const roundtrip=s=>B.migrateSave(JSON.parse(JSON.stringify(s)));
for(const water of B.WATERS){
  let runs=0;
  for(let seed=0;seed<500;seed++){
    const opts={seed,water:water.id,casts:5};
    const a=B.createCast(opts), b=B.createCast({...opts,casts:4});
    assert.deepEqual(a.fish.filter(f=>!f.runner),b.fish);
    for(const k of ["sighting","bubbles","relic","hazards"])assert.deepEqual(a[k],b[k]);
    if(!a.run)continue;
    runs++;
    assert(!a.sighting);
    assert(a.fish.filter(f=>f.runner).every(f=>!B.visible(a,f)));
    assert(!B.createCast({...opts,tutorial:true}).run);
  }
  assert(runs>25 && runs<110);
}
function chase(line,aim){
  const g=B.createCast({seed:12,water:"lily",casts:8,upgrades:{line,hook:0,lantern:0}});
  assert(g.run.chase);
  g.fish=g.fish.filter(f=>f.runner);
  g.hook.d=16;g.phase="reel";
  while(g.phase!=="done")B.step(g,{x:aim});
  return g;
}
const light=chase(0,-1.25),strong=chase(1,-1.25),prey=chase(0,1.1);
assert.equal(light.caught.length,0);
assert.equal(light.events.filter(e=>e.type==="weakRod").length,1);
assert.deepEqual(strong.caught.map(f=>f.sp),["bass"]);
assert.deepEqual(prey.caught.map(f=>f.sp),["minnow"]);
assert(B.fishValue(strong.caught[0])>0);
let s=B.freshSave();
s.guide.bass={n:1,best:0};
assert.equal(B.guideCount(s,"lily"),0);
s.tanks.bowl.fish.push({sp:"bass",size:0,pers:0,finish:1});
s=roundtrip(s);
assert.equal(s.tanks.bowl.fish[0].sp,"bass");
const puff={water:{id:"kelp"},hazards:[{kind:"puffer",onScreen:true,hitT:1,x:2,d:4}],hook:{x:0,d:4}};
assert(!watchPuffer(puff,1));
puff.hazards[0].hitT=0;
assert(!watchPuffer(puff,.8));
assert(watchPuffer(puff,.21));
assert(!watchPuffer(puff,1));
const near={...puff,calmPass:false,hazards:[{kind:"puffer",onScreen:true,hitT:0,x:2,d:4}]};
near.hazards[0].onScreen=false;
assert(!watchPuffer(near,2));
near.hazards[0].onScreen=true;
assert(watchPuffer(near,.5));
s.casts=5;
for(let i=1;i<=12;i++)assert.equal(offer(s,.9),i===12);
for(const id of Object.keys(requests)){
  const spot=B.SPOTS[id];
  const g={water:B.WATER_BY_ID[spot?.water||id],spot:spot?id:undefined,caught:[{},{home:3}],calmPass:id==="kelp",deepest:4,scale:5,
    observed:id==="reef",sighting:{kind:"cleaner"}};
  visits(s).active=id;
  s=roundtrip(s);
  assert.equal(resolveTrip(s,g,"today"),requests[id]);
  assert(!resolveTrip(s,g,"today"));
}
assert.equal(Object.keys(visits(roundtrip(s)).cards).length,6);
assert(!offer(s,.01));
s=B.freshSave();visits(s).active="lily";
const trip={water:B.WATERS[0],caught:[{}]};
for(let i=0;i<3;i++)assert(!resolveTrip(s,trip,"today"));
assert(resolveTrip(roundtrip(s),trip,"today"));
console.log("PASS 2,000 cast pairs, bonus chase and gear gate, puffer recovery, six requests, fallback and save migration");

for(let seed=1;seed<=100;seed++){
  const rand=B.mulberry32(seed),s=B.freshSave();
  let at=0;
  for(let i=1;i<=12;i++){
    s.casts=i+4;
    if(offer(s,rand())){at=i;break;}
  }
  assert(at>=1 && at<=12);
  const q=visits(s);
  q.active="kelp";
  assert(!offer(s,0));
  assert(!resolveTrip(s,{water:B.WATERS[0],caught:[{},{}]},"today"));
  assert.equal(q.tries,0);
}
console.log("PASS 100 eligible invitation sessions and out-of-water protection");
