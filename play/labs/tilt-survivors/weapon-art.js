// Small original canvas decals, baked once per renderer. Units are hundredths
// of the sprite radius. No per-frame canvas uploads or simulation randomness.
import * as THREE from "./vendor/three.module.min.js";

const tau = Math.PI * 2, cocoa = "#572716", cream = "#fff4bf";
export function paint(draw, size = 128, height = size) {
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = height;
  const c = canvas.getContext("2d");
  c.translate(size / 2, height / 2);
  c.scale(size / 200, height / 200);
  c.lineCap = c.lineJoin = "round";
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
export function dot(c,x,y,r,fill) {
  c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle = fill; c.fill();
}
export function line(c,stroke,width) {
  c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
}
export function arc(c,r,start,end,color,width) {
  c.beginPath(); c.arc(0,0,r,start,end); line(c,color,width);
}
export function star(c,x,y,r,fill) {
  c.beginPath();
  for (let i=0;i<8;i++) {
    const a=i*tau/8, d=i%2?r*0.3:r;
    c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
  }
  c.closePath(); c.fillStyle=fill; c.fill();
}
function frost(split) {
  return paint(c=>{
    for(let i=0;i<6;i++) {
      c.rotate(tau/6);
      if(split && (i===1 || i===4)) continue;
      c.beginPath(); c.moveTo(-48,-83); c.lineTo(48,-83);
      c.lineTo(30,-52); c.lineTo(-30,-52); c.closePath();
      c.fillStyle=i%2?"#63ddff":"#c4ffff"; c.fill();
      line(c,"#135984",7);
      c.beginPath(); c.moveTo(-38,-76); c.lineTo(30,-76); line(c,"white",9);
    }
    star(c,44,-58,24,"white");
  });
}
export function weaponArt() {
  return {
    order:[1,2,3,4].map(n=>paint(c=>{
      dot(c,0,0,92,n===1?"#53253a":"#fff6de");
      line(c,n===1?"#fff6de":"#53253a",11);
      c.fillStyle=n===1?"white":"#53253a";
      c.font="bold 138px sans-serif"; c.textAlign="center"; c.fillText(String(n),0,48);
    })),
    push:wave(9,"#cd7823",cream,4),
    puff:paint(c=>{
      for(let i=0;i<24;i++) {
        c.rotate(tau/24); dot(c,0,92,6,"#fc6031"); line(c,cocoa,2);
      }
    }),
    music:paint(c=>{
      arc(c,86,0,tau,"#bf325a",9); arc(c,86,0,tau,"#ffd7de",4);
      c.font="bold 45px sans-serif"; c.fillStyle="#90204c";
      for(let i=0;i<4;i++) { c.rotate(Math.PI/2); c.fillText("♪",-13,-59); }
    },256),
    orbit:paint(c=>{
      arc(c,90,0,0.42,"#bb6732",8); arc(c,90,0,0.42,cream,4);
    },192),
    syrup:paint(c=>{
      dot(c,0,0,94,"#cd5e0db0"); arc(c,68,3.6,5.1,"#ffe486",14);
    }),
    button:paint(c=>{
      dot(c,0,0,90,"#ffbd2c"); line(c,cocoa,14);
      c.setLineDash([19,14]); arc(c,66,0,tau,cream,9); c.setLineDash([]);
      for(const x of [-22,22]) for(const y of [-22,22]) dot(c,x,y,12,cocoa);
      c.beginPath(); c.moveTo(-22,-22); c.lineTo(22,22); c.moveTo(-22,22); c.lineTo(22,-22);
      line(c,"#963a19",9);
    }),
    waffle:paint(c=>{
      dot(c,0,0,88,"#ffc357"); line(c,cocoa,10);
      for(let i=0;i<2;i++) {
        c.rotate(Math.PI/2);
        for(const x of [-41,0,41]) {
          c.beginPath(); c.moveTo(x,-60); c.lineTo(x,60); line(c,"#c27122",12);
        }
      }
    }),
    beat:paint(c=>{ dot(c,0,0,80,"#ff80aa"); line(c,"#611731",25); }),
    empty:paint(c=>{ dot(c,0,0,80,"#ffeedf"); line(c,"#611731",25); }),
    bubble:paint(c=>{ dot(c,0,0,56,"#ffffffbd"); line(c,"#227594",9); dot(c,-19,-20,16,"white"); }),
    soda:spray(false), float:spray(true), kernel:paint(popcorn),
    chili:wave(18,"#d7390c","#ffe565",2.7),
    fire:paint(c=>{
      dot(c,0,0,95,"#fe7c1477"); arc(c,95,0,tau,"#c64b0d",5);
      for(let i=0;i<27;i++) {
        c.rotate(2.4);
        dot(c,0,Math.sqrt(i)*16,4,"#ffe765"); line(c,"#ec5d11",3);
      }
    }),
    streak:paint(c=>shape(c,"M-98 0L85 -35V35Z",cream,"#c06a1d",7)),
    drip:paint(c=>shape(c,"M0 -85Q110 28 43 67Q0 99 -43 67Q-110 28 0 -85Z","#ffad19",cocoa,18)),
    ice:frost(false), thaw:frost(true),
    brackets:paint(c=>{
      for(let i=0;i<2;i++) {
        c.rotate(Math.PI);
        c.beginPath(); c.moveTo(63,-31); c.lineTo(81,-31);
        c.lineTo(81,31); c.lineTo(63,31); line(c,cocoa,20); line(c,"white",10);
      }
    }),
    glint:paint(c=>star(c,0,0,99,cream)),
    sugar:paint(c=>{
      arc(c,67,0.2,3.6,"#982364",27); arc(c,67,0.2,3.6,"#ff9cd6",15);
      star(c,53,-40,34,"#fff4ff");
    }),
    espresso:paint(c=>{
      const grad=c.createRadialGradient(0,0,4,0,0,96);
      grad.addColorStop(0,"#280e20"); grad.addColorStop(0.55,"#572311");
      grad.addColorStop(0.8,"#cc5612"); grad.addColorStop(1,"#ffbe38");
      dot(c,0,0,94,grad); line(c,"#8a390d",6);
      arc(c,75,3.6,4.95,cream,13); arc(c,72,5.17,5.27,cream,10);
    }),
    pull:paint(c=>{
      for(let i=0;i<20;i++) {
        c.rotate(tau/20);
        c.beginPath(); c.moveTo(-1.9,-99); c.lineTo(0,-95); c.lineTo(1.9,-99);
        line(c,"#994509",1.4);
      }
    },384),
    collapse:paint(c=>{
      arc(c,97,0,tau,cocoa,5); arc(c,97,0,tau,cream,2.6);
    },256),
    ribbons:paint(c=>{
      for(let arm=0;arm<2;arm++) {
        c.rotate(Math.PI);
        for(const [offset,width,color] of [[0,6,"#a5470f"],[0,4.6,"#fa921d"],[-1,1.1,cream]]) {
          c.beginPath();
          for(const side of [-1,1]) for(let j=0;j<=140;j++) {
            const u=side<0?j/140:1-j/140, a=7*u;
            const r=6+89*u*u+(offset+side*width)*Math.sin(Math.PI*u);
            c.lineTo(r*Math.cos(a),r*Math.sin(a));
          }
          c.fillStyle=color; c.fill();
        }
      }
    },512)
  };
}

// Shared stamp geometry. Batches submit only occupied instances.
const quad = new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
export function stamp(parent,map,capacity=0,order=0) {
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const mesh=capacity?new THREE.InstancedMesh(quad,mat,capacity):new THREE.Mesh(quad,mat);
  if(capacity) { mesh.count=0; mesh.frustumCulled=false; }
  mesh.renderOrder=order;
  mesh.visible=false;
  parent.add(mesh);
  return mesh;
}
const tmp=new THREE.Object3D();
export function mark(mesh,x,y,z,r,angle=0,length=r) {
  if(mesh.count>=mesh.instanceMatrix.count) return;
  tmp.position.set(x,y,z); tmp.rotation.set(0,angle,0); tmp.scale.set(length,1,r);
  tmp.updateMatrix(); mesh.setMatrixAt(mesh.count++,tmp.matrix);
  if(!mesh.visible) { mesh.visible=true; mesh.instanceMatrix.needsUpdate=true; }
}

export function shape(c,path,fill,outline=cocoa,width=8) {
  const p=new Path2D(path);
  c.fillStyle=fill; c.fill(p);
  c.strokeStyle=outline; c.lineWidth=width; c.stroke(p);
}
function popcorn(c) {
  shape(c,"M-52 50Q-111 0 -57 -29Q-28 -106 19 -62Q82 -71 71 -12Q112 44 38 51Q-1 96 -52 50Z","#ffcf61",cocoa,19);
  dot(c,-44,5,28,"#fff"); dot(c,-10,-28,37,"#fff"); dot(c,36,-12,29,"#fff");
  dot(c,4,16,34,"#fff5d0");
}
const foods = {
  chili(c) {
    shape(c,"M-61 -28C-42 -69 16 -74 23 -29Q30 39 -83 74Q-22 16 -61 -28Z","#f2371e");
    shape(c,"M-63 -30Q-58 -73 -13 -64L7 -89L20 -78L5 -58Q29 -46 24 -15L0 -34L-14 -20L-25 -41Z","#65ad32");
    c.beginPath(); c.moveTo(-31,-17); c.quadraticCurveTo(-19,-3,-29,19); line(c,"#ffac58",10);
  },
  soda(c) {
    c.rotate(0.36);
    shape(c,"M-44 -52L-37 -68H37L44 -52V52L34 71H-34L-44 52Z","#14b0d5","#124664",10);
    shape(c,"M-40 -63H40V-45H-40ZM-37 49H37V64H-37Z","white","#174761",5);
    shape(c,"M3 -33L-23 6H-4L-9 35L25 -6H5Z",cream,"#145a73",4);
    for(const [x,y,r] of [[-66,-14,12],[-76,-47,7],[64,18,10]]) { dot(c,x,y,r,"white"); line(c,"#126494",5); }
  },
  popcorn(c) {
    shape(c,"M-61 -15H61L45 78H-45Z","#e94926");
    shape(c,"M-36 -12L-26 72H-8L-13 -12ZM13 -12L8 72H26L36 -12Z","white","white",1);
    for(const [x,y] of [[-44,-26],[39,-30],[-5,-53],[0,-14]]) {
      c.save(); c.translate(x,y); c.scale(0.49,0.49); popcorn(c); c.restore();
    }
  },
  vortex(c) {
    dot(c,0,0,83,cocoa);
    for(const [ink,w] of [["#ec7f13",27],["#ffe495",10]]) {
      c.beginPath();
      for(let i=0;i<120;i++) c.lineTo((72-i*0.49)*Math.cos(i/12),(72-i*0.49)*Math.sin(i/12));
      line(c,ink,w);
    }
    dot(c,0,0,17,"#341523");
  },
  freeze(c) {
    for(let i=0;i<2;i++) {
      c.save(); c.translate(i?28:-28,i?22:-21); c.rotate(i?0.35:-0.24);
      shape(c,"M-43 -24L-20 -46H44V20L16 45H-43Z","#4ebaff","#134f7b",9);
      shape(c,"M-41 -23H16L42 -44H-19Z","white","#165378",4);
      shape(c,"M-38 -19H13V40H-38Z","#96faff","#165378",4);
      star(c,-18,4,17,"white"); c.restore();
    }
  },
  shock(c) {
    c.beginPath();
    for(let j=0;j<16;j++) {
      const r=j%2?41:90;
      c.lineTo(r*Math.cos(j*tau/16),r*Math.sin(j*tau/16));
    }
    c.closePath(); c.fillStyle="#ff6925"; c.fill(); line(c,cocoa,8);
    star(c,0,0,57,cream); dot(c,0,0,21,"white");
  },
  glaze(c) {
    arc(c,54,0,tau,cocoa,70); arc(c,54,0,tau,"#f49a0d",55);
    arc(c,55,3,6.6,"#ffdf39",46);
    shape(c,"M25 51Q39 101 55 63L57 32","#ffdf39","#ffdf39",5);
    star(c,-40,-38,38,"white");
  }
};
const snacks={}, icons={};
export function snackMap(kind) {
  return snacks[kind] ||= paint(foods[kind]);
}
export function snackIcon(kind) {
  return Object.prototype.hasOwnProperty.call(foods,kind) ? (icons[kind] ||= snackMap(kind).image.toDataURL()) : null;
}
function spray(float) {
  return paint(c=>{
    const edge=float?"#95420c":"#1174ad";
    shape(c,"M-100 -55Q-65 -94 -45 -64T0 -70T44 -70Q99 -105 98 0Q99 102 48 73T-10 72T-66 66L-100 52Z",float?"#ffaa47":"#54dafa",edge,5);
    shape(c,"M-100 -38Q-40 -4 -3 -30T75 -23Q102 0 71 29Q36 8 -1 27T-100 9Z",float?cream:"#e3ffff","white",3);
    for(let i=0;i<12;i++) dot(c,i*15-85,i%2?50:-55,3,"white");
  },384,80);
}
function wave(n,color,accent,depth) {
  return paint(c=>{
    c.beginPath();
    for(let j=0;j<=360;j++) {
      const a=j*tau/360,r=94-depth*(1+Math.cos(n*a));
      c.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    line(c,color,10); line(c,accent,4);
  },256);
}
