import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { parseGeometryBank } from '../glb.js';
import { ANIMALS, BODIES, CAST, HEADS, HELD, POSES } from '../data/kit.js';
import { PROP_DIMS } from '../data/bakery-hills.js';

const file = await readFile(new URL('../assets/bakery-kit.glb',import.meta.url));
const {bank,document}=parseGeometryBank(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const wanted=new Map();
for(const body of BODIES) for(const pose of POSES) wanted.set(`body/${body}/${pose}`,160);
for(const head of HEADS) wanted.set('head/'+head,40);
for(const object of HELD.slice(1)) wanted.set('held/'+object,30);
for(const character of CAST) for(const pose of ['','/wave','/walk']) wanted.set('cast/'+character.id+pose,1200);
for(const animal of ANIMALS) for(const pose of ['','/walk','/sit']) wanted.set('animal/'+animal+pose,500);
for(const prop of Object.keys(PROP_DIMS)) wanted.set('prop/'+prop,2000);
for(const [name,cap] of wanted) {
  const mesh=bank.get(name);
  assert(mesh,name);
  assert(mesh.index.count/3<=cap,name+' exceeded '+cap+' triangles');
  assert.equal(mesh.getAttribute('oNormal').itemSize,4,name+' outline/mask');
}
for(const node of document.nodes) {
  if (/^(cast|body)\//.test(node.name)) {
    assert.deepEqual(node.children.map(id=>document.nodes[id].name),['Head','HandR','HandL']);
  }
  if (node.name.startsWith('prop/')) assert(node.extras.occluder_height>0,node.name);
}
const audio='assets/audio/';
const media=['find.ogg','find.m4a','harvest-theme.ogg','harvest-theme.m4a'];
const bytes=file.length+(await Promise.all(media.map(name=>stat(new URL('../'+audio+name,import.meta.url))))).reduce((n,item)=>n+item.size,0);
assert(bytes<6_000_000,'Bakery art and audio exceed 6 MB');
console.log(`PASS ${bank.size} meshes, attachment anchors, masks, triangle limits, ${bytes.toLocaleString()} bytes including both audio formats`);
