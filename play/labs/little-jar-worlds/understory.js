// Deterministic dressing, independent of the simulation and picking.
import * as T from "./vendor/three.module.min.js";
import {R} from "./ground.js";
export function understory(scene){
  const bits=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.91}),1800);
  bits.frustumCulled=false;bits.count=0;bits.userData.noPick=true;scene.add(bits);
  const pose=new T.Object3D(),color=new T.Color();
  function place(x,y,z,w,h,d,ry,rz,c){
    if(bits.count>=1800)return;
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,ry,rz);pose.updateMatrix();
    bits.setColorAt(bits.count,color.set(c));bits.setMatrixAt(bits.count++,pose.matrix);
  }
  return (ground,pond,props,options)=>{
    bits.count=0;
    if(options.plain)return;
    let seed=41;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<1200;i++){
      const x=(rand()*2-1)*R,z=(rand()*2-1)*R;
      if(Math.hypot(x,z)>R-.035||pond.at(x,z))continue;
      const m=ground.topMaterialAt(x,z),y=ground.heightAt(x,z);
      const wet=pond.cells.length && [0,1.57,3.14,4.71].some(a=>pond.at(x+.053*Math.cos(a),z+.053*Math.sin(a)));
      if(wet || (options.grit&&m==="pebbles")){
        const r=.009+rand()*.022;
        place(x,y+.003,z,r,r*.54,r*.69,rand()*6,.1,wet?["#493f38","#646653","#a2906c"][i%3]:"#d4bc98");
      }
      if(m==="moss" && rand()<.42)for(let j=-1;j<=1;j++){
        const h=.016+rand()*.033;
        place(x+j*.01,y+h*.43,z,.009,h,.007,i,-j*.64,["#aac34f","#56893c","#819f3c","#c3cd66"][i%4]);
      }
    }
    for(const {rec:r} of props.values()){
      if(r.p!=null||pond.at(r.x,r.z))continue;
      if(["tree","pine","birch","stump","rock","boulder"].includes(r.t)){
        for(let i=0;i<7;i++)for(let j=0;j<5;j++){
          const a=i*2.4+.11*Math.sin(i+j),d=(.047+j*.03)*r.sc;
          const x=r.x+d*Math.cos(a),z=r.z+d*Math.sin(a);
          if(Math.hypot(x,z)>R-.04)continue;
          place(x,ground.heightAt(x,z)+.003,z,.042,.021-j*.003,.024-j*.004,-a,0,i%2?"#765034":"#516830");
        }
      }
      if(r.t==="armchair")for(let j=0;j<5;j++){
        const x=r.x+(.26+j*.068)*Math.sin(r.r),z=r.z+(.26+j*.068)*Math.cos(r.r);
        if(Math.hypot(x,z)<R-.09&&!pond.at(x,z))place(x,ground.heightAt(x,z),z,.087,.011,.05,r.r,0,"#b58a5d");
      }
    }
    bits.instanceMatrix.needsUpdate=true;
    if(bits.instanceColor)bits.instanceColor.needsUpdate=true;
  };
}
