import {visibility} from "./contact-mesh.js";
// Companion to hero.py. Quantized Y-up vertices preserve the Blender palette
// without a second glTF loader or a network request at placement time.
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";
import { meshes as woodland } from "./woodland-mesh.js";
import { homes } from "./homes-mesh.js";
export const meshes={...woodland,...Object.fromEntries(Object.entries(homes).filter(([,m])=>!m.pivots))};

const cache = new Map();
function decode(count, packet, baked) {
  const sky=baked?atob(baked):null;
  const bytes = Uint8Array.from(atob(packet), c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const xyz = new Float32Array(count * 3), rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const occlusion=sky?.length===count?1-sky.charCodeAt(i)/255:0;
    for (let axis = 0; axis < 3; axis++) {
      xyz[i*3+axis] = view.getInt16(i*9+axis*2,true) / 10000;
      rgb[i*3+axis] = bytes[i*9+6+axis] / 255 * (1-occlusion*(.68+.05*axis));
    }
  }
  const indices = new Uint16Array((bytes.length-count*9)/2);
  for (let i=0; i<indices.length; i++) indices[i] = view.getUint16(count*9+2*i,true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(xyz,3));
  geometry.setAttribute("color",new THREE.BufferAttribute(rgb,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  return geometry;
}

// Model-space brushwork, baked once into the existing shared vertex buffers.
function finishPlant(g,type,k){
  const {position:p,color:c}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);
    if(type==="pine"&&r>.04){
      const wave=Math.cos(8*Math.atan2(z,x)),s=1+.082*wave;
      p.setXYZ(i,x*s,y-r*.075*(wave+1),z*s);
      c.setXYZ(i,c.getX(i)*(1.16+wave*.16),c.getY(i)*(1.12+wave*.17),c.getZ(i));
    }
    if(type==="fern"&&r>.012){
      const curl=Math.max(0,r-(.065+.033*k));
      p.setY(i,y+curl*curl*3.5);
      const gold=.5+.5*Math.sin(94*r+y*13);
      c.setXYZ(i,c.getX(i)*(.8+.72*gold),c.getY(i)*(1.04+.33*gold),c.getZ(i)*.94);
    }
  }
  g.computeVertexNormals();
}
// Scatter folded leaves over the original crowns. A single indexed buffer
// per growth stage keeps every tree in the tray and on the shelf identical.
function foliage(type,k){
  const xyz=[],rgb=[],indices=[],ink=new THREE.Color();
  function brush(x,y,z,a,length,width,rise,colour){
    const start=xyz.length/3;
    ink.set(colour);
    const c=Math.cos(a),s=Math.sin(a);
    for(const [u,v,h,shade] of [[0,0,0,.48],[.4,-1,.12,.83],[.58,0,.36,1.25],[.4,1,.12,.82],[1,0,0,1.12],[.46,0,-.34,.55]]){
      xyz.push(x+c*u*length-s*v*width,y+rise*u+h*width,z+s*u*length+c*v*width);
      rgb.push(ink.r*shade,ink.g*shade,ink.b*shade);
    }
    for(const i of [0,2,1,1,2,4,4,2,3,3,2,0,0,1,5,1,4,5,4,3,5,3,0,5])indices.push(start+i);
  }
  const h=[.106,.264,.356][k];
  if(type==="tree"){
    const r=.065+.025*k,top=2*k+3;
    for(let i=0;i<=top;i++){
      const high=i===top;
      const x=high?0:Math.cos(i*2.4)*.097,z=high?0:-Math.sin(i*2.4)*.083;
      const y=h+(high?.156:.052+.057*Math.sin(i*1.3));
      for(let j=0;j<32;j++){
        const a=j*2.4+i,dy=(j/31-.38)*1.54,d=r*Math.sqrt(1-dy*dy);
        const bright=dy>.45||high;
        const colour=(bright?["#cee852","#91bf2d","#b3d741"]:["#46812a","#80b032","#60942b"])[j%3];
        brush(x+.75*d*Math.cos(a),y+dy*r*(high?.95:.82),z+.74*d*Math.sin(a),a+.43*Math.sin(j),r*.55,r*.21,r*(.36*dy-.1),colour);
      }
    }
  }else if(type==="pine"){
    for(let i=0;i<k+2;i++){
      const r=(.099+.046*k)*(1-i*.15),y=h*.49+i*(.064+.017*k);
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10+i*.75;
        for(const side of [-1,1]){
          brush(r*.51*Math.cos(a),y+.064,r*.51*Math.sin(a),a+side*.19,r*.65,r*.135,-.067+.012*Math.cos(3*a),["#397448","#528d44","#78aa42","#acd34b"][i]);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
function fiddlehead(k){
  const points=[],height=.117+k*.083;
  for(let i=0;i<=8;i++)points.push(new THREE.Vector3(-.018-.047*i/8,height*i/8,.05*i/8));
  for(let i=1;i<=25;i++){
    const a=i*.285,r=.028-.00086*i;
    points.push(new THREE.Vector3(-.093+r*Math.cos(a),height+r*Math.sin(a),.05));
  }
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),34,.005,6,false);
  const colour=new THREE.Color(),tip=new THREE.Color("#dbed5d"),rgb=[];
  for(let i=0;i<g.attributes.position.count;i++){
    colour.set("#478533").lerp(tip,g.attributes.uv.getX(i));
    rgb.push(colour.r,colour.g,colour.b);
  }
  g.deleteAttribute("uv");g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  return g;
}

export function sculpt(type, stage = 1) {
  const model = meshes[type];
  if (!model) return null;
  const key = type + (model.stages === 1 ? "" : stage);
  if (!cache.has(key)) {
    const body = [];
    let glow = null;
    for (const [name,count,data] of model.parts) {
      if (model.stages > 1 && !name.endsWith("_"+(stage+1))) continue;
      if (name.startsWith("glow")) glow = decode(count,data);
      else body.push(decode(count,data,visibility[type]?.[name]));
    }
    if(type==="pine"||type==="fern")for(const g of body)finishPlant(g,type,stage);
    if(type==="pine"||type==="tree")body.push(foliage(type,stage));
    if(type==="fern")body.push(fiddlehead(stage));
    cache.set(key,{body:body.length===1 ? body[0] : mergeGeometries(body),glow});
  }
  return cache.get(key);
}

// Each instance moves independently while sharing immutable mesh buffers.
const joints = new Map();
const coat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,emissive:"#34221e"});
export function residentModel(id) {
  const model=homes[id];
  if(!model?.pivots)return null;
  const group=new THREE.Group();
  group.userData.wings=[];
  for(const [name,n,packet] of model.parts){
    const key=id+"/"+name, pivot=new THREE.Vector3(...model.pivots[name]);
    if(!joints.has(key))joints.set(key,decode(n,packet,visibility[id]?.[name]).translate(-pivot.x,-pivot.y,-pivot.z));
    const joint=new THREE.Mesh(joints.get(key),coat);
    joint.position.copy(pivot);
    joint.name=name;
    group.add(joint);
    if(name==="head")group.userData.head=joint;
    if(["left","right"].includes(name))group.userData.wings.push(joint);
  }
  return group;
}
