// Width/height exclude the outer sea ring. Extra JSONs are local sizing trials.
import { readFileSync } from 'node:fs';
import TT from '../engine.js';
import levels from '../levels.js';
import * as THREE from '../vendor/three.module.min.js';
globalThis.window = {TT};
globalThis.location = {search:''};
const {Diorama, boardFrame} = await import('../render.js');

function projection(L, width) {
  const height = width*2;
  const v = Object.assign(Object.create(Diorama.prototype),{
    canvas:{getBoundingClientRect:()=>({left:0,top:0,width,height})},
    viewW:width, viewH:height, insetTop:60, insetBottom:145,
    camera:new THREE.PerspectiveCamera(28,width/height,1,200),
    ...boardFrame(L), yaw:.32, zoom:1,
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
    if(c.t==='void') continue;
    const top = c.t==='water' ? -.16 : c.h*TT.HSTEP;
    const m = new THREE.Mesh(box);
    m.position.set(x,top-.05,y);
    m.userData = {x,y,top};
    m.updateMatrixWorld();
    v.pickers.push(m);
  }
  for (const {userData:{x,y,top}} of v.pickers) {
    if (!TT.canPlace(L,x,y,'S') && !(L.tray.B && TT.canPlace(L,x,y,'B') && x*y && x<L.w-1 && y<L.h-1)) continue;
    const p = screen(x,top,y), hit = v.pickCell(p.x,p.y);
    if (hit?.x!==x || hit?.y!==y) misses.push([x,y]);
    sizes.push(screen(x,top,y-.5).distanceTo(screen(x,top,y+.5)));
  }
  sizes.sort((a,b)=>a-b);
  return {minRowPx:+sizes[0].toFixed(1), medianRowPx:+sizes[Math.floor(sizes.length/2)].toFixed(1), misses};
}

const extras = process.argv.slice(2).map(file=>JSON.parse(readFileSync(file)));
for (const def of [...levels,...extras]) {
  const L=TT.parseLevel(def), r=TT.solve(L);
  const small=projection(L,360), pixel=projection(L,448);
  if (small.misses.length || pixel.misses.length) process.exitCode=1;
  console.log(JSON.stringify({id:L.id, width:L.w-2, height:L.h-2, par:r.par,
    routes:r.routes,deliver:r.delivering, intact:r.intact, parCount:r.parCount,
    small, pixel}));
}
