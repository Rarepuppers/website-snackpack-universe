import * as T from "./vendor/three.module.min.js";

// The lights only exist during a close-up. The existing fill is enough on Fast.
export function portrait(stage,subject,solids=[],guest=false){
  const {orbit,camera,jarFront,scene}=stage;
  subject.updateWorldMatrix(true,true);
  const bounds=new T.Box3().setFromObject(subject,true);
  if(bounds.isEmpty())return;
  const size=bounds.getSize(new T.Vector3());
  bounds.getCenter(orbit.target);
  const f=Math.tan(camera.fov*Math.PI/360);
  orbit.dist=T.MathUtils.clamp(.86*Math.max(size.y+.33*size.z,Math.hypot(size.x,size.z)/camera.aspect)/f,1.26,6);
  // Search from the player's view for an unobstructed line to the subject.
  const start=orbit.az, ray=new T.Raycaster();
  const origin=new T.Vector3(),direction=new T.Vector3();
  // A clear centre can still leave most of a small guest behind a resident.
  // Prefer clear shoulders too, keeping the first usable centre as a fallback.
  let fallback;
  const edge=new T.Vector3(), margin=.3*Math.max(size.x,size.z);
  function blocked(target){
    direction.subVectors(target,origin);
    ray.far=direction.length()-.04;
    ray.set(origin,direction.normalize());
    return ray.intersectObjects(solids,false).length>0;
  }
  for(const [turn,tilt] of [[0,1.08],[-.65,1.08],[.65,1.08],[0,.78],[-1.45,1],[1.45,1],[Math.PI,1]]){
    orbit.az=start+turn; orbit.pol=tilt;
    direction.setFromSphericalCoords(1,tilt,orbit.az);
    origin.copy(orbit.target).addScaledVector(direction,orbit.dist);
    if(blocked(orbit.target))continue;
    if(!guest)break;
    fallback??={az:orbit.az,pol:tilt};
    const side=new T.Vector3(Math.cos(orbit.az),0,-Math.sin(orbit.az));
    if(!blocked(edge.copy(orbit.target).addScaledVector(side,margin)) &&
       !blocked(edge.copy(orbit.target).addScaledVector(side,-margin))){
      fallback=null;
      break;
    }
  }
  if(fallback)Object.assign(orbit,fallback);
  const previous=stage.blur;
  stage.closeSubject=true;
  // A soft key on Fast too, without adding another light to the shader.
  const savedFill=stage.fill.position.clone();
  stage.fill.position.copy(orbit.target).add(new T.Vector3(-.26,.46,.34).applyAxisAngle(new T.Vector3(0,1,0),orbit.az));
  const lights=[];
  if(stage.post){
    const add=(color,power,x,y,z)=>{
      const light=new T.PointLight(color,power,.88,1.6);
      light.position.set(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),orbit.az).add(orbit.target);
      scene.add(light);lights.push(light);
    };
    add("#fff0dd",stage.night?.23:.16,-.18,.17,.36);
    add(stage.night?"#93dfff":"#ffe8ab",.35,.21,.24,-.18);
    stage.finalMat.uniforms.sharp.value=Math.min(.45,.09+size.z*.55);
    stage.blur=.85;
  }
  const u=jarFront.material.uniforms.strength,old=u.value;
  u.value=.14;
  return ()=>{
    stage.closeSubject=false;stage.fill.position.copy(savedFill);u.value=old;stage.blur=previous;
    if(stage.finalMat)stage.finalMat.uniforms.sharp.value=0;
    for(const l of lights)l.removeFromParent();
  };
}
