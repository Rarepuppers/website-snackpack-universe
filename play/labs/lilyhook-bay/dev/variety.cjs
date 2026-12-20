// Diagnostic, never used to choose a spawn. Run from the game directory.
const B=require("../engine.js");
const runs=500;
const pct=(n,d)=>Math.round(1000*n/d)/10;
const distinct=list=>new Set(list.map(f=>f.sp)).size;
for(const [water,line,weather] of [
  ["lily",0,"clear"],["lily",3,"clear"],["kelp",0,"clear"],["kelp",5,"clear"],
  ["lantern",0,"clear"],["lantern",6,"rain"],["deep",0,"clear"],["deep",8,"clear"]
]){
  const starters={};
  let full=0,mono=0;
  let upper=0, pairs=0, narrow=0, small=0, kinds=0, landed=0,empty=0,reach;
  for(let seed=1;seed<=runs;seed++){
    const rng=B.mulberry32(seed+15000);
    const g=B.createCast({seed,water,weather,lure:"plain",upgrades:{line,hook:0,lantern:0},power:.92,x:.6});
    reach=g.limit*g.scale;
    const fish=g.fish.filter(f=>f.d<=g.limit);
    const top=fish.filter(f=>f.d<=12);
    for(const f of top)starters[f.sp]=(starters[f.sp]||0)+1;
    upper+=top.length;
    if(top.length && distinct(top)<=2)pairs++;
    if(fish.length && distinct(fish)<=2)narrow++;
    kinds+=distinct(fish);
    for(let i=0;i<6000 && g.phase!=="done";i++)B.step(g,B.botInput(g,{skill:.7,rng}));
    if(g.phase!=="done")throw Error("Unfinished cast");
    if(!g.caught.length)empty++;
    else if(distinct(g.caught)<=2)small++;
    if(g.caught.length===g.slots){full++;if(distinct(g.caught)===1)mono++;}
    landed+=g.caught.length;
  }
  const lead=Object.keys(starters).sort((a,b)=>starters[b]-starters[a])[0];
  console.log(water,weather,reach+"m","types",(kinds/runs).toFixed(2),"<=2 in reach",pct(narrow,runs)+"%",
    "upper <=2",pct(pairs,runs)+"%","upper leader",lead,pct(starters[lead],upper)+"%",
    "landed <=2",pct(small,runs-empty)+"%","mean landed",(landed/runs).toFixed(2),"empty",empty,"identical full",pct(mono,full)+"%");
}
