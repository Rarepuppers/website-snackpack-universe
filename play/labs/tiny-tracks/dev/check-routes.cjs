// Synthetic tracks only. Run from the lab directory. Supply an optional
// previous engine file to compare every free route and partial par layout.
const assert=require('node:assert/strict');
const TT=require('../engine.js');
const levels=require('../levels.js');
function line(row,opts={}) {
  return {id:'fixture',map:[row],start:{x:0,y:0,dir:1},dock:{x:row.length-1,y:0,from:3},
    tray:{S:8,R:3,B:2},...opts};
}
function verify(def) {
  const L=TT.parseLevel(def), solution=TT.solve(L);
  assert(!solution.capped && solution.parCount===1);
  const run=TT.simulate(L,solution.best);
  assert(run.stars.intact);
  return run;
}
const span={x:1,y:0,h:2,axis:1};
const high=line('2~2',{spans:[span]});
assert.equal(verify(line('0~0')).path.endS,2);
assert.equal(verify(high).path.endS,2);
assert.equal(verify(line('0012')).trace.steps.filter(s=>s.p==='R').length,2);
const L=TT.parseLevel(high);
assert.equal(TT.bestRotation(L,{},1,0,'B'),1);
assert.equal(TT.tracePath(L,{'1,0':{p:'B',r:0}}).end,'wrongway');
assert.equal(TT.sampleAt(verify(high).path,1).y,.8);
assert.throws(()=>TT.parseLevel({...high,map:['2~1']}),/bank/);
assert.throws(()=>TT.parseLevel({...high,pickups:[span]}),/occupied/);
assert.throws(()=>TT.parseLevel({...high,spans:[{...span,axis:0}]}),/bank/);
const bore={id:'pair',a:{x:1,y:0,out:3},b:{x:4,y:0,out:1},h:0};
const ridge=line('003300',{tunnels:[bore]});
const forward=verify(ridge),reverse=verify({...ridge,start:{x:5,y:0,dir:3},dock:{x:0,y:0,from:1}});
assert.equal(forward.time,reverse.time);
assert.equal(forward.time,verify(line('000000',{tray:{S:4}})).time);
assert.equal(forward.placed,0);
for(const run of [forward,reverse]){
  assert.equal(run.path.endS,5);
  assert(TT.sampleAt(run.path,2.5).inside);
  assert(!TT.sampleAt(run.path,4).inside);
  assert.equal(run.trace.steps.length,6);
}
assert.throws(()=>TT.parseLevel({...ridge,map:['001300']}),/clearance/);
assert.throws(()=>TT.parseLevel({...ridge,tunnels:[{...bore,b:null}]}),/pair/);
assert.throws(()=>TT.parseLevel({...ridge,tunnels:[{...bore,b:{...bore.b,out:3}}]}),/direction/);
assert.throws(()=>TT.parseLevel({...ridge,locked:[{x:2,y:0,p:'S',r:1}]}),/occupied/);
const loop=TT.parseLevel({...line('000'),map:['000','000']});
assert.equal(TT.tracePath(loop,{'1,0':{p:'C',r:2},'1,1':{p:'C',r:3},'0,1':{p:'C',r:0}}).end,'loop');
for(const opts of [{cap:1},{visits:1}]) {
  const capped=TT.solve(TT.parseLevel(levels[10]),opts);
  assert(capped.capped && capped.best===null && capped.par===null);
}
const baseline=process.argv[2] && require(require('node:path').resolve(process.argv[2]));
let compared=0;
if(baseline) for(const def of levels){
  const old=baseline.parseLevel(def), current=TT.parseLevel(def);
  const before=baseline.solve(old);
  const after=TT.solve(current,{inspect:compare});
  for(const k of Object.keys(before))assert.deepEqual(after[k],before[k],def.id+' '+k);
  const partial={};
  compare(partial);
  for(const [k,pc] of Object.entries(after.best)){ partial[k]=pc;compare(partial); }
  function compare(layout){
    const a=baseline.simulate(old,layout,{record:true}),b=TT.simulate(current,layout,{record:true});
    for(const k of ['why','delivered','stars','events','time','frames'])assert.deepEqual(a[k],b[k],def.id+' '+k);
    compared++;
  }
}
console.log('Route fixtures passed.',compared,'legacy runs compared.');
