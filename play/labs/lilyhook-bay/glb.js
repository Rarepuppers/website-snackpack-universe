/* Narrow GLB 2.0 reader for the indexed, tightly packed Blender output.
 * Packs carry the original bytes for both file:// and web use. */
import * as T from "./vendor/three.module.min.js";

function bytes(str) {
  return Uint8Array.from(atob(str), x => x.charCodeAt(0));
}

export function decode(str) {
  const data = bytes(str);
  const view = new DataView(data.buffer);
  const word = i => view.getUint32(i, true);
  if (word(0) !== 0x46546c67 || word(4) !== 2 || word(8) !== data.length) throw Error("Invalid Lilyhook GLB");
  const end = 20 + word(12);
  const gltf = JSON.parse(new TextDecoder().decode(data.subarray(20,end)));
  function attribute(i) {
    const a = gltf.accessors[i], b = gltf.bufferViews[a.bufferView];
    const Type = {5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
    const size = {SCALAR:1,VEC3:3,VEC4:4}[a.type];
    const values = new Type(data.buffer, end+8+b.byteOffset, size*a.count);
    return new T.BufferAttribute(values, size, !!a.normalized);
  }
  return gltf.nodes.filter(n=>n.mesh != null).map(node=>{
    const p = gltf.meshes[node.mesh].primitives[0], a = p.attributes;
    const g = new T.BufferGeometry();
    g.setIndex(attribute(p.indices));
    g.setAttribute("position",attribute(a.POSITION));
    g.setAttribute("normal",attribute(a.NORMAL));
    const colors = [a.COLOR_0,a.COLOR_1,a.COLOR_2].filter(i=>i!=null).map(attribute);
    return {name:node.name,g,colors};
  });
}

function mask(str, sprite=false) {
  const data = bytes(str), view = new DataView(data.buffer);
  const u = i=>view.getUint32(i,true);
  const width=u(20), height=u(24), pixels=data.subarray(u(80));
  if (u(12)!==9 || pixels.length!==width*height) throw Error("Invalid KTX2 mask");
  // PointsMaterial samples alphaMap.g, so replicate the single channel.
  const tex = new T.DataTexture(sprite ? Uint8Array.from({length:pixels.length*4},(_,i)=>pixels[i>>2]) : pixels,
    width,height,sprite ? T.RGBAFormat : T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function optional(fn) {
  try { return fn(); } catch (e) { console.warn("Lily Pond fallback",e); return null; }
}
export function lilyArt(pack = {}) {
  const fish = {};
  function geometry(id,rare) {
    if (!pack.fish?.[id]) return null;
    return optional(()=>{
      const {g,colors} = fish[id] ||= decode(pack.fish[id].glb)[0];
      const result = new T.BufferGeometry();
      result.setIndex(g.index);
      for (const key of ["position","normal"]) result.setAttribute(key,g.attributes[key]);
      const rgba = colors[rare?1:0];
      result.setAttribute("color",rgba);
      if (colors[2]) result.setAttribute("lightMask",colors[2]);
      return result;
    });
  }
  const water = pack.water && optional(()=>({
    palette:pack.water.palette, beam:mask(pack.water.beam),
    caustic:mask(pack.water.caustic), particle:mask(pack.water.particle,true)
  }));
  const pier = pack.pier && optional(()=>{
    const group = new T.Group();
    const mat = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide, toneMapped:false});
    for (const {name,g,colors} of decode(pack.pier)) {
      g.setAttribute("color",colors[0]);
      const mesh = new T.Mesh(g,mat);
      mesh.name = name;
      mesh.userData.weather = colors;
      group.add(mesh);
    }
    return group;
  });
  return {geometry,pier,water,swim:id=>pack.fish?.[id]?.swim};
}
