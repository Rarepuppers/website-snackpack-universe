import assert from "node:assert/strict"
import {createRequire} from "node:module"
import {observe,remember} from "../polish.mjs"
const B=createRequire(import.meta.url)("../engine.js")
const save=B.freshSave()
for(const [spot,s] of Object.entries(B.SPOTS)){
  const seen=new Set()
  for(let seed=1;seed<=200;seed++){
    // The free trips lend at least this much line, so every fish must be in reach.
    const o={water:s.water,seed,casts:16,upgrades:{line:B.TRIPS[spot]?.line||0,hook:0,lantern:0}}
    const g=B.createCast({...o,spot}),base=B.createCast(o)
    const f=g.fish.find(f=>f.home!=null)
    assert(f && s.fish.includes(f.sp))
    seen.add(f.sp)
    assert.deepEqual(g.fish.filter(x=>x!==f),base.fish.filter(x=>!x.runner))
    assert(!g.run && (!g.tactic || g.tactic.kind==="cave" && f.sp==="goby"))
    assert(f.d<=g.limit && f.d*g.scale>=B.BY_ID[f.sp].min && f.d*g.scale<=B.BY_ID[f.sp].max)
    assert(Number.isFinite(B.fishValue(f)))
    // A normal collision with a visible side-spot fish on ascent settles once.
    g.fish=[f];g.t=1;g.phase="reel";g.hazards=[]
    g.hook.x=f.x;g.hook.d=f.d
    f.speed=0
    B.step(g);B.step(g)
    assert.deepEqual(g.caught,[f])
    save.guide[f.sp]={n:1,best:0}
  }
  assert.deepEqual([...seen].sort(),[...s.fish].sort())
  assert.equal(B.guideCount(save,s.water),0)
  assert(!B.largeEarned(save))
}
// Every fish at a spot earns its decoration once.
for(const [spot,s] of Object.entries(B.SPOTS)){
  const book=B.freshSave()
  for(const id of s.fish){
    assert.equal(B.spotReward(book,spot),null)
    book.guide[id]={n:1,best:0}
  }
  assert.equal(B.spotReward(book,spot),s.reward||null)
  if(s.reward)book.decos[s.reward]=1
  assert.equal(B.spotReward(B.migrateSave(JSON.parse(JSON.stringify(book))),spot),null)
}
// A cleaner shrimp never adds a fish or changes the catch.
let stations=0
for(let seed=0;seed<600;seed++){
  const o={water:'kelp',spot:'reef',casts:16,seed}
  const g=B.createCast(o),asked=B.createCast({...o,request:true})
  assert.equal(asked.sighting.kind,'cleaner')
  assert(asked.sighting.depth<asked.limit)
  assert.deepEqual(asked.fish,g.fish)
  if(g.sighting?.kind==='cleaner'){stations++;assert(!g.tactic)}
}
assert(stations>50 && stations<150,'stations '+stations)
const visitors=new Set()
for(let seed=0;seed<500;seed++){
  const g=B.createCast({water:'kelp',seed,casts:12})
  if(!['pup','hammerhead'].includes(g.sighting?.kind))continue
  visitors.add(g.sighting.kind)
  assert(!observe(g,.6,false,'a'))
  assert(!observe(g,.25,true,'a'))
  remember(save.journal,observe(g,.26,true,'day'+seed))
  assert(!observe(g,1,true,'b'))
  assert.equal(g.caught.length,0)
  assert(!g.fish.some(f=>f.sp===g.sighting.kind))
  const first=save.journal.memories.passage
  remember(save.journal,{kind:g.sighting.kind,day:'later'})
  assert.equal(B.migrateSave(JSON.parse(JSON.stringify(save))).journal.memories.passage,first)
}
assert.equal(visitors.size,2)
const found=new Set()
for(let seed=0;seed<6000;seed++){
  const o={water:'lily',casts:12,seed,scatter:true,upgrades:{line:1,hook:0,lantern:0}}
  const g=B.createCast(o),a=g.tactic
  if(!a)continue
  const f=g.fish.find(f=>f.id===a.id)
  assert(!f.rare && !g.run && !g.sighting && !g.find)
  for(const block of [{tutorial:true},{casts:9},{request:true},{protectedFish:['perch','loach']}]){
    assert(!B.createCast({...o,...block}).tactic)
  }
  g.fish=[f]
  for(let i=0;i<1000 && g.phase!=='done';i++){
    B.step(g,{x:4.4})
    if(a.at==null)continue
    found.add(a.kind)
    if(a.mask>.5){
      assert(!f.caught)
      if(a.bait)found.add("bait")
      if(!found.has("early")){
        const early=JSON.parse(JSON.stringify(g))
        early.phase="reel";early.hook.d=f.d;early.hook.x=f.x
        B.step(early)
        assert.equal(early.tactic.mask,0)
        assert.equal(early.caught.length,1)
        found.add("early")
      }
    }
    if(a.mask && g.phase==="reel")assert(g.hook.d-f.d>4.65*1.2)
    if(a.done)break
  }
  if(a.at!=null)assert(a.done && !a.mask)
}
assert.deepEqual([...found].sort(),['bait','early','feint','grass','sand'])
console.log('PASS twelve side-spot fish, core rewards, shark stamp, repeat sightings, protected targets, feint, cover, bait and early reel')
