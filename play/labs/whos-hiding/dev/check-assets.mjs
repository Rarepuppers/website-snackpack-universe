import { tourDisplays } from '../kit3d.js';
import { errandFor } from '../errands.js';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { parseGeometryBank } from '../glb.js';
import { ANIMALS, BODIES, CAST, HEADS, HELD, POSES } from '../data/kit.js';
import { PLACES } from '../data/places.js';
import { ALL_PROP_DIMS } from '../fairness.js';
import { PROP_DIMS } from '../data/bakery-hills.js';

const file = await readFile(new URL('../assets/bakery-kit.glb',import.meta.url));
const {bank,document}=parseGeometryBank(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const wanted=new Map();
for(const body of BODIES) for(const pose of POSES) wanted.set(`body/${body}/${pose}`,160);
for(const head of HEADS) wanted.set('head/'+head,40);
for(const object of HELD.slice(1)) wanted.set('held/'+object,30);
for(const character of CAST.slice(0,6)) for(const pose of ['','/wave','/walk']) wanted.set('cast/'+character.id+pose,1200);
for(const animal of ANIMALS) for(const pose of ['','/walk','/sit']) wanted.set('animal/'+animal+pose,500);
for(const prop of Object.keys(PROP_DIMS)) wanted.set('prop/'+prop,2000);
wanted.set('scenery/clock',800);
for(const type of tourDisplays[PLACES[0].id]) wanted.set('tour/'+type,1200);
for(const {name} of errandFor(PLACES[0]).steps) wanted.set('errand/'+name,1200);
for(const [name,cap] of wanted) {
  const mesh=bank.get(name);
  assert(mesh,name);
  assert(mesh.index.count/3<=cap,name+' exceeded '+cap+' triangles');
  assert.equal(mesh.getAttribute('oNormal').itemSize,4,name+' outline/mask');
}
// Different species and poses must remain distinct in the exported bank.
const positions = key => bank.get(key).getAttribute('position').array;
for (const pose of ['','/walk','/sit']) {
  for (const [a,b] of [['cat','puppy'],['hen','goose']]) {
    assert.notDeepEqual(positions('animal/'+a+pose),positions('animal/'+b+pose),a+' and '+b+' share a model');
  }
}
for (const body of BODIES) {
  assert.notDeepEqual(positions('body/'+body+'/carry'),positions('body/'+body+'/point'),body+' point and carry');
}
for(const node of document.nodes) {
  if (/^(cast|body)\//.test(node.name)) {
    assert.deepEqual(node.children.map(id=>document.nodes[id].name),['Head','HandR','HandL']);
  }
  if (node.name.startsWith('prop/')) assert(node.extras.occluder_height>0,node.name);
}
const audio='assets/audio/';
const media=['find.ogg','find.m4a','harvest-theme.ogg','harvest-theme.m4a','apple-cart-waltz.ogg','apple-cart-waltz.m4a'];
const alternates=['market-morning','orchard-stroll'].flatMap(track=>['ogg','m4a'].map(ext=>track+'.'+ext));
const alternateBytes=(await Promise.all(alternates.map(name=>stat(new URL('../'+audio+name,import.meta.url))))).reduce((n,file)=>n+file.size,0);
assert(alternateBytes<=2.5*1024**2,'Alternate tracks exceed the compressed audio budget');
console.log(`PASS two alternate tracks in both formats, ${alternateBytes.toLocaleString()} bytes`);
const bytes=file.length+(await Promise.all(media.map(name=>stat(new URL('../'+audio+name,import.meta.url))))).reduce((n,item)=>n+item.size,0);
assert(bytes<6_000_000,'Bakery art and audio exceed 6 MB');
console.log(`PASS ${bank.size} meshes, attachment anchors, masks, triangle limits, ${bytes.toLocaleString()} bytes including both audio formats`);

for(const place of PLACES.filter(place=>!place.free)) {
  const file=await readFile(new URL('../assets/'+place.id+'-kit.glb',import.meta.url));
  const {bank:regional,document:json}=parseGeometryBank(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  const expected=new Set([...place.props,...place.gags.map(gag=>gag.prop)].map(([type])=>'prop/'+type));
  for(const pose of ['','/wave','/walk']) expected.add('cast/'+place.hostId+pose);
  for(const {name} of errandFor(place).steps) expected.add('errand/'+name);
  for(const type of tourDisplays[place.id]) expected.add('tour/'+type);
  for(const name of expected) {
    const mesh=regional.get(name)??bank.get(name);
    assert(mesh,place.id+' missing '+name);
    assert(mesh.index.count/3<=(name.startsWith('prop/')?2000:1200),name);
  }
  for(const node of json.nodes) {
    if(node.name.startsWith('prop/')) {
      const declared=ALL_PROP_DIMS[node.name.slice(5)], mesh=regional.get(node.name);
      assert.equal(node.extras.occluder_height,declared[2]);
      mesh.computeBoundingBox();
      const {min,max}=mesh.boundingBox;
      const span=[2*Math.max(Math.abs(min.x),Math.abs(max.x)),2*Math.max(Math.abs(min.z),Math.abs(max.z)),max.y];
      assert(span.every((value,axis)=>value<=declared[axis]+.001),node.name+' exceeds declared dimensions');
    }
    if(node.name.startsWith('cast/')) assert.deepEqual(node.children.map(id=>json.nodes[id].name),['Head','HandR','HandL']);
  }
  const audioBytes=(await Promise.all(['ogg','m4a'].map(ext=>stat(new URL('../assets/audio/'+place.theme+'.'+ext,import.meta.url))))).reduce((n,info)=>n+info.size,0);
  assert(bytes+file.length+audioBytes<6_000_000,place.id+' payload exceeds 6 MB');
  console.log('PASS',place.name,regional.size,'regional meshes',file.length,'GLB bytes');
}
