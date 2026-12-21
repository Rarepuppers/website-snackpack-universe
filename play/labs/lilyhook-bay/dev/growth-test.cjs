const assert=require("node:assert/strict")
const B=require("../engine.js")
const roundtrip=s=>B.migrateSave(JSON.parse(JSON.stringify(s)))
const sample=()=>({sp:"koi",size:1,pers:2,rare:true,favourite:true})
for(const v of [2,3]){
  const old=B.freshSave()
  old.v=v
  delete old.nextResident
  delete old.tanks.panorama
  old.tanks.bowl.fish=Array.from({length:5},sample)
  old.tanks.bowl.deco=["lilypads",null,"mossylog"]
  const s=roundtrip(old)
  assert.equal(B.capacity(s,"bowl"),5)
  assert.equal(s.tanks.panorama.fish.length,0)
  for(const [i,id] of B.WATERS[0].species.entries()){
    s.guide[id]={n:1,best:0}
    assert.equal(B.capacity(s,"bowl"),i===9?8:5)
  }
  assert(!B.tankOpen(s,"panorama",true))
  assert.deepEqual(s.tanks.bowl.deco,old.tanks.bowl.deco)
  const bowl=s.tanks.bowl
  bowl.compact=true
  assert.equal(B.capacity(s,"bowl"),5)
  bowl.compact=false
  while(bowl.fish.length<8)bowl.fish.push({...sample(),uid:B.nextResident(s)})
  bowl.compact=true // protect a larger save even if its old size flag is stale
  assert.equal(B.capacity(s,"bowl"),8)
  for(const id of B.WATERS[3].species)s.guide[id]={n:1,best:0}
  assert(B.tankOpen(s,"panorama",true))
  assert(!B.tankOpen(s,"panorama",false))
  const pano=s.tanks.panorama
  const uid=bowl.fish[0].uid
  pano.fish.push(bowl.fish.shift())
  while(pano.fish.length<24)pano.fish.push({...sample(),uid:B.nextResident(s)})
  pano.deco[8]="chest"
  const restored=roundtrip(s)
  assert.equal(restored.tanks.bowl.fish.length,7)
  assert.equal(restored.tanks.panorama.fish.length,24)
  assert.equal(restored.tanks.panorama.fish[0].uid,uid)
  assert(restored.tanks.panorama.fish[0].favourite)
  assert.equal(restored.tanks.panorama.deco[8],"chest")
  const keys=Object.values(restored.tanks).flatMap(t=>t.fish.map(f=>f.uid))
  assert.equal(new Set(keys).size,31)
  assert.deepEqual(roundtrip(restored),restored)
}
console.log("PASS old saves, two non-adjacent waters, compact bowl, eight residents, stable transfers, favourites, access and 24 residents")
