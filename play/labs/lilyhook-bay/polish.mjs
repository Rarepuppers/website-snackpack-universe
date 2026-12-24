// Visual policy never changes the physics timestep or consumes the cast RNG.
export function autoQuality(initial) {
  const tiers=["low","standard","high"], ceiling=tiers.indexOf(initial);
  let level=ceiling, slow=0, fast=0, waiting=false, previous="";
  return (fps,scene,blocked)=>{
    if(blocked){slow=fast=0;return;}
    const boundary=scene!==previous;
    previous=scene;
    slow=fps<55?slow+1:0;
    fast=fps>=59?fast+1:0;
    if(slow>=6 && level>0)waiting=true;
    if(scene!=="dock" && scene!=="tank")return;
    if(waiting)level--;
    else if(boundary && fast>=60 && level<ceiling)level++;
    else return;
    slow=fast=0;waiting=false;
    return tiers[level];
  };
}

export const visitors={hammerhead:"Hammerhead shark",pup:"Shark pup",newt:"Pond newt",shrimp:"Garden shrimp",cleaner:"Cleaner shrimp",squid:"Ribbon squid",maris:"Maris",dangler:"Great dangler",blobfish:"Blobfish"};
export function observe(g,seconds,visible,day){
  if(!g.sighting || g.observed)return;
  g.visibleTime=visible?(g.visibleTime||0)+seconds:0;
  if(g.visibleTime<.5)return;
  g.observed=true;
  return {kind:g.sighting.kind,water:g.water.id,depth:Math.round(g.sighting.depth*g.scale),day};
}
export function remember(journal,entry){
  if(entry.kind==="pup" || entry.kind==="hammerhead")journal.memories.passage ||= entry.day;
  const old=journal.visitors[entry.kind];
  journal.visitors[entry.kind]={...entry,first:old?.first||entry.day,n:(old?.n||0)+1};
}
export function landed(save){
  return Object.values(save.guide).reduce((n,e)=>n+e.n,0);
}
export function canInvite(save,{native,full,review,confirmed,online}){
  const j=save.journal;
  return native && !full && !review && confirmed && online && !j.invited &&
    j.returns>=2 && landed(save)>=3 && (!save.settings.tips || save.casts-save.settings.tipsFrom>=3);
}
