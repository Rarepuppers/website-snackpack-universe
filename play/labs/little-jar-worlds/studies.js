// Study evidence is recomputed from settled placements. IDs are local to
// this jar. Only a witnessed pose advances a resident observation.
export const studies=[
  ["Woodland bank","Float a pad beside a dry stone, branch or ledge on the same pool","Watch Fern reach the pad","Watch a firefly over this pool at dusk","I remember the cool jump from my bank."],
  ["Light on stone","Place a rock, ledge or stepping stone","See it in golden light","Return to morning","The shadow has moved across the stone."],
  ["Pip’s window","Grow a leafy plant by a chair","Watch Pip read with a lamp on","Change to morning after reading","This leaf kept my place."],
  ["Bakery windowsill","Grow mint, thyme or basil by the counter","Watch Crumbs inspect it with a loaf on display","Serve herb toast","The whole kitchen smells of toast."],
  ["Hollow wetland","Set a perch by wet reeds","Watch Luna settle on the perch","Watch the same moonflower at dusk and in morning","I followed a flower from moonrise to sunrise."],
  ["Reed nursery","Plant reeds at the water’s edge","Watch Ripple in morning light","Return at dusk","The shallows are full of life."],
  ["Stone garden","Plant a cactus by a boulder","Watch Saffron in golden light","Return in the morning","There’s dew between the spines."],
  ["Cloud canopy","Pair a branch with a tree","Watch Pico in rain","Wait for golden light","I can see the valley."]
];
export const notes=[
  ["Fern and a firefly","Two floating pads","A tunnel under wet leaves"],
  [],
  ["Two chairs with a lamp near just one","A leaf in a book","A framed print and planter"],
  ["Two pastries on one stand","Tea by the window","Serve seed crackers"],
  ["One light at a crossing","A window planter in bloom at dusk","Visit the reeds in rain"],
  ["Two floating lilies","Cattails in rain","Lantern at sunrise"],
  ["Two cacti","A sundial at dusk","Gold on an open geode"],
  ["Two orchids","A chime at dusk","A fern in morning light"]
];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function evidence(home,h,pond){
  const {of,facts:f}=h;
  const list=(...keys)=>keys.flatMap(of).filter(r=>r.p==null);
  const plants=list("ivy","fern","pilea","fittonia","planter","clover","maidenhair");
  const herbs=list("thyme","mint","basil");
  const pads=list("lily_pad").filter(r=>pond.at(r.x,r.z));
  const rests=list("branch","stone","boulder","log","barktube");
  const edges=r=>pond.cells.filter(p=>distance(p,r)<=.22);
  const wet=r=>pond.at(r.x,r.z)||pond.bank(r.x,r.z);
  const worm=list("litter","barktube","acorn").find(r=>wet(r)||f.rain);
  let actor,other,basin,ready=false;
  const pair=(a,b)=>a.some(x=>b.some(y=>{
    if(distance(x,y)>.59)return false;
    actor=x;other=y;return true;
  }));
  if(home===0){
    for(const pad of pads){
      const id=pond.basin(pad.x,pad.z);
      const bank=rests.find(r=>!pond.at(r.x,r.z)&&distance(r,pad)<.65&&edges(r).some(p=>pond.basin(p.x,p.z)===id));
      if(bank){actor=pad;other=bank;basin=id;ready=true;break;}
    }
  }
  if(home===1){actor=list("rock","stone","boulder")[0];ready=f.golden;}
  if(home===2){pair(list("armchair"),plants);ready=f.lampOn;}
  if(home===3){pair(herbs,list("counter"));ready=f.showLoaf||f.loafRack;}
  if(home===4){pair(list("perch"),list("reed","cattail").filter(wet));ready=true;}
  if(home===5){actor=list("reed").find(wet);ready=f.morning;}
  if(home===6){pair(list("cactus"),list("boulder"));ready=f.golden;}
  if(home===7){pair(list("branch"),list("tree"));ready=f.rain;}
  const chairs=list("armchair"), lamps=list("lamp").filter(l=>l.on);
  const lit=chairs.filter(c=>lamps.some(l=>distance(c,l)<.59));
  const extras=[
    [false,pads.length>=2,!!worm],[],
    [lit.length>0&&lit.length<chairs.length,of("books").some(r=>r.on),f.pressframe&&f.planter],
    [f.showTart,false,false],[f.span&&f.singleLight,f.planter&&f.dusk,actor&&f.rain],
    [pads.length>1,f.cattail&&f.rain,f.litLantern&&f.morning],
    [f.cactus>1,f.sundial&&f.dusk,f.cracked&&f.golden],
    [f.orchid>1,f.chime&&f.dusk,f.curlfern&&f.morning]
  ][home];
  return {actor,other,basin,ready,extras,worm,pads,moon:list("moonflower")[0]};
}
export const phases=["Egg cluster","Caterpillar","Pupa","Moth"];
export const nurseryStep=4*3600000;
export function phase(start,now){return Math.max(0,Math.min(3,Math.floor((now-start)/nurseryStep)));}
export function observe(j,home,e,f,now,seen,fire,meal){
  const s=j.study;
  if(!s?.enabled)return;
  const {actor,other,basin,ready,extras,moon}=e;
  const ids=[actor,other].filter(Boolean).map(r=>r.id);
  if(f.dusk&&moon)s.bud=moon.id;
  if(home===2&&seen&&ready&&!f.morning)s.read=actor?.id;
  const change=[fire&&f.dusk,s.leaves[1]&&f.morning,s.read===actor?.id&&f.morning,
    meal==="herb",moon&&s.bud===moon.id&&f.morning,s.leaves[1]&&f.dusk,s.leaves[1]&&f.morning,s.leaves[1]&&f.golden][home];
  const conditions=[actor,actor&&ready&&(home===1||seen),actor&&change];
  if(home===0)extras[0]=fire&&seen;
  if(home===3){extras[1]=meal==="tea";extras[2]=meal==="crackers";}
  let reveal;
  const record=(items,i,text)=>{
    if(items[i])return;
    items[i]={at:now,ids,basin};reveal=text;
  };
  conditions.forEach((ok,i)=>{if(ok)record(s.leaves,i,studies[home][i+1]);});
  if(j.stamps.length===6)extras.forEach((ok,i)=>{if(ok)record(s.notes,i,notes[home][i]);});
  if(!s.thriving&&s.leaves.filter(Boolean).length===3){s.thriving=now;reveal=studies[home][4];}
  if(reveal)s.pending=reveal;
  return {conditions,extras,reveal};
}
