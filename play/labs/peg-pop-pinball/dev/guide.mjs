// Match the visual prediction to a real drop at the same angle and board time.
// No flippers, powers or input after launch. The guide ends before the flipper zone.
import assert from 'node:assert/strict';
import {createWorld, step, fire, tracePath, guidePasses, DT} from '../engine.js';
import {STAGES,ENCORES} from '../stages.js';

const idle={left:false,right:false};
let paths=0, samples=0, misses=0;
for (const stage of [...STAGES,...ENCORES].filter(s=>s.encore || s.movers.length || s.doors.length || s.vents.length || s.pegs.some(p=>p.move))) {
  let failed=0;
  for (const start of [0, 317, 913]) {
    for (let i=-10;i<=10;i++) {
      const angle=i*.115;
      const w=createWorld(stage,17);
      for(let j=0;j<start;j++) step(w,idle,DT);
      const before=JSON.stringify(w);
      const {pts}=tracePath(w,angle,{afterHits:3,maxTime:1.8});
      assert.ok(pts.length>0);
      for(const peg of w.pegs) guidePasses(w,peg,pts);
      assert.equal(JSON.stringify(w),before,'guide mutated the live world');
      fire(w,angle);
      paths++;
      let tick=0;
      for(const q of pts){
        do {step(w,idle,DT);tick++} while(tick%6!==1);
        const b=w.balls[0];
        samples++;
        if (!b || Math.hypot(q.x-b.x,q.y-b.y)>1e-6) {failed++;break}
      }
    }
  }
  misses+=failed;
  if(failed) console.log(stage.id,failed,'divergent paths');
}
console.log({paths,samples,misses});
assert.ok(paths>0);
assert.equal(misses,0);
