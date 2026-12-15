import * as T from "./vendor/three.module.min.js";

// One small, non-pickable batch. No particle or timer state goes into a save.
export function flourishes(scene){
  const dots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:"#fff5a2",transparent:true,depthWrite:false}),18);
  dots.visible=false;dots.raycast=()=>{};dots.frustumCulled=false;dots.renderOrder=3;
  scene.add(dots);
  const mat=new T.Matrix4();
  let active=null;
  function start(kind,rec,j,pond,h){
    if(!rec||rec.p!=null)return;
    let to;
    if(kind==="parade"){
      const basin=pond.basin(rec.x,rec.z);
      to=basin&&h.of("lily_pad").find(r=>pond.basin(r.x,r.z)===basin);
      if(!to)return;
    }
    active={kind,rec,to,j,time:0};
  }
  function frame(dt,j,props,pond,ground,paused,reduced){
    dots.visible=false;
    if(!active)return;
    const {kind,rec,to}=active;
    if(active.j!==j||props.get(rec.id)?.rec!==rec||to&&props.get(to.id)?.rec!==to){active=null;return;}
    if(paused)return;
    const u=(active.time+=dt)/3.6;
    if(u>=1){active=null;return;}
    const t=reduced?.43:u;
    const y=ground.heightAt(rec.x,rec.z);
    dots.count=0;
    dots.material.opacity=reduced?.82:Math.min(1,8*u,(1-u)*4);
    dots.material.color.set(kind==="spores"?"#95fff0":"#ffe090");
    function dot(x,y,z,w,h,d){
      mat.makeScale(w,h,d).setPosition(x,y,z);
      dots.setMatrixAt(dots.count++,mat);
    }
    if(kind==="spores"){
      for(let i=0;i<14;i++){
        const a=i*2.4,r=.06+.12*t;
        dot(rec.x+Math.sin(a)*r,y+.14+t*(.13+.08*(i%4)),rec.z+Math.cos(a)*r,.011,.015,.011);
      }
    }else if(kind==="amber"){
      const basin=pond.basin(rec.x,rec.z);
      for(let i=0;i<16;i++){
        const x=rec.x+.021*Math.cos(i*13+t*10),z=rec.z+.085+i*.024;
        if(basin&&pond.basin(x,z)===basin)dot(x,pond.at(x,z)+.009,z,.017+.023*(1+Math.cos(t*11+i*3)),.004,.007);
      }
    }else{
      const basin=pond.basin(rec.x,rec.z);
      for(let i=0;i<16;i++){
        const f=Math.max(0,t-i*.017),x=rec.x+(to.x-rec.x)*f,z=rec.z+(to.z-rec.z)*f;
        if(basin&&pond.basin(x,z)===basin)dot(x,pond.at(x,z)+.01,z,.012,.004,.012);
      }
    }
    dots.instanceMatrix.needsUpdate=true;
    dots.visible=dots.count>0;
  }
  return {start,frame};
}
