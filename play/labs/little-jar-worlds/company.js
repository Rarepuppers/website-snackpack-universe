import * as T from "./vendor/three.module.min.js";

// Each small scene is attached to a real prop. Nothing is written into the
// construction log, and an interrupted performance has no effect on the prop.
export const moments={
  Ripple:["reed","Ripple noses the reeds","seed_dish","halflog"],
  Saffron:["boulder","Saffron leaps onto warm stone","rockrose","barktube"],
  Pico:["branch","Pico spreads his wings","flowers","perch"],
  Fern:["lily_pad","Fern dips the lily pad","berry_bowl","branch"],
  Pip:["books","Pip turns a page","mug","armchair"],
  Crumbs:["counter","Crumbs slides a plate","loaf","oven"],
  Luna:["moonflower","Luna folds her wings","waterbloom","perch"]
};
export function company(stage){
  const page=new T.Group();
  const paper=new T.Mesh(new T.BoxGeometry(.103,.004,.119),new T.MeshStandardMaterial({color:"#fff2bd"}));
  paper.position.x=.051;page.add(paper);
  const plate=new T.Mesh(new T.CylinderGeometry(.088,.064,.019,20),new T.MeshStandardMaterial({color:"#ffecc6",roughness:.28}));
  const bun=new T.Mesh(new T.SphereGeometry(.047,12,7),new T.MeshStandardMaterial({color:"#cd762c"}));
  bun.scale.y=.62;bun.position.y=.027;plate.add(bun);
  stage.scene.add(page,plate);
  page.visible=plate.visible=false;
  let action;
  const orbit=stage.orbit;
  return {
    start(name,target,friend){
      this.stop();
      action={name,target,friend,from:friend.position.clone(),elapsed:0};
      document.body.classList.add("performing");
      action.camera={...orbit,target:orbit.target.clone()};
    },
    stop(){
      page.visible=plate.visible=false;
      if(action?.camera)Object.assign(orbit,action.camera);
      document.body.classList.remove("performing");
      action=null;
    },
    play(dt,props,pond,reduced){
      if(!action)return false;
      const {name,target,friend,from}=action;
      const entry=props.get(target.id);
      if(entry?.rec!==target||!friend.visible||(name==="Fern"&&!pond.at(target.x,target.z))){
        this.stop();return false;
      }
      const t=action.elapsed+=dt;
      if(t>4.5){this.stop();return false;}
      const u=reduced?1:T.MathUtils.smoothstep(t,.36,1.5);
      const beat=reduced?.7:Math.sin(Math.PI*T.MathUtils.smoothstep(t,1.55,3.8));
      const obj=entry.obj, dest=obj.getWorldPosition(new T.Vector3());
      const body=obj.children[0];
      if(!body.geometry.boundingBox)body.geometry.computeBoundingBox();
      dest.y+=body.geometry.boundingBox.max.y*obj.scale.y;
      if(name==="Fern"){
        obj.position.y-=.017*beat;
        dest.y-=.017*beat;
        friend.children[0].position.y=0;
        if(!reduced&&t>=1.5&&t-dt<1.5)pond.ripple(target.x,target.z);
      }else if(name==="Ripple"){
        dest.y=obj.position.y+.045;dest.z+=.092;
        dest.x+=.095*beat;
        if(!reduced&&t>=1.5&&t-dt<1.5)pond.ripple(target.x,target.z);
      }else if(name==="Saffron"){
        dest.y+=.04*beat;friend.userData.head.rotation.z=.29*beat;
      }else if(name==="Pico"){
        dest.y+=.068+.077*beat;
        friend.userData.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.3+1.2*beat));
      }else if(name==="Pip"){
        page.visible=true;page.position.copy(dest);page.position.y+=.006;
        page.rotation.set(0,obj.rotation.y,Math.PI*(reduced?.55:T.MathUtils.smoothstep(t,1.5,3.5)),"YXZ");
        dest.x-=.14;dest.y-=.065;
      }else if(name==="Crumbs"){
        plate.visible=true;
        plate.position.copy(obj.localToWorld(new T.Vector3(-.105+.21*beat,body.geometry.boundingBox.max.y+.015,0)));
        dest.z-=.115;dest.y-=.038;
      }else{
        friend.userData.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.36+1.04*beat));
        dest.y+=.035;
      }
      const view=action.camera;
      const zoom=reduced?1:Math.min(T.MathUtils.smoothstep(t,0,1),1-T.MathUtils.smoothstep(t,3.7,4.5));
      orbit.target.lerpVectors(view.target,dest,zoom);
      orbit.target.y+=.09*zoom;
      orbit.pol=T.MathUtils.lerp(view.pol,1.14,zoom);
      orbit.az=T.MathUtils.lerp(view.az,name==="Crumbs"?0:.22,zoom);
      orbit.dist=T.MathUtils.lerp(view.dist,name==="Crumbs"?3.2:2.7,zoom);
      friend.position.lerpVectors(from,dest,u);
      friend.position.y+=Math.sin(u*Math.PI)*.19;
      friend.rotation.set(.08*beat,stage.orbit.az+.4*(1-u),0);
      if(friend.userData.head)friend.userData.head.rotation.x=-.18+.11*beat;
      return true;
    }
  };
}
