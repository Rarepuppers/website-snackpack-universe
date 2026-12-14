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
