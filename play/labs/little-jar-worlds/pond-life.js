import {broodStage,broodNext} from "./neighbours.js";

export const frogs=[
  ["Leaf Green","","Lily pad","#77ad40","Hops across the pool"],
  ["Mossback","mosscradle","Moss cradle","#638c43","Peeks out of the moss"],
  ["Reedstripe","reedswing","Reed swing","#3d9984","Sways on a reed"],
  ["Moonspot","moonbowl","Moon bowl","#495599","Taps a moonlit ring"],
  ["Amber Bell","bellarch","Bellflower arch","#e59b38","Puffs two golden cheeks"]
];
export const waterPiece=i=>i===2||i===3;
const minute=60000;
export function matches(p,b,i,x,z){
  if(!b)return false;
  if(waterPiece(i))return p.basin(x,z)===b;
  return !p.at(x,z)&&p.cells.some(q=>(q.x-x)**2+(q.z-z)**2<=.22**2&&p.basin(q.x,q.z)===b);
}
export function habitatFor(j,h,p,full,tiny){
  const wet=r=>r.p==null&&p.at(r.x,r.z);
  const pads=h.of("lily_pad").filter(wet);
  if(j.source===2)pads.push(...h.of("duckweed").filter(wet));
  const host=pads.find(r=>r.id===j.nests?.pondFrog?.hostId)||pads[0];
  const basin=host&&p.basin(host.x,host.z),spots={};
  if(basin)frogs.forEach(([,id],i)=>{
    if(!i||(!full&&i>1))return;
    const spot=h.of(id).find(r=>r.p==null&&matches(p,basin,i,r.x,r.z));
    if(spot)spots[i]=spot;
  });
  const options=Object.keys(spots).map(Number);
  const leaves=h.of("litter").filter(r=>r.p==null&&!p.at(r.x,r.z)&&(p.bank(r.x,r.z)||h.facts.rain));
  const litter=(tiny.spring&&leaves.find(r=>Math.hypot(r.x-tiny.spring.x,r.z-tiny.spring.z)<.65))||leaves[0];
  return {host,spots,basin,options,litter,...tiny};
}
export const look=n=>n?.choice??n?.adult??n?.suggestion??0;
export function settleFrog(n,env,now){
  if(!n)return;
  n.pondVersion??=1;
  if(env.host)n.hostId=env.host.id;
  if(broodStage(n,now)===3){
    // Freeze the previous habitat before an edit. Older adults keep their original look.
    if(n.adult==null){
      n.legacy=n.suggestion==null;
      n.adult=n.choice??n.suggestion??0;
    }
  }else n.suggestion=env.options.length===1?env.options[0]:0;
}
export function treat(n,now){
  const stage=broodStage(n,now);
  if(n?.since==null||![1,2].includes(stage)||n.meals?.[stage])return 0;
  return Math.min(30*minute,broodNext(n,now)-now);
}
export function feed(j,env,now){
  const n=j.nests?.pondFrog,credit=treat(n,now);
  if(!credit||!env.host)return 0;
  (n.meals??={})[broodStage(n,now)]=credit;
  n.elapsed+=credit;
  settleFrog(n,env,now);
  const s=j.cleanup;
  s.flake??={x:env.host.x,z:env.host.z,work:0,age:0};
  return credit;
}

export const jobs=["Seed shrimp gathered a flake","An isopod broke down a leaf","Springtails returned crumbs to the soil"];
// Settle the interval with the conditions saved at its start. No event queue
// accumulates while away. Each jar holds at most one particle of each kind.
export function tidy(j,e,p,now){
  if(!j.cleanup&&!e.litter&&!j.nests?.pondFrog)return;
  const s=j.cleanup??={v:1,last:now,seen:0,news:0,bankTime:0};
  const dt=Math.max(0,now-s.last);
  s.last=Math.max(now,s.last);
  const before=s.seen,previous=s.news;
  function finish(i){
    s.seen|=1<<i;s.news|=1<<i;
    if(i===1)s.family??=0;
  }
  function advance(q,d,active){
    const time=Math.min(d,60*minute-q.age,active?10*minute-q.work:Infinity);
    q.age+=time;
    if(active)q.work+=time;
    return time;
  }
  if(s.flake){
    const q=s.flake;
    advance(q,dt,s.swimmers);
    if(q.work>=10*minute)finish(0);
    if(q.work>=10*minute||q.age>=60*minute||!p.at(q.x,q.z))delete s.flake;
  }
  const existing=s.family!=null;
  if(s.shelter&&existing)s.family=Math.min(720*minute,s.family+dt);
  if(s.damp)s.bankTime+=dt;
  let left=dt;
  if(s.leaf){
    const q=s.leaf;
    left-=advance(q,left,s.damp);
    if(q.work>=10*minute){
      finish(1);
      if(s.shelter&&!existing)s.family=Math.min(720*minute,s.family+left);
      s.crumb={age:0,work:0};
    }
    if(q.work>=10*minute||q.age>=60*minute)delete s.leaf;
  }
  if(s.crumb){
    advance(s.crumb,left,s.jumpers);
    if(s.crumb.work>=10*minute)finish(2);
    if(s.crumb.work>=10*minute||s.crumb.age>=60*minute)delete s.crumb;
  }
  if(!e.litter){delete s.leaf;delete s.crumb;}
  else if(!s.leaf&&!s.crumb&&(s.next==null||s.bankTime>=s.next&&s.away)){
    s.leaf={age:0,work:0};s.next=s.bankTime+720*minute;s.away=false;
  }
  s.damp=!!e.litter;
  s.shelter=!!e.pod;
  s.jumpers=!!(e.litter&&e.spring&&Math.hypot(e.litter.x-e.spring.x,e.litter.z-e.spring.z)<.65);
  s.swimmers=!!(s.flake&&e.shrimp&&p.basin(s.flake.x,s.flake.z)===p.basin(e.shrimp.x,e.shrimp.z));
  return before!==s.seen||previous!==s.news;
}
