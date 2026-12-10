import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { botInput } from '../ai.js';
import { makeRace, stepRace } from '../engine.js';
import { makeTrack, wrap } from '../track.js';

const data = JSON.parse(readFileSync(new URL('../data/tracks/breakfast-dash.json', import.meta.url)));

function place(track, kart, s, offset, speed, headingOffset = 0) {
  const pose = track.at(s, offset);
  Object.assign(kart, pose, {
    s: wrap(s, track.length), progress: s, offset, speed, heading: pose.angle + headingOffset,
  });
}

for (const mirror of [false, true]) {
  const track = makeTrack(data, mirror);
  const side = mirror ? -1 : 1;

  {
    const race = makeRace(track, { items: false, catchUp: false });
    race.karts.length = 2;
    const [lead, follower] = race.karts;
    lead.lane = 0;
    follower.lane = 0;
    place(track, lead, 10, 0, 7);
    place(track, follower, 6, 0, 14);
    race.tick = 60;
    const first = botInput(track, follower, race.tick, follower.skill, race.karts);
    assert(Math.abs(follower.passLine) >= 1.2);
    assert.equal(first.speedLimit, undefined);
    const selected = follower.passLine;
    botInput(track, follower, race.tick + 10, follower.skill, race.karts);
    assert.equal(follower.passLine, selected);
    for (let tick = 0; tick < 140 && follower.progress < lead.progress + 1; tick++) {
      const input = botInput(track, lead, race.tick, 'casual');
      input.throttle *= 0.4;
      stepRace(race, input);
    }
    assert(follower.progress > lead.progress + 0.8, 'the rival completes the overtake');
    assert.equal(follower.wallHits, 0);
  }

  {
    const race = makeRace(track, { items: false });
    const [follower, lead, alongside, oncomingLane] = race.karts;
    race.karts.length = 4;
    place(track, follower, -1, 0, 15);
    place(track, lead, 2, 0, 7);
    place(track, alongside, -1.6, side * 1.45, 15);
    place(track, oncomingLane, 1, -side * 1.45, 10);
    const blocked = botInput(track, follower, 100, 'good', race.karts);
    assert.equal(follower.passLine, null);
    assert(blocked.speedLimit < 11, 'follow the leader when both lanes are occupied across the start line');
    oncomingLane.y += 2;
    const clear = botInput(track, follower, 101, 'good', race.karts);
    assert(follower.passLine * side < -1.2, 'a kart on a different deck does not block a lane');
    assert.equal(clear.speedLimit, undefined);
  }

  {
    const race = makeRace(track, { items: false });
    const [player, recovering] = race.karts;
    race.karts.length = 2;
    place(track, player, 7, side * 2.1, 12);
    place(track, recovering, 7, side * (track.curbEnd + 0.65), 12);
    const yieldForTraffic = botInput(track, recovering, 60, 'good', race.karts);
    assert.equal(yieldForTraffic.speedLimit, 10);
    place(track, player, 20, 0, 12);
    const openRoad = botInput(track, recovering, 61, 'good', race.karts);
    assert.equal(openRoad.speedLimit, 15);
    assert(openRoad.steer * side < 0 && !openRoad.drift, 'steer back towards the road without drifting');
  }
}
console.log('AI passed a slower kart, yielded to occupied lanes, ignored stacked traffic and merged from dirt in both orientations.');
