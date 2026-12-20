// Small original canvas decals, baked once per renderer. Units are hundredths
// of the sprite radius. No per-frame canvas uploads or simulation randomness.
import * as THREE from "./vendor/three.module.min.js";

const tau = Math.PI * 2, cocoa = "#572716", cream = "#fff4bf";
function paint(draw, size = 128, height = size) {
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
function dot(c,x,y,r,fill) {
  c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle = fill; c.fill();
}
function line(c,stroke,width) {
  c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
}
function arc(c,r,start,end,color,width) {
  c.beginPath(); c.arc(0,0,r,start,end); line(c,color,width);
}
function star(c,x,y,r,fill) {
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
