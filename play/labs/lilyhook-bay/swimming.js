// All state is local to the renderer. Steering never consumes cast randomness.
import {Vector3, MathUtils} from "./vendor/three.module.min.js";
const {clamp}=MathUtils;
const offset=new Vector3(),relative=new Vector3(),probe=new Vector3();
const active=[];
export function swimmer(id,len){
  return {key:id,avoid:new Vector3(),axis:new Vector3(1,0,0),radius:.19*len,reach:.29*len};
}

// Approximate each body by a rounded segment along its heading. Project both
// segments onto their closest-approach direction, allowing fins to brush.
function pass(a,b){
  offset.subVectors(a.pos,b.pos);
  if(offset.lengthSq()>6.25)return;
  relative.subVectors(a.vel,b.vel);
  const lead=clamp(-offset.dot(relative)/(relative.lengthSq()+.0001),0,.32);
  offset.addScaledVector(relative,lead);
  const d=offset.length();
  const side=a.key<b.key?1:-1;
  if(d<.001)offset.set(0,0,side);
  else offset.multiplyScalar(1/d);
  const space=a.radius+b.radius+.15+
    a.reach*Math.abs(offset.dot(a.axis))+b.reach*Math.abs(offset.dot(b.axis));
  if(d>=space)return;
  // Break a head-on stalemate in depth rather than reversing both fish.
  if(lead>0 && Math.abs(offset.z)<.38){
    offset.z+=Math.abs(offset.z)<.04?side*.8:Math.sign(offset.z)*.8;
    offset.normalize();
  }
  const strength=Math.min(1.7,(space-d)*2.6);
  const share=b.len/(a.len+b.len);
  a.avoid.addScaledVector(offset,2*strength*share);
  b.avoid.addScaledVector(offset,-2*strength*(1-share));
}

export function steer(fish,shape,solids){
  active.length=0;
  for(const f of fish){
    f.avoid.set(0,0,0);
    if(!f.m.visible)continue;
    f.axis.set(Math.cos(f.m.rotation.y),0,-Math.sin(f.m.rotation.y));
    active.push(f);
  }
  for(let i=0;i<active.length;i++){
    const f=active[i];
    for(let j=0;j<i;j++)pass(f,active[j]);
    probe.copy(f.pos).addScaledVector(f.vel,.4);
    if(!shape.inside(probe,f.reach+f.radius+.07)){
      offset.set(-probe.x,(shape.waterY+shape.floorY)*.5-probe.y,-probe.z);
      if(probe.y>shape.waterY-.2 || probe.y<shape.floorY+.55)offset.set(0,offset.y,0);
      f.avoid.addScaledVector(offset.normalize(),1.15);
    }
    for(const box of solids){
      box.clampPoint(probe,offset);
      offset.subVectors(probe,offset);
      const d=offset.length(),pad=f.radius+.18;
      if(d>=pad)continue;
      if(d<.001)offset.set(0,1,0);
      else offset.normalize();
      f.avoid.addScaledVector(offset,1.5*(1-d/pad));
    }
    f.avoid.clampLength(0,1.9);
  }
}

export function advance(f,shape,dt,speed,goal){
  goal.subVectors(f.target,f.pos);
  const distance=goal.length();
  goal.normalize().multiplyScalar(Math.min(speed,distance*1.5)).add(f.avoid);
  goal.clampLength(0,speed+.48);
  f.vel.lerp(goal,1-Math.exp(-dt*(2.7+f.avoid.length()*3)/Math.max(.8,f.len)));
  probe.copy(f.pos).addScaledVector(f.vel,dt);
  if(shape.inside(probe,f.len*.4))f.pos.copy(probe);
  else{
    // Recover from a tap impulse without bouncing or jumping to the centre.
    f.target.set(f.pos.x*.6,(shape.floorY+shape.waterY)/2,f.pos.z*.45);
    f.vel.lerp(goal.subVectors(f.target,f.pos).normalize(),1-Math.exp(-dt*12));
    f.pos.lerp(f.target,1-Math.exp(-dt*1.5));
    f.t=.65;
  }
}

// A damped response to changes of direction, independent of frame rate.
// Every offset belongs to the mesh, never to the hook or collision data.
export function haul(mesh,f,slot,count,hookX,elapsed,dt,calm){
  const state=mesh.userData;
  const ribbon=["pipefish","eelpout","oarfish","loach","inkloach"].includes(f.sp);
  const weight=clamp(f.len,.65,2);
  const side=slot%2?1:-1;
  const pull=MathUtils.smoothstep(elapsed,0,.16);
  if(state.trail==null)state.trail=hookX;
  state.trail+=(hookX-state.trail)*(1-Math.exp(-dt*10/(weight+.35)));
  const lag=calm?0:clamp(state.trail-hookX,-.95,.95);
  const rate=ribbon?9:weight>1.35?11:17;
  const kick=calm?0:Math.sin(elapsed*rate*(f.id%2?.86:1))*(.075+.33*Math.exp(-elapsed*2.8));
  const spread=count===1?0:side*(.32+.09*(slot%4));
  state.fan=(state.fan??spread)+(spread-(state.fan??spread))*(1-Math.exp(-dt*9));
  const fan=state.fan;
  const angle=fan+lag*.56+kick;
  const neck=clamp(f.len*.42,.24,.84);
  // Pivot near the mouth, fan alternating tails clear of the next catch.
  mesh.position.x+=pull*(Math.sin(angle)*neck+slot*.055*side+lag*.16);
  mesh.position.y-=pull*(neck*Math.cos(angle)-.32+slot*.095);
  mesh.position.z+=pull*(.22+side*.18+kick*.25-mesh.position.z);
  mesh.rotation.set(calm?0:kick*.5,side*.23+kick*(ribbon?1.25:.72),Math.PI/2+angle);
  if(pull<1)mesh.quaternion.slerp(state.bite,1-pull);
  if(mesh.morphTargetInfluences)mesh.morphTargetInfluences[1]=Math.abs(kick);
}

// Preserve the projected centre on the gameplay plane. At hook range even
// the apparent body size returns to the original collision silhouette.
export function swimLane(mesh,f,clock,camera,near,calm){
  // wob advances in the engine. Freeze just its initial phase for depth.
  const phase=mesh.userData.phase??=(f.wob+f.id*2.4);
  const a=phase+(calm?0:clock*(.39+.18/(.5+f.len)));
  const depth=(.36*Math.sin(phase)+.7*Math.sin(a))*near;
  const ray=depth/camera.position.z;
  const p=mesh.position;
  p.x+=(camera.position.x-p.x)*ray;
  p.y+=(camera.position.y-p.y)*ray;
  p.z=depth;
  mesh.scale.setScalar(f.len*(1+depth*.048));
  return (calm?0:-.33*Math.cos(a))*near;
}
