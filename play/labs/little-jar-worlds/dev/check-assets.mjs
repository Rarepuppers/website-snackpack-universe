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
// Blender may reorder identical faces during parallel joins. Compare
// indexed triangle content, keeping vertex colours and winding intact.
function triangles([name,n,data]){
  const b=Buffer.from(data,"base64"),tris=[];
  for(let i=n*9;i<b.length;i+=6){
    const v=[0,2,4].map(offset=>{
      const start=b.readUInt16LE(i+offset)*9;
      return b.subarray(start,start+9).toString("hex");
    });
    tris.push([v.join(""),v[1]+v[2]+v[0],v[2]+v[0]+v[1]].sort()[0]);
  }
  return [name,tris.sort()];
}
function compare(file,models){
  const json=fs.readFileSync(file,"utf8").trim();
  const generated=JSON.parse(json.slice(json.indexOf("{"),-1));
  for(const [id,m] of Object.entries(models)){
    assert.deepEqual(generated[id].parts.map(triangles),m.parts.map(triangles),id);
  }
}
if(dir) compare(path.join(dir,"woodland-mesh.js"),meshes);
console.log(required.length+" Woodland models passed"+(dir?" including Blender exports":""));

const {homes}=await import("../homes-mesh.js");
const {residentModel}=await import("../sculpt.js");
for(const [id,m] of Object.entries(homes)){
  const model=m.pivots?residentModel(id):sculpt(id);
  const parts=m.pivots ? model.children.map(c=>c.geometry) : [model.body,model.glow].filter(Boolean);
  if(m.pivots)assert.ok(model.userData.head);
  else assert.ok(PROPS[id].radius>=m.radius);
  if(id==="luna") assert.equal(model.userData.wings.length,2);
  assert.equal(parts.reduce((n,g)=>n+g.index.count/3,0),m.triangles);
  assert.ok(m.triangles<=3000);
  if(process.argv[3]){
    const b=fs.readFileSync(path.join(process.argv[3],id+".glb"));
    const gltf=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
    assert.ok(gltf.extensionsUsed.includes("EXT_meshopt_compression"));
    for(const [name] of m.parts)assert.ok(gltf.nodes.some(n=>n.name===name));
  }
}
console.log(Object.keys(homes).length+" Nook, Bakery and Hollow models passed");
if(process.argv[3])compare(path.join(process.argv[3],"homes-mesh.js"),homes);

const {visibility}=await import("../contact-mesh.js");
for(const [id,model] of Object.entries({...meshes,...homes})){
  for(const [name,count] of model.parts){
    if(name.startsWith("glow"))continue;
    const samples=Buffer.from(visibility[id][name],"base64");
    assert.equal(samples.length,count,id+"/"+name+" needs a new contact bake");
  }
}
console.log("Baked visibility covers all non-emissive mesh vertices");
