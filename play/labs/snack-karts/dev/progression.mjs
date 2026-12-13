import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GARAGE, garageAvailable, equipment } from '../progress.js';
import { loadSave, writeSave } from '../save.js';
import { makeTrack } from '../track.js';
import { ROUTE_PILOTS } from '../route-pilots.js';
import { makeRace, stepRace } from '../engine.js';
import { botInput } from '../ai.js';

let cache, message;
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => cache, setItem: (_,value) => { cache = value; } };
const trim = GARAGE.find(item => item.id === 'checks');
assert(!garageAvailable(loadSave(),trim,true,true));
for (const completion of [{ trophies:{'0:100':2} }, {kitchenComplete:true},
  {cup:{seed:12,racer:0,cupIndex:0,results:Array(4).fill([5,4,3,2,1,0])}}]) {
  cache = JSON.stringify({schema:2,savedAt:7,...completion,equipped:{wheels:'checks'}});
  assert.equal(equipment(loadSave(),true,false).wheels,'checks');
}
cache = JSON.stringify({schema:1,savedAt:1,coins:99});
assert.equal(loadSave().coins,99);
globalThis.snackKartsNativeSave = JSON.stringify({schema:2,savedAt:2,coins:100,breakfastRibbon:true});
const save = loadSave();
assert.equal(save.coins,100);
assert(save.breakfastRibbon);
globalThis.ReactNativeWebView = { postMessage(value) { message = JSON.parse(value); } };
save.ghosts = {old:{poses:Array(50000).fill([100,100,100,100])},current:{poses:[[1,2,3,4]]}};
save.times = {old:1000,current:999};
assert(writeSave(save));
assert(message.data.length <= 720000);
assert.deepEqual(JSON.parse(message.data).times,save.times);
assert.deepEqual(Object.keys(JSON.parse(message.data).ghosts),['current']);
assert.equal(loadSave().savedAt,save.savedAt);
globalThis.ReactNativeWebView.postMessage = () => { throw Error('offline bridge'); };
assert.equal(writeSave(save),false);
console.log('Completion, legacy saves, timestamp priority, replay budget and bridge failure passed.');

for (const [id, pilot] of Object.entries(ROUTE_PILOTS)) {
  const src = id === 'lunchbox-loop' ? new URL('../data/tracks/',import.meta.url) : process.env.SNACK_KARTS_NATIVE_CONTENT;
  if (!src) continue;
  const data = JSON.parse(readFileSync(typeof src === 'string' ? src+'/tracks/'+id+'.json' : new URL(id+'.json',src)));
  for (const mirror of [false,true]) {
    const track = makeTrack(data,mirror,pilot);
    const lane = pilot.lane;
    for (let i=0;i<=100;i++) {
      const s = (lane.start+(lane.end-lane.start)*i/100)*track.length;
      const offset = track.laneOffset(s);
      assert(Math.abs(offset) < track.edgeAt(s,Math.sign(offset)));
    }
    const race = makeRace(track,{seed:42});
    for (let i=0;i<9600 && !race.done;i++) stepRace(race,botInput(track,race.player,race.tick,'expert',race.karts));
    assert(race.player.finish !== null);
    console.log(id,mirror?'Mirror':'100cc','six-kart pilot',race.player.finish,'ticks');
  }
}

// Prior ribbon holders get the reward even if no race has run this session.
const honey=GARAGE.find(item=>item.id==='honey');
for (const earned of [false,true]) {
  const state={breakfastRibbon:earned,stars:{},equipped:{trail:'honey'},owned:[]};
  assert.equal(garageAvailable(state,honey,false,false),earned);
  assert.equal(equipment(state,false,false).trail,earned?'#ffb326':undefined);
}
