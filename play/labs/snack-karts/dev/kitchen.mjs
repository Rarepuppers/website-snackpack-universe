import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group } from '../vendor/three.module.min.js';
import { makeTrack } from '../track.js';
import { makeRace, stepRace } from '../engine.js';
import { kitchenScene } from '../kitchen.js';

const data = JSON.parse(readFileSync(new URL('../data/tracks/toaster-alley.json',import.meta.url)));
for (const mirror of [false,true]) {
  const track = makeTrack(data,mirror);
  const scene = new Group();
  const place = (track,s,side,verge) => track.at(s,side * (track.roadEdge + verge));
  const animate = kitchenScene(scene,track,false,place);
  assert.equal(scene.children.length,2);
  for (const [index,mark] of track.hazards.entries()) {
    const race = makeRace(track);
    const slice = scene.children[index].children.find(child => child.isGroup);
    const check = (tick, height, reduced = false) => {
      race.tick = tick;
      animate(race,reduced);
      assert(Math.abs(slice.position.y - height) < 1e-6);
    };
    for (const tick of [-180,-100,-1,0]) check(tick,1.48);
    const kart = race.karts[index]; // Include a rival activation.
    const p = track.at(mark.s,mark.offset);
    Object.assign(kart,p,{heading:p.angle,s:mark.s,offset:mark.offset});
    stepRace(race);
    assert.equal(race.toastEntries.get(mark),1);
    check(1,3.13);
    check(1,3.13);
    stepRace(race);
    assert.equal(race.toastEntries.get(mark),1);
    check(22,2.305);
    check(22,1.48,true);
    check(43,1.48);
    animate(makeRace(track),false);
    assert.equal(slice.position.y,1.48);
    const still = new Group();
    kitchenScene(still,track,true,place)(race,false);
    assert.equal(still.children[index].children.find(child => child.isGroup).position.y,1.48);
  }
}
console.log('Toast entries, rivals, countdown, pause, restart, Mirror and reduced motion passed.');
