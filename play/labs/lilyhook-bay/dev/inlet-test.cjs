const assert=require("node:assert/strict")
const B=require("../engine.js")
for(const order of [["stickleback","dace"],["dace","stickleback"]]){
  const save=B.freshSave()
  save.pearls=743
  save.tanks.bowl.deco=["lilypads","footbridge","cattails"]
  save.furniture.fern=true
  save.tanks.bowl.display={fern:true}
  save.tanks.bowl.fish=[{uid:B.nextResident(save),sp:"bass",size:1,pers:0,finish:0,rare:false,favourite:true}]
  const restore=s=>B.migrateSave(JSON.parse(JSON.stringify(s)))
  for(const id of order){
    assert(!B.spotReward(save,"inlet"))
    assert(!restore(save).decos.minnowpot)
    save.guide[id]={n:1,best:2}
  }
  assert.equal(B.spotReward(save,"inlet"),"minnowpot")
  const migrated=restore(save)
  assert.equal(migrated.decos.minnowpot,1)
  assert(!B.spotReward(migrated,"inlet"))
  assert.equal(migrated.pearls,743)
  assert.deepEqual(migrated.furniture,save.furniture)
  assert.deepEqual(migrated.tanks,save.tanks)
  assert.deepEqual(restore(migrated),migrated)
  assert.equal(B.guideCount(migrated,"lily"),0)
  assert.equal(B.capacity(migrated,"bowl"),5)
}
assert.equal(B.harmonyState(["footbridge","anchor","minnowpot"]).active,null)
assert.equal(B.harmonyState(["footbridge","anchor","minnowpot","cattails"]).active,"pond")
console.log("PASS both Inlet catch orders, repeat migration, saved fish, furniture, progress and Harmony")
