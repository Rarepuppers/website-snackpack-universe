import * as T from "./vendor/three.module.min.js";
import {maps} from "./irradiance.js";
const sources=maps.map(data=>{
  const tex=new T.DataTexture(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),64,64);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
});
export function bounce(material,wall,weights){
  material.customProgramCacheKey=()=>wall?"wall-bounce":"desk-bounce";
  material.onBeforeCompile=shader=>{
    shader.uniforms.bounced={value:sources[+wall]};
    shader.uniforms.blend={value:weights};
    shader.vertexShader="varying vec2 roomUv;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",
      `#include <worldpos_vertex>
      vec3 wp=(modelMatrix * vec4(transformed,1.)).xyz;
      roomUv=${wall?"(wp.xy+vec2(12.,7.))/vec2(24.,18.)":"(wp.xz+vec2(8.,8.))/vec2(16.,12.)"};`);
    shader.fragmentShader="varying vec2 roomUv;uniform sampler2D bounced;uniform vec4 blend;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      float bounceK=dot(texture2D(bounced,roomUv),blend);
      reflectedLight.indirectDiffuse*=.78+.47*bounceK;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounceK*vec3(.18,.124,.079);`);
  };
}
