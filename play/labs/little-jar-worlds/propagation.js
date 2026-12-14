import {PROPS} from "./props.js";
// Return only a vacant, supported location. No background edits to authored layouts.
export function newPatch(source,items,ground,pond,radius){
  const t=source.t,r=PROPS[t].radius*.75;
  if(source.p!=null)return;
  for(let i=0;i<16;i++){
    const x=source.x+.29*Math.cos(i*2.4),z=source.z+.29*Math.sin(i*2.4);
    if(Math.hypot(x,z)>radius-r-.02||pond.at(x,z))continue;
    const mat=ground.topMaterialAt(x,z);
    if(!["soil","moss","peat","compost","duff","sand","clay","volcanic"].includes(mat))continue;
    if(["buttons","moss_cap"].includes(t)&&["sand","volcanic","clay"].includes(mat))continue;
    if(items.some(o=>o.p==null&&Math.hypot(x-o.x,z-o.z)<r+PROPS[o.t].radius*o.sc))continue;
    return {t,x,z,sc:.75,cutting:true,parent:source.family,parentPattern:source.pattern};
  }
}
export const spreads=["buttons","moss_cap","aloe","agave","barrel","prickly","cactus","rosette","succulent","toadstool"];
