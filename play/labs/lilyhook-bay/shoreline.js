// One active painted skyline, shared geometry helpers for shore and pickups. The back shore is painted once, in world space.
// All foreground contact points remain in the original 3D coordinate system.
import * as T from "./vendor/three.module.min.js";
const tau=Math.PI*2;
export function landscape(id="lily",weather="clear",variant=0){
  const atoll=id==="reef",river=id==="river";
  const sea=atoll||id==="kelp",deep=id==="deep",tea=id==="lantern";
  const wet=weather==="rain",night=deep||weather==="night";
  const rng=window.LilyhookBay.mulberry32(476+["lily","kelp","lantern","deep","reef","river"].indexOf(id)*119);
  const paper=document.createElement("canvas");
  paper.width=1536;paper.height=672;
  const c=paper.getContext("2d");
  c.translate(768,672); c.scale(54,-48);
  function wash(y1,y2,...colors){
    const g=c.createLinearGradient(0,y1,0,y2);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    c.fillStyle=g;c.fillRect(-20,y1,40,y2-y1);
  }
  function oval(x,y,w,h,color,a=0){
    c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fillStyle=color;c.fill();
  }
  function twig(x,y,a,b,width,color){
    c.strokeStyle=color;c.lineWidth=width;c.lineCap="round";
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  }
  const pick=a=>a[Math.floor(rng()*a.length)];
  if(night)wash(0,20,"#8083ae","#403971","#16193f","#08112a");
  else if(wet)wash(0,20,"#eff1d5","#9ab4bf","#566c87");
  else if(river)wash(0,20,"#ffebb2","#9dd8dd","#4a9bb7","#275776");
  else if(sea)wash(0,20,"#ffedb3","#8dd8df","#509dc7","#46508c");
  else if(tea)wash(0,20,"#fff6bc","#ffae98","#ad80bc","#5c73ab");
  else wash(0,20,"#ffe9a1","#ffb279","#ef9390","#9193bf","#457eaa");
  const sx=sea||deep?2.45:-1.25,sy=5.45;
  if(night)for(let i=0;i<170;i++)oval(rng()*28-14,2+rng()*12,.016+rng()*.023,.022,"#fffadcac");
  if(!wet){
  const glow=c.createRadialGradient(sx,sy,.45,sx,sy,6.6);
  glow.addColorStop(0,"#ffffc6");glow.addColorStop(.25,"#ffdb83ad");glow.addColorStop(1,"#ffb56500");
  if(night){
    for(let r=3;r>.5;r-=.2)oval(sx,sy,r,r,"#cdeaff08");
    oval(sx,sy,.56,.56,"#fffde5");
  }else{oval(sx,sy,7,7,glow);oval(sx,sy,.75,.75,"#fffee0");}
  }
  for(let k=0;k<42;k++){
    const x=rng()*35-17,y=3+rng()*13;
    for(let i=0;i<16;i++){
      const u=rng()*3-1.5,v=.08+rng()*.38*(1-Math.abs(u)/2);
      oval(x+u,y+v,.28+rng()*.7,v,night?"#8982c312":"#fff2be40");
      oval(x+u,y+v+.07,.3+rng()*.77,v,night?"#99a7d811":"#ffe0cb72");
    }
  }
  for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(-20,0);
    for(let x=-20;x<=20;x+=.065){
      const y=3.8-j*.91+.72*Math.cos(x*.65+2+j*2)+.34*Math.sin(x*1.41+j)+.18*Math.sin(3.1*x+j)+rng()*.105;
      c.lineTo(x,atoll?.45+y*.16:(sea||deep)?.52+(y-.2)*(.32+Math.min(.62,Math.abs(x)*.09)):y);
    }
    c.lineTo(21,0);c.fillStyle=night?["#554d83","#343e68","#1c3151"][j]:river?["#97b8b1","#658f8d","#406e6e"]:sea?["#9dc1bb","#6e9fa5","#447582"][j]:["#e49e83","#b38988","#788887"][j];c.fill();
  }
  if(!night)wash(0,3.5,"#fff5b0b0","#ffe6aa00");
  // Smaller clumps and lighter edges suggest distance across the inlet.
  function crown(x,y,r,colors){
    oval(x,y,r,r*.73,colors[0]);
    for(let i=0;i<26;i++){
      const a=rng()*tau,d=r*Math.sqrt(rng()),u=Math.cos(a)*d,v=Math.sin(a)*d*.68;
      oval(x+u,y+v,r*(.17+rng()*.28),r*(.16+rng()*.24),colors[v>0?1:0]);
    }
    for(let i=0;i<125;i++){
      const a=rng()*tau,d=r*Math.sqrt(rng())*1.19,u=Math.cos(a)*d,v=Math.sin(a)*d*.8;
      const tone=(v-u*.45)/r+rng()*.55;
      oval(x+u,y+v,r*(.022+rng()*.108),r*(.018+rng()*.044),colors[tone>.98?3:tone>.62?2:1],rng()*.95-.28);
    }
  }
  if(!sea&&!deep)for(let i=0;i<110;i++){
    const x=-18+i*.33,r=.18+rng()*.52;
    crown(x,1.22+r*.56+Math.sin(x*.85)*.25,r,["#668376","#789475","#abb477","#dfc578"]);
  }
  if(!night)wash(0,1.9,"#fbd58ba0","#fff6cc00");
  const poly=(color,...points)=>{
    c.fillStyle=color;c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fill();
  };
  if(atoll){
    // Low coral cay, a sand spit and wind-bent coconut palms.
    for(const [x,w] of [[-4.2,4.8],[5.7,3.1]]){
      oval(x,.72,w,.39,"#f6ca88");
      oval(x,.81,w*.94,.32,"#fff0b2");
      for(let j=0;j<32;j++){
        const u=rng()*2-1;
        crown(x+u*w*.81,1.03,.14+.41*(1-u*u)*rng(),["#255958","#317361","#78a253","#d8c956"]);
      }
      for(let j=0;j<6;j++){
        const base=x+(rng()-.5)*w,h=1.1+1.6*rng(),lean=(rng()-.55)*1.4;
        const trunk=t=>base+lean*t*t-.2*Math.sin(t*3);
        for(let i=0;i<20;i++){
          twig(trunk(i/20),1+h*i/20,trunk((i+1)/20),1+h*(i+1)/20,.093-.043*i/20,i%3?"#775437":"#aa8050");
        }
        for(let k=0;k<10;k++){
          const leafX=trunk(1),span=(k%2?-1:1)*(.28+rng()*.94),rise=.14+rng()*.67;
          const tint=pick(["#1d6155","#447947","#316448","#7aa441"]);
          let a=leafX,b=h+1;
          for(let i=1;i<=20;i++){
            const t=i/20,u=leafX+span*t,v=h+1+rise*Math.sin(t*2.8)-.29*t;
            twig(a,b,u,v,.023,tint);
            twig(u,v,u+span*.074,v-.19*Math.sin(t*3),.034,tint);
            a=u;b=v;
          }
        }
      }
    }
  }else if(river){
    // Two converging banks leave a sliver of water under the footbridge.
    for(const sign of [-1,1]){
      for(let i=0;i<42;i++){
        const x=sign*(1.55+i*.27),y=1.12-i*.011,h=.86+2.85*rng();
        twig(x,y,x,y+h,.055,"#523f31");
        for(let j=0;j<19;j++){
          const f=j/19,w=.235*h*(1-f)*(.64+rng()*.5),v=y+h*(.13+.87*f);
          const tones=["#1a4d44","#275b47","#41714d","#5b884d"];
          poly(tones[Math.floor(f*4)],[x-w,v-.07],[x+.02,v+h*.22],[x+w*.91,v-.06],[x,v+.04]);
          for(let needle=0;needle<13;needle++){
            const u=rng()*2-1;
            const xx=x+w*u,yy=v+.14*h*(1-Math.abs(u))-.07;
            twig(xx,yy,xx+u*.08,yy-.065-rng()*.07,.028,u<-.4?"#71904c":tones[j%3]);
          }
        }
        const r=.072+rng()*.184;
        oval(x,y-.1,r*1.6,r,"#4e6462");
        oval(x-.02,y-.06,r*1.36,r*.8,pick(["#8ea287","#779376","#698165"]));
        oval(x-.06,y+.04,r*.82,r*.28,"#bbb48b");
      }
    }
    for(let k=0;k<2;k++){
      const y=1.35+k*.38;
      twig(-2.3,y,2.3,y,.067,"#714839");
      twig(-2.3,y+.042,2.3,y+.042,.027,"#f4bb75");
    }
    for(let i=-8;i<=8;i++)twig(i*.26,1.32,i*.26,1.79,.045,"#5e4337");
    for(const x of [-1.38,1.38])twig(x,.72,x,1.38,.128,"#493529");
    for(let i=0;i<50;i++)oval((rng()-.5)*3.2,.73+rng()*.38,.11*rng(),.017,"#e2ffec");
  }else if(sea||deep){
    // Cliff strata, a switchback path and a headland landmark.
    for(let i=0;i<6;i++){
      const y=.55+i*.21;
      poly(deep?["#162038","#263451"][i%2]:["#445a64","#576666","#957667"][i%3],
        [-8,y],[-3,y+.26],[-.55-i*.31,y+.43],[.9-i*.48,y+.03],[1-i*.46,.42],[-8,.4]);
    }
    // Wind-scoured fissures and ledge highlights.
    for(let i=0;i<52;i++){
      const x=-5.5+rng()*5.91, y=.77+rng()*Math.min(1.04,(.72-x)*.35);
      twig(x,y,x-.12-rng()*.38,y+.08,.022+rng()*.042,deep?"#60669778":"#dbb39087");
    }
    for(let i=0;i<20;i++)oval(-5+rng()*4,1.88+rng()*.16,.28,.13,deep?"#293854":"#668253");
    c.save(); c.translate(-1.95,1.98);
    if(sea){
      poly("#fff7d7",[-.52,0],[.49,0],[.28,2.16],[-.29,2.16]);
      poly("#e85737",[-.43,.62],[.43,.62],[.38,1.13],[-.38,1.13]);
      poly("#472f443b",[.18,0],[.5,0],[.28,2.16],[.09,2.16]);
      for(const y of [.25,1.53])twig(-.12,y,-.12,y+.19,.105,"#30435c");
      twig(-.45,2.19,.45,2.19,.13,"#24475b");
      c.fillStyle="#ffcc57";c.fillRect(-.26,2.24,.52,.42);
      for(const x of [-.27,0,.27])twig(x,2.23,x,2.67,.045,"#27344a");
      poly("#b63421",[-.46,2.67],[0,3],[.46,2.67]); twig(0,3,0,3.33,.045,"#33435c");
      c.fillStyle="#fbead0";c.fillRect(-1.6,0,1.19,.51);
      poly("#bf462d",[-1.8,.5],[-1.2,.89],[-.72,.89],[-.31,.5]);
      for(let j=0;j<4;j++)twig(-1.43+j*.25,.17,-1.43+j*.25,.34,.12,"#415971");
    }else{
      poly("#171d39",[-2.8,-1.33],[-1.29,.1],[1.08,.28],[1.97,-1.36]);
      oval(0,.69,1.11,1.19,"#6985a0");
      oval(.18,.69,.93,1.17,"#394778");
      for(let j=0;j<8;j++){
        const a=.21*j;
        twig(.18+Math.cos(a)*.91,.69+Math.sin(a)*1.14,.18+Math.cos(a+.21)*.91,.69+Math.sin(a+.21)*1.14,.035,"#97c3de");
      }
      twig(.22,1.7,.96,2.37,.28,"#1b2650");
      twig(.86,2.27,1.05,2.46,.37,"#739799");
      c.fillStyle="#202748";c.fillRect(-1.25,-.2,2.5,1.09);
      twig(-1.29,.91,1.29,.91,.09,"#83c6c7");
      for(let j=0;j<8;j++)twig(-1+j*.28,.23,-1+j*.28,.56,.095,j%3?"#ffe590":"#578eaf");
    }
    c.restore();
    if(variant){
      twig(3.9,.76,3.9,1.88,.036,"#3a4960");
      poly(deep?"#7281b3":"#fff1c6",[3.84,1.8],[3.84,.95],[3.11,.95]);
      poly("#885042",[3.08,.88],[4.36,.88],[4.15,.67],[3.29,.67]);
    }
  }else{
  // A small boathouse over the water. Keep its roof clear of the bobber.
  for(const x of [-.55,.05,.68])twig(x,.49,x,1.38,.045,"#674441");
  c.fillStyle="#a15139";c.fillRect(-.63,.72,1.4,.82);
  for(let i=0;i<14;i++)twig(-.58+.1*i,.78,-.58+.1*i,1.5,.018,"#ce7542");
  c.fillStyle="#4c3840";c.fillRect(-.21,.74,.54,.64);
  c.fillStyle="#ffda7b";c.fillRect(-.51,1.04,.18,.24);c.fillRect(.43,1.04,.18,.24);
  c.fillStyle="#3e5552";c.beginPath();c.moveTo(-.82,1.43);c.lineTo(-.38,1.91);c.lineTo(.49,1.91);c.lineTo(.92,1.43);c.fill();
  twig(-.81,1.45,.93,1.45,.055,"#ffbb59");twig(-.4,1.93,.5,1.93,.04,"#ffd484");
  twig(-1.4,.71,1.5,.71,.1,"#714538");
  for(let i=0;i<30;i++){
    const x=-9+i*.68,h=.85+rng()*2.1;
    if(x> -1.5 && x<1.9)continue;
    twig(x,.63,x,h,.12,"#665848");
    for(let j=0;j<4;j++)crown(x+rng()-.5,h+rng()*.8,.45+rng()*.46,
      pick([["#275e5a","#42775b","#79a154","#e3c864"],["#974739","#cf633b","#ed9244","#ffd776"],["#395957","#577956","#9ba94b","#ffd365"]]));
  }
  // Slender moorings and the roof of a little side shed.
  for(const x of [-1.2,-.86,.8,1.36]){
    twig(x,.39,x,.97,.061,"#573937");twig(x-.025,.77,x-.025,.96,.018,"#ffce81");
  }
  twig(-.52,1.48,-.23,1.86,.032,"#e8b369");
  twig(-.15,1.48,-.07,1.86,.022,"#c99359");
  twig(.69,1.48,.38,1.86,.025,"#dda965");
  twig(.26,1.48,.15,1.86,.024,"#daa86b");
  if(tea){
    for(let i=0;i<3;i++){
      const h=1.52+i*.38,w=1.19-i*.19;
      c.fillStyle="#a84439";c.fillRect(-w*.6,h,w*1.2,.31);
      for(let j=-2;j<=2;j++)twig(j*.2,h,j*.2,h+.22,.105,"#ffcf73");
      poly("#253c50",[-w-.26,h+.41],[-w*.75,h+.27],[0,h+.66],[w*.75,h+.27],[w+.26,h+.41],[w*.8,h+.08],[-w*.8,h+.08]);
    }
    twig(0,2.83,0,3.35,.04,"#ffcf73");
    for(let j=0;j<40;j++){
      const x=j*.1-.4,y=.66+.54*Math.sin(j*Math.PI/40);
      twig(x,y,x+.1,y+.04*Math.cos(j*Math.PI/40),.135,"#852c24");
      twig(x,y+.32,x+.1,y+.32+.04*Math.cos(j*Math.PI/40),.057,"#fa6237");
      if(j%4===0)twig(x,y,x,y+.4,.052,"#af3925");
    }
    for(let i=0;i<8;i++){
      twig(-3.84,1,-3+i*.15,2.3+i*.3,.145,"#54363c");
      crown(-3+i*.15,2.3+i*.3,.72,["#183c42","#24524c","#458160","#c3b864"]);
    }
  }
  }
  if(night||wet){ c.fillStyle=night?(deep?"#060b282f":"#110f4d86"):"#45678266"; c.fillRect(-18,0,36,15); }
  // Sunlit haze down the valley, interrupted by long reflections.
  if(night)wash(0,.7,"#0b244f","#3c5884","#545791");
  else if(atoll)wash(0,.7,"#128e9a","#47c7bb","#b3e5ce");
  else if(river)wash(0,.7,"#256057","#498f81","#9ac0a3");
  else if(sea)wash(0,.7,"#0b7280","#3498a3","#8ec6be");
  else wash(0,.7,"#367872","#85ae88","#fac680");
  for(let i=0;i<500;i++){
    const x=-12+rng()*24,y=rng()*.64;
    oval(x,y,.045+rng()*.5,.004+rng()*.019,Math.abs(x-sx)<rng()*1.6?(night?"#bcecff":"#ffe4a5"):"#54877c66");
  }
  if(id==="lily"){
  // Near willow. Build the boughs first so there is daylight between tassels.
  for(let k=0;k<13;k++){
    const h=4.3+rng()*3.6,x=-5.95+rng()*3.8;
    twig(-6,.4,-5.6,h*.7,.27,"#614335");
    twig(-5.6,h*.7,x,h,.14,"#5e4338");
    crown(x,h,.64+rng()*.7,["#204c43","#38674a","#8da53c","#dfd04c"]);
    for(let j=0;j<13;j++){
      const px=x+rng()*1.6-.8,l=.35+Math.pow(rng(),1.5)*4.1;
      const tint=pick(["#395d36","#72953e","#adc03b","#547827","#e1c639"]);
      let ax=px,ay=h;
      for(let n=1;n<l*11;n++){
        const u=px+.1*Math.sin(n*.23+j)+n*.004,v=h-n*.092;
        twig(ax,ay,u,v,.012,tint);
        oval(u+(n%2?.033:-.033),v,.029,.098,tint,(n%2?.47:-.25));
        ax=u;ay=v;
      }
    }
  }
  for(let j=0;j<150;j++){
    const x=-11+rng()*22;
    if(Math.abs(x)<1.3)continue;
    oval(x,.68,.18+rng()*.38,.08+rng()*.21,pick(["#46574b","#708550","#b5ac5e","#526a48"]));
  }
  // An off-centre canopy and soft willow tips frame the negative space.
  for(let j=0;j<6;j++){
    const px=-5.55+j*.53;
    crown(px,7.2+Math.cos(j*.85)*.4,.72,["#315749","#4e7542","#91a537","#f0d557"]);
    for(let k=0;k<9;k++){
      const ax=px+rng()*.75-.32, end=3.75+rng()*3.5;
      const tint=pick(["#63883c","#83a442","#c1bb47","#547827"]);
      for(let y=7.1;y>end;y-=.1)oval(ax+.06*Math.sin(y*4+k),y,.038,.098,tint,.38);
    }
  }
  for(let k=0;k<25;k++){
    const x=-7+rng()*17;
    if(Math.abs(x)<1.35)continue;
    const h=.28+rng()*.71;
    for(let j=0;j<12;j++){
      const dx=rng()*.55-.24;
      twig(x,.54,x+dx,.61+rng()*h,.023,pick(["#778442","#557643","#ffcf70"]));
    }
  }
  }
  if(tea){
    twig(-6,.4,-4.7,5.8,.35,"#502c49");
    twig(-4.85,4.5,-2.24,5.35,.19,"#6a3a43");
    for(let j=0;j<13;j++)crown(-5+j*.23,5.5+Math.sin(j*.49),.66,night?["#3c234f","#703778","#ad6596","#e78faf"]:["#962456","#df6082","#ffadc1","#ffe2db"]);
    for(let j=0;j<7;j++){
      const x=-4.1+j*.47,y=1.45+.19*Math.cos(j);
      twig(x,.67,x,y,.058,"#572238");oval(x,y,.15,.21,"#ff7842");oval(x,y,.09,.17,"#ffdf74");
    }
  }
  if(night && !deep){ c.fillStyle="#0d194961";c.fillRect(-18,0,36,14); }
  if(wet){c.fillStyle="#54768a45";c.fillRect(-18,0,36,14);}
  const final=document.createElement("canvas");
  final.width=768;final.height=336;
  final.getContext("2d").drawImage(paper,0,0,768,336);
  const tex=new T.CanvasTexture(final);
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.MirroredRepeatWrapping;
  tex.repeat.x=2.4;tex.offset.x=-.7;
  // Tall phones see above the 14-unit painting. Extend only its upper
  // edge with clamp-to-edge sampling, keeping the waterline and sun fixed.
  const paintedHeight=14, panelHeight=22;
  tex.repeat.y=panelHeight/paintedHeight;
  const panel=new T.Mesh(new T.PlaneGeometry((1536/54)*2.4,panelHeight),new T.MeshBasicMaterial({map:tex,toneMapped:false,fog:false}));
  panel.position.set(0,panelHeight/2-.01,-11);
  return panel;
}

// Bake shared primitives into a single static mesh for each layer.
export function clay(detail=8){
  const pos=[],rgb=[],ix=[],norm=[];
  const sphere=new T.SphereGeometry(1,detail,detail===8?5:3);
  const pole=new T.CylinderGeometry(1,1,1,8);
  const box=new T.BoxGeometry();
  const v=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),n=new T.Matrix3();
  function put(geo,color,p,s,rotation){
    const base=pos.length/3,c=new T.Color(color);
    m.compose(p,rotation,s);n.getNormalMatrix(m);
    for(let i=0;i<geo.attributes.position.count;i++){
      v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(m);
      pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(n);
      norm.push(v.x,v.y,v.z);
      rgb.push(c.r,c.g,c.b);
    }
    for(const i of geo.index.array)ix.push(base+i);
  }
  const solid=geo=>(color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>put(geo,color,new T.Vector3(x,y,z),new T.Vector3(w,h,d),q.setFromEuler(new T.Euler(rx,ry,rz)));
  function rod(c,a,b,r){
    const p=new T.Vector3(...a),delta=new T.Vector3(...b).sub(p);
    put(pole,c,p.addScaledVector(delta,.5),new T.Vector3(r,delta.length(),r),q.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
  }
  function mesh(){
    const g=new T.BufferGeometry();
    for(const [name,data] of [["position",pos],["color",rgb],["normal",norm]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(ix);
    return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.87}));
  }
  return {rod,mesh,orb:solid(sphere),brick:solid(box)};
}

export function wharf(id="lily"){
  const {rod,mesh,orb,brick}=clay(), r=window.LilyhookBay.mulberry32(314);
  // Scalloped ends, tool marks, dark recesses and individual brass pegs.
  for(let i=0;i<14;i++){
    const x=3+i*.47, end=1.35+r()*.11;
    const tan=["#ba6133","#d47f42","#bf6839","#dc8a4b"][i%4];
    brick(tan,x,.85,end-1.9,.46,.26,3.8);
    rod("#ea9958",[x-.19,.97,end],[x+.19,.97,end],.031);
    if(i%3){
      orb("#803d29",x,.84,end+.002,.11,.062,.015);
      orb("#ed9b5a",x,.84,end+.012,.074,.04,.013);
      orb("#602f28",x,.84,end+.022,.032,.022,.009);
    }else{
      rod("#914227",[x-.2,.88,end+.003],[x+.13,.86,end+.003],.012);
      rod("#ee9e51",[x-.05,.78,end+.004],[x+.18,.8,end+.004],.014);
    }
    for(let j=0;j<5;j++){
      const u=x+r()*.38-.19;
      rod("#9f522f",[u,.982,end-.03],[u+.04,.982,end-r()*1.53-.16],.008);
    }
    for(const z of [-2,1.15])orb("#80442d",x,.986,z,.045,.012,.048);
  }
  for(const z of [1.1,-1.9]){
    brick("#703b29",6,.56,z,6.4,.31,.34);
    brick("#99512d",6,.64,z+.175,6.4,.049,.034);
    for(const x of [3.2,5.87,8.7]){
      rod("#90502e",[x,0,z],[x,1.61,z],.19);
      rod("#444942",[x,-.08,z],[x,.23,z],.192);
      rod("#29615a",[x,-2.54,z],[x,-.08,z],.179);
      rod("#854626",[x,.08,z],[x+.69,.6,z],.095);
      for(let i=0;i<10;i++){
        const a=tau*i/10,u=x+.193*Math.sin(a),v=z+.193*Math.cos(a);
        rod(i%2?"#643524":"#b46a39",[u,.23,v],[u,.41+r()*.6,v],.013);
      }
      for(let i=0;i<4;i++)rod(i%2?"#edbd70":"#d59754",[x,1.12+i*.092,z],[x,1.2+i*.092,z],.218);
      rod("#ffbe74",[x,1.59,z],[x,1.64,z],.194);
      rod("#995427",[x,1.64,z],[x,1.647,z],.127);
      rod("#ffc584",[x,1.647,z],[x,1.652,z],.097);
      orb("#84432d",x+.015,1.33,z+.21,.076,.093,.054);
    }
  }
  // A receding rope rail and a lantern on the back edge.
  for(const x of [3.23,4.86]){
    rod("#875133",[x,.96,-1.95],[x,1.83,-1.95],.12);
    rod("#fac27a",[x,1.8,-1.95],[x,1.88,-1.95],.13);
  }
  for(let j=0;j<10;j++){
    const point=t=>[3.23+t*1.63,1.63-.3*Math.sin(t*Math.PI),-1.91];
    rod("#d79c5d",point(j/10),point((j+1)/10),.042);
  }
  if(id==="deep"){
    // Sheltered charting station with brass instruments and a blue shutter.
    for(let j=0;j<10;j++)brick(j%2?"#285569":"#356373",5.25+j*.34,2,-1.7,.33,2,.15);
    brick("#241f39",6.8,3.14,-.76,3.95,.21,2.52,.15);
    brick("#d58d44",6.8,2.92,.51,4,.12,.16);
    for(const x of [5.16,8.41]){
      rod("#773e27",[x,.97,.31],[x,2.97,.31],.097);
      for(const y of [1.26,2.85])rod("#ebad52",[x,y,.31],[x,y+.1,.31],.115);
    }
    brick("#803d2b",6.84,1.65,-.44,3.37,.17,1.41);
    for(let j=0;j<5;j++)brick("#ffe57c",5.57+j*.58,2.37,-1.58,.45,.58,.04);
    rod("#db995b",[5.69,1.69,.08],[5.69,2.15,.08],.07);
    rod("#ebbd70",[6.14,2,.08],[5.36,2.54,.08],.123);
    rod("#437385",[5.48,2.45,.08],[5.26,2.61,.08],.168);
  }else if(id==="lantern"){
    for(let i=0;i<15;i++){
      const x=5.19+i*.21;
      rod("#bf4135",[x,1,-.84],[x,1.55,-.84],.044);
      if(i%5===0){
        rod("#693131",[x,1,-.84],[x,2.39,-.84],.078);
        orb("#ec4927",x,2.38,-.84,.23,.34,.23);
        for(let j=0;j<6;j++)rod("#ffb646",[x-.2,2.19+j*.076,-.69],[x+.2,2.19+j*.076,-.69],.015);
        brick("#264751",x,2.74,-.84,.41,.096,.43);
      }
    }
    rod("#ea5434",[5.09,1.64,-.84],[8.38,1.64,-.84],.078);
  }else{
  // Café awning with a shallow pitch and rolled valance.
  for(const x of [5.5,8.06]){
    rod("#85512f",[x,1,-1.64],[x,3.89,-1.64],.081);
    rod("#77402c",[x,2.54,-1.64],[x,3.32,.09],.054);
    rod("#633427",[x,3.21,.13],[x,2.88,.13],.018);
    orb("#ffb034",x,2.75,.13,.161,.213,.161);
    for(const y of [2.52,2.96])rod("#713b2a",[x,y,.13],[x,y+.05,.13],.09);
  }
  for(let j=0;j<9;j++){
    const x=5.25+j*.385,tint=j%2?"#ffe5b0":"#cd3932";
    brick(tint,x,3.57,-.88,.389,.105,2.36,.26);
    brick(tint,x,3.14,.25,.39,.29,.08);
    orb(tint,x,3.02,.25,.195,.14,.049);
    rod("#ffcf8c",[x-.19,3.29,.29],[x+.19,3.29,.29],.023);
  }
  brick("#804328",6.97,1.41,-.39,3,.8,.73);
  for(let j=0;j<10;j++)brick(j%2?"#19716a":"#278578",5.62+j*.297,1.4,-.01,.28,.79,.13);
  brick("#dc8950",6.95,1.86,-.34,3.16,.15,.99);
  for(let i=0;i<5;i++)orb("#fff0bb",6+i*.31,2.05,.05,.14,.12,.14);
  }
  orb("#63322a",4.09,.996,.41,.64,.025,.4);
  return mesh();
}

export function fishingRod(){
  const {rod,orb,mesh}=clay();
  // Cork grip, brass line guides and reel, anchored to the original tip.
  const tip=t=>[2.3+1.29*t,4.1-1.31*t-1.49*t*t,.3+.63*t];
  for(let j=0;j<25;j++)rod(j%5?"#6b3220":"#ffe385",tip(j/25),tip((j+1)/25),.025+.029*j/25);
  rod("#ce8045",tip(.85),tip(1),.078);
  orb("#da5938",3.58,1.61,.87,.16,.14,.16);
  rod("#18565b",[3.56,1.47,.9],[3.56,1.47,1.15],.153);
  orb("#e69c4e",3.56,1.47,1.16,.086,.086,.04);
  return mesh();
}

export function garden(){
  const {mesh,orb,rod}=clay(6),r=window.LilyhookBay.mulberry32(208);
  // A notched leaf made from raised radial ribs and a cup of two-tone petals.
  for(const [x,z,size,flower] of [[-2.3,1.3,.8,1],[-1.25,.2,.6,0],[-.33,.82,.68,1],[.74,-1.53,.61,0],[1.49,-2.1,.52,1],[-3,-2,.82,0],[-5,1.3,.88,1],[5,-3,.6,0]]){
    orb("#226553",x,.025,z,size,.04,size*.84);
    for(let i=0;i<13;i++){
      const a=i*5.75/13+.31,dx=Math.cos(a),dz=Math.sin(a);
      orb(i%3?"#6ca535":"#80ae39",x+dx*size*.49,.073,z+dz*size*.49,size*.51,.046,size*.23,0,-a,.04);
      rod("#bdd450",[x,.112,z],[x+dx*size*.91,.122,z+dz*size*.91],.011);
    }
    if(flower){
      for(let i=0;i<18;i++){
        const a=i*tau/9+(i<9?0:.35),rad=size*(i<9?.31:.17);
        orb(i<9?"#eb5180":"#ffb4b9",x+Math.cos(a)*rad,.21+(i<9?0:.095),z+Math.sin(a)*rad,size*.14,size*.35,size*.093,0,-a,i<9?-1.07:-.63);
      }
      orb("#ffc735",x,.41,z,.113,.08,.113);
    }
  }
  for(let i=0;i<32;i++){
    const x=-5.4+r()*3.2,y=.41+r()*1.38,z=-3+r()*2;
    rod("#6e922f",[x,0,z],[x+.3,y,z],.027);
    if(i%3===0)orb("#984f21",x+.29,y,z,.077,.25,.073,0,0,-.21);
  }
  for(let i=0;i<14;i++){
    const x=-3+r()*1.2,y=.3+r()*.5,z=.06+r();
    orb(i%3?"#5a8c2b":"#9fb72f",x,y/2,z,.045,y*.55,.04,0,0,r()-.5);
  }
  return mesh();
}


// A shallow clinker hull. Build each strake between successive curved ribs.
function boat(){
  const {orb,brick,rod,mesh}=clay();
  const rim=(i,j)=>{
    const u=i/14, bend=(2*u-1)**2;
    return [5.8+(u-.5)*(5.8+.19*j),-.24+.23*j+bend*.48,(1-bend)*(.84+.093*j)+.12];
  };
  for(let j=0;j<6;j++)for(let i=0;i<14;i++){
    const a=rim(i,j),b=rim(i+1,j);
    rod(["#142f40","#853934","#d95533","#eee0ad","#167277","#693621"][j],a,b,.14);
    if(j===4)orb("#eebd5d",a[0],a[1],a[2]+.136,.036,.036,.02);
    rod("#693623",[a[0],a[1],-a[2]],[b[0],b[1],-b[2]],.133);
  }
  brick("#76432a",5.64,.79,-.1,4.6,.18,1.88);
  for(let i=0;i<10;i++)brick(i%2?"#d88a4d":"#c77947",3.62+i*.45,.924,0,.441,.109,1.82);
  for(const x of [5.54,7.74])rod("#8a4430",[x,1,-.96],[x,3.46,-.96],.104);
  brick("#136069",6.61,2.2,-1.07,2.38,2.49,.245);
  for(let j=0;j<3;j++)brick("#ffdf93",5.92+.7*j,2.71,-.91,.57,.88,.09);
  brick("#c0412c",6.57,3.51,-.26,2.93,.21,2.18);
  brick("#fff3bb",6.57,3.38,.85,2.93,.12,.09);
  for(let i=0;i<20;i++){
    const at=t=>[5.6+.44*Math.cos(t),1.1+.44*Math.sin(t),1.47];
    rod(i%5<2?"#fff2cb":"#ea4c24",at(tau*i/20),at(tau*(i+1)/20),.105);
  }
  rod("#7b4226",[6.84,3.54,-.76],[6.84,4.72,-.76],.054);
  brick("#e1462d",7.2,4.46,-.76,.72,.34,.04);
  rod("#e6a553",[6.4,1.93,1.31],[3.27,.19,1.46],.053);
  orb("#c77638",3.35,.23,1.46,.44,.1,.045,0,0,.48);
  return mesh();
}

function breakers(id){
  const {orb,mesh}=clay(6),deep=id==="deep";
  const rnd=window.LilyhookBay.mulberry32(9713);
  for(let j=0;j<16;j++){
    const x=-2.79-rnd()*5.1,z=-2-rnd()*5;
    orb(deep?"#283451":"#645551",x,.04,z,.37+rnd(),.12+rnd()*.62,.41,0,.1,rnd()*.32);
  }
  return mesh();
}

export function shoreKit(id){
  const root=new T.Group(),rod=fishingRod(),deck=id==="kelp"?boat():wharf(id);
  const flowers=id==="kelp"||id==="deep"?breakers(id):garden();
  const rig=new T.Group();rig.add(deck,rod);
  root.add(rig,flowers);
  // Pivot at the grip, keeping the line tied to the same moving tip.
  rod.geometry.translate(-3.59,-1.3,-.93);
  rod.position.set(3.59,1.3,.93);
  return {root,rig,flowers,update(t,bend,tip){
    flowers.position.y=.012*Math.sin(t*1.35);
    rig.position.y=id==="kelp"?.041*Math.sin(t*1.27):0;
    rod.rotation.z=-.13*bend;
    tip.set(-1.29,2.8,-.63).applyQuaternion(rod.quaternion).add(rod.position).add(rig.position);
  }};
}
