// Run against a fresh local Blender export, using only Node built-ins.
import fs from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";
import BB from "../engine.js";

const dir = process.argv[2];
assert(dir,"Expected the Blender output directory");
const game = join(dirname(fileURLToPath(import.meta.url)), "..");
const window = {};
let size = 0;
for (const category of ["fish","pier","water"]) {
  const js = fs.readFileSync(join(game,"assets",category+"-lily.js"),"utf8");
  size += Buffer.byteLength(js);
  runInNewContext(js,{window});
}
const {fish,pier,water} = window.LilyhookArt;
function original(file,str) {
  const buf = Buffer.from(str,"base64");
  assert(buf.equals(fs.readFileSync(join(dir,file))),file+" pack is stale");
  return buf;
}
function measure(id,str) {
  const b=original(id+".glb",str);
  const u=i=>b.readUInt32LE(i);
  assert(u(0)===0x46546c67 && u(4)===2 && u(8)===b.length);
  const end=20+u(12);
  const doc=JSON.parse(b.subarray(20,end));
  const data=i=>{
    const v=doc.bufferViews[doc.accessors[i].bufferView];
    const p=end+8+v.byteOffset;
    assert(p+v.byteLength<=b.length);
    return b.subarray(p,p+v.byteLength);
  };
  let tris=0,banks=0;
  for (const m of doc.meshes) {
    const p=m.primitives[0],a=p.attributes;
    const pos=doc.accessors[a.POSITION],idx=data(p.indices);
    for(let i=0;i<idx.length;i+=2) assert(idx.readUInt16LE(i)<pos.count);
    for(const key of ["NORMAL","COLOR_0","COLOR_1"])assert.equal(doc.accessors[a[key]].count,pos.count);
    assert.equal(idx.length%6,0);
    tris+=idx.length/6;
    if(m.name.startsWith("Bank_"))banks+=idx.length/6;
    if(id==="pier-lily") {
      assert.equal(doc.accessors[a.COLOR_2].count,pos.count);
      if(m.name==="Bank_L")assert(pos.max[0]<=-6.4);
      if(m.name==="Bank_R")assert(pos.min[0]>=6.4);
      if(m.name==="Floor")assert(Math.abs(pos.max[1]+60.6)<.12);
    } else {
      assert.equal(m.name,"Fish_"+id);
      assert(Math.abs(pos.max[0]-.50)<.02 && pos.min[0]>=-.76);
      assert.equal(doc.materials[p.material].name,"fish");
      const alpha=data(a.COLOR_0).filter((_,i)=>i%4===3);
      assert(alpha.includes(255) && alpha.some(v=>v>=38&&v<=90));
      assert(!data(a.COLOR_0).equals(data(a.COLOR_1)));
      if(BB.BY_ID[id].look.glow)assert(data(a.COLOR_2).some(v=>v>0));
    }
  }
  if(id==="pier-lily"){
    assert(tris<=40000 && banks<=12000 && doc.meshes.length<=14 && doc.materials.length<=6);
    assert.deepEqual(doc.nodes.find(n=>n.name==="RodTip").translation,[2.3,4.1,.3]);
  }else{
    assert(doc.meshes.length===1 && doc.materials.length===1);
    assert(tris>=800 && tris<=(BB.BY_ID[id].rarity==="legend"?2000:1500));
  }
  console.log(id,tris,"triangles,",doc.meshes.length,"mesh draws,",b.length,"bytes");
}
for(const id of ["minnow","perch","carp","koi","goldie","marigold"])measure(id,fish[id].glb);
measure("pier-lily",pier);
let textures=0;
for(const [name,w,h] of [["beam",128,512],["particle",64,64],["caustic",512,512]]) {
  const b=original(name+".ktx2",water[name]);
  assert(b.readUInt32LE(12)===9 && b.readUInt32LE(20)===w && b.readUInt32LE(24)===h);
  assert.equal(Number(b.readBigUInt64LE(80))+w*h,b.length);
  textures+=b.length;
}
assert(textures<=8*1024*1024);
assert(size<25*1024*1024);
console.log("Lily Pond OK:",textures,"texture bytes,",size,"packed bytes");
