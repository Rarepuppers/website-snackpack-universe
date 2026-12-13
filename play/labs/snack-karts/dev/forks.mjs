// Same six competitors, timings and assists for each route. This steering
// probe targets the offset lane instead of assuming a bot chose to use it.
import { readFileSync } from 'node:fs';
import { makeTrack, clamp, angleDelta } from '../track.js';
import { makeRace,stepRace,standings } from '../engine.js';
import { botInput } from '../ai.js';
import { ROUTE_PILOTS } from '../route-pilots.js';
console.log('course,mirror,slot,seed,route,ticks,validLaps,visits,walls,respawns,place');
for(const [id,pilot] of Object.entries(ROUTE_PILOTS)) {
  const file=id==='lunchbox-loop'?new URL('../data/tracks/'+id+'.json',import.meta.url)
    : process.env.SNACK_KARTS_NATIVE_CONTENT+'/tracks/'+id+'.json';
  const raw=JSON.parse(readFileSync(file));
  for(const mirror of [false,true]) for (const route of ['stock','main','fork','natural']) {
    const track=makeTrack(raw,mirror,route==='stock'?null:pilot);
    const entry=pilot.lane.start*track.length, exit=pilot.lane.end*track.length;
    for(const seed of [42,187,481,807,1093]) for(let gridSlot=0;gridSlot<6;gridSlot++) {
      const race=makeRace(track,{seed,gridSlot});
      const p=race.player,visits=new Set();
      p.forceMain=route==='main'||route==='fork';
      while(!race.done) {
        const input=botInput(track,p,race.tick,'expert',race.karts);
        if(route==='fork' && p.s>entry-10 && p.s<exit) {
          const s=p.s+Math.max(3.5,p.speed*.34);
          const point=track.at(s,s<exit?track.laneOffset(s):0);
          input.steer=clamp(angleDelta(Math.atan2(point.x-p.x,point.z-p.z),p.heading)*2.7,-1,1);
          input.drift=false;
        }
        if (p.s>entry+10 && p.s<exit-10 && Math.abs(p.offset)>track.roadEdge &&
          track.laneOffset && Math.abs(p.offset-track.laneOffset(p.s))<pilot.lane.width/2) visits.add(p.lap);
        stepRace(race,input);
      }
      console.log([id,+mirror,gridSlot,seed,route,p.finish??'DNF',p.lap,visits.size,p.wallHits,p.respawns,standings(race).indexOf(p)+1].join(','));
    }
  }
}
