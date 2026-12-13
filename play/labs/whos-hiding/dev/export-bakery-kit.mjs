import { errandFor } from "../errands.js";
// Export the Bakery Hills vertex-colour kit as a glTF 2.0 binary.
import { writeFile } from 'node:fs/promises';
import * as kit from '../data/kit.js';
import { PROP_DIMS } from '../data/bakery-hills.js';
import { ALL_PROP_DIMS } from '../fairness.js';
import { PLACES } from '../data/places.js';
import * as mesh from '../kit3d.js';

const document = { asset:{version:'2.0',generator:'SnackPack Bakery Hills mesh kit'}, scene:0, scenes:[{nodes:[]}], nodes:[], meshes:[], accessors:[], bufferViews:[], buffers:[] };
const chunks=[];
let offset=0;
const attributes={POSITION:'position', NORMAL:'normal', COLOR_0:'color', _OUTLINE:'oNormal'};
function accessor(array, components, position) {
  const count=array.length/components;
  const index=array instanceof Uint16Array;
  const item={bufferView:document.bufferViews.length,componentType:index?5123:5126,count,type:index?'SCALAR':'VEC'+components};
  if (position) {
    item.min=Array(3).fill(Infinity);
    item.max=Array(3).fill(-Infinity);
    for(let i=0;i<array.length;i++){
      item.min[i%3]=Math.min(item.min[i%3],array[i]);
      item.max[i%3]=Math.max(item.max[i%3],array[i]);
    }
  }
  chunks.push(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
  document.bufferViews.push({buffer:0,byteOffset:offset,byteLength:array.byteLength,target:index?34963:34962});
  const pad=(4-array.byteLength%4)%4;
  if(pad) chunks.push(Buffer.alloc(pad));
  offset+=array.byteLength+pad;
  return document.accessors.push(item)-1;
}
const anchors={Head:[0,.54,0],HandR:[.22,.32,.04],HandL:[-.2,.32,.04]};
function add(name, geometry, cap, attach=false, extras={}) {
  if (geometry.attributes.position.count/3>cap) throw Error(name+' exceeds '+cap+' triangles');
  const primitive={attributes:{}}, byVertex=new Map(), order=[], indices=[];
  const parts=Object.entries(attributes).map(([semantic,attribute])=>[semantic,geometry.getAttribute(attribute)]);
  for(let i=0;i<geometry.attributes.position.count;i++){
    const values=parts.flatMap(([,entry])=>Array.from(entry.array.subarray(i*entry.itemSize,(i+1)*entry.itemSize)));
    const key=values.join(',');
    if(!byVertex.has(key)) {
      byVertex.set(key,order.length);
      order.push(i);
    }
    indices.push(byVertex.get(key));
  }
  for(const [semantic,value] of parts) {
    const {array,itemSize}=value;
    const compact=Float32Array.from(order.flatMap(i=>Array.from(array.subarray(i*itemSize,(i+1)*itemSize))));
    primitive.attributes[semantic]=accessor(compact,itemSize,semantic==='POSITION');
  }
  primitive.indices=accessor(Uint16Array.from(indices),1,false);
  const index=document.meshes.push({name,primitives:[primitive]})-1;
  const node={name,mesh:index,extras};
  document.scenes[0].nodes.push(document.nodes.push(node)-1);
  if(attach) node.children=Object.entries(anchors).map(([name,translation])=>document.nodes.push({name,translation})-1);
  geometry.dispose();
}
const region=process.argv[2] ? PLACES.find(place=>place.id===process.argv[2]&&!place.free) : null;
if(process.argv[2]&&!region) throw Error('Unknown paid place '+process.argv[2]);
if (region) {
  const host=kit.CAST.find(character=>character.id===region.hostId);
  for (const pose of ['stand','wave','walk']) {
    add(`cast/${host.id}${pose==='stand'?'':'/'+pose}`,mesh.castMesh(host,pose),1200,true);
  }
  const used=new Set([...region.props,...region.gags.map(gag=>gag.prop)].map(prop=>prop[0]));
  for (const type of used) {
    if(Object.hasOwn(PROP_DIMS,type)) continue;
    add('prop/'+type,mesh.propMesh(type),2000,false,{occluder_height:ALL_PROP_DIMS[type][2]});
  }
} else {
  for(const body of kit.BODIES) for(const pose of kit.POSES) add(`body/${body}/${pose}`,mesh.bodyMesh(body,pose),160,true);
  for(const head of kit.HEADS) add('head/'+head,mesh.headMesh(head),40);
  for(const held of kit.HELD.slice(1)) add('held/'+held,mesh.heldMesh(held),30);
  for(const character of kit.CAST.slice(0,6)) {
    for(const pose of ['stand','wave','walk']) {
      const geometry=mesh.castMesh(character,pose);
      add(`cast/${character.id}${pose==='stand'?'':'/'+pose}`,geometry,1200,true);
    }
  }
  for(const species of kit.ANIMALS) for(const pose of ['stand','walk','sit']) {
    add(`animal/${species}${pose==='stand'?'':'/'+pose}`,mesh.animalMesh(species,pose),500);
  }
  for(const object of kit.OBJECTS) add('object/'+object.id,mesh.objectMesh(object.id),500);
  add("scenery/clock",mesh.clockMesh(),800);
  add('golden/',mesh.goldenMesh(),240);
  for(const [prop,dimensions] of Object.entries(PROP_DIMS)) add('prop/'+prop,mesh.propMesh(prop),2000,false,{occluder_height:dimensions[2]});
}
for (const step of errandFor(region??PLACES[0]).steps) add("errand/"+step.name,mesh.errandMesh(step.name),1200);
for(const type of mesh.tourDisplays[(region??PLACES[0]).id]) add('tour/'+type,mesh.tourDisplay(type),1200);
document.buffers.push({byteLength:offset});

const raw=Buffer.from(JSON.stringify(document));
const json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);
const file=Buffer.alloc(28);
file.writeUInt32LE(0x46546c67,0);
file.writeUInt32LE(2,4);
file.writeUInt32LE(file.length+json.length+offset,8);
file.writeUInt32LE(json.length,12);
file.writeUInt32LE(0x4e4f534a,16);
file.writeUInt32LE(offset,20);
file.writeUInt32LE(0x004e4942,24);
const bank=Buffer.concat([file.subarray(0,20),json,file.subarray(20),...chunks]);
await writeFile(new URL('../assets/'+(region?region.id:'bakery')+'-kit.glb',import.meta.url),bank);
console.log(`Exported ${document.meshes.length} meshes (${bank.length} bytes)`);
