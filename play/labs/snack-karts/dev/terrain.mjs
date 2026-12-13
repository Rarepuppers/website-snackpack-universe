import assert from 'node:assert/strict';
import {makeRace,stepRace,resetKart} from '../engine.js';
import {makeTrack} from '../track.js';
import {courseData,terrainStep} from '../terrain.js';
import {canEnter} from '../data/content.js';
import {botInput} from '../ai.js';
import {resolveKartContacts} from '../contacts.js';

const permission={native:false,paid:false,mode:'terrain',cup:-1,raceClass:'100',racer:0,save:{stars:{}}};
assert(canEnter({...permission,track:'ridge'}));
assert(canEnter({...permission,track:'eight'}));
assert(!canEnter({...permission,track:'ridge',raceClass:'150'}));
assert(!canEnter({...permission,track:'checkout-blitz'}));
const bridge=makeTrack(courseData('eight'));
const crossing=makeRace(bridge,{items:false,catchUp:false});
const a=crossing.player,b=crossing.karts[1];
Object.assign(a,bridge.project(0,0,0));
Object.assign(b,bridge.project(0,0,384));
assert(b.y-a.y>6);
resolveKartContacts(crossing);
assert(Math.hypot(a.x-b.x,a.z-b.z)<.01);
Object.assign(a,{progress:0,speed:14,heading:0,offset:0});
Object.assign(b,{progress:3,speed:14,heading:0,offset:0});
for(let i=0;i<50;i++)terrainStep(crossing,{});
assert.equal(a.draft,0);
b.y=a.y;
for(let i=0;i<48;i++)terrainStep(crossing,{});
assert.equal(a.draft,48);
b.offset=2;
terrainStep(crossing,{});
assert.equal(a.tow,24);
a.boost=1;
terrainStep(crossing,{});
assert.equal(a.tow,0);
const ridge=makeTrack(courseData('ridge'));
const demo=makeRace(ridge,{solo:true});
Object.assign(demo.player,{s:32,speed:16,lastReset:0,lastS:31.9});
demo.tick=1;
terrainStep(demo,{});
assert(demo.player.flight);
resetKart(demo);
terrainStep(demo,{});
assert(!demo.player.flight);
console.log('course,seed,slot,laps,walls,resets,landings,best,stamp,drafts');
for(const track of [ridge,bridge])for(const seed of [42,187,481,807,1093]){
  const solo=track===ridge;
  for(let gridSlot=0;gridSlot<(solo?1:6);gridSlot++){
    const r=makeRace(track,{solo,items:false,catchUp:false,gridSlot,seed});
    const k=r.player;
    let drafts=0;
    while(!r.done){
      stepRace(r,botInput(track,k,r.tick,'expert',solo?undefined:r.karts));
      drafts+=Number(r.events.some(e=>e.type==='draft'));
    }
    assert.equal(k.lap,3);
    assert.equal(k.respawns,0);
    if(solo)assert.equal(k.landings,3);
    console.log([track.id,seed,gridSlot,k.lap,k.wallHits,k.respawns,k.landings??0,r.line?.best??0,+!!r.line?.clean,drafts].join(','));
  }
}
