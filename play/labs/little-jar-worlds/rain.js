// After the Rain. All coordinates are local to the settled jar. No simulation
// clock advances a witnessed scene and no decorative mesh participates in picks.
import * as T from "./vendor/three.module.min.js";
export const pages=[
  ["Silver trail","I found a little silver road."],
  ["A landing for Fern","I left two wet socks on the bank."],
  ["A fern of my own","That little curl looks just like home."]
];
export const complete=book=>pages.every((_,i)=>book?.[i]);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Find a connected strip of exposed moss. Prefer the front lip near a
// shelter so that the snail is visible even in the five-step starter jar.
export function trail(ground,pond,habitat){
  const n=pond.n,dx=pond.dx;
  const shelters=["log","fern"].flatMap(t=>habitat.of(t).filter(r=>r.p==null&&!pond.at(r.x,r.z)));
  let best,score=-Infinity;
  for(let j=0;j<n;j++){
    let row=[];
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*dx,z=(j+.5-n/2)*dx;
      if(ground.top(j*n+i)!=="moss"||pond.at(x,z)){row=[];continue}
      row.push({x,z});
      if(row.length>10)row.shift();
      const a=row[0],b=row.at(-1);
      for(const s of shelters.length?shelters:[null]){
        const end=s&&gap(a,s)<gap(b,s)?a:b;
        const d=s?gap(end,s):0;
        const near=s&&d<.32;
        const layer=ground.cols[j*n+i].at(-1);
      const value=Math.min(row.length,8)*.08+Math.min(.02,layer.h)*7+z*.16+
          (near?(s.t==="log"?1.5:1)-Math.abs(d-.14)*3+(z-s.z)*.9:0);
        if(value<=score)continue;
        score=value;
        best={from:end===b?a:b,to:end,shelter:near?s:null};
      }
    }
  }
  return best;
}
export function spot(path,t,ground){
  const x=T.MathUtils.lerp(path.from.x,path.to.x,t),z=path.to.z;
  return new T.Vector3(x,ground.heightAt(x,z)+.004,z);
}
export function rainScene(scene){
  const marks=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshBasicMaterial({transparent:true,opacity:.83,depthWrite:false}),36);
  marks.count=0;marks.frustumCulled=false;marks.raycast=()=>{};marks.renderOrder=5;
  scene.add(marks);
  const m=new T.Object3D(),c=new T.Color();
  function dot(p,w,h,d,color){
    m.position.copy(p);m.scale.set(w,h,d);m.updateMatrix();
    marks.setColorAt(marks.count,c.set(color));marks.setMatrixAt(marks.count++,m.matrix);
  }
  return (run,ground,pond,stage)=>{
    marks.count=0;
    if(!run)return;
    const {actor,path,bank,pad}=run,u=run.u;
    if(path){
      const t=Math.min(1,u*1.35),p=spot(path,t,ground);
      actor.position.copy(p);
      actor.rotation.y=stage.orbit.az+(path.to.x>=path.from.x?1:-1)*(.81+.09*Math.sin(u*6));
      const underLog=path.shelter?.t==="log";
      const settling=T.MathUtils.smoothstep(u,.78,1);
      actor.children[0].morphTargetInfluences[0]=underLog?settling:Math.max(0,1-Math.abs(u-.8)*13);
      actor.rotation.y+=settling*(underLog?.32:-.19);
      for(let i=0;i<21*t;i++){
        const f=i/21,q=spot(path,f,ground);
        q.y+=.023;q.z+=.004*Math.sin(i*.6);
        dot(q,.004+.006*f,.004,.006,i%4?"#b7eedf":"#fffad3");
      }
      const drop=spot(path,1,ground);
      if(path.shelter?.t==="fern"){
        drop.x=T.MathUtils.lerp(path.shelter.x,drop.x,Math.min(1,u*2));
        drop.z=T.MathUtils.lerp(path.shelter.z,drop.z,Math.min(1,u*2));
      }
      drop.y+=.045+.19*Math.max(0,1-u*u*4);
      dot(drop,.017,.021,.017,"#73dadd");
      dot(drop.add(new T.Vector3(.005,.009,.011)),.006,.006,.006,"#fffceb");
    }else{
      const t=T.MathUtils.smoothstep(u,0,.72);
      const p=actor.position;
      p.set(T.MathUtils.lerp(pad.x,bank.x,t),0,T.MathUtils.lerp(pad.z,bank.z,t));
      p.y=pond.at(p.x,p.z)||ground.heightAt(p.x,p.z);
      p.y+=.14*Math.sin(Math.PI*T.MathUtils.smoothstep(u,.35,.72))+.016;
      actor.rotation.y=stage.orbit.az;
      actor.rotation.z=u>.72&&u<1?.13*Math.sin(58*u):0;
      if(u>=.72)for(const side of [-1,1]){
        const q=p.clone();q.x+=side*.047;q.z+=.098;
        q.y=ground.heightAt(q.x,q.z)+.009;
        dot(q,.023,.004,.019,"#549ba9");
        for(let i=-1;i<=1;i++)dot(q.clone().add(new T.Vector3(i*.017,0,.022)),.007,.005,.008,"#9ee9ec");
      }
    }
    marks.instanceMatrix.needsUpdate=true;
    if(marks.instanceColor)marks.instanceColor.needsUpdate=true;
  };
}

// Small printed studies. Drawn locally at device-independent resolution.
export function sketch(canvas,index,panel){
  const x=canvas.getContext("2d");
  x.scale(2,2);x.lineCap="round";x.lineWidth=2.5;
  const oval=(a,b,w,h,color,angle=0)=>{
    x.fillStyle=color;x.beginPath();x.ellipse(a,b,w,h,angle,0,Math.PI*2);x.fill();
  };
  const line=(a,b,c,d,color)=>{
    x.strokeStyle=color;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke();
  };
  oval(42,43,35,8,"#cad99b");
  if(index===0){
    oval(42,38,25,7,"#e99b42");oval(57,33,10,10,"#ffc770");
    oval(35,28,17,17,"#aa4b29");oval(35,28,14,14,"#ffbc59");
    x.beginPath();x.strokeStyle="#973f26";
    for(let i=0;i<81;i++)x.lineTo(35+Math.cos(i/8)*i*.15,28+Math.sin(i/8)*i*.15);
    x.stroke();
    for(const a of [55,62]){line(a,25,a+1,19,"#b47533");oval(a+1,18,2,2,"#543423")}
  }else if(index===1){
    for(const a of [27,55]){
      oval(a,34,10,12,"#327b77",a===27?.35:-.35);
      for(let i=-1;i<=1;i++)oval(a+i*10,15+3*i*i,4,5,"#5eaaa4");
    }
  }else for(const a of [28,57]){
    if(panel!=null&&a!==(panel?57:28))continue;
    if(panel!=null)x.translate(42-a,0);
    const s=a===28?1:.68;
    line(a,43,a,43-34*s,"#386e37");
    x.beginPath();x.strokeStyle="#386e37";x.arc(a+4*s,43-34*s,4*s,Math.PI,Math.PI*2.8);x.stroke();
    for(let i=0;i<4;i++)for(const side of [-1,1])
      oval(a+side*7*s,40-(i*8+6)*s,(11-i)*s,4*s,i%2?"#79a83a":"#457e3f",-.5*side);
  }
}
