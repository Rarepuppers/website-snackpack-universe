import * as T from "./vendor/three.module.min.js";
import {animal} from "./wildlife.js";
import {phase} from "./studies.js";

// Reuse the journal actors, with a separate instance so a visit never
// interrupts the hosted life cycle.
export function fieldActors(stage){
  const cluster=new T.Group(),cocoon=new T.Group();
  const shell=new T.SphereGeometry(1,9,7);
  const bead=(parent,color,x,y,z,w,h,d)=>{
    const mesh=new T.Mesh(shell,new T.MeshStandardMaterial({color}));
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  for(let i=0;i<7;i++)bead(cluster,"#fff1ac",.022*Math.cos(i),.012*(i%2),.023*Math.sin(i),.013,.016,.013);
  bead(cocoon,"#abc759",0,0,0,.034,.075,.034);
  for(let i=0;i<3;i++)bead(cocoon,"#668c3c",0,.023*i-.026,0,.035,.006,.035);
  const life=[cluster,animal("caterpillar"),cocoon,animal("moth")];
  const mark=new T.Group();
  bead(mark,"#92bf51",0,.115,.063,.025,.055,.012).rotation.z=.6;
  bead(mark,"#fbc24b",.021,.08,.065,.006,.046,.005).rotation.z=.5;
  stage.scene.add(...life);
  return (j,props,h,e,pond,t,now,replay)=>{
    for(const m of life)m.visible=false;
    if(replay||!e)return;
    const book=h.of("books").find(r=>r.on);
    if(book)props.get(book.id)?.obj.add(mark);else mark.removeFromParent();
    const cycle=j.cycle;
    if(cycle&&now>=cycle.start){
      const host=props.get(cycle.host);
      if(host?.rec.family===cycle.family){
        const i=phase(cycle.start,now),m=life[i];
        m.visible=true;
        m.position.copy(host.obj.localToWorld(new T.Vector3(.06,.18,.084)));
        if(i===3){
          m.position.y+=.105+.05*Math.sin(t*3);m.position.x+=.105*Math.cos(t*2);
          m.userData.wings?.forEach((w,k)=>w.rotation.z=(k?1:-1)*(.62+.4*Math.sin(t*11)));
        }
        m.rotation.y=stage.orbit.az;
      }
    }
    for(const b of h.of("boat")){
      const boat=props.get(b.id)?.obj;
      if(!boat)continue;
      boat.position.x=b.x;boat.position.z=b.z;
      const basin=pond.basin(b.x,b.z);
      const pad=basin&&e.pads.find(p=>pond.basin(p.x,p.z)===basin);
      if(!pad)continue;
      const d=Math.hypot(pad.x-b.x,pad.z-b.z);
      if(d<=.26)continue;
      const f=(1-.26/d)*(.5-.5*Math.cos(t*.57));
      for(let k=1;k<=Math.ceil(d*f/.025);k++){
        const u=Math.min(f,k*.025/d),x=b.x+(pad.x-b.x)*u,z=b.z+(pad.z-b.z)*u;
        if(pond.basin(x,z)!==basin)break;
        boat.position.set(x,pond.at(x,z)+.003,z);
      }
    }
  };
}

// Draw a sampled profile through the wet litter or through the centre.
export function section(canvas,ground,pond,point,hidden,reduced,plants=[],tone=0){
  const c=canvas.getContext("2d"),z=point?.z||0;
  const radius=Math.sqrt(Math.max(.01,ground.radius**2-z*z));
  const colors={gravel:"#b29d83",charcoal:"#433b42",duff:"#a16c36",volcanic:"#763733",peat:"#49312b",compost:"#795339",mud:"#453430",clay:"#bc613a",soil:"#704432",pebbles:"#ae9983",sand:"#e6bd73",moss:"#829f41"};
  // Fit the vertical scale to this particular section so a shallow
  // crossing still shows both banks, the waterline and any stacked pours.
  const cells=Array.from({length:600},(_,i)=>ground.cell((i/300-1)*radius,z));
  const level=k=>Math.max(0,pond.level[k]-.06);
  const max=Math.max(.015,...cells.map(k=>Math.max(level(k),ground.H[k])));
  const scale=143/max;
  const sky=c.createLinearGradient(0,90,0,280);
  sky.addColorStop(0,"#eedcb3");sky.addColorStop(1,"#fcf5dd");
  c.fillStyle=sky;c.fillRect(0,0,600,280);
  c.fillStyle="#694630";c.fillRect(0,265,600,15);
  for(let i=0;i<600;i++){
    const cell=cells[i],stack=ground.cols[cell];
    let y=265;
    if(level(cell)){
      const h=scale*level(cell);
      c.fillStyle=["#51a6b2","#87994a","#c37731"][tone];c.fillRect(i,y-h,1,h);
      c.fillStyle="#ade5db";c.fillRect(i,y-h,1,5);
      c.fillStyle="#357e89";c.fillRect(i,y-h*.24,1,h*.24);
    }
    for(const l of stack){
      c.fillStyle=colors[l.m];const h=l.h*scale;c.fillRect(i,y-h,1,h+1);y-=h;
      c.fillStyle=l.m==="moss"?"#acd55d":"#ab7e56";
      c.fillRect(i,y,1,Math.min(5,h));
      if(h>12&&i%8===0){
        if(["gravel","pebbles","volcanic"].includes(l.m)){
          c.fillStyle=i%16?"#f0d3ab99":"#33232999";c.beginPath();
          c.ellipse(i,y+6+(i*17)%(h-10),4,2.6,i*.19,0,Math.PI*2);c.fill();
        }else{c.fillStyle="#44261380";c.fillRect(i-3,y+6+(i*17)%(h-10),4,4);}
      }
    }
    c.fillStyle="#523427";c.fillRect(i,0,1,90);
    c.fillStyle="#936540";c.fillRect(i,0,1,34);
    c.fillStyle="#7d9c39";c.fillRect(i,0,1,9+5*Math.sin(i*.08));
  }
  // Root strokes only below planted families intersecting this slice.
  for(const {rec:r} of plants){
    if(!r.mists || r.p!=null || Math.abs(r.z-z)>.13)continue;
    const x=Math.round(300+r.x*300/radius),h=ground.H[cells[x]]*scale;
    if(!(h>6))continue;
    for(let k=-2;k<=2;k++){
      c.strokeStyle="#f7d499";c.lineWidth=1.8;c.beginPath();
      for(let i=0;i<16;i++){
        const u=x+Math.round(k*i*.77+2*Math.sin(i*.83+k));
        const dy=Math.min(h*.82,22+23*(r.stage||0))*i/16;
        if(!cells[u]||ground.H[cells[u]]*scale<h-dy)break;
        c.lineTo(u,265-h+dy);
      }
      c.stroke();
    }
  }
  for(let i=0;i<130;i++){
    c.fillStyle=i%2?"#38201665":"#ffdd9e66";
    c.beginPath();c.ellipse(i*73%600,14+i*19%73,2+i%6,2+i%3,i,0,7);c.fill();
  }
  c.lineCap="round";
  for(let k=0;k<9;k++){
    c.strokeStyle="#d3ad6c";c.lineWidth=3;c.beginPath();
    for(let i=0;i<52;i++)c.lineTo(k*77+10*Math.sin(i*.13+k),i+5);
    c.stroke();
  }
  c.fillStyle="#71432d";c.font="bold 18px system-ui";
  c.fillText("Jar section",18,114);
  if(!point)return;
  const x=i=>300+point.x/radius*190+i;
  for(let i=-63;i<=63;i++){
    c.fillStyle="#35201b";c.beginPath();c.arc(x(i),62+10*Math.sin(i*.077),11,0,7);c.fill();
  }
  if(!hidden)for(let i=-30;i<33;i+=5){
    c.fillStyle=i%2?"#d47a66":"#ffb38c";c.beginPath();c.arc(x(i),62+10*Math.sin(i*.077),7,0,7);c.fill();
  }
  if(!reduced)canvas.animate([{opacity:.35},{opacity:1}],{duration:540});
}
