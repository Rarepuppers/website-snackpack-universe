// Practice only. The cosmetic stamp is independent of Cup and trial records.
export function courseData(id) {
  const base={terrain:true,theme:'lunchbox',id,laps:3,bumperCurbs:true,crumbs:[],landmarks:[],hazards:[],boostPads:[]};
  if(id==='eight'){
    // Start away from the crossing. Two different stations share x,z.
    const points=Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16;
      return {x:45*Math.sin(a),z:26*Math.sin(2*a),y:3.1*(1-Math.cos(a))};
    });
    return {...base,name:'Pretzel Pass',width:9.0,startIndex:4,points,checkpoints:[9,14,19,24,30,2]};
  }
  const points=[[-30,28,0],[-12,32,0],[8,32,0],[25,32,0],[40,23,.25],[46,6,2.3],
    [39,-10,4.6],[24,-18,5.6],[11,-32,5.3],[-6,-40,3.5],[-25,-36,1],[-40,-21,.12],
    [-43,0,0],[-40,17,0]].map(([x,z,y])=>({x,y,z}));
  return {...base,id:'ridge',name:'Crumble Ridge',width:9.4,startIndex:0,points,checkpoints:[3,6,9,12]};
}
export const lip=32, approach=7, height=1.06;
export function rampHeight(s,offset) {
  const u=(s-lip+approach)/approach;
  const side=Math.max(0,Math.min(1,(2.9-Math.abs(offset))/1.2));
  return height*side*(u<0?0:u<=1?u*u:Math.max(0,1-(s-lip)/4));
}
// Height is separate from route distance. Advance before items and contact resolution.
export function tickRamp(race,k=race.player) {
  if(race.track.id!=='ridge' ||  race.tick<=0) return;
  const ground=rampHeight(k.s,k.offset);
  if(k.respawns!==k.lastReset || k.finish!==null){
    k.flight=null;
    k.lift=ground;
    k.landed=0;
  }
  if(k.lastS<lip && k.s>=lip && k.s-lip<1 && k.lastReset===k.respawns &&
    Math.abs(k.offset)<1.7 && k.speed>=11 && !k.flight) {
    k.flight={tick:race.tick,velocity:Math.min(6,k.speed*2*height/approach)};
    k.takeoffs=(k.takeoffs??0)+1;
  }
  k.lift=ground;
  if(k.flight) {
    const t=(race.tick-k.flight.tick)/60;
    const h=height+k.flight.velocity*t-12*t*t;
    if(h<ground && t>0){
      k.flight=null;
      k.landed=race.tick;
      k.landings=(k.landings??0)+1;
    } else k.lift=Math.max(ground,h);
  }
  k.lastS=k.s;
  k.lastReset=k.respawns;
}

// Awards are lap-local. The stamp requires all three on one clean lap.
export function terrainStep(race, input) {
  const k = race.player;
  if (race.track.id === 'ridge') {
    if(k.flight?.tick===race.tick)race.events.push({type:'launch'});
    if(!k.solo){
      if(k.landed===race.tick)race.events.push({type:'landing'});
      return;
    }
    const run = race.line ??= {lap:0, marks:0, best:0, walls:0, resets:0, clean:false};

    if (k.landed === race.tick && !k.wallSide) {
      run.marks |= 1;
      race.events.push({type:'landing'});
    }
    const fraction = k.s / race.track.length;
    if (fraction > .20 && fraction < .44 && k.drift >= .35 && input.steer > 0 && !(run.marks & 2)) {
      run.marks |= 2;
      race.events.push({type:'leftDrift'});
    }
    if (fraction > .78 && fraction < .91 && Math.abs(k.offset)<1.8 && !k.wallSide &&
        k.wrongWay === 0 && !(run.marks & 4)) {
      run.marks |= 4;
      race.events.push({type:'exitLine'});
    }
    if (k.lap > run.lap) {
      const lapTime=race.tick-(run.lastTick??0);
      if(k.respawns===run.resets)run.bestTime=Math.min(run.bestTime??Infinity,lapTime);
      run.lastTick=race.tick;
      const count = (run.marks&1) + ((run.marks>>1)&1) + (run.marks>>2);
      run.best = Math.max(count,run.best);
      if (count===3 && k.wallHits===run.walls && k.respawns===run.resets) run.clean=true;
      Object.assign(run,{lap:k.lap,marks:0,walls:k.wallHits,resets:k.respawns});
    }
    return;
  }
  // Brief tow on the same road only. Boosting, braking or contact cancels it.
  for (const kart of race.karts) {
    if (kart.finish!==null || kart.boost>0 || kart.spin>0 || kart.kartScrape>0 ||
        kart.wallSide || kart.speed<8 || (kart===k && input.brake)) {
      kart.tow=kart.draft=0;
      continue;
    }
    if (kart.tow>0) { kart.tow--; continue; }
    const leader = race.karts.find(other => other!==kart && other.finish===null &&
      other.progress-kart.progress>=2 && other.progress-kart.progress<=4 &&
      Math.abs(other.offset-kart.offset)<1 && Math.abs(other.y-kart.y)<.65 &&
      Math.cos(other.heading-kart.heading)>.8);
    if (leader) {
      kart.draft = kart.leader===leader.id ? Math.min(48,(kart.draft??0)+1) : 1;
      kart.leader=leader.id;
    } else {
      if (kart.draft===48) {
        kart.tow=24;
        if (kart===k) race.events.push({type:'draft'});
      }
      kart.draft=0;
    }
  }
}
