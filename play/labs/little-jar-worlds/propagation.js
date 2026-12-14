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

// Decorative runners share one batch. They never take over an editor socket.
export function climbingVines(T,scene){
  const batch=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshStandardMaterial({roughness:.82}),256);
  batch.count=0;batch.raycast=()=>{};batch.frustumCulled=false;
  scene.add(batch);
  const part=new T.Object3D(),up=new T.Vector3(0,1,0),tint=new T.Color();
  const place=(pos,w,h,d,dir,color)=>{
    if(batch.count>=256)return;
    part.position.copy(pos);part.scale.set(w,h,d);part.quaternion.setFromUnitVectors(up,dir);
    part.updateMatrix();batch.setMatrixAt(batch.count,part.matrix);
    batch.setColorAt(batch.count++,tint.set(color));
  };
  return (props,habitat,hide)=>{
    batch.visible=!hide;
    if(hide)return;
    batch.count=0;
    const branches=habitat.of("branch").filter(r=>r.p==null&&props.has(r.id));
    for(const vine of habitat.of("vine")){
      if(vine.stage!==2||!branches.length||batch.count>=256)continue;
      const obj=props.get(vine.id)?.obj;
      if(!obj)continue;
      const start=obj.localToWorld(new T.Vector3(0,-.49,0));
      const dist=r=>Math.hypot(start.x-r.x,start.z-r.z);
      const target=branches.reduce((a,b)=>dist(a)<dist(b)?a:b);
      if(dist(target)>1.1)continue;
      const end=props.get(target.id).obj.localToWorld(new T.Vector3(0,.21,0));
      let prev=start;
      for(let i=1;i<=18;i++){
        const u=i/18,p=start.clone().lerp(end,u);
        p.x+=.043*Math.sin(u*12);p.z+=.035*Math.sin(u*9);
        const dir=p.clone().sub(prev);
        place(prev.clone().lerp(p,.5),.006,dir.length()*.66,.006,dir.normalize(),"#436635");
        const side=new T.Vector3(i%2?1:-1,-.54,.25).normalize();
        place(p.clone().addScaledVector(side,.031),.021,.047,.012,side,i%2?"#769d3f":"#518146");
        prev=p;
      }
    }
    if(batch.count){batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true}
  };
}
