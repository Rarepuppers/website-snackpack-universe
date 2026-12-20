// Lily Pond, offline art study. The back shore is painted once, in world space.
// All foreground contact points remain in the original 3D coordinate system.
import * as T from "../vendor/three.module.min.js";
const tau=Math.PI*2;
function landscape(){
  const rng=window.LilyhookBay.mulberry32(476);
  const paper=document.createElement("canvas");
  paper.width=3072;paper.height=1600;
  const c=paper.getContext("2d");
  c.translate(1536,1600); c.scale(80,-80);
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
  wash(0,20,"#ffe9a1","#ffb279","#ef9390","#9193bf","#457eaa");
  const sx=-1.25,sy=5.45;
  const glow=c.createRadialGradient(sx,sy,.45,sx,sy,6.6);
  glow.addColorStop(0,"#ffffc6");glow.addColorStop(.25,"#ffdb83ad");glow.addColorStop(1,"#ffb56500");
  oval(sx,sy,7,7,glow);oval(sx,sy,.75,.75,"#fffee0");
  for(let k=0;k<42;k++){
    const x=rng()*35-17,y=3+rng()*13;
    for(let i=0;i<16;i++){
      const u=rng()*3-1.5,v=.08+rng()*.38*(1-Math.abs(u)/2);
      oval(x+u,y+v,.28+rng()*.7,v,"#fff2be40");
      oval(x+u,y+v+.07,.3+rng()*.77,v,"#ffe0cb72");
    }
  }
  for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(-20,0);
    for(let x=-20;x<=20;x+=.065){
      const y=3.8-j*.91+.72*Math.cos(x*.65+2+j*2)+.34*Math.sin(x*1.41+j)+.18*Math.sin(3.1*x+j)+rng()*.105;
      c.lineTo(x,y);
    }
    c.lineTo(21,0);c.fillStyle=["#e49e83","#b38988","#788887"][j];c.fill();
  }
  wash(0,3.5,"#fff5b0b0","#ffe6aa00");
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
  for(let i=0;i<110;i++){
    const x=-18+i*.33,r=.18+rng()*.52;
    crown(x,1.22+r*.56+Math.sin(x*.85)*.25,r,["#668376","#789475","#abb477","#dfc578"]);
  }
  wash(0,1.9,"#fbd58ba0","#fff6cc00");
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
  // Sunlit haze down the valley, interrupted by long reflections.
  wash(0,.7,"#367872","#85ae88","#fac680");
  for(let i=0;i<500;i++){
    const x=-12+rng()*24,y=rng()*.64;
    oval(x,y,.045+rng()*.5,.004+rng()*.019,Math.abs(x-sx)<rng()*1.6?"#ffe4a5":"#54877c66");
  }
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
  const tex=new T.CanvasTexture(paper);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.MirroredRepeatWrapping;
  tex.repeat.x=1.64;tex.offset.x=-.32;
  const panel=new T.Mesh(new T.PlaneGeometry(38.4*1.64,20),new T.MeshBasicMaterial({map:tex,toneMapped:false,fog:false}));
  panel.position.set(0,9.99,-11);
  return panel;
}

// Bake shared primitives into a single static mesh for each layer.
function clay(){
  const pos=[],rgb=[],ix=[],norm=[];
  const sphere=new T.SphereGeometry(1,10,6);
  const pole=new T.CylinderGeometry(1,1,1,10);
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

function wharf(){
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
  orb("#63322a",4.09,.996,.41,.64,.025,.4);
  // Cork grip, brass line guides and reel, anchored to the original tip.
  const tip=t=>[2.3+1.29*t,4.1-1.31*t-1.49*t*t,.3+.63*t];
  for(let j=0;j<25;j++)rod(j%5?"#6b3220":"#ffe385",tip(j/25),tip((j+1)/25),.025+.029*j/25);
  rod("#ce8045",tip(.85),tip(1),.078);
  orb("#da5938",3.58,1.61,.87,.16,.14,.16);
  rod("#18565b",[3.56,1.47,.9],[3.56,1.47,1.15],.153);
  orb("#e69c4e",3.56,1.47,1.16,.086,.086,.04);
  return mesh();
}

function garden(){
  const {mesh,orb,rod}=clay(),r=window.LilyhookBay.mulberry32(208);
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
  // Flecks lie on the water plane, never in the fishing lane.
  for(let i=0;i<120;i++){
    const x=-1.1+(r()-.5)*5,z=-10+r()*9;
    orb(i%3?"#fbd381":"#fff3be",x,.021,z,.04+r()*.31,.008,.013+r()*.029);
  }
  return mesh();
}

export function installPierReview(api,state){
  const bar=document.createElement("div");
  bar.id="pier-study";
  bar.innerHTML=`<style>
    #pier-study{position:fixed;top:calc(env(safe-area-inset-top) + 9px);left:50%;transform:translateX(-50%);z-index:16;display:flex;background:#173c45ca;border-radius:24px;padding:3px;gap:2px}
    #pier-study[hidden]{display:none}
    #pier-study button{font:700 14px system-ui;background:none;color:white;border:0;box-shadow:none;border-radius:22px;width:38px;height:38px;min-height:0;padding:0}
    #pier-study button[aria-pressed=true]{background:#ffcc65;color:#123b45}
    body.pier-label #pearls:after{content:"Pearls";font-size:12px}
    @media(max-width:380px){#pier-study button{width:32px}body.pier-label #pearls{font-size:12px;padding:7px;gap:3px}body.pier-label #pearls:after{font-size:10px}}
    @media(max-width:365px){#pier-study{left:calc(50% - 18px)}.cast-hint{font-size:12px}.title b{font-size:29px}.daily{font-size:11px!important}}
    @media(orientation:landscape){#pier-study{top:70px;left:12px;transform:none}.daily{display:none!important}}
  </style>`+["Original","New pier and lilies","Full shoreline"].map((s,i)=>`<button aria-label="${s}" title="${s}">${"ABC"[i]}</button>`).join("");
  document.body.append(bar);
  let choice=2;
  function select(i){
    choice=i;
    [...bar.querySelectorAll("button")].forEach((b,k)=>b.setAttribute("aria-pressed",String(i===k)));
  }
  bar.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>select(i));
  for(const event of ["pointerdown","pointerup","touchstart","touchend"])bar.addEventListener(event,e=>e.stopPropagation());
  select(choice);
  const renderer=api.renderer,render=renderer.render.bind(renderer);
  const layers=new T.Group(),deck=wharf(),flowers=garden(),bank=landscape();
  layers.add(deck,flowers,bank);
  const motes=new T.BufferGeometry();
  const rng=window.LilyhookBay.mulberry32(451),pts=[];
  for(let j=0;j<34;j++)pts.push(rng()*11-4,.33+Math.pow(rng(),2)*3.8,-2-rng()*4);
  motes.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  const pollen=new T.Points(motes,new T.PointsMaterial({color:"#fff0a8",size:.052,transparent:true,opacity:.82,depthWrite:false}));
  layers.add(pollen);
  const hostScale=new T.Vector3(), hostPos=new T.Vector3();
  let host,dock,original;
  const before=new Map();
  renderer.render=(scene,camera)=>{
    const {mode,sheet,save}=state();
    const idle=mode==="dock"&&!sheet;
    bar.hidden=!idle;
    document.body.classList.toggle("pier-label",idle&&choice!==0);
    if(!host && (host=scene.getObjectByName("host-lily"))){
      host=host.parent;
      dock=host.parent;
      scene.add(layers);
      hostScale.copy(host.scale);hostPos.copy(host.position);
      original=dock.children.filter(o=>["Pier","Rod","Pads","Flowers","Reeds","FarTrees","Shore","Hills","Lamp"].includes(o.name));
      for(const m of original)before.set(m,m.visible);
    }
    if(host && scene===layers.parent){
      // This study is for clear Lily Pond. Other weather keeps its own light kit.
      const on=choice>0 && dock.visible && save.water==="lily" && save.weather==="clear";
      layers.visible=on;
      bank.visible=choice===2;
      for(const m of original){
        const background=["FarTrees","Shore","Hills"].includes(m.name);
        m.visible=before.get(m)&&(!on || (background && !bank.visible));
      }
      host.scale.copy(hostScale).multiplyScalar(on?1.24:1);
      host.position.copy(hostPos);
      if(on)host.position.y+=.14;
      const t=save.settings.calm?0:performance.now()*.001;
      pollen.visible=bank.visible&&!save.settings.calm;
      pollen.position.set(.3*Math.cos(t*.49),.13*Math.sin(t*.65),0);
      flowers.position.y=.013*Math.sin(t*1.35);
    }
    return render(scene,camera);
  };
}
