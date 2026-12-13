import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group } from '../vendor/three.module.min.js';
import { makeTrack } from '../track.js';
import { makeRace,stepRace,fixtureState } from '../engine.js';
import { botInput } from '../ai.js';
import { finishFlags, collisionPulse } from '../finish.js';

const data = JSON.parse(readFileSync(new URL('../data/tracks/breakfast-dash.json', import.meta.url)));
for (const mirror of [false,true]) {
  const track = makeTrack(data,mirror);
  const group = new Group();
  const update = finishFlags(group,track,false);
  const flag = group.children[0];
  assert.equal(flag.geometry.index.count/3,112);
  const race = makeRace(track,{seed:187});
  const control = makeRace(track,{seed:187});
  while (!race.done) {
    const input = botInput(track,race.player,race.tick,'expert',race.karts);
    stepRace(race,input);
    stepRace(control,input);
    update(race,false);
    assert.equal(flag.visible,race.player.lap>=track.laps-1);
  }
  assert.ok(race.player.finalLapTick>0);
  assert.deepEqual(fixtureState(race),fixtureState(control));
  race.kind='lesson';
  update(race,false);
  assert(!flag.visible);
  const next=makeRace(track);
  next.karts[1].lap=2;
  update(next,false);
  assert(!flag.visible);
  next.tick=800;
  next.player.lap=2;
  next.player.finalLapTick=794;
  update(next,false);
  const xyz=flag.geometry.attributes.position;
  const paused=xyz.version;
  update(next,false);
  assert.equal(xyz.version,paused);
  update(next,true);
  const still=xyz.array.slice();
  next.tick++;
  update(next,true);
  assert.deepEqual(still,xyz.array);
}
const bump={type:'bump',strength:.9};
assert.equal(collisionPulse([bump,bump],15,0),2);
assert.equal(collisionPulse([bump,{type:'hit'}],15,0),1);
assert.equal(collisionPulse([bump],14,0),0);
assert.equal(collisionPulse([{type:'shield'}],18,0),0);
console.log('Final lap, replay parity, retry, Mirror, pause, motion and collision cues passed');
