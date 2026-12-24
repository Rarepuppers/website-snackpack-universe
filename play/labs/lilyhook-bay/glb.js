/* Narrow GLB 2.0 reader for the indexed, tightly packed Blender output.
 * Packs carry the original bytes for both file:// and web use. */
import {finishMesh} from "./finishes.js";
import * as T from "./vendor/three.module.min.js";

function bytes(str) {
  return Uint8Array.from(atob(str), x => x.charCodeAt(0));
}

// Decorations store sRGB bytes, which hold dark shading better than linear ones.
const LINEAR=Uint16Array.from({length:256},(_,i)=>Math.round(65535*(i<11?i/3294.6:((i/255+.055)/1.055)**2.4)));
function linear(colour){
  const from=colour.array, to=new Uint16Array(from.length);
  for(let k=0;k<from.length;k++)to[k]=k%4===3?from[k]*257:LINEAR[from[k]];
  return new T.BufferAttribute(to,4,true);
}
export function decode(str,low=false) {
  const data = bytes(str);
  const view = new DataView(data.buffer);
  const word = i => view.getUint32(i, true);
  if (word(0) !== 0x46546c67 || word(4) !== 2 || word(8) !== data.length) throw Error("Invalid Lilyhook GLB");
  const end = 20 + word(12);
  const gltf = JSON.parse(new TextDecoder().decode(data.subarray(20,end)));
  function attribute(i) {
    const a = gltf.accessors[i], b = gltf.bufferViews[a.bufferView];
    const Type = {5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
    const size = {SCALAR:1,VEC3:3,VEC4:4}[a.type], step = b.byteStride ? b.byteStride/Type.BYTES_PER_ELEMENT : size;
    let values = new Type(data.buffer, end+8+b.byteOffset, step*a.count);
    if(step!==size){   // padded rows
      const packed=new Type(size*a.count);
      for(let k=0;k<a.count;k++)for(let j=0;j<size;j++)packed[k*size+j]=values[k*step+j];
      values=packed;
    }
    return new T.BufferAttribute(values, size, !!a.normalized);
  }
  return gltf.nodes.filter(n=>n.mesh != null).map(node=>{
    const p = gltf.meshes[node.mesh].primitives[0], a = p.attributes;
    const g = new T.BufferGeometry();
    g.setIndex(attribute(low && p.extras?.lowIndex!=null?p.extras.lowIndex:p.indices));
    if(!low && p.extras?.lowIndex!=null && node.name.startsWith("Fish_"))
      g.userData.schoolIndex=attribute(p.extras.lowIndex);
    g.setAttribute("position",attribute(a.POSITION));
    g.setAttribute("normal",attribute(a.NORMAL));
    if(p.targets){
      g.morphTargetsRelative=true;
      g.morphAttributes.position=p.targets.map((target,i)=>{
        const delta=attribute(target.POSITION);
        delta.name=gltf.meshes[node.mesh].extras.targetNames[i];
        return delta;
      });
    }
    const colors = [a.COLOR_0,a.COLOR_1,a.COLOR_2].filter(i=>i!=null).map(attribute);
    if(p.extras?.srgb)colors[0]=linear(colors[0]);
    return {name:node.name,g,colors,scale:node.scale?.[0]||1};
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
export function lilyArt(pack = {},low=false) {
  const fish = {}, packs = prefix=>Object.assign({},...Object.keys(pack).filter(k=>k.startsWith(prefix)).map(k=>pack[k]));
  pack.fish=packs("fish_");
  pack.water=pack.water_lily;
  const models={...packs("decos_"),...pack.props,...pack.tanks};
  const cache=new Map();
  const vinyl=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,side:T.DoubleSide});
  // Decorations say how shiny they are in vertex alpha: 1 vinyl, .9 matte, .72
  // polished, and below .5 a light that glows brighter towards 0.
  const decor=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,side:T.DoubleSide});
  decor.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=vColor.a>.95?.48:vColor.a>.5?mix(.26,.86,clamp((vColor.a-.72)/.18,0.,1.)):.4;`)
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vColor.rgb*clamp(1.-2.*vColor.a,0.,1.);`);
  };
  decor.customProgramCacheKey=()=>"lilyhook-decor";
  function model(id){
    if(!models[id])return null;
    return optional(()=>{
      if(!cache.has(id)){
        const group=new T.Group();
        for(const {name,g,colors,scale} of decode(models[id],low)){
          g.setAttribute("color",colors[0]);
          const mesh=new T.Mesh(g,name.startsWith("Deco_")?decor:vinyl);
          mesh.scale.setScalar(scale);
          mesh.name=name;
          group.add(mesh);
        }
        cache.set(id,group);
      }
      return cache.get(id).clone();
    });
  }
  function geometry(id,rare,animate=false) {
    if (!pack.fish?.[id]) return null;
    return optional(()=>{
      const {g,colors} = fish[id] ||= decode(pack.fish[id].glb,low)[0];
      const result = new T.BufferGeometry();
      result.setIndex(g.index);
      if(!animate && g.userData.schoolIndex)result.userData.schoolIndex=g.userData.schoolIndex;
      if(animate){result.morphAttributes=g.morphAttributes;result.morphTargetsRelative=true;}
      for (const key of ["position","normal"]) result.setAttribute(key,g.attributes[key]);
      const tier=typeof rare==="boolean"?(rare?2:0):rare;
      if (colors[2]) result.setAttribute("lightMask",colors[2]);
      return finishMesh(result,colors,id,tier);
    });
  }
  const water = pack.water && optional(()=>({
    palette:pack.water.palette, beam:mask(pack.water.beam),
    caustic:mask(pack.water.caustic), particle:mask(pack.water.particle,true)
  }));
  const pier = id=>pack["pier_"+id] && optional(()=>{
    const group = new T.Group();
    const mat = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide, toneMapped:false});
    const weights=new T.Vector3(1,0,0);
    group.userData.weights=weights;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.bakeWeight={value:weights};
      shader.vertexShader="attribute vec4 wetBake, darkBake;uniform vec3 bakeWeight;\n"+shader.vertexShader
        .replace("#include <color_vertex>",`#include <color_vertex>
          vColor.rgb=color.rgb*bakeWeight.x+wetBake.rgb*bakeWeight.y+darkBake.rgb*bakeWeight.z;`);
    };
    mat.customProgramCacheKey=()=>"lilyhook-light-bakes";
    for (const {name,g,colors} of decode(pack["pier_"+id],low)) {
      g.setAttribute("wetBake",colors[1]);
      g.setAttribute("darkBake",colors[2]);
      g.setAttribute("color",colors[0]);
      const mesh = new T.Mesh(g,mat);
      mesh.name = name;

      group.add(mesh);
    }
    return group;
  });
  return {geometry,pier,water,model,swim:id=>pack.fish?.[id]?.swim};
}
