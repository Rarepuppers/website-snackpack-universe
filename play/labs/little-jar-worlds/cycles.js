import {growth} from "./woodland.js";
import {broodStage,syncBrood} from "./neighbours.js";
import {PROPS} from "./props.js";
import {newcomers} from "./fauna.js";
import {seasons} from "./studio.js";
export const families=[
  ["pondFrog","Lily pool",["Frogspawn","Tadpole","Leggy tadpole","Tree frog"],"lily_pad","Float a lily pad on a pool",f=>f.afloat],
  ["swallow","Butterfly garden",["Leaf eggs","Caterpillar","Chrysalis","Butterfly"],"flowers","Plant wildflowers and a fern",f=>f.flowers&&f.fern],
  ["hatch","Snail clutch",["Pearl eggs","Hatchling snail","Young snail","Garden snail"],"log","Keep a log and moss together in the jar",f=>f.log&&f.moss],
];
export const sources=[
  ["Clear","A still surface"],
  ["Rain","Dew rings appear on the pool"],
  ["Pond","Frogspawn can develop among duckweed"],
  ["Spring","New aquatic plantings grow in two-hour stages"],
  ["Blackwater","Driftwood shelters a newt without a half log"],
  ["Mineral","Crystals call a glimmer to the water"],
  ["Snowmelt","Winter brings ice flowers to the surface"]
];
export function settle(j,h,now,pool){
  const f=h.facts;
  if(j.source===4&&f.pond&&f.driftwood)h.anchors.halflog=h.of("driftwood")[0];
  f.darkShelter=!!h.anchors.halflog;
  for(const [key,,,host,,test] of families){
    const raft=key==="pondFrog"&&j.source===2&&f.pond&&f.duckweed;
    if(key==="pondFrog"&&j.pondRest)continue;
    const active=key==="pondFrog"&&pool?!!pool.host:!!(test(f)||raft);
    if(active){
      j.nests||={};
      const n=j.nests[key]||={since:now,elapsed:0,seen:0};
      n.host=key==="pondFrog"&&pool?pool.host.t:raft?"duckweed":host;
    }
    syncBrood(j.nests?.[key],active,now);
  }
}
// Each entry is repeatable. Only the first observation gets a dated stamp.
export const sightings=[
  ...newcomers.map(v=>[v.name,v.hint,v.anchor,(j,f)=>Object.keys(v.needs).every(k=>f[k]),v.id]),
  ...[["Dew on moss","moss_cap"],["Drops on glass","gauge"],["Mushroom chorus","toadstool"],["A wet umbrella","leaf"],["Rain barrel","well"]].map(([name,t])=>{
    const id=t==="leaf"?"ivy":t;
    return [name,"Rainy Night + "+PROPS[id].name,id,(j,f)=>f.rain&&f[id]];
  }),
  ...[["First crocus",1,"snowbell"],["Golden reeds",2,"reed"],["Red harvest",3,"apple"],["Quiet pine",4,"pine"],["Winter berries",4,"lanternberry"],["Green shoots",1,"bamboo"],["Sun tea",2,"teapot"],["Last leaves",3,"leaves"]].map(([name,s,t])=>[name,seasons[s]+" + "+PROPS[t].name,t,(j,f)=>j.season===s&&f[t]]),
  ...[["A cup for two","cuppa","mug"],["Bakery dawn","loaf","oven"],["A tiny feast","picnic","berry_bowl"],["Sugar snow","shortbread","dryer"],["Lunch on the bank","sandwich","dryer"]].map(([name,key,t])=>[name,"Make "+PROPS[key==="cuppa"?"mug":key==="picnic"?"berry_bowl":key].name+" "+(key==="cuppa"?"rain tea":key==="picnic"?"rain picnic":"")+" and keep "+PROPS[t].name,t,(j,f)=>j.recipes.includes(key)&&f[t]]),
  ...["lily_pad","books","counter","moonflower","reed","boulder","branch"].map((t,i)=>["A visit with "+["Fern","Pip","Crumbs","Luna","Ripple","Saffron","Pico"][i],"Share "+PROPS[t].name+" with its resident",t,(j,f)=>j.friendship?.includes(t)&&f[t]]),
  ["Mineral glint","Mineral water + Crystal","crystal",(j,f)=>j.source===5&&f.pond&&f.crystal],
  ["Ice flowers","Snowmelt + Winter + Reeds","reed",(j,f)=>j.source===6&&j.season===4&&f.pond&&f.reed]
];
export function nurseryScene(T,scene,animal){
  const models=new Map(),geo=new T.SphereGeometry(.015,8,6);
  const tadpole=new T.SphereGeometry(.015,20,14);
  const ivory=new T.MeshStandardMaterial({color:"#fff3ca"});
  const dark=new T.MeshStandardMaterial({color:"#342138"});
  function model(key,phase){
    const id=key+phase;
    if(!models.has(id)){
      let g=new T.Group();
      const dot=(x,y,z,w,h,d,mat)=>{
        const m=new T.Mesh(key==="pondFrog"&&phase>0?tadpole:geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);
      };
      if(!phase){
        for(let i=0;i<5;i++)dot(.026*Math.cos(i*1.26),.018,.026*Math.sin(i*1.26),.94,1.2,.94,ivory);
      }else if(key==="pondFrog"&&phase<3){
        dot(0,.015,0,1.3,1,1.6,dark);dot(0,.014,-.029,.5,.45,1.8,dark);
        if(phase===2)for(const s of [-1,1])dot(s*.017,.013,-.018,.9,.44,.46,dark);
      }else if(key==="swallow"&&phase===2)dot(0,0,0,1.3,2.9,1.3,ivory);
      else g=animal(key==="swallow"?(phase===1?"caterpillar":"butterfly"):key==="pondFrog"?"froglet":"snail");
      models.set(id,g);scene.add(g);
    }
    return models.get(id);
  }
  // Keep a continuous swim path by turning back at the bank.
  let swimAngle=0, lastSwim=0, direction=1, lastPad;
  let lastRing=-1;
  const draw=(j,h,pond,ground,now,t,hide)=>{
    draw.young=null;
    for(const g of models.values())g.visible=false;
    if(hide||!h)return;
    for(const [key] of families){
      const n=j.nests?.[key];
      if(n?.since==null)continue;
      const stage=broodStage(n,now),r=h.of(n.host).find(r=>r.p==null&&(key!=="pondFrog"||r.id===n.hostId));
      if(!r)continue;
      if(key==="pondFrog"&&stage===3)continue;
      const g=model(key,stage);
      if(key==="pondFrog")draw.young=g;
      g.visible=true;
      let x=r.x,z=r.z,y=ground.heightAt(x,z);
      if(key==="pondFrog"){
        if(stage){
          // Stay outside the grown leaf, with the tail tangent to the rim.
          const radius=r.t==="lily_pad" ? .14*(r.sc||1)*(r.stage===2?1.06:1)+.032 : .13;
          const basin=pond.basin(x,z);
          if(!t||lastPad!==r){swimAngle=t;direction=1;lastSwim=t;lastPad=r}
          const delta=Math.max(0,Math.min(t-lastSwim,.1));
          lastSwim=t;
          for(let k=0;basin&&k<25;k++){
            // Scan for a new starting point only after the pad or water moves.
            const angle=swimAngle+(k<2 ? direction*delta : (k-1)*Math.PI/12);
            const u=r.x+radius*Math.sin(angle),v=r.z+radius*Math.cos(angle);
            if(pond.basin(u,v)===basin){
              x=u;z=v;swimAngle=angle;g.rotation.y=angle+direction*Math.PI/2;
              break;
            }
            if(!k)direction*=-1;
          }
        }
        y=pond.at(x,z)||y;
      }else if(key==="swallow"){
        y+=stage===3?.29+.04*Math.sin(t*4):.15;
        if(stage===3)x+=.14*Math.sin(t);
      }else{z+=.14;y=ground.heightAt(x,z);if(stage)x+=.06*Math.sin(t*.6)}
      g.position.set(x,y+.013,z);
      if(key!=="pondFrog")g.rotation.y=.5*Math.sin(t);
      g.scale.setScalar(stage&&key==="hatch"?stage*.34:1);
      g.userData.wings?.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.5+.43*Math.sin(t*9)));
    }
    if(h.facts.pond&&t&&[1,5,6].includes(j.source)){
      if(j.source===5&&!h.facts.crystal||j.source===6&&j.season!==4)return;
      const pool=pond.cells;
      if(!pool.length)return;
      const p=pool[Math.floor(pool.length*.36)];
      if(j.source===1&&Math.floor(t*2)!==lastRing){pond.ripple(p.x,p.z);lastRing=Math.floor(t*2)}
      if(j.source!==1){
        const g=model("ice",0);g.visible=true;g.position.set(p.x,p.y+.012,p.z);
        g.rotation.y=t*.22;g.scale.setScalar(j.source===5?.8+.29*Math.sin(4*t):1.35);
      }
    }
  };
  return draw;
}

// A small, optional nutrient cycle. A plant can receive one grazer bonus.
// Split ponds never share food, even where two banks touch.
export function grazerTarget(j,h,pond,ground,now){
  if(j.shrimpBrood?.since==null||broodStage(j.shrimpBrood,now)<1)return;
  const food=h.of("duckweed").filter(r=>r.p==null);
  if(!food.length)return;
  const mud=pond.cells.find(p=>ground.topMaterialAt(p.x,p.z)==="mud");
  if(!mud)return;
  const basin=pond.basin(mud.x,mud.z);
  if(!basin||!food.some(r=>pond.basin(r.x,r.z)===basin))return;
  return ["lily_pad","lotus","waterbloom","reed","watermint","cattail"].flatMap(h.of)
    .find(r=>r.p==null&&r.family&&r.mists&&!j.grazed?.[r.family]&&pond.basin(r.x,r.z)===basin&&growth(r,now)<2);
}
