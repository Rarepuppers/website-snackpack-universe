// Practice feasibility probe. Count opportunities before changing pickups.
// Mid-pack rolls 71–78 (8 percentage points) would replace Espresso.
// All drivers can wait for an opening until the next pickup or the finish.
import { makeRace,stepRace } from '../engine.js';
import { botInput } from '../ai.js';
import { makeTrack } from '../track.js';
import { TRACK_IDS } from '../data/cup.js';
import { readFileSync } from 'node:fs';
for (const id of TRACK_IDS) {
  const track=makeTrack(JSON.parse(readFileSync(new URL('../data/tracks/'+id+'.json',import.meta.url))));
  let eligible=0, immediate=0, eventual=0;
  for (let i=0;i<30;i++) {
    const race=makeRace(track,{seed:187+i*997,racer:i%2,gridSlot:i%3});
    const held = new Map();
    const random = race.itemRandom;
    // Draws happen in order of rank. Match them with the set of box
    // owners via getters on the test karts. Leave game RNG untouched.
    let roll;
    race.itemRandom=()=>{ roll=random(); return roll; };
    for (const kart of race.karts) {
      let item=null;
      Object.defineProperty(kart,'item',{ get:()=>item,set(value) {
        item=value;
        if(!value) return;
        held.delete(kart);
        if(value==='espresso' && roll>=.71 && roll<.79) {
          // Position 1 also rolls Espresso at 76+, so use rank at pickup.
          const rank=1+race.karts.filter(k=>k.progress>kart.progress).length;
          if(rank>=2 && rank<=4) { held.set(kart,race.tick); eligible++; }
        }
      }});
    }
    while(!race.done) {
      stepRace(race,botInput(track,race.player,race.tick,'good',race.karts));
      for (const [kart,tick] of held) {
        if(kart.finish!==null) { held.delete(kart); continue; }
        if(race.objects.some(o=>{
          const d=o.progress-kart.progress;
          return o.type==='peel' && d>.72 && d<=6 && Math.abs(kart.offset-o.offset)<.3+d*.23;
        })) {
          if(race.tick-tick<=2) immediate++;
          eventual++;
          held.delete(kart);
        }
      }
    }
  }
  console.log(id,{eligible,immediate,eventual});
}
