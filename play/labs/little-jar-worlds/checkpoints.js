// Disposable terrain acceleration only. v3 saves remain complete and readable
// by older clients. All non-terrain edits are always applied in order.
const key="ljw_terrain_v1";
const memory=new WeakMap();
export const isTerrain=e=>["pour","banks","water"].includes(e.k);
function signature(value){
  const s=JSON.stringify(value);
  let hash=2166136261;
  for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619);
  return s.length+"-"+(hash>>>0);
}
export function discardCache(){
  try{localStorage.removeItem(key);}catch{/* storage disabled */}
}
export function checkpoint(j,g,p){
  if(j.log.length<500)return;
  const prior=memory.get(j);
  if(prior && j.log.length>=prior.end && j.log.length-prior.end<300)return;
  const events=j.log.filter(isTerrain);
  if(events.length<400)return;
  const cells=[];
  for(let i=0;i<g.H.length;i++)if(g.cols[i].length||p.level[i]||g.H[i]){
    cells.push([i,g.H[i],p.level[i],...g.cols[i].flatMap(l=>[l.m,l.h])]);
  }
  const data={v:1,n:g.H.length,end:j.log.length,signature:signature(events),cells};
  memory.set(j,data);
  try{
    const text=JSON.stringify({data,check:signature(data)});
    if(text.length<360000)localStorage.setItem(key,text);
  }catch{/* no room for optional cache */}
}
export function restoreTerrain(j,events,g,p){
  if(events.length<500)return 0;
  let data=memory.get(j);
  if(!data){
    try{
      const c=JSON.parse(localStorage.getItem(key));
      if(!c||c.check!==signature(c.data))return 0;
      data=c.data;
    }catch{return 0;}
  }
  if(data.v!==1||data.n!==g.H.length||data.end>events.length||
      signature(events.slice(0,data.end).filter(isTerrain))!==data.signature)return 0;
  for(const [i,height,level,...layers] of data.cells){
    g.H[i]=height;p.level[i]=level;
    for(let k=0;k<layers.length;k+=2)g.cols[i].push({m:layers[k],h:layers[k+1]});
  }
  p.refresh();g.dirty=true;
  memory.set(j,data);
  return data.end;
}
