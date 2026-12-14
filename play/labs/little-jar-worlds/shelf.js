// Rebuild small 3D scenes from saved placements without touching the active
// ground, event log or camera. One shared target, one visible tile per tick.
import * as T from "./vendor/three.module.min.js";
import {buildProp,PROPS,setPropLight,setGrowth} from "./props.js";
import {growth} from "./woodland.js";
import {animal} from "./wildlife.js";
import {rimSockets} from "./scene.js";
import {worlds} from "./chapters.js";

const rim=rimSockets();
const palette=[
  ["#b9d8bd","#628140","#fff5da"],["#f7c78a","#b5683f","#ffcb7c"],
  ["#7b92ad","#a9734a","#ffd4a1"],["#594d7b","#40766b","#d0acff"]
];
function makeTile(record,slot,tint) {
  const scene=new T.Scene(), items=new Map(),owned=[], lamps=[];
  let mood=[0,0,2,1,3][slot]||0,water=false,grass=false;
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
      case "tap":if(r)r.on=!r.on;break;
      case "mood":mood=e.v;break;
      case "water":water=!e.drain;break;
      case "pour":if(e.m==="moss")grass=true;break;
    }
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
  mesh(new T.CylinderGeometry(.99,.99,.08,32),water?"#52b2bf":grass?"#7ba342":floor,.12);
  const shape=worlds[slot]?.resident ? Math.max(0,slot-1) : record.shape;
  const points=[[1,.04],[1,1.82],[.97,2.02],[.8,2.22],[.66,2.32],[.68,2.4]];
  if(shape===1 || shape===3)points.splice(4,2,[.5,2.36],[.08,2.43]);
  mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),shape===2?8:40),"#fffefa",0,
    {transparent:true,opacity:.14,roughness:.1,depthWrite:false});
  mesh(new T.TorusGeometry(points.at(-1)[0],.036,6,32),shape===2?"#eeaf5a":"#fff4df",2.4).rotation.x=Math.PI/2;
  for(const r of items.values()){
    const obj=r.obj=buildProp(r.t);
    if(r.mists)setGrowth(obj,r.t,growth(r,Date.now()),r.sc||1);
    else obj.scale.setScalar(r.sc||1);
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
      else obj.position.set(x||0,.16,z||0);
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

export function liveShelf(renderer,tiles,records,tint,reduced){
  const W=176,H=192,rt=new T.WebGLRenderTarget(W,H);
  rt.texture.colorSpace=T.SRGBColorSpace;
  const camera=new T.OrthographicCamera(-1.46,1.46,1.59,-1.59,.1,20);
  camera.position.set(0,3.7,6);camera.lookAt(0,1.12,0);
  const buffer=new Uint8Array(W*H*4), cache=new Map();
  let index=0,next=0;
  function draw(ms){
    if(ms<next || !tiles.length)return;
    next=ms+32;
    for(let i=0;i<tiles.length;i++){
      const canvas=tiles[index++%tiles.length], rect=canvas.getBoundingClientRect();
      if(rect.bottom<0 || rect.top>innerHeight || (reduced && cache.has(canvas)))continue;
      const slot=Number(canvas.dataset.live);
      if(!cache.has(canvas))cache.set(canvas,makeTile(records[slot],slot,tint));
      const tile=cache.get(canvas);
      tile.animate(reduced?0:ms/1000);
      const prev=renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(tile.scene,camera);
      renderer.readRenderTargetPixels(rt,0,0,W,H,buffer);
      renderer.setRenderTarget(prev);
      const ctx=canvas.getContext("2d"), frame=ctx.createImageData(W,H);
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
