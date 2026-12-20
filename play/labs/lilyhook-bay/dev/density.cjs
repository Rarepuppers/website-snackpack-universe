// Simulate the actual camera lane in portrait. Count centres before edge
// clipping, lighting, occlusion or the HUD. Never count an off-screen reserve.
const assert=require("node:assert/strict");
const B=require("../engine.js");
const runs=500;
function summarize(xs){
  xs.sort((a,b)=>a-b);
  return [.5,.9].map(p=>xs[Math.ceil(xs.length*p)-1]).join("/");
}
function count(g,d){
  return g.fish.filter(f=>!f.caught && (f.arrival==null||f.entered)
      && Math.abs(f.x)<=4.8 && Math.abs(f.d-d)<=4.8*844/390).length;
}
for(const w of B.WATERS){
  const windows=Array.from({length:5},()=>[]);
  const choices=[];
  for(const {id:lure} of B.LURES){
    let rare=0,fish=0;
    for(let seed=1;seed<=runs;seed++){
      const config={seed,water:w.id,weather:"clear",power:.87,lure,x:.6,upgrades:{line:8,hook:5,lantern:5}};
      const g=B.createCast(config);
      rare+=g.fish.filter(f=>f.rare).length;
      fish+=g.fish.length;
      const opening=count(g,g.start+2.6);
      if(lure==="plain")windows[0].push(opening);
      if(seed>20 && !(lure==="plain" && seed<=100))continue;
      const rng=B.mulberry32(seed);
      const bait=B.createCast({...config,scatter:true});
      assert.deepEqual(bait.fish.map(f=>[f.sp,f.d,f.rare]),g.fish.map(f=>[f.sp,f.d,f.rare]));
      let reel=false;
      while(g.phase!=="done" && g.t<300){
        const d=g.hook.d+(g.phase==="drop"?2.6:-2);
        if(g.tick && g.tick%12===0 && lure==="plain")
          windows[g.phase==="reel"?4:d<18?1:d<40?2:3].push(count(g,d));
        const input=B.botInput(g,{skill:lure==="plain"?1:.6,rng});
        B.step(g,input);
        if(!reel){
          B.step(bait,input);
          assert.equal(g.phase,bait.phase);
          assert.deepEqual(g.hook,bait.hook);
          reel=g.phase!=="drop";
        }
      }
      assert.equal(g.phase,"done");
      assert(g.caught.length<=g.slots);
      for(const ev of g.events.filter(e=>e.type==="catch"||e.type==="snag")){
        const f=g.fish.find(f=>f.id===ev.id);
        assert(f.arrival==null && (!f.ready||ev.t>=f.ready));
      }
    }
    choices.push(lure+" "+(100*rare/fish).toFixed(2)+"% rare");
  }
  console.log(w.id,windows.map(summarize).join(" "),choices.join(" | "));
}
