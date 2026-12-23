// Run against a fresh local Blender export, using only Node built-ins.
// "check-assets.mjs --decor" checks the packed tank decorations on their own.
import fs from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";
import BB from "../engine.js";

const dir = process.argv[2];
const decorOnly = dir === "--decor";
assert(dir,"Expected the Blender output directory");
const game = join(dirname(fileURLToPath(import.meta.url)), "..");
const window = {};
let size = 0;
for (const category of fs.readdirSync(join(game,"assets")).filter(f=>f.endsWith(".js")).sort((a,b)=>(a==="side-spots.js")-(b==="side-spots.js"))) {
  const js = fs.readFileSync(join(game,"assets",category),"utf8");
  size += Buffer.byteLength(js);
  if(category==="rooms.js"){
    const {default:rooms}=await import("../assets/rooms.js");
    for(const tank of BB.TANKS){
      assert.equal(rooms[tank.id==="panorama"?"galleon":tank.id].length,2);
      for(const uri of rooms[tank.id==="panorama"?"galleon":tank.id])assert(uri.startsWith("data:image/webp;base64,"));
    }
  }else runInNewContext(js,{window});
}
assert.equal(Object.keys(window.LilyhookIcons).length,BB.SPECIES.length*BB.FINISHES.length);
for(const sp of BB.SPECIES){
  const bank=BB.FINISHES.map((_,k)=>window.LilyhookIcons[sp.id+"#"+k]);
  assert.equal(new Set(bank).size,6,sp.id);
  for(const icon of bank)assert(icon.startsWith("data:image/webp;base64,"));
}
const art=window.LilyhookArt, water=art.water_lily;
function original(file,str) {
  const buf = Buffer.from(str,"base64");
  assert(buf.equals(fs.readFileSync(join(dir,file))),file+" pack is stale");
  return buf;
}
function measure(id,str) {
  const b=BB.DECO_BY_ID[id]?Buffer.from(str,"base64"):original(id+".glb",str);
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
  let tris=0,banks=0,lod=0;
  for (const m of doc.meshes) {
    const p=m.primitives[0],a=p.attributes;
    const pos=doc.accessors[a.POSITION],idx=data(p.indices);
    for(let i=0;i<idx.length;i+=2) assert(idx.readUInt16LE(i)<pos.count);
    for(const key of ["NORMAL","COLOR_0"])assert.equal(doc.accessors[a[key]].count,pos.count);
    assert.equal(idx.length%6,0);
    const small=data(p.extras.lowIndex);
    for(let i=0;i<small.length;i+=2)assert(small.readUInt16LE(i)<pos.count);
    for(const target of p.targets||[])assert.equal(doc.accessors[target.POSITION].count,pos.count);
    lod+=small.length/6;
    tris+=idx.length/6;
    if(m.name.startsWith("Bank_"))banks+=idx.length/6;
    if(id.startsWith("pier-")) {
      assert.equal(doc.accessors[a.COLOR_2].count,pos.count);
      if(m.name==="Bank_L")assert(pos.max[0]<=-6.4);
      if(m.name==="Bank_R")assert(pos.min[0]>=6.4);
      if(m.name==="Floor")assert(Math.abs(pos.max[1]+60.6)<.12);
    } else if(BB.BY_ID[id]) {
      assert.equal(m.name,"Fish_"+id);
      assert(Math.abs(pos.max[0]-.50)<.02 && pos.min[0]>=-.76);
      assert.equal(doc.materials[p.material].name,"fish");
      const alpha=data(a.COLOR_0).filter((_,i)=>i%4===3);
      assert(alpha.includes(255) && alpha.some(v=>v>=38&&v<=90));
      assert(!data(a.COLOR_0).equals(data(a.COLOR_1)));
      if(BB.BY_ID[id].look.glow)assert(data(a.COLOR_2).some(v=>v>0));
    }
  }
  if(id.startsWith("pier-")){
    assert(tris<=40000 && banks<=12000 && doc.meshes.length<=14 && doc.materials.length<=6);
    assert.deepEqual(doc.nodes.find(n=>n.name==="RodTip").translation,[2.3,4.1,.3]);
  }else if(id.startsWith("tank-")){
    const tank=BB.TANK_BY_ID[id.slice(5)];
    assert.deepEqual(doc.meshes.map(m=>m.name),["Glass","Trim","Floor","WaterTop"]);
    assert.equal(doc.nodes.length,4+tank.spots);
    assert(tris<=6000 && doc.materials.length<=4);
  }else if(BB.DECO_BY_ID[id]){
    assert.equal(doc.meshes[0].name,"Deco_"+id);
    assert(tris<=4500 && doc.materials.length===1 && doc.nodes[0].scale[0]>0,id+" "+tris);
    const p=doc.meshes[0].primitives[0],k=doc.nodes[0].scale[0]/32767,box=doc.accessors[p.attributes.POSITION];
    assert(p.extras.srgb && lod<=tris*.8,id+" low "+lod);
    assert(box.min[1]*k>-.07 && box.max[1]*k<1.3 && box.max[0]*k<.75 && box.min[0]*k>-.75,id+" size");
  }else if(BB.WATERS.some(w=>w.relics.some(r=>r.id===id))){
    assert(tris<=800);
  }else if(BB.BY_ID[id]){
    assert(doc.meshes.length===1 && doc.materials.length===1);
    assert(tris>=800 && tris<=(BB.BY_ID[id].rarity==="legend"?2000:1500));
  }
  assert(lod>0 && lod<=tris,id);
  console.log(id,lod,"Low,",tris,"triangles,",doc.meshes.length,"mesh draws,",b.length,"bytes");
}
if(decorOnly){
  for(const d of BB.DECOS)measure(d.id,art["decos_"+d.set][d.id]);
  console.log("PASS",BB.DECOS.length,"decorations");
  process.exit();
}
for(const w of BB.WATERS){
  const school=art["fish_"+w.id];
  assert.equal(Object.keys(school).length,10);
  for(const id of w.species){
    assert(school[id].swim.rate>0);
    measure(id,school[id].glb);
  }
  measure("pier-"+w.id,art["pier_"+w.id]);
  for(const id of ["host-"+w.id,...w.relics.map(r=>r.id)])measure(id,art.props[id]);
  const pal=w.id==="lily"?water.palette:art["water_"+w.id];
  assert.equal(pal.stops.length,4);
  for(const wx of ["clear","rain","night"])assert(Number.isFinite(pal[wx].beam));
}
for(const id of ["log","log-lantern","pillar","puffer","turtle","eel",...BB.BOBBERS.map(b=>"float-"+b.id)])measure(id,art.props[id]);
for(const d of BB.DECOS)measure(d.id,art["decos_"+d.set][d.id]);
for(const t of BB.TANKS.filter(t=>!t.complete))measure("tank-"+t.id,art.tanks[t.id]);
measure("room",art.tanks.room);
assert.equal(JSON.stringify(art.gestures),JSON.stringify(JSON.parse(fs.readFileSync(join(dir,"gestures.json")))));
let textures=0;
for(const [name,w,h] of [["beam",128,512],["particle",64,64],["caustic",512,512]]) {
  const b=original(name+".ktx2",water[name]);
  assert(b.readUInt32LE(12)===9 && b.readUInt32LE(20)===w && b.readUInt32LE(24)===h);
  assert.equal(Number(b.readBigUInt64LE(80))+w*h,b.length);
  textures+=b.length;
}
assert.deepEqual(Object.keys(window.LilyWaters).sort(),["deep","lantern","lily"]);
let peak=0;
for(const [water,plates] of Object.entries({...window.LilyWaters,kelp:window.LilyCove})){
 assert.equal(plates.length,3);
 let bytes=0;
 for(const plate of plates){
  assert(plate.startsWith("data:image/webp;base64,"));
  const buf=Buffer.from(plate.split(",")[1],"base64");
  assert.equal(buf.toString("ascii",8,16),"WEBPVP8 ");
  const width=buf.readUInt16LE(26)&16383,height=buf.readUInt16LE(28)&16383;
  assert(water==="kelp"?width===576 && height>900 && height<=1100:width===504 && height===1024);
  bytes+=width*height*4;
 }
 peak=Math.max(peak,bytes);
}
textures+=peak+768*336*4; // One live shoreline texture, no mip levels.
assert(textures<=8*1024*1024);
assert(size<25*1024*1024);
console.log("Lilyhook Bay OK:",textures,"texture bytes,",size,"packed bytes");
const loops = "lily kelp lantern deep room rain night".split(" ");
const cues = "bonk bubble catch chime coin feed glass harmony legend plop puff rare ripple snag surface tap thanks tick turtle whoosh zap".split(" ");
let effects = 0;
for(const ext of ["ogg","m4a"]){
  const bank = window.LilyAudio[ext];
  assert.deepEqual(Object.keys(bank).sort(),[...loops,...cues].sort());
  for(const [name,encoded] of Object.entries(bank)){
    const bytes=Buffer.from(encoded,"base64");
    assert.equal(ext==="ogg"?bytes.toString("ascii",0,4):bytes.toString("ascii",4,8),ext==="ogg"?"OggS":"ftyp");
    assert(bytes.equals(fs.readFileSync(join(dir,"sound",name+"."+ext))),name);
    if(cues.includes(name))effects+=bytes.length;
  }
}
assert(effects<=1500000);
console.log("Audio OK:",effects,"effect bytes across both codecs");
