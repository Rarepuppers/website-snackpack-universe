const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const TH=require("../engine.js");
const {journey:entries}=require("../models.json");

test("all Cosmic Journey Blender exports have colours, finite bounds and a triangle budget",async()=>{
  const {journey}=await import("./journey.mjs");
  const level=journey(TH);
  const expected=Object.keys(TH.PROPS).filter(id=>TH.PROPS[id].study && TH.PROPS[id].draw);
  expected.push(...[level,...level.layers].filter(area=>area.draw || /^cosmos_[0-3]$/.test(area.art)).map(area=>"scene_"+area.art));
  expected.push(...[0,3,4,5,6,7,8,9].map(i=>"edge_"+[level,...level.layers][i].art));
  assert.deepEqual(Object.keys(entries).sort(),expected.sort());
  for(const [id,file] of Object.entries(entries)){
    assert.equal(file,"assets/models/journey/"+id+".glb");
    const bytes=fs.readFileSync(path.join(__dirname,"..",file));
    assert.equal(bytes.toString("ascii",0,4),"glTF",id);
    assert.equal(bytes.readUInt32LE(8),bytes.length,id);
    const doc=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
    let triangles=0;
    for(const mesh of doc.meshes)for(const prim of mesh.primitives){
      const a=prim.attributes;
      const pos=doc.accessors[a.POSITION];
      assert.equal(doc.accessors[a.COLOR_0]?.count,pos.count,id);
      assert.equal(doc.accessors[a.NORMAL]?.count,pos.count,id);
      assert.ok(pos.min.every((n,i)=>Number.isFinite(n)&&Number.isFinite(pos.max[i])&&pos.max[i]>=n),id);
      triangles+=doc.accessors[prim.indices].count/3;
    }
    assert.ok(triangles>0&&triangles<=(/^(scene|edge)_/.test(id)?18000:8000),id+" "+triangles);
  }
});
