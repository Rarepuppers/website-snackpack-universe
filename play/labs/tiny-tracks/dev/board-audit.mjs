// Width/height exclude the outer sea ring. Extra JSONs are local sizing trials.
import { readFileSync } from 'node:fs';
import TT from '../engine.js';
import levels from '../levels.js';
import * as THREE from '../vendor/three.module.min.js';
globalThis.window = {TT};
globalThis.location = {search:''};
const {Diorama, boardFrame} = await import('../render.js');

function projection(L, width, yaw=boardFrame(L).homeYaw ?? .32) {
  const height = width*2;
  const v = Object.assign(Object.create(Diorama.prototype),{
    canvas:{getBoundingClientRect:()=>({left:0,top:0,width,height})},
    viewW:width, viewH:height, insetTop:60, insetBottom:145,
    camera:new THREE.PerspectiveCamera(28,width/height,1,200),
    ...boardFrame(L), yaw, zoom:1,
    post:{material:{uniforms:{uFocus:{}}}},pickers:[],ray:new THREE.Raycaster()
  });
  v.updateCamera();
  v.camera.updateMatrixWorld();
  const screen = (x,h,z) => {
    const p = new THREE.Vector3(x,h,z).project(v.camera);
    return new THREE.Vector2((1+p.x)*width/2,(1-p.y)*height/2);
  };
  const sizes = [], misses = [];
  const box = new THREE.BoxGeometry(1,.1,1);
  for(let i=0; i<L.cells.length; i++){
    const c=L.cells[i], x=i%L.w, y=Math.floor(i/L.w);
    if(c.t==='void' || c.feature?.kind==='bore') continue;
    const top = c.t==='water' ? (c.deck==null ? -.16 : c.deck*TT.HSTEP) : c.h*TT.HSTEP;
    const m = new THREE.Mesh(box);
    m.position.set(x,top-.05,y);
    m.userData = {x,y,top};
    m.updateMatrixWorld();
    v.pickers.push(m);
  }
  for (const {userData:{x,y,top}} of v.pickers) {
    if (x===0 || y===0 || x===L.w-1 || y===L.h-1) continue;
    if (!TT.ORDER.some(p=>L.tray[p] && TT.canPlace(L,x,y,p))) continue;
    const p = screen(x,top,y), hit = v.pickCell(p.x,p.y);
    if (p.x<0 || p.x>width || p.y<60 || p.y>height-145 || hit?.x!==x || hit?.y!==y) misses.push([x,y]);
    sizes.push(screen(x,top,y-.5).distanceTo(screen(x,top,y+.5)));
  }
  if (L.def.region) {
    const {x,y,dir}=L.start;
    const p=screen(x-TT.DX[dir]*1.5,TT.cell(L,x,y).h*TT.HSTEP,y-TT.DY[dir]*1.5);
    if (p.x<3 || p.x>width-3 || p.y<60 || p.y>height-145) misses.push('siding');
  }
  sizes.sort((a,b)=>a-b);
  return {minRowPx:+sizes[0].toFixed(1), medianRowPx:+sizes[Math.floor(sizes.length/2)].toFixed(1), misses};
}

const extras = process.argv.slice(2).flatMap(file=>JSON.parse(readFileSync(file)));
for (const def of [...levels,...extras]) {
  const L=TT.parseLevel(def), r=TT.solve(L);
  const small=projection(L,360), pixel=projection(L,448);
  const turns=def.region ? [-.8,0,.8].flatMap(yaw=>[360,448].flatMap(w=>projection(L,w,yaw).misses)) : [];
  if (small.misses.length || pixel.misses.length || turns.length) process.exitCode=1;
  console.log(JSON.stringify({id:L.id, width:L.w-2, height:L.h-2, par:r.par,
    routes:r.routes,deliver:r.delivering, intact:r.intact, parCount:r.parCount,
    small, pixel, turns}));
}
