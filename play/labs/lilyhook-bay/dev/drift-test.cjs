const assert=require('node:assert/strict')
const B=require('../engine.js')
const logs=g=>g.hazards.filter(z=>z.kind==='log')
const profiles=new Set()
for(const [water,spot] of [['lily',null],['lily','river'],['lily','inlet'],['lantern',null]]){
  for(let seed=1;seed<=500;seed++){
    const opts={water,spot,seed,casts:15,upgrades:{line:4,hook:1,lantern:1}}
    const g=B.createCast(opts),list=logs(g)
    assert.deepEqual(list,logs(B.createCast(opts)))
    assert.equal(list.length,new Set(list.map(z=>z.profile)).size)
    assert.equal(list.length,new Set(list.map(z=>Math.floor((z.w-1.95)/.65))).size)
    assert.equal(g.hazards.some(z=>z.kind==='current'),spot==='river')
    for(const flags of [{tutorial:true},{casts:0},{calm:true}]){
      assert(logs(B.createCast({...opts,...flags})).every(z=>z.rate===0))
    }
    for(const z of list){
      profiles.add(z.profile)
      assert(z.w>=1.95 && z.w<3.67)
      assert(Math.abs(z.dx*z.rate)<.72)
      if(spot==='river')assert(z.dx>=0)
      for(const x of [z.origin,z.origin+z.dx]){
        assert(Math.abs(x)+z.w/2+B.HOOK_R<=B.HALF-.579)
      }
    }
    g.fish=[];g.run=null;g.hazards=list
    for(let i=0;g.phase!=='done';i++){
      assert(i<4000)
      B.step(g,{x:0})
      if(i%30===0)for(const z of list)assert(Math.abs(z.x-z.origin)<=Math.abs(z.dx)+1e-8)
    }
    assert(g.events.filter(e=>e.type==='log').length<=list.length*2)
  }
}
assert.equal(profiles.size,4)
// Drive the hook through the new position and the vacated lane.
for(const touch of [false,true]){
  const g=B.createCast({water:'lily',casts:15,seed:10})
  const z=logs(g)[0]
  Object.assign(z,{d:7,w:2,x:-1.5,origin:-1.5,dx:3,rate:.2})
  g.fish=[];g.hazards=[z];g.t=14;g.hook.d=6.7;g.hook.x=touch?1.5:-1.5
  for(let i=0;i<8;i++)B.step(g,{x:touch?1.5:-1.5})
  assert.equal(g.events.filter(e=>e.type==='log').length,Number(touch))
}
console.log('PASS 2,000 drift replays, four profiles, steering clearance, calm and moving hitboxes')
