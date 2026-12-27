import {Build,cyl,ball,box,cone} from '../kit3d.js';
import {TorusGeometry} from '../vendor/three.module.min.js';
import {createView} from '../render3d.js';
import {loadGeometryBank} from '../glb.js';
import {HONEY_HARBOUR,PAID_PROP_DIMS} from '../data/paid-places.js';
import {LEGS,HAIRS,SKINS} from '../data/kit.js';
import {mulberry32,pick} from '../rng.js';
import {ALL_PROP_DIMS} from '../fairness.js';

const gold='#ffbf32',red='#ea493c',teal='#26ac99',navy='#203950',white='#fff4d4',brown='#7c4836';
const ring=(r,w,arc)=>new TorusGeometry(r,w,6,18,arc);
function details(bank){
  const add=(id,b)=>bank.set('prop/'+id,b.done());
  // Small ornaments should not cast the default building-sized contact shadows.
  Object.assign(PAID_PROP_DIMS,{prints:[.2,.1,.1],hook:[.12,.12,.4],bunting:[.04,.04,.05],key:[.5,.23,.1],ball:[.38,.38,.3],fish:[.54,.26,.24],crab:[.48,.38,.3],flag:[.05,.05,.08]});
  const prints=new Build();
  for(let i=0;i<3;i++){
    const x=(i-1)*.29,z=(i%2)*.18;
    prints.add(ball(.096),'#70432d',{x,z,sy:.21});
    for(let j=-1;j<=1;j++)prints.add(ball(.04),brown,{x:x+.098-Math.abs(j)*.03,z:z-.112+j*.074,sy:.37});
  }
  add('prints',prints);
  const crab=new Build().add(ball(.24),red,{y:.18,sy:.65});
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)crab.add(box(.23,.06,.054),red,{x:s*.231,y:.09,z:(j-1)*.128,rz:-s*.38});
    crab.add(ball(.12),red,{x:s*.32,y:.29}).add(cone(.065,.16),red,{x:s*.38,y:.4,rz:-s*.35});
    crab.add(ball(.072),white,{x:s*.092,y:.32,z:.1}).add(ball(.041),navy,{x:s*.092,y:.357,z:.141});
    crab.add(cone(.102,.18),'#075995',{x:-.3+s*.105,y:.57,z:.18,rz:-s*1.57});
  }
  add('crab',crab.add(ball(.06),gold,{x:-.3,y:.57,z:.19}));
  const toy=new Build().add(ball(.265,2),red,{y:.123});
  toy.add(cyl(.27,.27,.113,20),white,{y:.125,rz:.8}).add(cyl(.273,.273,.05,20),gold,{y:.125,rz:.8});
  add('ball',toy);
  const key=new Build().add(box(.44,.085,.068),gold,{x:.09,y:.08})
    .add(box(.067,.08,.19),gold,{x:.27,y:.08,z:.065})
    .add(box(.055,.08,.14),gold,{x:.15,y:.08,z:.045})
    .add(ring(.061,.026),gold,{x:-.066,y:.084,rx:Math.PI/2});
  // Fan the raised scallop ribs from the hinge, leaving a fluted outer edge.
  for(let j=-3;j<=3;j++){
    const a=j*.29;
    key.add(ball(.058,2),j%2?'#ed6c55':'#ffb48a',{
      x:-.08-.134*Math.cos(a),y:.125-.012*Math.abs(j),z:.134*Math.sin(a),sx:2.65,ry:a});
  }
  add('key',key);
  for(const [i,c] of [red,teal,gold].entries()){
    const b=new Build().add(cyl(.028,.04,1.4),brown,{y:.7});
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      b.add(box(.31,.048,.64),j%2?white:c,{x:.28*Math.sin(a),y:1.17,z:.28*Math.cos(a),ry:a,rx:.49});
    }
    add('sun'+i,b.add(ball(.096),gold,{y:1.4}));
  }
  add('seal',new Build().add(ball(.22),'#6d8297',{sx:1.54,y:.17})
    .add(ball(.185),'#839bb2',{x:.19,y:.41}).add(ball(.1),white,{x:.23,y:.39,z:.153})
    .add(ball(.054),navy,{x:.25,y:.45,z:.22}).add(ball(.033),navy,{x:.12,y:.51,z:.11})
    .add(ball(.031),navy,{x:.31,y:.51,z:.095}).add(ball(.12),'#48607d',{x:-.35,y:.2,sy:.42,sz:1.52})
    .add(ball(.097),'#48607d',{x:.02,y:.13,z:.17,sz:1.6}));
  const anchor=new Build().add(ring(.09,.032),navy,{y:.7}).add(box(.061,.51,.061),navy,{y:.4})
    .add(box(.4,.062,.08),navy,{y:.51}).add(ring(.26,.035,Math.PI),navy,{y:.32,rz:Math.PI});
  for(const s of [-1,1])anchor.add(cone(.081,.14),navy,{x:s*.26,y:.33});
  add('anchor',anchor);
  add('locker',new Build().add(box(.65,.89,.54),navy,{y:.45}).add(box(.55,.74,.05),teal,{y:.45,z:.28})
    .add(cone(.154,.29),gold,{y:.58,z:.39}).add(ball(.052),gold,{y:.41,z:.39}).add(box(.75,.08,.59),red,{y:.92}));
  const cargo=new Build().add(box(.74,.66,.7),'#a96330',{y:.33});
  for(const x of [-.3,.3])cargo.add(box(.087,.72,.74),'#f8b667',{x,y:.36});
  for(const y of [.04,.64])cargo.add(box(.74,.062,.73),brown,{y});
  cargo.add(box(.078,.063,.89),gold,{y:.698,ry:.71});
  add('cargo',cargo);
  add('hook',new Build().add(box(.35,.4,.033),white,{y:.29,rx:-.4})
    .add(ring(.087,.022,Math.PI),navy,{y:.293,z:.065,rz:Math.PI})
    .add(box(.043,.13,.04),navy,{x:.087,y:.353,z:.056})
    .add(ring(.04,.018),navy,{x:.087,y:.441,z:.039})
    .add(cone(.049,.099),navy,{x:-.072,y:.332,z:.061,rz:-.33}));
  add('fish',new Build().add(ball(.158),'#9cdbe3',{y:.17,sx:1.92,sy:.77}).add(cone(.133,.196),'#436ca2',{x:-.31,y:.17,rz:-1.57})
    .add(ball(.038),navy,{x:.197,y:.224,z:.083}).add(cone(.084,.125),teal,{y:.3}));
  const ice=new Build().add(box(2.4,.46,.96),navy,{y:.25}).add(box(2.52,.14,1.02),'#dffaff',{y:.55});
  for(let i=0;i<28;i++)ice.add(box(.18,.15,.2),i%3?'#b6e8fa':'#ebfaff',{x:(i%9-4)*.255,z:(Math.floor(i/9)-1)*.21,y:.67,ry:i,rz:i*.5});
  add('ice',ice);
  for(const [id,colour] of [['stripe',red],['mint',teal],['orange','#f59431']]){
    const stand=new Build().add(box(2,.54,.86),brown,{y:.28});
    for(const sign of [-1,1])stand.add(cyl(.047,.05,1.48),navy,{x:.96*sign,y:.75,z:-.32});
    for(let i=-4;i<=4;i++){
      const x=i*.25,c=i%2?white:colour;
      stand.add(box(.25,.055,1.16),c,{x,y:1.44,rx:.38})
        .add(cyl(.124,.124,.1,9),c,{x,y:1.18,z:.523,rx:1.57})
        .add(box(.232,.42,.04),'#bd8051',{x:x*.88,y:.27,z:.44});
      for(let k=0;k<3;k++)stand.add(ball(.114,0),[gold,'#da524a','#8fbd5b'][Math.floor((i+4)/3)],{x:x*.88,y:.64,z:k*.22-.2});
    }
    add(id,stand);
  }
  const flag=new Build().add(cyl(.021,.025,1.1),brown,{y:.51}).add(ball(.05),gold,{y:1.1})
    .add(cone(.159,.43,3),red,{x:.227,y:.9,rz:-1.57,sz:.27});
  add('flag',flag);
  const pennants=new Build();
  for(const x of [-1.79,1.79])pennants.add(cyl(.038,.056,1.7),brown,{x,y:.85}).add(ball(.09),gold,{x,y:1.74});
  for(let i=-6;i<=6;i++){
    const x=i*.28,y=1.45+x*x*.08;
    pennants.add(box(.296,.027,.033),brown,{x,y,rz:x*.16})
      .add(cone(.164,.257,3),[white,red,gold,teal][(i+6)%4],{x,y:y-.132,rz:3.14,sz:.2});
  }
  add('bunting',pennants);
  const boxFish=new Build().add(box(1.55,.33,.67),'#875541',{y:.18});
  for(let i=-2;i<=2;i++)boxFish.add(ball(.136),'#48a7a1',{x:i*.29,y:.42,sz:1.7})
    .add(cone(.12,.13),navy,{x:i*.29,y:.45,z:-.234,rx:1.57}).add(ball(.026),white,{x:i*.29+.048,y:.53,z:.09});
  add('stock',boxFish);
}
export async function compose(id){
  const bank=new Map([...await loadGeometryBank(),...await loadGeometryBank('honey-harbour')]);
  details(bank);
  const market=id==='market',random=mulberry32(market?1559:5378);
  const figures=[],blocks=[],centres={},props=[];
  // Preserve the engine's three errand anchors off camera.
  props.push(['shellShop',4,-19,0,1],['fishingBoat',-13.1,-15,0,1],['lighthouse',11.2,-15,0,1]);
  const water=market?[[7.52,2.5,2.7,10],[-7.4,-4.54,4.5,3.16]]:[[-6.96,4.96,4.8,5],[-7.42,-4.85,4.62,3.8],[7.49,-3.94,3.23,5.22]];
  const paths=market?[[0,-1.7,15,1.48],[0,2.5,14,1.85],[4.32,1.55,1.85,11],[6.5,4.45,4,1.9]]:[[-1.2,-3,14,1.35]];
  function prop(type,x,z,s=1,angle=0,footprint){
    props.push([type,x,z,angle,s]);
    const [w,d,h]=footprint??ALL_PROP_DIMS[type]??[.78,.7,.7];
    blocks.push([x,z-h*s*.45,w*s*.53+.21,(d*.48+h*.48)*s+.28]);
  }
  const tag=(name,x,z,y)=>centres[name]=[Math.round(1024+128*x),Math.round(576+128*(z*.642788-(y-.2)*.766044))];
  function person(x,z,extra={}){
    figures.push({id:figures.length,x,z,y:0,rot:(random()-.5)*2,phase:0,kind:'npc',scale:.85+random()*.19,
      body:pick(random,['child','slim','round','elderly']),pose:pick(random,['wave','walk','point','stand']),
      head:pick(random,['cap','short','bun','straw','party','beanie','bow']),held:pick(random,['none','basket','flag','none','apple','balloon']),
      shirt:Math.floor(random()*19),legs:pick(random,LEGS),skin:pick(random,SKINS),hair:pick(random,HAIRS),...extra});
  }
  const hero=(name,x,z,extra)=>{
    person(x,z,{rot:.08,held:'none',scale:1.21,body:'round',...extra});
    tag(name,x,z,.48);blocks.push([x,z-.4,.74,1.27]);
  };
  const row=(n,type,x,z,dx,dz,s)=>{for(let i=0;i<n;i++)prop(type,x+dx*i,z+dz*i,s)};
  prop('fishingBoat',-6.89,-4.65,.75,13);
  prop('shellShop',-3.7,-4.72,.9);
  prop('shellShop',-.77,-5.19,.83);
  prop('lighthouse',6.88,-5.31,.91);
  row(4,'flowerbox',-4.68,-3.46,1.17,0,.82);
  row(8,'ropepost',-7.7,-2.54,.97,0,.9);
  if(market){
    prop('stripe',-4.43,-.25,1.16,-5,[2.1,1.2,1.6]);
    prop('mint',-7.1,.78,.89,9,[2.1,1.2,1.6]);
    prop('shellShop',2.83,-4.98,1.06);
    prop('ice',.44,.11,1,0,[2.52,1,.8]);
    prop('ice',4.99,-2.75,.85,0,[2.52,1,.8]);
    prop('fishingBoat',7.37,.53,.88,80);
    row(5,'ropepost',6.09,-1.4,0,1.16,.86);
    row(2,'barrel',-3.18,-2.79,.64,0,.79);
    row(3,'crate',-6.96,4.68,.84,0,.88);
    row(2,'table',-2.4,5.73,1.75,0,1);
    row(3,'crate',1.53,4.05,.79,0,.87);
    prop('orange',4.41,6.48,.81,0,[2.1,1.2,1.6]);
    prop('bunting',1.39,-2.57,.94);
    prop('stock',2.29,-.95,.95);
    prop('stock',-2.38,4.34,.89);
    prop('stock',-6.27,5.89,1);
    prop('stock',.06,-2.42,1);
    row(4,'flowerbox',-2.12,6.63,1.44,0,.95);
    prop('buoy',7,2.63,.92);
    hero('porter',-4.63,1.06,{head:'cap',shirt:4,pose:'carry'});
    prop('hook',-4.61,1.35,.95);
    prop('cargo',-.87,1.34,1.1);prop('hook',-.87,1.78,1.14);tag('crate',-.87,1.45,.36);
    prop('gull',2.32,.34,1.39);tag('gull',2.32,.34,.44);
    prop('locker',5.96,5.05,1.12);tag('locker',5.96,5.05,.5);
    hero('captain',-1.67,-3.48,{kind:'cast',look:'comb'});
    hero('corgi',-4.14,5.74,{kind:'cast',look:'corgi'});
    hero('cook',-6.65,2.54,{head:'chef',shirt:7});
    hero('seller',4.56,-.96,{head:'bun',shirt:1,pose:'carry'});prop('fish',4.56,-.67,.77);
    hero('cat',-2.71,2.66,{kind:'animal',look:'cat',colour:3,scale:1.52});
    prop('seal',5.76,1.89,1.44);tag('seal',5.76,1.89,.4);
    prop('anchor',-6.37,-1.75,1.19);tag('anchor',-6.37,-1.75,.48);
    prop('fish',.83,1.58,1.13);tag('fish',.83,1.58,.21);
    prop('key',2.46,5.52,1.29);tag('key',2.46,5.52,.13);
  }else{
    prop('fishingBoat',7.05,-2.55,.8,-14);
    prop('shellShop',3.06,-4.79,.87,-8);
    row(4,'beachchair',-7.44,.32,1.06,0,.95);
    row(3,'beachchair',3.62,4.78,1.27,0,1);
    row(3,'sandcastle',-.21,2.12,1.48,0,1.17);
    prop('sandcastle',1.25,1.52,1.66);
    prop('flag',1.25,1.55,2.05);
    prop('bunting',1.55,-2.74);
    prop('bunting',-1.33,6.94);
    row(4,'driftRock',-6.42,6.37,.74,.12,.64);
    row(4,'beachchair',4.49,6.53,1.02,0,.87);
    row(3,'shell',-1.74,1.67,.54,.04,.96);
    for(const [i,x,z] of [[0,-5.32,-.65],[1,4.89,3.8],[2,-2.68,4.1],[0,3.87,-1.27],[2,-1.22,-1.06]])prop('sun'+i,x,z,1.22,0,[1.37,1.33,1.4]);
    row(4,'driftRock',-7.75,2.84,.75,.16,.85);
    row(5,'shell',-3.4,5.53,1.02,.09,1.19);
    row(3,'barrel',5.92,-.92,.8,.04,.9);
    prop('buoy',-6.66,5.18,.85);
    prop('prints',-4.33,1.48,1.2,-11);tag('paw',-4.33,1.48,0);
    prop('ball',1.26,3.55,1.32);tag('ball',1.26,3.55,.24);
    prop('crab',5.39,-1.32,1.34);tag('crab',5.39,-1.32,.4);
    prop('key',-4.07,4.58,1.3);tag('key',-4.07,4.58,.15);
    hero('dog',-3.42,1.27,{kind:'animal',look:'puppy',colour:3,scale:1.61});
  }
  for(let i=0;i<4200 && figures.length<(market?118:98);i++){
    const x=random()*15.83-7.91,z=random()*11.76-4.78;
    // Leave a clear projected silhouette around every clue, including hats in front.
    if(Object.values(centres).some(([u,v])=>Math.abs(1024+x*128-u)<96 && Math.abs(576+82*z-24-v)<115))continue;
    if(water.some(([a,b,w,h])=>Math.abs(a-x)<w/2 && Math.abs(b-z)<h/2))continue;
    if(blocks.some(([a,b,w,h])=>Math.abs(x-a)<w && Math.abs(z-b)<h))continue;
    if(figures.some(f=>Math.hypot(f.x-x,(f.z-z)*.72)<.63))continue;
    person(x,z,random()<.12?{kind:'animal',look:pick(random,['hen','goose','sheep']),colour:Math.floor(random()*4)}:{});
  }
  const place={...HONEY_HARBOUR,bounds:{x0:-8,x1:8,z0:-5.94,z1:7.5},props,gags:[],water,paths,
    colour:{...HONEY_HARBOUR.colour,main:market?'#e0b886':'#f7d794'}};
  const canvas=document.querySelector('canvas'),view=createView(canvas,place,bank);
  Object.assign(view.view,{x:0,z:0,scale:64});
  view.motion(false);view.setCrowd(figures);view.render();
  return {png:canvas.toDataURL(),centres};
}
