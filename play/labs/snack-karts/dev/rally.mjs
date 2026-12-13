import assert from 'node:assert/strict';
import {courseData,tickRamp} from '../terrain.js';
import {makeTrack} from '../track.js';
import {makeRace,stepRace,resetKart} from '../engine.js';
import {botInput} from '../ai.js';
import {resolveKartContacts} from '../contacts.js';
import {updateItems} from '../items.js';

const track=makeTrack({...courseData('ridge'),pack:true});
const fixture=makeRace(track,{catchUp:false});
const [a,b]=fixture.karts;
Object.assign(a,{s:32,lastS:31.9,offset:0,lastReset:0,speed:16});
fixture.tick=1;
tickRamp(fixture,a);
assert(a.flight);
Object.assign(b,{x:a.x+.3,z:a.z,offset:0,progress:a.progress});
const x=a.x;
resolveKartContacts(fixture);
assert.equal(a.x,x);
b.s=0;
fixture.boxes=[{s:a.s,offset:0,readyAt:0}];
const controls=fixture.karts.map(()=>({fire:true}));
const update=()=>updateItems(fixture,1/60,controls,fixture.karts);
update();assert(!a.item);
a.item='espresso';
b.sugar=1;
fixture.objects=[{type:'peel',age:1,lifetime:6,progress:a.progress,offset:0,owner:b.id},
 {type:'rocket',age:1,lifetime:6,progress:a.progress,offset:0,owner:b.id,target:a.id}];
update();
assert.equal(a.spin,0);
assert.equal(a.item,'espresso');
assert(!fixture.objects.some(o=>o.type==='rocket'));
resetKart(fixture,a);
assert(!a.flight && !a.lift);
console.log('mirror,cc,seed,slot,ticks,walls,resets,launches,landings,fieldJumps');
for(const mirror of [false,true])for(const cc of [100,150]){
  const t=makeTrack({...courseData('ridge'),pack:true},mirror);
  assert(t.itemBoxes.every(box=>box.s<25 || box.s>48));
  for(const seed of [42,187,481,807,1093])for(let gridSlot=0;gridSlot<6;gridSlot++){
    const r=makeRace(t,{gridSlot,seed,cc,catchUp:false});
    const k=r.player;
    while(!r.done)stepRace(r,botInput(t,k,r.tick,'expert',r.karts));
    assert.equal(k.lap,3);assert.equal(k.respawns,0);assert.equal(k.landings,k.takeoffs);
    console.log([+mirror,cc,seed,gridSlot,k.finish,k.wallHits,k.respawns,k.takeoffs??0,k.landings??0,
      r.karts.reduce((n,c)=>n+(c.takeoffs??0),0)].join(','));
  }
}
