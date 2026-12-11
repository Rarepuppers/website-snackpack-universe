import { BufferAttribute, BufferGeometry } from './vendor/three.module.min.js';

const attributeNames = { POSITION:'position', NORMAL:'normal', COLOR_0:'color', _OUTLINE:'oNormal' };

export function parseGeometryBank(buffer) {
  const chunks = new DataView(buffer);
  if (chunks.getUint32(0,true)!==0x46546c67 || chunks.getUint32(4,true)!==2) {
    throw new Error('Bakery Hills geometry is not a glTF 2.0 binary');
  }
  const jsonLength=chunks.getUint32(12,true);
  const document=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
  const binaryStart=28+jsonLength;
  const bank=new Map();
  for (const { name, primitives } of document.meshes) {
    const geometry = new BufferGeometry();
    for (const [semantic,index] of Object.entries(primitives[0].attributes)) {
      const accessor=document.accessors[index], array=document.bufferViews[accessor.bufferView];
      const components=Number(accessor.type.at(-1));
      const values=new Float32Array(buffer,binaryStart+array.byteOffset,accessor.count*components);
      geometry.setAttribute(attributeNames[semantic],new BufferAttribute(values,components));
    }
    const index=document.accessors[primitives[0].indices];
    const indexSlice=document.bufferViews[index.bufferView];
    geometry.setIndex(new BufferAttribute(new Uint16Array(buffer,binaryStart+indexSlice.byteOffset,index.count),1));
    bank.set(name,geometry);
  }
  return {bank,document};
}

export async function loadGeometryBank(name='bakery') {
  const response=await fetch(new URL(`./assets/${name}-kit.glb`,import.meta.url));
  if (!response.ok) throw new Error('Could not load the place model kit');
  return parseGeometryBank(await response.arrayBuffer()).bank;
}
