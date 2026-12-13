import * as T from './vendor/three.module.min.js';
import {courseEdges} from './course-edges.js';
import {rampHeight,lip,approach} from './terrain.js';

const profiles={
  metal:['#998479','#756153','#d4af8c'], sand:['#c28e64','#946848','#f8c77c'],
  porcelain:['#978e87','#716962','#dfcdb2'], frost:['#788aa2','#63758d','#abc0ca'],
  wood:['#ac7952','#765340','#ddae77'], belt:['#656474','#504952','#85828e'],
  brick:['#af6350','#824c45','#e8976b'], wafer:['#bc8150','#986039','#f8bf73'],
  tile:['#668995','#405f70','#90b4b7'], dirt:['#ae7554','#714835','#deaa72'],
  stone:['#757b91','#54596d','#adaabe'], checker:['#91635d','#7d504d','#bb897b'],
};
function pavement(key) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  const [base,shadow,light]=profiles[key];
  let n=42;
  const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  function rect(x,y,w,h,color){ c.fillStyle=color;c.fillRect(x,y,w,h); }
  rect(0,0,256,256,shadow);
  const w=key==='wafer'?32:key==='belt'?256:64;
  const h=key==='brick'?32:key==='wood'?128:key==='belt'?16:key==='metal'?128:w;
  if(key!=='dirt' && key!=='sand'){
    for(let j=0;j<256/h;j++) for(let i=-1;i<256/w;i++){
      const x=i*w+((key==='brick'||key==='stone'||key==='wood')&&j%2?w/2:0),y=j*h;
      rect(x+1,y+1,w-2,h-2,base);
      c.globalAlpha=key==='checker' ? ((i+j)%2 ? .52 : .06) : rand()*.17;
      rect(x+1,y+1,w-2,h-2,light);
      c.globalAlpha=.64;
      rect(x+2,y+1,w-5,2,light);rect(x+1,y+2,2,h-5,light);
      if(key==='wafer')rect(x+7,y+7,w-14,h-14,shadow);
      c.globalAlpha=1;
    }
  }else rect(0,0,256,256,base);
  for(let i=0;i<1700;i++){
    c.globalAlpha=.07+rand()*.23;
    rect(rand()*256,rand()*256,1+rand()*(key==='dirt'?5:2),1+rand()*2,rand()<.55?light:shadow);
  }
  c.globalAlpha=1;
  const grad=c.createLinearGradient(0,0,256,0);
  for(const [x,a] of [[0,.5],[.1,.15],[.23,0],[.3,.11],[.42,0],[.58,0],[.7,.11],[.77,0],[.9,.15],[1,.5]])
    grad.addColorStop(x,'rgba(50,24,35,'+a+')');
  rect(0,0,256,256,grad);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map;
}

const finishes={
  ridge:'wafer', eight:'brick', 'breakfast-dash':'wafer', 'sink-spiral':'tile',
  'toaster-alley':'metal', 'stovetop-circuit':'stone', 'checkered-meadow':'checker',
  'watermelon-canyon':'sand', 'ant-hill-expressway':'dirt', 'fountain-plaza':'brick',
  'aisle-4-sprint':'porcelain', 'slushie-freeze':'frost', 'snack-shelf-ascent':'wood',
  'checkout-blitz':'belt', 'lunchbox-loop':'checker',
};

export function surfaceRoad(road,track,low) {
  const key=finishes[track.id];
  if(!key)return;
  if(low){road.material.color.set(profiles[key][0]);return;}
  const positions=road.geometry.attributes.position;
  const uv=[];
  const repeats=Math.round(track.length/track.width);
  for(let i=0;i<positions.count;i++)uv.push(i%2,Math.floor(i/2)*repeats/(positions.count/2-1));
  road.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  road.material.map=pavement(key);
  road.material.color.set(0xffffff);
}

export function buildTerrain(course,track,low,deck,ground) {
  const eight=track.id==='eight';
  ground.scale.set(1.7,1,1.7);
  ground.material.map?.dispose();
  ground.material.map=null;
  ground.material.color.set(eight?0xa4ba60:0x8bb767);
  const {add,quad,flush,batches}=batchGeometry(course);
  const edges=courseEdges(track);
  for(const side of [-1,1]){
    const rim=edges((track.roadEdge+.31)*side);
    for(let i=0;i<rim.length-1;i++){
      const a=rim[i],b=rim[i+1];
      const pt=(p,h)=>[p.x,p.y-h,p.z];
      for(const [top,bottom,color] of [[.02,.29,0xe6a156],[.29,.43,0xffdf98],[.43,.85,0x9a553b]])
        quad(pt(a,top),pt(a,bottom),pt(b,bottom),pt(b,top),color);
    }
  }
  // Leave an open underpass at the two stations which share x and z.
  for(let s=0;s<track.length;s+=6){
    const q=track.at(s);
    if(q.y<.72 || eight && Math.hypot(q.x,q.z)<13) continue;
    for (const sign of [-1,1]){
      const a=track.at(s,sign*3.25);
      add(new T.CylinderGeometry(.58,.87,a.y-.42,8),0xc9834d,a.x,(a.y-.84)/2,a.z);
      add(new T.CylinderGeometry(.86,.68,.33,8),0xf5bd70,a.x,a.y-.9,a.z);
    }
  }
  flush();
  // Keep the side lanes level for drivers bypassing the jump.
  if(!eight) {
    const ramp=(s,x)=>{const p=track.at(s,x);return [p.x,p.y+rampHeight(s,x)+.012,p.z];};
    const lanes=[-2.9,-1.7,-1.52,1.52,1.7,2.9];
    for(let i=0;i<44;i++){
      const s=lip-approach+i/4;
      for(let j=0;j<5;j++){
        const a=lanes[j],b=lanes[j+1];
        quad(ramp(s,a),ramp(s+.25,a),ramp(s+.25,b),ramp(s,b),
          j%2?0xffdc63:j===2?(i%4===0?0x187575:0x24928a):0xd77533);
      }
    }
    for(const s of [lip-5.7,lip-3.8,lip-1.9]){
      const v=(s,x)=>{const p=ramp(s,x);p[1]+=.04;return p;};
      for(const x of [-1.24,1.24])quad(v(s,x),v(s+.72,0),v(s+1.14,0),v(s+.42,x),0xffefa6);
    }
    flush();
  }
  // Three pairs of gold crumbs guide the landing, drift and centre exit.
  if(!eight && !track.pack) for(const [s,span] of [[44,2.25],[track.length*.30,3.7],[track.length*.82,1.8]]) {
    for(const side of [-1,1]) {
      const p=track.at(s,side*span);
      add(new T.OctahedronGeometry(.34),0xffc344,p.x,p.y+.65,p.z);
      add(new T.CylinderGeometry(.26,.26,.018,8),0x835338,p.x,p.y,p.z);
    }
  }
  // Short striped posts give the crest a readable silhouette.
  for(let s=0;s<track.length;s+=5){
    if(track.at(s).y<1.3 || eight && Math.hypot(track.at(s).x,track.at(s).z)<13)continue;
    for(const side of [-1,1]){
      const p=track.at(s,side*(track.roadEdge+.19));
      add(new T.CylinderGeometry(.12,.16,.83,6),0x904832,p.x,p.y+.35,p.z);
      add(new T.CylinderGeometry(.14,.14,.27,6),0xffdf8a,p.x,p.y+.74,p.z);
    }
  }
  let seed=92;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const green=eight?[0x55975e,0x90b85c,0x39886a]:[0x4caa80,0x75b765,0x377b65];
  for(let i=0;i<72;i++) {
    const a=i*2.39996,r=54+random()*22;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const size=4+random()*7;
    if(track.samples.some(p=>(p.x-x)**2+(p.z-z)**2<(size+7)**2))continue;
    add(new T.IcosahedronGeometry(1,low?0:1).scale(size,size*.98,size),i%4?green[i%3]:0xce8757,x,-1,z);
    if(i%4===0)add(new T.IcosahedronGeometry(1,1).scale(.72*size,.5*size,.72*size),0xffedc5,x,.45*size,z);
  }
  for(let i=0;i<165;i++){
    const sign=i%2?1:-1;
    const p=track.at(i*track.length/165,sign*(7.5+random()*5));
    if(track.samples.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<47))continue;
    const size=.5+random()*.8;
    add(new T.CylinderGeometry(1.15,1.15,.025,9).scale(size,1,size),0x4a7657,p.x,-.105,p.z);
    if(i%4===0){
      add(new T.CylinderGeometry(.15,.23,1.85,6),0x935735,p.x,.8,p.z);
      for(let j=0;j<3;j++)add(new T.ConeGeometry((1.22-j*.19)*size,2*size,8),green[j],p.x,1.48+j*.82*size,p.z);
    }else{
      add(new T.DodecahedronGeometry(size,0),green[i%3],p.x,size*.24,p.z);
      if(!low)for(const d of [-.42,0,.42])
        add(new T.IcosahedronGeometry(.22,0),i%3?0xed5260:0xffc249,p.x+d,size*1.1,p.z-.23);
    }
  }
  flush();
  if(!eight)return;
  // Only discard fragments inside the crossing box AND above the lower road.
  // Shared geometry stays intact, including the far skyline and lower kerbs.
  const roof=new T.Plane(new T.Vector3(0,-1,0),50);
  const planes=[roof];
  for(const side of [-1,1]) {
    planes.push(new T.Plane(new T.Vector3(side,0,0),-10),
      new T.Plane(new T.Vector3(0,0,side),-10));
  }
  for(const mesh of [...deck,batches[0]]) {
    mesh.material.clippingPlanes=planes;
    mesh.material.clipIntersection=true;
  }
  return (player,actors,karts)=>{
    const d=Math.hypot(player.x,player.z);
    roof.constant=player.y<2 && d<18 ? 3.2+Math.max(0,d-11)*.7 : 50;
    for(const k of karts){
      const actor=actors[k.id];
      actor.root.visible=actor.shadow.visible=!(k.y>roof.constant && Math.abs(k.x)<10 && Math.abs(k.z)<10);
    }
  };
}

export function alignKart(actor,kart,track,tick,reduced){
  const grade=Math.atan2(track.at(kart.s+.6).y-track.at(kart.s-.6).y,1.2);
  const lift=kart.lift??0;
  const slope=kart.flight ? Math.atan2(kart.flight.velocity-24*(tick-kart.flight.tick)/60,Math.max(10,kart.speed))
    : track.id==='ridge' ? Math.atan2(rampHeight(kart.s+.2,kart.offset)-rampHeight(kart.s-.2,kart.offset),.4) : 0;
  actor.root.rotation.order='YXZ';
  actor.root.rotation.x-=grade+slope;
  actor.root.position.y+=lift;
  if(!reduced && kart.landed && tick-kart.landed<10)
    actor.root.scale.y*=1-.13*Math.sin(Math.PI*(tick-kart.landed)/10);
  actor.shadow.rotation.set(-Math.PI/2-grade,kart.heading,0,'YXZ');
  actor.shadow.position.y+=kart.flight?0:lift;
}

function batchGeometry(course){
  // Vertex shaded batches. No moving light or shadow map.
  const batches=[];
  let verts=[],rgb=[],normals=[];
  function add(g,color,x=0,y=0,z=0,rot=0) {
    const a=g.index?g.toNonIndexed():g;
    a.rotateY(rot);a.translate(x,y,z);
    const p=a.attributes.position,n=a.attributes.normal,c=new T.Color(color);
    for(let i=0;i<p.count;i++){
      const shade=.76+.24*Math.max(0,n.getY(i));
      verts.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));
      rgb.push(c.r*shade,c.g*shade,c.b*shade);
    }
    if(a!==g)a.dispose();g.dispose();
  }
  function flush(){
    if(!verts.length)return;
    const g=new T.BufferGeometry();
    for(const [name,a] of Object.entries({position:verts,color:rgb,normal:normals}))g.setAttribute(name,new T.Float32BufferAttribute(a,3));
    const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95}));
    m.userData.owned=true;course.add(m);batches.push(m);
    verts=[];rgb=[];normals=[];
  }
  function quad(a,b,c,d,color) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.computeVertexNormals();add(g,color);
  }
  return {add,quad,flush,batches};
}

// Background shapes use a separate palette from driving surfaces and hazards.
const district = {
  breakfast:['jar',0xaf3151,0xf7c060], toaster:['bread',0xd68438,0xffde8c],
  sink:['dish',0x52a3a4,0xe1edcd], stove:['dish',0x46445a,0xce8b62],
  picnic:['hill',0x539756,0x9dc855], melon:['mesa',0x438052,0xee6860],
  ant:['mesa',0x9e6039,0xe1ac54], fountain:['hill',0x357657,0x55a97b],
  market:['carton',0x675491,0xf6aa57], checkout:['carton',0x316982,0xffd985],
  shelf:['jar',0xb15045,0xffcb67], freezer:['peak',0x6885ae,0xd9f5ff],
  lunchbox:['hill',0x658e60,0xa2bd6a],
};
export function landscape(course,track,low,ground,verge){
  const [kind,base,cap]=district[track.theme];
  const {add,flush}=batchGeometry(course);
  const size=low?12:24;
  const flip=track.mirror?-1:1;
  ground.scale.set(1.55,1,1.55);
  for(let i=0;i<size;i++){
    if(i && i%(size/3)===0)flush();
    const fraction=(i+.46)/size;
    const side=flip*(i%4===1?-1:1);
    // Smaller edging pieces alternate with the larger skyline props.
    if(!low) for(let j=0;j<3;j++){
      const q=verge(track,track.length*fraction+j*1.55,-side,1.65,.74);
      if(!q)continue;
      const r=.32+.13*((i+j)%3);
      const tint=j===1 ? cap : base;
      if(kind==='hill' || kind==='mesa' || kind==='peak'){
        add(new T.DodecahedronGeometry(r),tint,q.x,r*.32,q.z);
        if(kind==='hill')add(new T.IcosahedronGeometry(.135),j?0xffbc2c:0xfffaf0,q.x,r*1.18,q.z);
      }else{
        add(new T.BoxGeometry(.93,r,.46),tint,q.x,r*.5-.11,q.z,q.angle+Math.PI/2);
        add(new T.BoxGeometry(.95,.12,.48),0xffd79b,q.x,r-.08,q.z,q.angle+Math.PI/2);
      }
    }
    const r=1.85+(i*7%5)*.4;
    const p=verge(track,track.length*fraction,side,r+5+(i*3%7),r*1.5);
    if(!p)continue;
    const {x,z,angle}=p;
    const h=r*(1.4+(i*5%7)*.23);
    const drum=(color,y,r1,r2,height,n=10)=>add(new T.CylinderGeometry(r1,r2,height,n),color,x,y,z);
    const box=(color,y,w,d,height)=>add(new T.BoxGeometry(w,height,d),color,x,y,z,angle);
    drum(0x746052,-.12,r*1.2,r*1.21,.035);
    if(kind==='peak'){
      drum(base,h*.35,r*.31,r,h*.74,7);
      drum(cap,h*.85,.03,r*.34,h*.32,7);
    }else if(kind==='hill'){
      add(new T.IcosahedronGeometry(1,low?0:1).scale(r,r*.83,r),base,x,-.18,z);
      add(new T.IcosahedronGeometry(1,0).scale(.75*r,.56*r,.75*r),cap,x,.34*r,z);
      if(!low)for(let j=-1;j<2;j++)
        add(new T.DodecahedronGeometry(.22),j?0xf5d45b:0xfff3d9,x+j*.54,r*.84,z);
    }else if(kind==='mesa'){
      drum(base,h*.29,r*.75,r,h*.6,8);
      drum(0xffd59a,h*.61,r*.77,r*.78,h*.07,8);
      drum(cap,h*.74,r*.64,r*.76,h*.2,8);
    }else if(kind==='dish'){
      for(let j=0;j<3+i%4;j++)drum(j%2?base:cap,j*.42,r,r*.73,.4);
    }else if(kind==='jar'){
      drum(base,h*.42,r*.72,r*.8,h*.88);
      drum(0xffe7b1,h*.42,r*.77,r*.81,h*.29);
      drum(cap,h*.91,r*.8,r*.8,h*.14);
    }else if(kind==='carton'){
      box(base,h*.5,r*1.4,r,h);
      box(cap,h*.76,r*1.47,r*1.03,h*.26);
      box(0xffedce,h,r*1.4,r*.33,.25);
    }else{
      box(base,h*.27,r*1.55,r,h*.59);
      add(new T.CylinderGeometry(r*.78,r*.78,r,10).rotateX(Math.PI/2),cap,x,h*.52,z,angle);
    }
  }
  flush();
}

// One shared crowd batch. Its position follows the simulation tick so pausing
// freezes the cheer and a restart restores the same baseline.
export function finishStand(course,track,verge) {
  const p=verge(track,9,track.mirror?-1:1,3.2,2.8);
  if(!p)return null;
  const {add,flush,batches}=batchGeometry(course);
  const x=p.x,z=p.z;
  add(new T.CylinderGeometry(2.35,2.55,p.y+.75,12),0x217173,x,(p.y+.49)/2,z);
  add(new T.CylinderGeometry(2.37,2.37,.15,12),0xffda89,x,p.y+.64,z);
  flush();
  for(let i=0;i<8;i++){
    const a=2*Math.PI*i/8,u=x+Math.cos(a)*1.62,v=z+Math.sin(a)*1.62;
    add(new T.SphereGeometry(.38,8,5).scale(1,1.28,1),i%2?0xf5a82c:0xd44849,u,p.y+1.08,v);
    for(const side of [-1,1]){
      const eye=u+side*.13*Math.sin(p.angle),front=v+side*.13*Math.cos(p.angle);
      const toward=track.at(9),dx=toward.x-u,dz=toward.z-v,len=Math.hypot(dx,dz);
      add(new T.IcosahedronGeometry(.065),0x402533,eye+dx*.35/len,p.y+1.2,front+dz*.35/len);
    }
    add(new T.CylinderGeometry(.21,.32,.16,8),i%2?0x218378:0xffecac,u,p.y+1.54,v);
  }
  flush();
  return (race,reduced)=>{
    const k=race.player;
    const cheering=!reduced && k.lap===track.laps-1 && (k.s<23 || k.s>track.length-26);
    batches[1].position.y=cheering ? .28*Math.abs(Math.sin(race.tick*.15)) : 0;
  };
}
