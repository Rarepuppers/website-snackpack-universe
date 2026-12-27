// Decorative trim lives outside the pickable groups. Share one instance buffer
// across all rooms, including source/destination changes during dispatch.
import * as THREE from './vendor/three.module.min.js';

// A shallow bevel catches the same warm light as the food. Reuse this
// geometry for every clasp and rivet across board changes.
function roundedBlock() {
  const geometry = new THREE.BoxGeometry(1,1,1,3,3,3);
  const {position,normal} = geometry.attributes;
  const point = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i=0;i<position.count;i++) {
    point.fromBufferAttribute(position,i);
    inner.copy(point).clampScalar(-.36,.36);
    const direction = point.sub(inner).normalize();
    normal.setXYZ(i,direction.x,direction.y,direction.z);
    inner.addScaledVector(direction,.14);
    position.setXYZ(i,inner.x,inner.y,inner.z);
  }
  return geometry;
}

export function tabletop() {
  const cube = roundedBlock();
  const detail = new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({roughness:.84}),64);
  const transform = new THREE.Matrix4();
  const tint = new THREE.Color();
  detail.frustumCulled = false;
  function block(x,z,w,d,y,h,color) {
    transform.makeScale(w,h,d).setPosition(x,y+h/2,z);
    detail.setMatrixAt(detail.count,transform);
    detail.setColorAt(detail.count++,tint.set(color));
  }
  const finish = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.61,side:THREE.DoubleSide});
  let shell;
  return (level,rim,specs,theme)=>{
    shell?.dispose();
    detail.count=0;
    const {container,collection}=level;
    const [w,d]=container.size;
    const palette={bento:'#d76650',bento_small:'#94b584',lunchbox:'#709fac',
      fridge:'#7ab8c9',pantry:'#be7847',crate:'#986043',sidetable:'#b47457'};
    const base=new THREE.Color(collection==='away'?'#328480':collection==='cafe'?'#b75840':
      theme?.vertexColors.remap['#BE5D52'] ?? palette[container.id] ?? '#94b584');
    const dark=base.clone().multiplyScalar(.48);
    const lip=base.clone().lerp(new THREE.Color('#fff4d5'),.47);
    const gold=container.id==='fridge'?'#d9f2ff':'#efb45b';
    const pos=[],colors=[],indices=[];
    function vertex(x,y,z,color) {
      pos.push(x,y,z);
      colors.push(...tint.set(color).toArray());
    }
    function quad(a,b,c,d) { indices.push(a,b,c,a,c,d); }
    // The same rolled edge runs around rectangles, notches and cutouts.
    const profile=[[0,-.06,dark],[0,.4,base],[.018,.455,lip],[.04,.47,lip],
      [.07,.47,gold],[.095,.46,lip],[.12,.43,base],[.12,.15,base],
      [.12,.136,gold],[.12,.11,gold],[.12,.097,dark],[.11,-.046,dark],[.075,-.075,dark]];
    if (container.clipped) {
      // Each edge owns its ending arc. Trim the next edge by the same
      // radius, leaving a continuous lip even around holes like a mug handle.
      const radius=.17, steps=4;
      for (const {at:[x,,z],angle,joins} of specs) {
        if (!joins) continue;
        const [start,end]=joins;
        const c=Math.cos(angle),s=Math.sin(angle);
        const path=[[start?radius:0,0,0,1],[end?1-radius:1,0,0,1]];
        if (end) for (let k=1;k<=steps;k++) {
          const a=k*Math.PI/(2*steps), u=Math.sin(a),v=Math.cos(a);
          path.push([1-radius+radius*u,end*radius*(v-1),end*u,v]);
        }
        for (const [i,[out,y,color]] of profile.entries()) {
          for (const [j,[along,across,nx,nz]] of path.entries()) {
            const t=along+out*nx, b=across+out*nz;
            vertex(x+c*t-s*b,y,z-s*t-c*b,color);
            const p=pos.length/3-1;
            if (i && j) quad(p-path.length-1,p-path.length,p,p-1);
          }
        }
      }
    } else if (!container.zones) {
      const radius=.13, steps=6, stride=4*(steps+1);
      for(const [i,[out,y,color]] of profile.entries()) {
        for(let j=0;j<stride;j++) {
          const k=Math.floor(j/(steps+1)), a=(k+(j%(steps+1))/steps)*Math.PI/2;
          vertex((k===0||k===3?w-radius:radius)+(radius+out)*Math.cos(a),y,
            (k<2?d-radius:radius)+(radius+out)*Math.sin(a),color);
          const u=i*stride+j, v=i*stride+(j+1)%stride;
          if(i) quad(u-stride,v-stride,v,u);
        }
      }
      if(collection!=='away') {
        const handle=container.id==='fridge'||container.id==='pantry';
        const width=handle?1.38:.54;
        block(w/2,d+.14,width+.08,.095,.07,.34,dark);
        block(w/2,d+.205,width,.08,.12,.26,gold);
        block(w/2,d+.25,width-.1,.045,.23,.085,'#ffe2a0');
        for(const x of [-1,1]) block(w/2+x*(width/2-.07),d+.28,.05,.025,.16,.047,'#915122');
      }
    } else {
      // Separately coloured crate bays retain their own walls.
      for(const {at:[x,,z],angle,rim:edge,fallback} of specs) {
        if(!edge||!fallback) continue;
        const c=Math.cos(angle),s=Math.sin(angle);
        const i=pos.length/3;
        for(const [off,y,color] of [[0,.48,lip],[.018,.506,lip],[.055,.506,gold],[.082,.48,dark],[.082,.39,base]]) {
          for(const t of [0,1]) vertex(x+c*t-s*off,y,z-s*t-c*off,color);
          const n=pos.length/3;
          if(n>i+2) quad(n-4,n-3,n-1,n-2);
        }
      }
    }
    shell=new THREE.BufferGeometry();
    shell.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    shell.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    shell.setIndex(indices);
    shell.computeVertexNormals();
    rim.add(new THREE.Mesh(shell,finish));
    if(detail.count) {
      detail.instanceMatrix.needsUpdate=detail.instanceColor.needsUpdate=true;
      rim.add(detail);
    }
  };
}

// A single baked layer per view. Panning and dragging never repaint the canvas.
export function backdrop(state,camera,w,h,compact,theme) {
  const {level,size:[cols,rows]}=state;
  const room=level.id==='learn-12'?'big':['big','cafe','away'].includes(level.collection)?level.collection:['','morning','kitchen','depot'][level.world];
  const palettes={
    morning:['#dfb57e','#efd1a4','#dba773'], cafe:['#966348','#e7c6a9','#c89266'],
    kitchen:['#accdca','#ded9c3','#dfbc84'], depot:['#be916b','#ab7957','#66827e'],
    away:['#bd8159','#ba8a70','#e5cfa4'], big:['#ccaa83','#74988a','#bea081']
  };
  let seed=0;
  for(const ch of level.date||level.id) seed=(seed*31+ch.charCodeAt(0))>>>0;
  const pick=seed%3, right=seed%2;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const canvas=document.createElement('canvas');
  const scale=Math.min(compact?1:1.65,1024/Math.max(w,h));
  canvas.width=Math.ceil(w*scale);
  canvas.height=Math.ceil(h*scale);
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  function gradient(x,y,a,b) {
    const g=ctx.createLinearGradient(0,0,x,y);
    g.addColorStop(0,a);
    g.addColorStop(1,b);
    return g;
  }
  function rect(x,y,a,b,color,r=0) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.roundRect(x,y,a,b,r);
    ctx.fill();
  }
  function oval(x,y,a,b,color,angle=0) {
    ctx.beginPath();
    ctx.ellipse(x,y,a,b,angle,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function shade(blur) {
    ctx.shadowColor='#48271e65';
    ctx.shadowBlur=blur*scale;
    ctx.shadowOffsetY=blur*scale*.63;
  }
  const color=theme?.vertexColors.remap['#E2BF8F'] ?? (palettes[room]||palettes.morning)[pick];
  rect(0,0,w,h,color);
  const stone=(room==='kitchen'&&pick!==2)||(room==='cafe'&&pick===1);
  const felt=(room==='big'&&pick===1)||(room==='depot'&&pick===2);
  if(stone||felt) {
    for(let i=0;i<(compact?180:900);i++) {
      const r=random()*(felt?.9:2.4);
      oval(random()*w,random()*h,r,r*.64,i%2?'#fffde83b':'#3b26181b',random()*4);
    }
    if(felt) {
      ctx.strokeStyle='#fff5cf77';
      ctx.setLineDash([4,4]);
      ctx.strokeRect(8,8,w-16,h-16);
    }
  } else {
    ctx.save();
    ctx.translate(w/2,h/2);
    ctx.rotate(right?.12:-.15);
    const span=Math.hypot(w,h);
    for(let y=-span/2;y<span/2;y+=pick===1?51:83) {
      rect(-span/2,y,span,1.5,'#71411e30');
      rect(-span/2,y+1.5,span,1,'#fff4cc51');
      for(let k=0;k<(compact?8:32);k++) {
        const x=(random()-.7)*span, v=y+random()*(pick===1?47:78);
        ctx.beginPath();
        ctx.moveTo(x,v);
        ctx.bezierCurveTo(x+54,v-5,x+101,v+4,x+180,v);
        ctx.lineWidth=.45+random()*1.9;
        ctx.strokeStyle=k%2?'#67341610':'#ffedc825';
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if(pick===2 && ['morning','away','cafe'].includes(room)) {
    ctx.save();
    ctx.translate(right?w:0,0);
    ctx.rotate(right?-.14:.14);
    const x=-w*.32;
    shade(5);
    rect(x,-w,-2*x,h+2*w,'#efe1bf');
    shade(0);
    ctx.fillStyle=room==='away'?'#47847c38':'#b4403531';
    for(let i=x;i<-x-7;i+=room==='cafe'?3:19) ctx.fillRect(i,-w,room==='cafe'?.45:7,h+2*w);
    if(room!=='cafe') for(let i=-w;i<h+w;i+=19) ctx.fillRect(x,i,-2*x,7);
    for(const i of [x+5,-x-6]) rect(i,-w,1,h+2*w,'#ae785b');
    ctx.restore();
  }
  rect(0,0,w,h,gradient(w,h,'#fff4cb3d','#4c261826'));
  const point=(x,y,z)=>{
    const p=new THREE.Vector3(x,y,z).project(camera);
    return [(1+p.x)*w/2,(1-p.y)*h/2];
  };
  const outline=[[-.17,-.17],[cols+.17,-.17],[cols+.17,rows+.17],[-.17,rows+.17]];
  const bounds=outline.flatMap(([x,z])=>[point(x,.55,z),point(x,-.1,z)]);
  if(camera.zoom===1) {
    ctx.beginPath();
    function path(points) {
      points.forEach(([x,z],i)=>ctx[i?'lineTo':'moveTo'](...point(x,-.08,z)));
      ctx.closePath();
    }
    if(level.container.clipped) {
      for(let x=0;x<cols;x++) for(let z=0;z<rows;z++) {
        if(!state.blocked.some(([a,b])=>a===x&&b===z)) path([[x,z],[x+1,z],[x+1,z+1],[x,z+1]]);
      }
    } else {
      // Tuck the contact edge underneath the moulding. A square outline
      // protrudes at all four corners when the box sits at an angle.
      const inset=.13, radius=.19;
      for (let corner=0;corner<4;corner++) {
        const cx=corner===0||corner===3 ? cols-inset : inset;
        const cz=corner<2 ? rows-inset : inset;
        for (let i=0;i<=4;i++) {
          const angle=(corner+i/4)*Math.PI/2;
          ctx[!corner&&!i?'moveTo':'lineTo'](...point(cx+radius*Math.cos(angle),-.08,cz+radius*Math.sin(angle)));
        }
      }
      ctx.closePath();
    }
    shade(12);
    ctx.shadowColor='#42221394';
    ctx.fillStyle='#512a1ab5';
    ctx.fill();
    shade(0);
  }
  if(!compact && room!=='big' && camera.zoom===1) {
    // Reject a corner unless a separating line leaves 16px clear of the entire box.
    for(const x of [right?w-58:58,right?58:w-58]) {
      const y=55;
      const safe=Array.from({length:16},(_,i)=>i*Math.PI/8).some(a=>
        bounds.every(([u,v])=>(u-x)*Math.cos(a)+(v-y)*Math.sin(a)>62));
      if(!safe||w<250||h<220) continue;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(right?.24:-.22);
      ctx.scale(.88,.78);
      const cream='#fff1cc',tea='#996039',teal='#477f79';
      shade(5);
      if(room==='depot'||room==='away'||(room==='kitchen'&&pick===1)||(room==='cafe'&&pick===1)) {
        rect(-33,-35,63,73,room==='cafe'?'#d69961':cream,4);
        shade(0);
        rect(-26,-24,48,8,room==='away'?'#ca6849':teal,2);
        for(let j=0;j<5;j++) rect(-25,-8+j*8,j%2?25:38,2,'#ad9575');
        if(room==='away') {
          for(let i=0;i<11;i++) rect(-23+i*4,20,i%3?1:3,11,tea);
        } else if(room==='depot') {
          rect(-13,-40,24,12,'#626763',3);
          rect(3,21,37,9,'#d79339');
          oval(20,18,21,20,'#b17435');
          oval(20,14,21,19,'#f4bf59');
          oval(20,14,12,11,cream);
          oval(20,16,10,9,tea);
        } else if(room==='cafe') {
          for(const dx of [0,8]) {
            rect(12+dx,-24,4,53,'#806c5b',2);
            oval(14+dx,25,5,10,'#dbd2bb');
          }
        } else rect(-13,-40,26,12,'#dfb559cc');
      } else if(room==='kitchen'||(room!=='cafe'&&pick!==2)) {
        rect(-37,-29,74,62,teal,5);
        shade(0);
        for(const i of [-32,-28,25,29]) rect(i,-27,1.5,58,cream);
        if(room==='kitchen') {
          for(const [x,y,c] of [[-15,-5,'#a43f43'],[14,9,'#cd792e']]) {
            rect(x-14,y-13,28,33,c,8);
            rect(x-11,y-1,22,13,cream,3);
            oval(x,y+6,5,4,c);
            oval(x,y-11,15,10,'#97754b');
            oval(x,y-14,15,10,'#eed193');
          }
        } else if(pick===1) {
          rect(-25,-22,50,47,'#553829',4);
          for(let j=-20;j<23;j+=6) rect(j,-21,1,44,'#eac095');
          for(const [a,b] of [[-10,-8],[10,7],[-10,11]]) {
            oval(a,b,12,11,'#a45327');
            oval(a,b-3,12,10,'#eb9940');
            for(const i of [-4,2]) oval(a+i,b-5,1.5,6,cream,.45);
          }
        }
      } else {
        for(const [dy,r,c] of [[4,40,'#ae7044'],[0,40,cream],[-1,33,'#e7c993'],[-1,31,'#fff7de']]) {
          oval(0,dy,r,r,c);
          shade(0);
        }
        if(room==='cafe') {
          oval(29,0,14,10,teal);
          oval(29,0,9,5,cream);
          oval(0,0,27,27,teal);
          oval(0,-4,26,26,cream);
          oval(0,-4,23,23,tea);
          oval(0,-4,20,20,'#c58249');
          for(const i of [-1,1]) oval(i*5,-5,7,13,cream,i*.55);
        } else {
          rect(-3,-17,6,58,tea,3);
          for(let i=-20;i<4;i+=5) rect(-12,i,24,5,i%2?'#dc892d':'#f3b74e',2);
        }
      }
      ctx.restore();
      break;
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  return texture;
}
