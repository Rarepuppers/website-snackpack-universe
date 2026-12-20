// Seed-matched comparisons isolate finds, bait and migration from fish rolls.
const B=require("../engine.js"),assert=require("node:assert/strict");
const saved=B.freshSave();
delete saved.cleanup;
saved.pearls=189;
saved.tanks.bowl.fish.push({sp:"koi",rare:true,size:1,pers:0});
const s=B.migrateSave(saved);
assert.equal(s.cleanup.count,0);
assert.equal(s.pearls,189);
assert.deepEqual(s.tanks.bowl.fish,saved.tanks.bowl.fish);
const ids=new Set(),letters=new Set();
const counts={};
for(const w of B.WATERS){
  let earnings=0,seen=0;
  const history=[];
  for(let n=0;n<2000;n++){
    const o={seed:n,water:w.id,casts:n,cleanup:s.cleanup,upgrades:{line:4,hook:2,lantern:2}};
    const g=B.createCast(o);
    if(n<50||g.find){
      const repeat=B.createCast(o);
      const no=B.createCast({...o,cleanup:null});
      for(const key of ["fish","hazards","relic","bubbles","sighting"])assert.deepEqual(g[key],no[key]);
      assert.deepEqual(repeat.find,g.find);
      const bait=B.createCast({...o,scatter:true});
      assert.deepEqual(bait.fish.map(f=>f.sp),g.fish.map(f=>f.sp));
      assert(bait.fish.filter(f=>f.curious).length<=2);
      assert(!B.createCast({...o,tutorial:true}).find);
    }
    if(!g.find){
      g.phase="done";
      assert.equal(B.bankFind(s,g),0);
      continue;
    }
    const f=g.find;
    assert(n>=3 && !s.cleanup.wait && !g.sighting);
    assert(!g.relic||g.relic.d>g.limit);
    assert(f.d>0 && f.d<g.limit && Math.abs(f.x)>1.5);
    assert(!history.slice(-2).includes(f.id));history.push(f.id);
    if(f.id==="net")assert.equal(w.id,"kelp");
    seen++;ids.add(f.id);
    g.hook.x=f.x;g.hook.d=f.d;
    g.hazards=[];g.fish=[];g.slots=0;
    B.step(g,{x:f.x});
    assert(!f.got,"a drop must never claim the reward");
    assert.equal(B.bankFind(s,g),0);
    g.phase="reel";
    const miss=n%5===0;
    if(miss)g.hook.x=0;
    while(g.phase!=="done")B.step(g,{x:g.hook.x});
    assert.equal(f.got,!miss);
    assert.equal(g.events.filter(e=>e.type==="cleanup").length,Number(!miss));
    const reward=B.bankFind(s,g);
    assert.equal(reward,miss?0:B.FINDS[f.id].value);
    assert.equal(B.bankFind(s,g),0);
    assert.equal(s.cleanup.wait,2);
    if(f.got&&f.letter){
      if(letters.size<Object.keys(B.LETTERS).length)assert(!letters.has(f.letter));
      letters.add(f.letter);
    }
    earnings+=reward;
  }
  assert(earnings/2000<.96);
  counts[w.id]={seen,perCast:earnings/2000};
}
assert.equal(ids.size,4);assert.equal(letters.size,Object.keys(B.LETTERS).length);
assert.deepEqual(B.migrateSave(JSON.parse(JSON.stringify(s))).cleanup,s.cleanup);
console.log(counts,letters.size,"letters. Cleanup checks passed.");
