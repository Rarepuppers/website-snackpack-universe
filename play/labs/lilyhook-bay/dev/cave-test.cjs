const assert=require('node:assert/strict')
const B=require('../engine.js')
const sides=new Set(),modes=new Set()
let peeks=0,early=0,landed=0,protectedRare=0
for(let seed=0;seed<1200;seed++){
  const opts={seed,casts:15,water:"kelp",spot:"reef",upgrades:{line:1,hook:0,lantern:0},scatter:true,calm:seed%2===0}
  const g=B.createCast(opts)
  if(g.bank.id!=="goby")continue
  const f=g.fish.find(x=>x.sp==="goby")
  if(f.rare){assert(!g.tactic);protectedRare++}
  for(const block of [{casts:9},{request:true},{tutorial:true},{protectedFish:["goby"]},{upgrades:{line:0,hook:0,lantern:0}}])
    assert(!B.createCast({...opts,...block}).tactic)
  const a=g.tactic
  if(!a)continue
  assert.equal(a.kind,'cave')
  assert(!f.rare && !g.find && !g.sighting && !g.run)
  let start,end
  for(let i=0;i<900 && g.phase!=="done";i++){
    const old=f.x
    B.step(g,{x:0})
    if(a.mask>.5){
      assert(!f.caught)
      if(start==null){
        start=g.t
        const reel=JSON.parse(JSON.stringify(g))
        reel.phase="reel";reel.hook.d=f.d+.25;reel.hook.x=f.x;reel.hook.vx=0
        B.step(reel)
        assert.equal(reel.tactic.mask,0)
        assert.equal(reel.caught.filter(x=>x.id===f.id).length,1)
        early++
      }
    }else if(start!=null && !end)end=g.t
    if(!f.caught && f.departed && g.t-f.departed<.15)assert(Math.abs(f.x-old)<.08)
    if(a.done && a.at!=null && g.t-f.departed>.15)break
  }
  if(start==null)continue
  // Landing the goby on its way out ends the peek early.
  if(f.caught && !a.done){landed++;continue}
  assert(a.done && !a.mask && end-start<.96)
  if(a.bait)assert(end-start<.44)
  assert.equal(g.events.filter(e=>e.type==="peek").length,1)
  sides.add(a.side);modes.add(a.calm);peeks++
}
assert(peeks>100 && protectedRare && early===peeks+landed && landed<5 && sides.size===2 && modes.size===2)
for(const key of [null,"invalid","__proto__","reef",["river"]]){
  const s=B.migrateSave({v:3,water:"lily",spot:key})
  assert.equal(s.spot,null)
}
for(const key of ['reef','river']){
  const s=B.migrateSave({v:3,water:B.SPOTS[key].water,spot:key})
  assert.equal(s.spot,key)
  assert(!B.spotOpen(s,key,false) && B.spotOpen(s,key,true))
}
console.log('PASS',peeks,'cave peeks and early reels, both banks, calm, scatter, rare protection and route validation')
