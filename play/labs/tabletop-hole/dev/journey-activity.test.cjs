const test=require("node:test");
const assert=require("node:assert/strict");
const TH=require("../engine.js");

test("journey activity stays bounded, deterministic and still with reduced motion", async()=>{
  const {journey}=await import("./journey.mjs");
  const {activity}=await import("../journey-activity.js");
  const game=TH.createGame({level:journey(TH),mode:"zen"});
  const {mesh,update}=activity(game);
  const rand=TH.rng(11),mem={};
  for(let stage=0;stage<18;stage++){
    for(let n=0;n<13000&&game.stage<stage;n++)game.step(TH.botInput(game,"expert",rand,mem));
    assert.equal(game.stage,stage);
    game.sync();
    const snapshot=(t,reduced)=>{
      update(stage,t,game.hole,1,reduced);
      const count=mesh.geometry.drawRange.count;
      assert.equal(mesh.visible,stage!==1&&stage!==2);
      assert.equal(count%3,0);
      return Object.values(mesh.geometry.attributes).map(attr=>{
        assert.ok(count<=attr.count);
        const values=attr.array.slice(0,count*attr.itemSize);
        assert.ok(values.every(Number.isFinite));
        return values;
      });
    };
    assert.deepEqual(snapshot(2,true),snapshot(4,true));
    const first=snapshot(2,false);
    if(mesh.visible) assert.notDeepEqual(first,snapshot(4,false));
    assert.deepEqual(first,snapshot(2,false));
    update(stage,2,game.hole,.5,false);
    assert.equal(mesh.visible,false);
  }
});
