// Ordinary seeded casts. Estimate fish centres in a static 390x844 portrait
// frame at z=0. Excludes lighting, gestures, perspective and partial bodies.
const assert = require("node:assert/strict");
const B = require("../engine.js");
const runs = 500;
function summarize(xs) {
  xs.sort((a,b)=>a-b);
  return [0.5,0.9].map(p=>xs[Math.ceil(xs.length*p)-1]).join("/");
}
for (const w of B.WATERS) {
  const windows = [6,27,54].map(()=>[]);
  const results = [];
  for (const {id:lure} of B.LURES) {
    let fish=0, rare=0;
    for (let seed=1;seed<=runs;seed++) {
      const g=B.createCast({seed,water:w.id,weather:"clear",power:.92,lure,upgrades:{line:8,hook:5,lantern:5}});
      fish+=g.fish.length;
      rare+=g.fish.filter(f=>f.rare).length;
      if(lure==="plain") [6,27,54].forEach((d,i)=>{
        windows[i].push(g.fish.filter(f=>Math.abs(f.x)<=4.8 && Math.abs(f.d-d)<=4.8*844/390).length);
      });
      if(seed>20)continue;
      const rng=B.mulberry32(seed);
      while(g.phase!=="done" && g.t<300) B.step(g,B.botInput(g,{skill:.6,rng}));
      assert.equal(g.phase,"done");
      assert.ok(g.caught.length<=B.slots({hook:5},lure));
    }
    results.push(lure+" "+(fish/runs).toFixed(1)+" fish, "+(100*rare/ fish).toFixed(2)+"% rare");
  }
  console.log(w.id,windows.map(summarize).join(" "),results.join(" | "));
}
