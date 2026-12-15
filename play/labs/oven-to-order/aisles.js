// Per-layout visibility graph. Store routes outside the save and share shelf/till destinations.
import {shopFor} from './data/shops.js';
import {counters} from './service.js';

const layouts=new WeakMap();
const inside=(p,b)=>p.x>b.l&&p.x<b.r&&p.z>b.t&&p.z<b.b;
const legal=p=>Math.abs(p.x)<=6.55&&p.z>=-8.5&&p.z<=9.1;
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function clear(a,b,boxes){
  for(const r of boxes){
    if(Math.max(a.x,b.x)<=r.l||Math.min(a.x,b.x)>=r.r||Math.max(a.z,b.z)<=r.t||Math.min(a.z,b.z)>=r.b)continue;
    const dx=b.x-a.x,dz=b.z-a.z;
    const x1=dx?(r.l-a.x)/dx:-Infinity,x2=dx?(r.r-a.x)/dx:Infinity;
    const z1=dz?(r.t-a.z)/dz:-Infinity,z2=dz?(r.b-a.z)/dz:Infinity;
    if(Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<Math.min(1,Math.max(x1,x2),Math.max(z1,z2)))return false;
  }
  return true;
}
export function aisles(s,active,toast){
  const key=s.paid+':'+!!toast;
  if(layouts.get(s)?.key===key)return layouts.get(s);
  const shop=shopFor(s);
  const fixtures=[...active,shop.register,shop.bin];
  if(toast)fixtures.push(toast);
  if(s.paid>=(shop.id==='bakery'?6:2))fixtures.push(counters[shop.id]);
  if(s.paid>=shop.lanePad&&!active.some(t=>t.id==='register2'))fixtures.push(shop.register2);
  const boxes=fixtures.map(t=>{
    const w=t.model==='counter_diner'?1.1:t.sells ? .91 : t.supply ? .53 : .73;
    const h=t.id==='toast' ? .45 : .61;
    return {l:t.x-w,r:t.x+w,t:t.z-h,b:t.z+h};
  });
  const valid=p=>legal(p)&&!boxes.some(r=>inside(p,r));
  const nodes=boxes.flatMap(r=>[r.l-.025,r.r+.025].flatMap(x=>[r.t-.025,r.b+.025].map(z=>({x,z})))).filter(valid);
  const nearest=p=>{
    if(valid(p))return p;
    const candidates=boxes.filter(r=>inside(p,r)).flatMap(r=>[{x:r.l-.01,z:p.z},{x:r.r+.01,z:p.z},{x:p.x,z:r.t-.01},{x:p.x,z:r.b+.01}]).filter(valid);
    return candidates.concat(nodes).sort((a,b)=>dist(a,p)-dist(b,p))[0];
  };
  let edges;
  function route(a,b){
    if(clear(a,b,boxes))return [b];
    edges??=nodes.map(i=>nodes.flatMap((j,k)=>i!==j&&clear(i,j,boxes)?[[k,dist(i,j)]]:[]));
    const cost=nodes.map(n=>clear(a,n,boxes)?dist(a,n):Infinity),prev=[],seen=[];
    for(;;){
      let best=Infinity,i=-1;
      for(let k=0;k<nodes.length;k++)if(!seen[k]&&cost[k]+dist(nodes[k],b)<best){i=k;best=cost[k]+dist(nodes[k],b);}
      if(i<0)return [];
      if(clear(nodes[i],b,boxes)){
        const path=[b];
        while(i!==undefined){path.unshift(nodes[i]);i=prev[i];}
        return path;
      }
      seen[i]=true;
      for(const [j,d] of edges[i])if(cost[i]+d<cost[j]){cost[j]=cost[i]+d;prev[j]=i;}
    }
  }
  const paths=new WeakMap();
  function walk(p,target,speed,toward){
    let plan=paths.get(p);
    if(!plan||plan.x!==target.x||plan.z!==target.z){
      const start=nearest(p);
      if(start!==p){p.x=start.x;p.z=start.z;}
      plan={...target,path:route(p,nearest(target))};
      paths.set(p,plan);
    }
    const path=plan.path;
    if(!path.length)return false;
    if(!toward(p,path[0],speed))return false;
    if(path.length===1)return true;
    path.shift();return false;
  }
  const layout={key,walk,route,nearest,boxes};
  layouts.set(s,layout);
  return layout;
}
