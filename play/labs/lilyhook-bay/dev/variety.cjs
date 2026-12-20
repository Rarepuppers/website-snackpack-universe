// Diagnostic, never used to choose a spawn. Run from the game directory.
const B=require("../engine.js");
const runs=500;
// Optional isolated sensitivity test. No edits to the engine or saves.
// The object changes last only for this Node process.
if(process.argv.includes("--overlap")){
  const trials={minnow:{w:6},loach:{max:59},pike:{max:58},sprat:{w:6},
    wrasse:{min:4},snapper:{max:118,min:14},pipefish:{max:114},
    blossom:{w:6},lanterngold:{min:6},inkloach:{min:10,max:177},teacarp:{max:178},
    hatchet:{w:6},lanternfish:{min:8},smelt:{min:12,max:294},eelpout:{max:298}};
  for(const [id,values] of Object.entries(trials))Object.assign(B.BY_ID[id],values);
}
const pct=(n,d)=>Math.round(1000*n/d)/10;
const distinct=list=>new Set(list.map(f=>f.sp)).size;
for(const [water,line,weather] of [
  ["lily",0,"clear"],["lily",3,"clear"],["kelp",0,"clear"],["kelp",5,"clear"],
  ["lantern",0,"clear"],["lantern",6,"rain"],["deep",0,"clear"],["deep",8,"clear"]
]){
  const starters={}, totals={};
  let upper=0, pairs=0, narrow=0, small=0, kinds=0, landed=0,empty=0,reach;
  for(let seed=1;seed<=runs;seed++){
    const g=B.createCast({seed,water,weather,lure:"plain",upgrades:{line,hook:0,lantern:0},power:.92,x:.6});
    reach=g.limit*g.scale;
    const fish=g.fish.filter(f=>f.d<=g.limit);
    const top=fish.filter(f=>f.d<=12);
    for(const f of top)starters[f.sp]=(starters[f.sp]||0)+1;
    upper+=top.length;
    if(top.length && distinct(top)<=2)pairs++;
    if(fish.length && distinct(fish)<=2)narrow++;
    kinds+=distinct(fish);
    for(let i=0;i<6000 && g.phase!=="done";i++)B.step(g,B.botInput(g,{skill:.7}));
    if(g.phase!=="done")throw Error("Unfinished cast");
    if(!g.caught.length)empty++;
    else if(distinct(g.caught)<=2)small++;
    for(const f of g.caught)totals[f.sp]=(totals[f.sp]||0)+1;
    landed+=g.caught.length;
  }
  const lead=Object.keys(starters).sort((a,b)=>starters[b]-starters[a])[0];
  console.log(water,weather,reach+"m","types",(kinds/runs).toFixed(2),"<=2 in reach",pct(narrow,runs)+"%",
    "upper <=2",pct(pairs,runs)+"%","upper leader",lead,pct(starters[lead],upper)+"%",
    "landed <=2",pct(small,runs-empty)+"%","mean landed",(landed/runs).toFixed(2),"empty",empty);
}
