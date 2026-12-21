import {createRequire} from "node:module"
import {execFileSync} from "node:child_process"
import assert from "node:assert/strict"
import vm from "node:vm"
import {Vector3, PerspectiveCamera, Mesh} from "../vendor/three.module.min.js"
import {advance,steer,swimmer,swimLane,haul} from "../swimming.js"
const B=createRequire(import.meta.url)("../engine.js")
const before={module:{exports:{}}}
vm.runInNewContext(execFileSync("git",["show","f46abe2e:play/labs/lilyhook-bay/engine.js"],{encoding:"utf8",cwd:new URL(".",import.meta.url)}),before)
const original=before.module.exports
const camera=new PerspectiveCamera(38,.5,3,180)
camera.position.set(1,2,14)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const goal=new Vector3()
for(const [i,s] of B.SPECIES.entries()){
  const mesh=new Mesh()
  const f={sp:s.id,id:i,len:s.len,wob:i*.13}
  for(const calm of [true,false]){
    for(let n=0;n<100;n++){
      const centre=new Vector3(Math.sin(n*.1)*3,-2,0)
      mesh.position.copy(centre)
      swimLane(mesh,f,n/6,camera,1,calm)
      goal.copy(mesh.position).project(camera)
      centre.project(camera)
      assert(Math.hypot(centre.x-goal.x,centre.y-goal.y)<1e-6)
      mesh.position.set(0,0,0)
      swimLane(mesh,f,n/6,camera,0,calm)
      assert.equal(mesh.scale.x,f.len)
      assert(mesh.position.length()<1e-8)
      mesh.userData.bite=mesh.quaternion.clone()
      haul(mesh,f,i%8,8,Math.sin(n*.3),n/60,1/60,calm)
      assert([...mesh.position,...mesh.quaternion].every(Number.isFinite))
    }
  }
}
const shape={floorY:-2,waterY:2,inside:p=>p.length()<2}
const pair=[-1,1].map((side,i)=>({
  ...swimmer(i,1),len:1,m:new Mesh(),pos:new Vector3(side,0,0),
  vel:new Vector3(-side,0,0),target:new Vector3(-side,0,0)
}))
let closest=Infinity
for(let j=0;j<240;j++){
  if(j%4===0)steer(pair,shape,[])
  for(const f of pair)advance(f,shape,1/60,1,goal)
  closest=Math.min(closest,pair[0].pos.distanceTo(pair[1].pos))
}
assert(closest>.38 && pair[0].pos.x>0 && pair[1].pos.x<0,"head-on pass")
let runs=0
for(const water of B.WATERS)for(const seed of [1,2,8,20,47,112,180,233]){
  const opts={seed,water:water.id,weather:"clear",lure:"plain",power:.86,upgrades:{line:3,hook:5,lantern:3}}
  const a=original.createCast(opts),b=B.createCast(opts)
  // Isolate the swimming comparison from the intentional v5 change in log
  // widths, collisions and drift. drift-test.cjs exercises live logs.
  if(water.hazards.log){
    for(const game of [a,b])game.hazards=game.hazards.filter(z=>z.kind!=="log")
    for(const key of ["fish","hazards","bubbles","relic"])
      assert.equal(JSON.stringify(b[key]),JSON.stringify(a[key]),water.id+" "+key)
  }
  const rng=B.mulberry32(seed)
  while(b.phase!=="done"&&b.t<120){
    const input=B.botInput(b,{skill:.88,rng})
    B.step(b,input);original.step(a,input)
  }
  assert.equal(b.phase,"done")
  for(const key of ["phase","events","caught","lost","tick","pearls"])
    assert.equal(JSON.stringify(b[key]),JSON.stringify(a[key]),water.id+" "+key)
  assert.equal(original.castValue(a),B.castValue(b))
  runs++
}
console.log("PASS all 40 species, projection and hook alignment, eight slots, reduced motion, head-on clearance",closest.toFixed(3),runs,"swim replays (v5 logs tested separately)")
