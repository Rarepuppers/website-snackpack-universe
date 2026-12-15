// One shallow, world-aligned footprint field shared by soil, curved moss and
// vegetation. The active garden fits inside [-1.25,1.25] on either profile.
import * as T from "./vendor/three.module.min.js";

const n=192, scale=n/2.5;
const data=new Uint8Array(n*n);
const field=new T.DataTexture(data,n,n,T.RedFormat);
field.magFilter=field.minFilter=T.LinearFilter;
field.needsUpdate=true;

export function paintContact(props,defs){
  data.fill(0);
  for(const {rec:r,obj} of props.values()){
    if(r.p!=null || !obj.visible || defs[r.t].tags.includes("float"))continue;
    const radius=Math.max(.048,defs[r.t].radius*r.sc)*scale;
    const timber=r.t==="log"||r.t==="halflog"||r.t==="barktube";
    const a=radius*(timber?1.48:1.35),b=radius*(timber?.73:1.35);
    const x=n/2+r.x*scale,z=n/2+r.z*scale;
    const cos=Math.cos(r.r),sin=Math.sin(r.r);
    const opacity=defs[r.t].tags.includes("plant")?.43:.67;
    for(let j=Math.max(0,Math.floor(z-a));j<Math.min(n,z+a);j++){
      for(let i=Math.max(0,Math.floor(x-a));i<Math.min(n,x+a);i++){
        const u=i+.5-x,v=j+.5-z;
        const d=((u*cos-v*sin)/a)**2+((u*sin+v*cos)/b)**2;
        if(d>=1)continue;
        const idx=j*n+i;
        data[idx]+=Math.round((255-data[idx])*opacity*(1-d)**2);
      }
    }
  }
  field.needsUpdate=true;
}

// Sample at the vertex on the twelve moss shells to limit overdraw cost.
export function shadeFloor(shader,world){
  shader.uniforms.contactMap={value:field};
  shader.vertexShader="uniform sampler2D contactMap; varying float vContact;\n"+shader.vertexShader.replace(
    "#include <project_vertex>",`vContact=texture2D(contactMap,(${world}).xz*.4+.5).r;
     #include <project_vertex>`);
  shader.fragmentShader="varying float vContact;\n"+shader.fragmentShader.replace(
    "#include <lights_fragment_end>",`#include <lights_fragment_end>
     reflectedLight.indirectDiffuse*=1.-vContact;
     reflectedLight.directDiffuse*=1.-.68*vContact;`);
}
