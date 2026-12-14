import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { meshes } from "../woodland-mesh.js";
import { sculpt } from "../sculpt.js";
import { PROPS } from "../props.js";

const dir=process.argv[2];
const required=["fern","tree","pine","toadstool","glowshrooms","log","stump","rock","lantern","hanglantern","frog"];
assert.deepEqual(Object.keys(meshes).sort(),required.sort());
for (const [type,model] of Object.entries(meshes)) {
  assert.ok(PROPS[type].radius >= model.radius);
  let total=0, radius=0;
  for(let i=0;i<model.stages;i++){
    const {body,glow}=sculpt(type,i);
    assert.equal(!!glow,["glowshrooms","lantern","hanglantern"].includes(type));
    let triangles=0;
    for(const g of [body,glow].filter(Boolean)){
      const p=g.getAttribute("position");
      assert.equal(p.count,g.getAttribute("color").count);
      assert.ok(g.index.array.every(v=>v<p.count));
      assert.equal(g.index.count%3,0);
      triangles+=g.index.count/3;
      for(let j=0;j<p.count;j++) radius=Math.max(radius,Math.hypot(p.getX(j),p.getZ(j)));
      g.computeBoundingBox();
      assert.ok(g.boundingBox.max.y>g.boundingBox.min.y);
    }
    assert.ok(triangles>0 && triangles<=(type==="frog"?5000:3000),type+" "+triangles);
    total+=triangles;
  }
  assert.equal(total,model.triangles);
  assert.ok(Math.abs(model.radius-radius)<.00015,type);
  if(dir){
    const glb=fs.readFileSync(path.join(dir,type+".glb"));
    assert.equal(glb.toString("ascii",0,4),"glTF");
    assert.equal(glb.readUInt32LE(8),glb.length);
    const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
    assert.ok(json.extensionsUsed.includes("EXT_meshopt_compression"));
    assert.ok(json.materials.length<=2 && json.materials.every(m=>["body","glow"].includes(m.name)));
    const names=json.nodes.map(n=>n.name);
    for(const [part] of model.parts) assert.ok(names.includes(part),type+" "+part);
    for(const i of (PROPS[type].sockets||[]).keys()) assert.ok(names.includes("socket_top_"+i));
    if(type.endsWith("lantern")) assert.ok(names.includes("light"));
  }
}
if(dir) assert.equal(fs.readFileSync(path.join(dir,"woodland-mesh.js"),"utf8"),fs.readFileSync(new URL("../woodland-mesh.js",import.meta.url),"utf8"));
console.log(required.length+" Woodland models passed"+(dir?" including Blender exports":""));
