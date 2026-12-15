import assert from "node:assert/strict";
import {Ground,configureFloor} from "../ground.js";
import {Pond} from "../pond.js";
import {checkpoint,restoreTerrain} from "../checkpoints.js";
const cache=new Map();
globalThis.localStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
for(const wide of [false,true]){
  configureFloor(wide);
  const g=new Ground(),p=new Pond(g);
  const log=[];
  for(let i=0;i<540;i++){
    const m=i<300?"soil":i<360?"mud":i<450?"clay":"moss",x=Math.sin(i)*.24,z=Math.cos(i)*.26;
    log.push({k:"pour",m,x,z});g.pour(x,z,m,1);
  }
  p.fill(.4,.3);log.push({k:"water",x:.4,z:.3});
  checkpoint({log},g,p);
  const a=new Ground(),b=new Pond(a);
  assert.equal(restoreTerrain({},log,a,b),log.length);
  assert.deepEqual(a.cols,g.cols);assert.deepEqual(a.H,g.H);assert.deepEqual(b.level,p.level);
  assert.equal(restoreTerrain({},log.slice(1),a,b),0);
  assert.equal(restoreTerrain({},log.map((e,i)=>i?e:{...e,x:0.4}),a,b),0);
  cache.set("ljw_terrain_v1","bad");
  assert.equal(restoreTerrain({},log,a,b),0);
}
console.log("Exact terrain, layered soil, water, changed prefix, undo and corrupt cache passed");
