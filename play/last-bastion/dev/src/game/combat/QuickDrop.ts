import {ELITE_KINDS} from "./EliteCadence";
import type {EnemyType} from "../content/enemyCatalog";
const packs: readonly (readonly EnemyType[])[]=[
 ["infected-survivor","razor-scuttler","infected-survivor","blast-mite"],
 ["razor-scuttler","infected-survivor","slime-spitter","blast-mite","infected-survivor","warp-flanker"],
 ["ripper","razor-scuttler","corrupted-marine","infected-survivor","blast-mite","quillback","warp-flanker","razor-scuttler","infected-survivor","slime-spitter"],
];
import { BASTION_ARENA, type ArenaDefinition } from "../arena/ArenaDefinition";
import { buildDensityWave, type DirectorSpawnPlan } from "./DensityDirector";

export const DROP_ZONES = [
  ["Outer Yard", "bastion-standard", 32],
  ["Industrial Relay", "arctic-relay", 36],
  ["Infested Hive", "toxic-bloom", 40],
  ["Hive Core", "void-approach", 40],
] as const;

export function dropArena(seed: number, zone: number): ArenaDefinition {
  const [id, , w] = DROP_ZONES[zone]!;
  const h = w * 9 / 16;
  const layout = ((seed >>> 0) + zone) % 4;
  const x = layout === 2 ? 5 : w - 5;
  const y = layout === 0 ? 4 : h - 4;
  const fence = layout < 2
    ? { from: {x:w/2-4,y}, to: {x:w/2+4,y}, switchPosition: {x:w/2,y:y===4?5.3:y-1.3} }
    : { from: {x,y:h/2-4}, to: {x,y:h/2+4}, switchPosition: {x:x===5?6.3:x-1.3,y:h/2} };
  // Cover remains outside the central rush lanes and the switch approaches.
  const sockets = [[.23,.20],[.72,.75],[.22,.76],[.73,.18],[.35,.65],[.62,.32]];
  const counts = [2,4,6,0];
  const obstacles = sockets.slice(0,counts[zone]).map(([u,v],i) => {
    const prop = BASTION_ARENA.obstacles[[1,2,6,3,7,4][i]!]!;
    return {...prop, x:w*u!-prop.width/2, y:h*v!-prop.height/2};
  });
  return { ...BASTION_ARENA, id, widthMetres:w, heightMetres:h, fence, obstacles };
}

const totals = [36,44,72,91,84,132,160,192,244,1];
export function dropWave(index: number, seed=0) {
  const wave = buildDensityWave(index);
  if(index === 9) return {...wave,rewardScale:1};
  const duration = wave.durationSeconds ?? 30;
  const total = totals[index]!;
  const plans: DirectorSpawnPlan[] = [];
  const ordinary = wave.plans.filter(p=>!p.rank);
  const ranked = wave.plans.filter(p=>p.rank);
  // Spread the original roster across the window. Fill gaps with light pursuit.
  let cursor = 0;
  for(let i=0;i<total;i++){
    const t = .2 + Math.floor(i * duration / total);
    const rank = ranked[0];
    if(rank && t >= rank.atSeconds){
      plans.push({...ranked.shift()!,atSeconds:t});
      if(ranked.length) ranked[0] = {...ranked[0]!,atSeconds:t+9};
    } else if (cursor < ordinary.length && cursor <= i*ordinary.length/total){
      plans.push({...ordinary[cursor++]!,atSeconds:t});
    } else {
      plans.push({type:index>0 && i%2?"swarm-scuttler":"scuttler",atSeconds:t,threatCost:1});
    }
  }
  if(index===1) {
    for(const i of [15,34]) plans[i] = {...plans[i]!,type:"slime-spitter",threatCost:3};
  }
  // Replace filler only. Each stage cycles a shuffled starting point without
  // consuming the simulation RNG or disturbing telegraphs and ranked timings.
  const pack=packs[Math.floor(index/3)]!;
  let cursorPack=(seed>>>0)%pack.length;
  let pressure=(seed>>>0)%100;
  let elite=0;
  for(const plan of plans){
    if(plan.rank==="elite"){
      plan.eliteKind=ELITE_KINDS[((seed>>>0)+index+elite++*3)%ELITE_KINDS.length]!;
    }else if(!plan.rank&&(plan.type==="scuttler"||plan.type==="swarm-scuttler")){
      pressure+=[8,14,19,21,30,34,39,44,51][index]!;
      if(pressure>=100){
        pressure-=100;
        plan.type=pack[cursorPack++%pack.length]!;
        plan.threatCost=plan.type==="infected-survivor"?1:2;
      }
    }
  }
  return {...wave,plans,threatBudget:plans.reduce((n,p)=>n+p.threatCost,0),
    rewardScale:wave.plans.length/total};
}

// Calibrated against complete runs with the starter loadouts. Keep Expedition
// and the date-seeded leaderboard on their original progression curves.
export function quickDropDamage(hero: string): number {
  switch (hero) {
    case "marine": return 1.3;
    case "medic": return 1.2;
    case "tactician": return 1.25;
    case "assault": return .70;
    case "scout": return 1.1;
    default: return 1;
  }
}
