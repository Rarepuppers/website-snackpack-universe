// Rebuild small 3D scenes from saved placements without touching the active
// ground, event log or camera. One shared target, one visible tile per tick.
import * as T from "./vendor/three.module.min.js";
import {buildProp,patternLeaves,PROPS,setPropLight,setGrowth} from "./props.js";
import {growth} from "./woodland.js";
import {animal} from "./wildlife.js";
import {rimSockets} from "./scene.js";
import {worlds} from "./chapters.js";

const rim=rimSockets();
const palette=[
  ["#b9d8bd","#628140","#fff5da"],["#f7c78a","#b5683f","#ffcb7c"],
  ["#7b92ad","#a9734a","#ffd4a1"],["#594d7b","#40766b","#d0acff"]
];
import {homeOf,moodFor,shapeFor} from "./habitats.js";
function makeTile(record,index,tint,now) {
  const slot=homeOf(record,index);
  const scene=new T.Scene(), items=new Map(),owned=[], lamps=[];
  let mood=moodFor(slot)||0,water=false,grass=false;
  const remove=id=>{
    items.delete(id);
    for(const child of items.values())if(child.p===id)remove(child.id);
  };
  for(const e of record.log){
    const r=items.get(e.id);
    switch(e.k){
      case "add":items.set(e.id,{...e,on:!!PROPS[e.t].light});break;
      case "move":if(r)Object.assign(r,{p:e.p,s:e.s,x:e.x,z:e.z});break;
      case "del":remove(e.id);break;
      case "size":if(r)r.sc=e.sc;break;
      case "rot":if(r)r.r=e.r;break;
      case "tone":if(r)r.tone=e.tone;break;
      case "bloom":if(r)r.form=e.form;break;
      case "wild":if(r)r.wild=e.on;break;
      case "tap":if(r)r.on=!r.on;break;
      case "mood":mood=e.v;break;
      case "water":water=!e.drain;break;
      case "pour":if(e.m==="moss")grass=true;break;
    }
  }
  if(!record.log.length && worlds[slot]?.resident){
    const sample=[["pine","fern"],[],["lamp","armchair"],["counter","bush"],["roots","moonflower"],["reed","cattail"],["boulder","cactus"],["tree","orchid"]][slot];
    sample.forEach((t,id)=>items.set(id,{t,x:id?.2:-.23,z:0,sc:1.48,on:true}));
  }
  const [sky,floor,sun]=palette[mood];
  scene.background=new T.Color(sky);
  const light=new T.DirectionalLight(sun,2.3);
  light.position.set(-2,4,3);
  scene.add(light,new T.HemisphereLight("#fff6e7","#d6ada6",1.8));
  const jar=new T.Group();scene.add(jar);
  function mesh(geo,color,y,extra={}){
    const mat=new T.MeshStandardMaterial({color,...extra});
    const m=new T.Mesh(geo,mat);
    m.position.y=y; jar.add(m);owned.push(geo,mat);return m;
  }
  mesh(new T.CylinderGeometry(.99,.93,.16,32),"#73432e",.01);
  const terrain=record.terrain;
  if(record.wide)jar.scale.set(1.3,1,1.3);
  const height=k=>(terrain.charCodeAt(k+1)-64)/48;
  if(terrain){
    const geometry=new T.BoxGeometry(.063,1,.063), material=new T.MeshStandardMaterial();
    const land=new T.InstancedMesh(geometry,material,1024);
    const colors={g:"#b29d83",h:"#433b42",d:"#a16c36",v:"#763733",e:"#49312b",t:"#795339",w:["#50bbcd","#859951","#d78036"][record.waterTone||0],u:"#52403a",c:"#bd6141",a:"#eed59b",s:"#865337",b:floor,m:"#86ac4a",p:"#b4a696"};
    land.count=0;
    for(let i=0;i<1024;i++){
      const x=(i%32-15.5)/16,z=((i>>5)-15.5)/16,h=height(i*2)+.09;
      if(x*x+z*z>.96)continue;
      land.setColorAt(land.count,new T.Color(colors[terrain[i*2]]));
      land.setMatrixAt(land.count++,new T.Matrix4().makeScale(1,h,1).setPosition(x,h/2,z));
    }
    jar.add(land);owned.push(geometry,material,land);
  }else mesh(new T.CylinderGeometry(.99,.99,.08,32),water?"#52b2bf":grass?"#7ba342":floor,.12);
  const shape=worlds[slot]?.resident ? shapeFor(slot) : record.shape;
  const points=[[1,.04],[1,1.82],[.97,2.02],[.8,2.22],[.66,2.32],[.68,2.4]];
  if(shape===1 || shape===3)points.splice(4,2,[.5,2.36],[.08,2.43]);
  if(shape===10)points.splice(0,points.length,[1.47,.04],[1.47,2.4]);
  if(shape===11)points.splice(0,points.length,[1,.04],[1,2.12],[.52,2.55],[.52,2.98]);
  mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),shape===10?4:shape===2?8:40),"#fffefa",0,
    {transparent:true,opacity:.14,roughness:.1,depthWrite:false});
  if(shape!==10)mesh(new T.TorusGeometry(points.at(-1)[0],.036,6,32),shape===2?"#eeaf5a":"#fff4df",points.at(-1)[1]).rotation.x=Math.PI/2;
  for(const r of items.values()){
    const obj=r.obj=buildProp(r.t);
    if(r.mists){
      const stage=growth(r,now);
      obj.userData.form=r.form;
      setGrowth(obj,r.t,stage,(r.sc||1)*(r.wild&&stage===2?1.24:1));
    }
    else obj.scale.setScalar(r.sc||1);
    if(r.parent)patternLeaves(obj,r.pattern);
    if(record.wide&&r.p==null){obj.scale.x/=1.3;obj.scale.z/=1.3;}
    if(r.tone)tint(obj,r.tone);
    if(obj.userData.glowMat){owned.push(obj.userData.glowMat);if(r.on)lamps.push(obj);}
    obj.rotation.y=r.r||0;
  }
  for(const {obj,x,z,p,s} of items.values()){
    const parent=items.get(p)?.obj;
    if(parent){parent.add(obj);obj.position.copy(parent.userData.sockets[s||0]);}
    else {
      jar.add(obj);
      if(p==="jar")obj.position.copy(rim[s||0]);
      else {
        const scale=record.wide?1.3:1;
        const ix=v=>Math.max(0,Math.min(31,Math.floor(16+(v||0)*16/(.94*scale))));
        obj.position.set((x||0)/scale,terrain?.length?height(2*(ix(x)+32*ix(z)))+.09:.16,(z||0)/scale);
      }
    }
  }
  const name=worlds[slot]?.resident;
  let guest;
  if(name && record.stamps.length){
    guest=name==="Fern"?buildProp("frog"):animal(name);
    guest.scale.setScalar(1.68);
    guest.position.set(0,.17,.64);
    jar.add(guest);
  }
  return {scene,owned,animate(t){
    jar.rotation.y=.23+.32*Math.sin(t*.55+slot);
    for(const obj of lamps)setPropLight(obj,true,mood>=2,t);
    if(guest){
      guest.position.x=.25*Math.sin(t+.8*slot);
      guest.position.y=name==="Luna"?.9+.14*Math.sin(t*2):.17+.06*Math.max(0,Math.sin(t*3));
      guest.rotation.y=-jar.rotation.y+.3*Math.sin(t);
    }
  }};
}

export function liveShelf(renderer,tiles,records,tint,reduced,now=Date.now()){
  const W=176,H=192,rt=new T.WebGLRenderTarget(W,H);
  rt.texture.colorSpace=T.SRGBColorSpace;
  const camera=new T.OrthographicCamera(-1.46,1.46,1.59,-1.59,.1,20);
  camera.position.set(0,3.7,6);camera.lookAt(0,1.12,0);
  const buffer=new Uint8Array(W*H*4), cache=new Map(), frame=new ImageData(W,H);
  // A single visible jar used to force a GPU readback every 32 ms.
  // Limit repeat reads per tile without slowing first paint on full shelves.
  let index=0,next=0,lastTop,scrollUntil=0,finished=false;
  const panel=tiles[0]?.closest(".sheet");
  function draw(ms){
    if(ms<next || !tiles.length||finished)return;
    const top=panel?.scrollTop;
    if(top!==lastTop){if(lastTop!=null)scrollUntil=ms+100;lastTop=top;}
    next=ms+32;
    for(let i=0;i<tiles.length;i++){
      const canvas=tiles[index++%tiles.length],cached=cache.get(canvas);
      if(cached&&(reduced||ms<scrollUntil||ms-cached.last<62))continue;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||rect.bottom<0 || rect.top>innerHeight)continue;
      const slot=Number(canvas.dataset.live);
      if(!cache.has(canvas))cache.set(canvas,makeTile(records[slot],slot,tint,now));
      const tile=cache.get(canvas);
      tile.last=ms;
      finished=reduced&&cache.size===tiles.length;
      tile.animate(reduced?0:ms/1000);
      const prev=renderer.getRenderTarget();
      renderer.info.reset();
      renderer.setRenderTarget(rt);
      renderer.render(tile.scene,camera);
      renderer.readRenderTargetPixels(rt,0,0,W,H,buffer);
      renderer.setRenderTarget(prev);
      const ctx=canvas.getContext("2d");
      for(let y=0;y<H;y++)frame.data.set(buffer.subarray(y*W*4,(y+1)*W*4),(H-1-y)*W*4);
      ctx.putImageData(frame,0,0);
      break;
    }
  }
  return {draw,dispose(){
    for(const tile of cache.values())for(const o of tile.owned)o.dispose();
    cache.clear();rt.dispose();
  }};
}
