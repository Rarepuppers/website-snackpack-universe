import * as T from "./vendor/three.module.min.js";

// The lights only exist during a close-up. The existing fill is enough on Fast.
export function portrait(stage,subject){
  const {orbit,camera,jarFront,scene}=stage;
  subject.updateWorldMatrix(true,true);
  const bounds=new T.Box3().setFromObject(subject,true);
  if(bounds.isEmpty())return;
  const size=bounds.getSize(new T.Vector3());
  bounds.getCenter(orbit.target);
  const f=Math.tan(camera.fov*Math.PI/360);
  orbit.dist=T.MathUtils.clamp(.86*Math.max(size.y+.33*size.z,Math.hypot(size.x,size.z)/camera.aspect)/f,1.26,6);
  orbit.pol=1.31;
  const previous=stage.blur;
  const lights=[];
  if(stage.post){
    const add=(color,power,x,y,z)=>{
      const light=new T.PointLight(color,power,.88,1.6);
      light.position.set(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),orbit.az).add(orbit.target);
      scene.add(light);lights.push(light);
    };
    add("#fff0dd",stage.night?.14:.21,-.18,.19,.36);
    add(stage.night?"#93dfff":"#ffe8ab",.35,.21,.24,-.18);
    stage.finalMat.uniforms.sharp.value=Math.min(.45,.09+size.z*.55);
    stage.blur=.85;
  }
  const u=jarFront.material.uniforms.strength,old=u.value;
  u.value=.14;
  return ()=>{
    u.value=old;stage.blur=previous;
    if(stage.finalMat)stage.finalMat.uniforms.sharp.value=0;
    for(const l of lights)l.removeFromParent();
  };
}
