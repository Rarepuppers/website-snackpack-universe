// The same curve drives the mesh, the inchworm's feet and the rolling drop.
export const rise=x=>.043+2.7*(x+.042)**2;
export const pieces=["curlslide","thimble","podlamp"];
export const inchworm={id:"inchworm",name:"Green inchworm",needs:{leafVisit:1},
  hint:"Set a curled leaf slide on dry moss in Sunny Morning.",
  note:"Watch the little loop as its back feet catch up with the front."};

export function leafWalk(j,h,g,p,selected){
  const dry=r=>r.p==null&&!p.at(r.x,r.z);
  const leaves=h.of("curlslide").filter(r=>dry(r)&&g.topMaterialAt(r.x,r.z)==="moss");
  const cups=h.of("thimble").filter(dry),lights=h.of("podlamp").filter(r=>r.on&&dry(r));
  const near=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2<=.35**2;
  const pairs=leaves.map(leaf=>{
    const cup=cups.find(c=>near(leaf,c)&&j.dew?.[0]===leaf.id&&j.dew[1]===c.id)||cups.find(c=>near(leaf,c));
    const lamp=lights.find(l=>near(leaf,l));
    const wet=!!cup&&j.dew?.[0]===leaf.id&&j.dew[1]===cup.id;
    const score=8*Number(leaf.id===selected)+4*Number(wet)+2*Number(h.facts.dusk?!!lamp:!!cup);
    return {leaf,cup,lamp,wet,score};
  }).sort((a,b)=>b.score-a.score||a.leaf.id-b.leaf.id);
  const best=pairs[0]||{};
  if(j.dew&&!pairs.some(a=>a.wet))delete j.dew;
  if(h.facts.rain&&best.cup)j.dew=[best.leaf.id,best.cup.id];
  const pose=h.facts.morning&&best.leaf?(best.wet?"drop":"loop"):h.facts.dusk&&best.lamp?"curl":null;
  return {...best,pose};
}

export function clue(w,seen){
  if(!w.leaf)return ["Set a curled leaf slide on exposed moss above water.","curlslide"];
  if(w.pose==="drop"||w.pose==="curl"||(!seen&&w.pose))return ["Look closely","visit"];
  if(!seen||w.wet)return ["Choose Sunny Morning","mood"];
  if(!w.cup)return ["Set a thimble pool right beside the slide on dry ground.","thimble"];
  return ["Choose Rainy Night, then Sunny Morning.","mood"];
}
