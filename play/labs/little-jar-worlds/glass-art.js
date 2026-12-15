import * as T from "./vendor/three.module.min.js";
import {angle,level} from "./living.js";

// Draw one small atlas when a colony changes stage. The wall follows the
// actual vessel mesh, including the angled faces of tanks and wide jars.
export function patch(c,k,n,trail,event){
  const ellipse=(x,y,w,h,r,color)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,r,0,Math.PI*2);c.fill();
  };
  const path=(x,y,a,b,u,v,color,w)=>{
    c.strokeStyle=color;c.lineWidth=w;c.lineCap="round";
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.stroke();
  };
  function leaf(x,y,d,s){
    c.save();c.translate(x,y);c.scale(d*s,s);
    c.fillStyle="#234f36";c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-7,-26,18,-28,34,-34);c.quadraticCurveTo(36,-1,0,0);c.fill();
    ellipse(16,-16,20,10,-.75,"#73a33b");
    path(0,0,9,-13,30,-29,"#d0df73",1.5);c.restore();
  }
  if(k==="vine"){
    for(let j=0;j<(event===3?2:1);j++){
      c.save();if(j){c.translate(256,0);c.scale(-1,1);}
      let x=89,y=254;
      for(let l=0;l<7;l++){
        const a=92+27*Math.sin(l*1.6)+l*5,b=225-l*31;
        path(x,y,x,b,a,b,"#345735",6);path(x+1,y,x+1,b,a,b,"#abc446",2);
        leaf(a,b,l%2?1:-1,1.15-l*.071);x=a;y=b;
      }
      c.restore();
    }
  }else{
    const film=k==="film";
    for(let i=0;i<155;i++){
      const x=18+(i*83)%220,h=32+155*Math.sin((x-18)/220*Math.PI)**2;
      const y=244-h*((i*7)%29)/29;
      ellipse(x,y,film?15:10,film?14:19,.4*Math.sin(i),film?"#488e55a0":"#3c6531");
      ellipse(x,y-5,film?7:6,film?7:12,.3,["#7eae45","#a8bd52","#619539"][i%3]);
      if(i%6===0)ellipse(x-2,y-9,2,4,.4,"#e1ec93");
    }
    if(!film)for(let l=0;l<4;l++){
      const x=80+33*l,y=45+14*Math.sin(l*3.7);
      path(x,165,x-24,76,x,y,"#709533",4);ellipse(x+4,y,9,5,.5,"#efb94e");
    }
    if(trail||event===0){
      c.globalCompositeOperation="destination-out";
      path(20,184,109,58,228,160,"black",20);
      c.globalCompositeOperation="source-over";
    }
    for(let i=0;i<6;i++){
      const x=40+32*i,y=156+30*Math.sin(i);
      if(event===1){ellipse(x,y,11,6,.4,"#563d29");ellipse(x-2,y-3,7,4,.4,"#fff2ca");}
      if(event===2){ellipse(x,y-66,16,12,.2,"#1b613f");ellipse(x,y-70,14,8,.2,"#bed957");}
      if(event===4||film){ellipse(x,y,7,9,0,"#b2e9d984");ellipse(x-2,y-3,3,3,0,"white");}
    }
  }
}

export function glassArt(stage){
  let sheet,mesh,signature="";
  const ray=new T.Raycaster(),eye=new T.Vector3();
  function rebuild(items,s){
    if(!sheet){sheet=document.createElement("canvas");sheet.width=768;sheet.height=256;}
    const c=sheet.getContext("2d");c.clearRect(0,0,768,256);
    const pos=[],uv=[],idx=[];
    stage.jarBack.updateWorldMatrix(true,false);
    items.forEach(([k,p],index)=>{
      const n=level(p),a=angle(p.i),base=p.y-.01;
      const height=k==="film"?p.water-base:Math.min(1.87-base,(k==="vine"?.41:.22)*(1+n*.66));
      const width=(s.mode===2?.67:.46)*(1+n*.38);
      c.save();c.translate(256*index,0);
      patch(c,k,n,p.trail,s.event?.id);c.restore();
      for(let y=0;y<=6;y++)for(let x=0;x<=8;x++){
        const theta=a+width*(x/8-.5),b=base+height*y/6;
        ray.ray.origin.set(0,b,0);ray.ray.direction.set(Math.sin(theta),0,Math.cos(theta));
        const hit=ray.intersectObject(stage.jarBack,false)[0];
        const r=(hit?.distance??stage.jarBack.scale.x)-.009;
        const i=pos.length/3;
        pos.push(r*Math.sin(theta),b,r*Math.cos(theta));
        uv.push((index+x/8)/3,y/6);
        if(x&&y)idx.push(i-10,i-1,i,i-10,i,i-9);
      }
    });
    if(!mesh){
      const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false});
      mat.forceSinglePass=true;
      mesh=new T.Mesh(new T.BufferGeometry(),mat);mesh.userData.noPick=true;
      mesh.name="Living glass";mesh.renderOrder=3;stage.scene.add(mesh);
    }
    mesh.material.map.needsUpdate=true;
    mesh.geometry.dispose();
    const geo=mesh.geometry=new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setAttribute("color",new T.Float32BufferAttribute(new Float32Array(pos.length/3*4).fill(1),4));
  }
  let lastAz,opacity,polished,items=[];
  return (s,hide,refresh,polish=false)=>{
    if(refresh){
      items=Object.entries(s?.patches||{}).filter(([,p])=>p.active&&!p.cleared);
      const key=JSON.stringify([stage.shape,stage.wide,s?.mode,s?.event?.id,items.map(([k,p])=>[k,p.i,p.y,p.water,p.trail,level(p)])]);
      if(signature!==key&&items.length&&s.mode){rebuild(items,s);lastAz=undefined;}
      signature=key;
    }
    if(!mesh)return;
    mesh.visible=!!s?.mode&&s.view!==2&&!hide&&!!items.length;
    if(!mesh.visible||lastAz===stage.orbit.az&&opacity===s.view&&polished===polish)return;
    lastAz=stage.orbit.az;opacity=s.view;polished=polish;
    const {position,color}=mesh.geometry.attributes;
    eye.set(Math.sin(lastAz),0,Math.cos(lastAz));
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i);
      const near=T.MathUtils.smoothstep((x*eye.x+z*eye.z)/Math.hypot(x,z),-.22,.22);
      const alpha=opacity===1?.22-.17*near:.94-.8*near;
      color.setW(i,polish?alpha*(1-.98*near):alpha);
    }
    color.needsUpdate=true;
  };
}
