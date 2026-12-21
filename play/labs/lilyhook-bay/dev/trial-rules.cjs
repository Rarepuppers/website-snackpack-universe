const assert=require('node:assert/strict')
const B=require('../engine.js')
const free=B.freshSave()
assert.equal(B.remaining(free,'reef'),0)
const old=B.migrateSave({v:3,casts:3,water:'kelp',spot:'reef'})
assert.equal(B.activeTrip(old),null)
assert.equal(B.remaining(old,'inlet'),0)
assert.equal(B.remaining(old,'lily'),0)
for(const key of Object.keys(B.TRIPS)){
  const water=B.SPOTS[key]?.water||key,spot=B.SPOTS[key]?key:null
  const start={...old,water,spot,trip:key}
  for(const n of [0,1,2,3,999]){
    const save=B.migrateSave({...start,tripUses:{[key]:n}})
    assert.equal(B.remaining(save,key),Math.max(0,3-n))
    assert.equal(B.activeTrip(save),n>=3?null:key)
    for(const other of Object.keys(B.TRIPS)){
      if(key!==other){
        assert.equal(B.remaining(save,other),3)
        assert.equal(B.activeTrip({...save,trip:other}),null)
      }
    }
    assert.equal(B.activeTrip({...save,water:'lily',spot:null}),null)
  }
  const up=B.tripGear(start,key)
  assert.equal(start.up.line,0)
  assert.equal(start.up.lantern,0)
  assert(B.lineDepth(up)>=45)
  if(key==='deep')assert(up.lantern>0)
  const owned={line:8,hook:3,lantern:5}
  assert.deepEqual(B.tripGear({up:owned},key),owned)
}
for(const bad of ['__proto__','constructor',['reef'],true,'fake']){
  const s=B.migrateSave({...old,trip:bad,tripUses:{reef:-1,deep:'1'}})
  assert.equal(s.trip,null)
  assert.equal(B.remaining(s,'reef'),3)
  assert.equal(B.remaining(s,'deep'),3)
}
console.log('PASS pass isolation, legacy saves, counters, temporary tackle and invalid destinations')
