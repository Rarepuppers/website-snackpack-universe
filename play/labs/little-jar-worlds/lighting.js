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

// Reuse the glass colour pass for short-range indirect light. Distances are in
// view space, so a close portrait and a wide bowl use the same physical reach.
// Opposite taps cancel a sloping surface. Reject distant silhouettes to keep
// room colours from leaking into the miniature.
export function gardenLight(vertexShader){
  return new T.ShaderMaterial({
    depthTest:false,depthWrite:false,vertexShader,
    uniforms:{src:{value:null},depth:{value:null},unproject:{value:new T.Matrix4()},scale:{value:new T.Vector2()}},
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D src,depth;
      uniform mat4 unproject;
      uniform vec2 scale;
      vec3 positionAt(vec2 uv){
        vec4 v=unproject*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
        return v.xyz/v.w;
      }
      void main(){
        vec3 c=texture2D(src,vUv).rgb;
        vec3 p=positionAt(vUv);
        vec3 n=cross(dFdx(p),dFdy(p));
        n*=inversesqrt(max(dot(n,n),1.e-20));
        float cover=0.;
        vec3 light=vec3(0.);
        if(-p.z<14.){
          vec2 reach=scale/max(-p.z,.35);
          vec2 dir=vec2(.924,.383);
          for(int i=0;i<6;i++){
            float r=.016+.099*float(i)/5.;
            for(int k=0;k<2;k++){
              vec2 uv=clamp(vUv+dir*reach*(k==0?r:-r),0.,1.);
              vec3 delta=positionAt(uv)-p;
              float d=length(delta);
              float cosine=max(0.,dot(n,delta)/max(d,.001)-.075);
              float w=cosine*(1.-smoothstep(.042,.185,d));
              cover+=w;
              light+=min(texture2D(src,uv).rgb,vec3(1.5))*w;
            }
            dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
          }
        }
        // Keep enough ambient in deep folds to retain the painted palette.
        c*=1.-min(.49,cover*.149);
        c+=light*(.045*sqrt(max(c,vec3(0.)))+.009);
        gl_FragColor=vec4(c,1.);
      }`
  });
}
