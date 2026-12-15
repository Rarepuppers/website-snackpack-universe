// Deterministic dressing, independent of the simulation and picking.
import * as T from "./vendor/three.module.min.js";
import {mergeGeometries} from "./vendor/utils/BufferGeometryUtils.js";
import {R} from "./ground.js";
// One shared, two-tone watercolour rosette. Fold the leaves up their
// centre vein, with an occasional butter-yellow moss flower above them.
function rosette(){
  const parts=[];
  function oval(x,y,z,w,h,d,angle,base,tip){
    const g=new T.SphereGeometry(1,7,4),p=g.attributes.position;
    const c=new T.BufferAttribute(new Float32Array(p.count*3),3);
    const root=new T.Color(base),edge=new T.Color(tip),mix=new T.Color();
    for(let i=0;i<p.count;i++){
      const t=(p.getZ(i)+1)*.5;
      const vein=Math.max(0,1-6*Math.abs(p.getX(i)));
      mix.copy(root).lerp(edge,Math.min(1,t*.87+vein*.35));
      c.setXYZ(i,mix.r,mix.g,mix.b);
      p.setY(i,p.getY(i)+t*t*1.35+.28*vein);
    }
    g.setAttribute("color",c);
    g.scale(w,h,d);g.translate(x,y,z);g.rotateY(angle);
    parts.push(g);
  }
  for(let i=0;i<5;i++)oval(0,.009,.024,.017,.008,.032,i*2.4,"#194523","#9fce3a");
  for(let i=0;i<5;i++)oval(0,.033,.012,.009,.005,.012,i*1.257,"#ff9730","#ffedaa");
  oval(0,.039,0,.008,.007,.008,0,"#d56b17","#ffda31");
  return mergeGeometries(parts);
}
export function understory(scene){
  const flowers=new T.InstancedMesh(rosette(),new T.MeshStandardMaterial({vertexColors:true,roughness:.72}),44);
  flowers.count=0;flowers.frustumCulled=false;flowers.raycast=()=>{};flowers.userData.noPick=true;
  scene.add(flowers);
  const bits=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.91}),1800);
  bits.raycast=()=>{};bits.receiveShadow=true;bits.frustumCulled=false;bits.count=0;bits.userData.noPick=true;scene.add(bits);
  const pose=new T.Object3D(),color=new T.Color();
  function place(x,y,z,w,h,d,ry,rz,c){
    if(bits.count>=1800)return;
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,ry,rz);pose.updateMatrix();
    bits.setColorAt(bits.count,color.set(c));bits.setMatrixAt(bits.count++,pose.matrix);
  }
  return (ground,pond,props,options)=>{
    bits.count=flowers.count=0;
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
      if(m==="soil"&&i%3===0)place(x,y,z,.019,.008,.012,i,0,i%2?"#64361c":"#bb7539");
      if(m!=="moss"||ground.cols[ground.cell(x,z)].at(-1).h<.006)continue;
      if(i%3===0){
        const r=.023+rand()*.023;
        place(x,y-.006,z,r,r*.59,r*.85,i,0,["#698f27","#326032","#99bd3a","#4b872d"][i%4]);
      }
      if(i%9===1&&flowers.count<flowers.instanceMatrix.count){
        pose.position.set(x,y+.008,z);pose.rotation.set(0,i*.7,0);
        pose.scale.setScalar(.68+rand()*.48);pose.updateMatrix();
        flowers.setMatrixAt(flowers.count++,pose.matrix);
      }
      if(rand()<.42)for(let j=-1;j<=1;j++){
        const h=.016+rand()*.033;
        place(x+j*.01,y+h*.43,z,.009,h,.007,i,-j*.64,["#c2df48","#398b37","#84ba27","#cfdb55"][i%4]);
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
    flowers.instanceMatrix.needsUpdate=true;
    bits.instanceMatrix.needsUpdate=true;
    if(bits.instanceColor)bits.instanceColor.needsUpdate=true;
  };
}
