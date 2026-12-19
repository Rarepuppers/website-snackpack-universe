import {spawn} from "node:child_process";
import {writeFile} from "node:fs/promises";
const size=Number(process.argv[2]??1000);
const heroes=["marine","medic","assault","scout","tactician"];
async function audit(hero,first,last){
 const child=spawn(process.execPath,["scripts/quick-drop-audit.mjs",String(last),hero],{windowsHide:true,env:{...process.env,LB_WAVE_ENTRIES:"1",LB_FIRST_SEED:String(first)}});
 let log="";
 child.stdout.on("data",b=>log+=b);
 child.stderr.on("data",b=>process.stderr.write(b));
 await new Promise((ok,fail)=>child.on("close",code=>code?fail(Error(hero+" "+code)):ok()));
 const rows=log.trim().split(/\r?\n/).map(r=>r.split(" "));
 const runs=rows.filter(r=>r[0]===hero);
 if(runs.length!==last-first+1||runs.some(r=>!["victory","defeat"].includes(r[2])))throw Error("Incomplete "+hero);
 return rows;
}
const results=await Promise.all(heroes.map(async hero=>{
 const n=hero==="medic"?5:3;
 const rows=(await Promise.all(Array.from({length:n},(_,i)=>audit(hero,Math.floor(size*i/n)+1,Math.floor(size*(i+1)/n))))).flat();
 const entries=rows.filter(r=>r[0]==="entry");
 const finals=entries.filter(r=>r[3]==="10");
 const first=new Map();
 for(const r of entries)if(+r[9]&&!first.has(r[2]))first.set(r[2],+r[3]);
 const waves=[...first.values()].sort((a,b)=>a-b);
 const result={hero,runs:size,wins:rows.filter(r=>r[2]==="victory").length,finals:finals.length,legendaryFinals:finals.filter(r=>+r[9]>0).length,firstLegendaryMedianWave:waves[Math.floor(waves.length/2)]??null,legendaryCountHistogram:Array.from({length:8},(_,i)=>finals.filter(r=>+r[9]===i).length)};
 console.log(result);
 return result;
}));
await writeFile("../performance-reports/ascendancy-veteran.json",JSON.stringify(results,null,2)+"\n");
