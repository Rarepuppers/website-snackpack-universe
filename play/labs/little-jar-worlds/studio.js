import * as T from "./vendor/three.module.min.js";
export const seasons=["Evergreen","Spring","Summer","Autumn","Winter"];
export const weather=["Follow dial","Sun shower","Morning fog","Gentle storm"];
export const trims=["Bare glass","Cork & ribbon","Rosewood stand","Jade stand"];

// Decorative changes never satisfy a letter or move a socket.
export function studio(stage){
  const stand=new T.Mesh(new T.CylinderGeometry(1.07,1.12,.067,64),new T.MeshStandardMaterial({roughness:.44}));
  stand.position.y=.008;
  const lid=new T.Group();
  const cork=new T.Mesh(new T.CylinderGeometry(.69,.64,.15,64),new T.MeshStandardMaterial({color:"#bc8453"}));
  cork.position.y=2.48;
  const ribbon=new T.Mesh(new T.TorusGeometry(.69,.031,8,64),new T.MeshStandardMaterial({color:"#bc3732",roughness:.36}));
  ribbon.rotation.x=Math.PI/2;ribbon.position.y=2.49;
  lid.add(cork,ribbon);
  const flecks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial(),54);
  const tmp=new T.Object3D();
  flecks.frustumCulled=false;
  stage.scene.add(lid,stand,flecks);
  return j=>{
    const season=j.season||0,style=j.trim||0,w=j.weather||0;
    const scale=j.wide?1.3:1;
    lid.visible=style===1&&!stage.shape;
    stand.visible=style>=2;
    stand.material.color.set(style===3?"#327965":"#723d29");
    for(const m of [lid,stand])m.scale.set(scale,1,scale);
    const fog=stage.scene.fog;
    fog.near=stage.orbit.dist+(stage.closeSubject?.16:w===2?.25:1.1);
    fog.far=fog.near+(stage.closeSubject?1.55:w===2?6:8);
    if(w===2)fog.color.lerp(new T.Color("#edf2e9"),.6);
    if(w===1||w===3){
      stage.glassUniforms.rain.value=stage.room.skyU.rain.value=w===1?.55:1;
      if(w===3)stage.sun.intensity*=.55;
    }
    flecks.visible=season!==0;
    if(!season)return;
    const t=stage.reduced?0:stage.time;
    flecks.material.color.set(["","#ffb7be","#ffdf74","#e77725","#f6fcff"][season]);
    for(let i=0;i<flecks.count;i++){
      const a=i*2.4,r=Math.sqrt((i*37%59)/59)*.72*scale;
      const y=.19+1.63*(1-((i*.413+t*(season===2?.045:.086))%1));
      tmp.position.set(Math.cos(a)*r+.07*Math.sin(t+a),y,Math.sin(a)*r);
      tmp.rotation.set(a+t,i,a+.7*t);
      const s=season===3?.024:season===1?.017:.009;
      tmp.scale.set(s,s*.59,season===4?s:.004);
      tmp.updateMatrix();flecks.setMatrixAt(i,tmp.matrix);
    }
    flecks.instanceMatrix.needsUpdate=true;
  };
}

export async function printAlbum(canvas,panels){
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff3db";ctx.fillRect(0,0,600,820);
  ctx.fillStyle="#385135";ctx.font="bold 27px Georgia";ctx.textAlign="center";
  ctx.fillText("Little Jar Worlds",300,42);
  for(let i=0;i<4;i++){
    const panel=panels[i],x=38+(i%2)*274,y=66+Math.floor(i/2)*373;
    ctx.fillStyle="#e8dcbe";ctx.fillRect(x, y,250,310);
    ctx.fillStyle="#544027";ctx.font="bold 17px sans-serif";
    if(!panel){ctx.fillText("View "+(i+1),x+125,y+154);continue;}
    const image=new Image();image.src=panel.image;await image.decode();
    ctx.drawImage(image,x,y,250,310);
    ctx.fillText(panel.caption,x+125,y+333,256);
    ctx.font="14px sans-serif";ctx.fillText(new Date(panel.at).toLocaleDateString(),x+125,y+353);
  }
}
